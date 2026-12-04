import path from "path";
import type { IStorage } from "./storage";

let schedulerInterval: NodeJS.Timeout | null = null;
let nextRunTime: number | null = null;
let processingStats = {
  totalProcessed: 0,
  successCount: 0,
  failureCount: 0,
  lastRunTime: 0,
  isProcessing: false,
};
let intervalMinutes = 60; // Default 60 minutes (CPU/메모리 최적화)
const maxDocsPerBatch = 3; // 배치당 최대 문서 수

// 다음 새벽 3시까지의 밀리초 계산
function getMillisecondsUntilNextRun(): number {
  const now = new Date();
  const next = new Date();
  next.setHours(3, 0, 0, 0); // 새벽 3시로 설정
  
  // 이미 새벽 3시가 지났으면 다음날 새벽 3시로
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  
  return next.getTime() - now.getTime();
}

export function getSchedulerStats() {
  return {
    ...processingStats,
    intervalMinutes,
    nextRunTime,
  };
}

export function setSchedulerInterval(minutes: number) {
  if (minutes < 1 || minutes > 60) {
    throw new Error("Interval must be between 1 and 60 minutes");
  }
  intervalMinutes = minutes;
  
  // Restart scheduler with new interval
  if (schedulerInterval) {
    stopEmbeddingScheduler();
    // Don't auto-start, let the caller decide
  }
  
  console.log(`[EmbeddingScheduler] Interval set to ${minutes} minutes`);
}

// Process knowledge base documents that haven't been vectorized
async function processKnowledgeBaseDocuments(storage: IStorage, kbId: number, attachments: string[]) {
  try {
    const { parseDocument } = await import('./documentParser.js');
    const { generateBatchEmbeddings } = await import('./embeddingService.js');
    const { insertEmbeddings } = await import('./milvus.js');

    let allChunks: string[] = [];
    let allParsedText = '';

    // Parse all attached documents
    for (const attachmentPath of attachments) {
      try {
        const filePath = path.join(process.cwd(), attachmentPath.replace(/^\//, ''));
        const parsed = await parseDocument(filePath);
        
        allChunks.push(...parsed.chunks);
        allParsedText += parsed.text + '\n\n';
        
        console.log(`[EmbeddingScheduler] ✓ Parsed ${parsed.metadata.fileName}: ${parsed.chunks.length} chunks`);
      } catch (error) {
        console.error(`[EmbeddingScheduler] Failed to parse ${attachmentPath}:`, error);
      }
    }

    if (allChunks.length === 0) {
      console.log('[EmbeddingScheduler] No chunks to vectorize');
      return false;
    }

    // Generate embeddings for all chunks
    console.log(`[EmbeddingScheduler] Generating embeddings for ${allChunks.length} chunks...`);
    const embeddings = await generateBatchEmbeddings(allChunks);

    // Insert into Milvus
    await insertEmbeddings({
      kbId,
      chunks: allChunks.map((text, index) => ({
        text,
        embedding: embeddings[index],
      })),
    });

    // Update knowledge base record
    await storage.updateKnowledgeBase(kbId, {
      parsedContent: allParsedText.substring(0, 50000),
      chunkCount: allChunks.length,
      isVectorized: 1,
    });

    console.log(`[EmbeddingScheduler] ✓ Successfully vectorized KB ${kbId} with ${allChunks.length} chunks`);
    return true;
  } catch (error) {
    console.error(`[EmbeddingScheduler] Error processing documents for KB ${kbId}:`, error);
    throw error;
  }
}

// Main batch processing function
async function processUnvectorizedDocuments(storage: IStorage) {
  if (processingStats.isProcessing) {
    console.log('[EmbeddingScheduler] Already processing, skipping this run');
    return;
  }

  processingStats.isProcessing = true;
  processingStats.lastRunTime = Date.now();
  
  console.log('[EmbeddingScheduler] Starting batch embedding processing...');

  try {
    // Get all unvectorized knowledge base entries
    const unvectorized = await storage.getUnvectorizedKnowledgeBases();
    
    if (unvectorized.length === 0) {
      console.log('[EmbeddingScheduler] No unvectorized documents found');
      processingStats.isProcessing = false;
      return;
    }

    console.log(`[EmbeddingScheduler] Found ${unvectorized.length} unvectorized documents`);

    // 배치 크기 제한 적용 (메모리 최적화)
    const batchDocs = unvectorized.slice(0, maxDocsPerBatch);
    if (batchDocs.length < unvectorized.length) {
      console.log(`[EmbeddingScheduler] Limiting batch to ${maxDocsPerBatch} documents (${unvectorized.length - batchDocs.length} remaining for next run)`);
    }

    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    for (const kb of batchDocs) {
      try {
        // Parse attachments
        const attachments = kb.attachments ? JSON.parse(kb.attachments) : [];
        
        if (attachments.length === 0) {
          console.log(`[EmbeddingScheduler] KB ${kb.id} has no attachments, skipping`);
          // Mark as vectorized even without attachments
          await storage.updateKnowledgeBase(kb.id, { isVectorized: 1 });
          processed++;
          succeeded++;
          continue;
        }

        const success = await processKnowledgeBaseDocuments(storage, kb.id, attachments);
        
        processed++;
        if (success !== false) {
          succeeded++;
        } else {
          failed++;
        }
      } catch (error) {
        console.error(`[EmbeddingScheduler] Failed to process KB ${kb.id}:`, error);
        processed++;
        failed++;
      }
    }

    processingStats.totalProcessed += processed;
    processingStats.successCount += succeeded;
    processingStats.failureCount += failed;

    console.log(`[EmbeddingScheduler] Batch complete: ${succeeded} succeeded, ${failed} failed out of ${processed} processed`);
  } catch (error) {
    console.error('[EmbeddingScheduler] Batch processing error:', error);
  } finally {
    processingStats.isProcessing = false;
  }
}

// Start the scheduler
export function startEmbeddingScheduler(storage: IStorage) {
  if (schedulerInterval) {
    console.log('[EmbeddingScheduler] Already running');
    return;
  }

  const msUntilNextRun = getMillisecondsUntilNextRun();
  const nextRun = new Date(Date.now() + msUntilNextRun);
  
  console.log(`[EmbeddingScheduler] Scheduled for daily execution at 03:00 AM`);
  console.log(`[EmbeddingScheduler] Next run: ${nextRun.toLocaleString('ko-KR')}`);

  nextRunTime = Date.now() + msUntilNextRun;

  // 다음 새벽 3시에 실행되도록 예약
  const scheduleNextRun = () => {
    schedulerInterval = setTimeout(() => {
      processUnvectorizedDocuments(storage).catch(error => {
        console.error('[EmbeddingScheduler] Scheduled run failed:', error);
      });
      // 실행 후 다음날 새벽 3시로 다시 예약
      scheduleNextRun();
    }, getMillisecondsUntilNextRun());
  };

  scheduleNextRun();
}

// Stop the scheduler
export function stopEmbeddingScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('[EmbeddingScheduler] Stopped');
  }
}

// Manual trigger
export async function runEmbeddingProcessNow(storage: IStorage) {
  console.log('[EmbeddingScheduler] Manual trigger requested');
  await processUnvectorizedDocuments(storage);
}
