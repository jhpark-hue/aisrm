import { pipeline, env, RawImage } from '@xenova/transformers';
import { ImageMetadata } from '../shared/schema';
import * as path from 'path';
import { getTesseractPool } from './tesseractPool.js';
import { configureTransformersRuntime, runtimePipelineOptions } from './transformersConfig.js';
import * as os from 'os';

// One canonical model directory: project-relative locally, /app/models/transformers in Docker.
const cacheDir = configureTransformersRuntime();

// 오프라인 모드 감지
const isOfflineMode = process.env.OFFLINE_MODE === 'true' || process.env.TRANSFORMERS_OFFLINE === '1';
if (isOfflineMode) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
}

class ImageProcessor {
  private clipPipeline: any = null;
  private isInitialized = false;
  private initializationFailed = false;
  private clipInitPromise: Promise<void> | null = null;
  private memoryThresholdPercent = 85; // 메모리 사용률 85% 초과 시 처리 중단

  // Public 메서드: 초기화 상태 확인
  public getInitializationStatus(): boolean {
    return this.isInitialized;
  }

  async initialize() {
    if (this.isInitialized) {
      return;
    }

    if (this.initializationFailed) {
      console.log('[ImageProcessor] CLIP model initialization previously failed, skipping...');
      return;
    }

    // Race condition 방지: 동시 초기화 호출 시 하나의 Promise만 실행
    if (this.clipInitPromise) {
      await this.clipInitPromise;
      return;
    }

    this.clipInitPromise = (async () => {
      try {
        console.log('[ImageProcessor] Initializing CLIP model...');
        console.log(`[ImageProcessor] Transformers model directory: ${cacheDir}`);
        
        // 오프라인 모드에서는 로컬 파일만 사용
        // quantized: false (기본 모델 ~350MB, 고품질)
        const pipelineOptions: any = runtimePipelineOptions({
          quantized: false,
          cache_dir: cacheDir,
        });
        if (isOfflineMode) {
          pipelineOptions.local_files_only = true;
          console.log('[ImageProcessor] Running in offline mode (local_files_only=true)');
        }
        
        console.log('[ImageProcessor] Model type: Unquantized (기본 모델, ~350MB, 고품질)');
        
        this.clipPipeline = await pipeline(
          'image-feature-extraction',
          'Xenova/clip-vit-base-patch32',
          pipelineOptions
        );
        this.isInitialized = true;
        console.log('[ImageProcessor] CLIP model initialized successfully');
      } catch (error) {
        console.error('[ImageProcessor] Failed to initialize CLIP model:', error);
        console.warn('[ImageProcessor] ⚠️  CLIP model not available - Image similarity search will be disabled');
        console.warn('[ImageProcessor] To enable image search, ensure CLIP model is downloaded or disable offline mode');
        console.warn(`[ImageProcessor] Expected CLIP model location: ${cacheDir}/Xenova/clip-vit-base-patch32/`);
        this.initializationFailed = true;
        // 오프라인 환경에서는 에러를 던지지 않음 (graceful degradation)
        if (!isOfflineMode) {
          throw error;
        }
      } finally {
        this.clipInitPromise = null;
      }
    })();

    await this.clipInitPromise;
  }

  checkMemoryUsage(): { memoryUsagePercent: number; isOK: boolean } {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memoryUsagePercent = Math.round((usedMem / totalMem) * 100);
    const isOK = memoryUsagePercent < this.memoryThresholdPercent;

    if (!isOK) {
      console.warn(`[ImageProcessor] ⚠️  High memory usage: ${memoryUsagePercent}% (threshold: ${this.memoryThresholdPercent}%)`);
    }

    return { memoryUsagePercent, isOK };
  }

  async processImage(
    imagePath: string,
    filename: string,
    originalName: string
  ): Promise<ImageMetadata> {
    console.log(`[ImageProcessor] Processing image: ${filename}`);

    // 메모리 체크
    const memCheck = this.checkMemoryUsage();
    if (!memCheck.isOK) {
      throw new Error(`Memory usage too high (${memCheck.memoryUsagePercent}%). Aborting image processing.`);
    }

    const metadata: ImageMetadata = {
      filename,
      originalName,
      processedAt: Math.floor(Date.now() / 1000),
    };

    try {
      const ocrResult = await this.performOCR(imagePath);
      metadata.ocrText = ocrResult.text;
      metadata.ocrConfidence = ocrResult.confidence;
    } catch (error) {
      console.error(`[ImageProcessor] OCR failed for ${filename}:`, error);
      // OCR 실패는 치명적이지 않음, 빈 텍스트로 처리
      metadata.ocrText = '';
      metadata.ocrConfidence = 0;
    }

    // CLIP 모델이 사용 가능할 때만 임베딩 생성 시도
    if (!this.initializationFailed) {
      try {
        await this.initialize();
        if (this.clipPipeline) {
          const embedding = await this.generateEmbedding(imagePath);
          metadata.embedding = embedding;
        } else {
          console.warn(`[ImageProcessor] CLIP model not available, skipping embedding for ${filename}`);
        }
      } catch (error) {
        console.error(`[ImageProcessor] Embedding generation failed for ${filename}:`, error);
        // Embedding 실패는 치명적이지 않음
      }
    } else {
      console.log(`[ImageProcessor] Skipping embedding generation (CLIP model unavailable)`);
    }

    console.log(`[ImageProcessor] Finished processing ${filename}`);
    return metadata;
  }

  private async performOCR(imagePath: string): Promise<{ text: string; confidence: number }> {
    // Worker Pool 사용 (메모리 효율적, 재사용)
    const pool = getTesseractPool();
    
    try {
      const result = await pool.performOCR(imagePath);
      return result;
    } catch (error) {
      // Worker Pool 에러 처리
      const err = error instanceof Error ? error : new Error(String(error));
      console.error(`[ImageProcessor] OCR error: ${err.message}`);
      throw err;
    }
  }

  private async generateEmbedding(imagePath: string): Promise<number[]> {
    if (!this.clipPipeline) {
      throw new Error('CLIP model not initialized');
    }

    const result = await this.clipPipeline(imagePath, {
      pooling: 'mean',
      normalize: true,
    });

    const embedding = Array.from(result.data) as number[];
    return embedding;
  }

  async processMultipleImages(
    imagePaths: string[],
    filenames: string[],
    originalNames: string[]
  ): Promise<ImageMetadata[]> {
    const results: ImageMetadata[] = [];

    for (let i = 0; i < imagePaths.length; i++) {
      try {
        const metadata = await this.processImage(imagePaths[i], filenames[i], originalNames[i]);
        results.push(metadata);
      } catch (error) {
        console.error(`[ImageProcessor] Failed to process ${filenames[i]}:`, error);
        results.push({
          filename: filenames[i],
          originalName: originalNames[i],
          processedAt: Math.floor(Date.now() / 1000),
        });
      }
    }

    return results;
  }

  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async findSimilarImages(
    queryEmbedding: number[],
    allEmbeddings: Array<{ errorId: number; embedding: number[] }>,
    topK: number = 5
  ): Promise<Array<{ errorId: number; similarity: number }>> {
    const similarities = allEmbeddings.map(({ errorId, embedding }) => ({
      errorId,
      similarity: this.cosineSimilarity(queryEmbedding, embedding),
    }));

    similarities.sort((a, b) => b.similarity - a.similarity);

    return similarities.slice(0, topK);
  }

  /**
   * Health check: Perform a lightweight warmup inference to verify CLIP model is ready
   * Triggers initialization if not already done
   * @returns Object with availability status and response time
   */
  async healthCheck(): Promise<{ available: boolean; responseTimeMs: number; error?: string }> {
    const startTime = Date.now();
    
    try {
      // Trigger initialization if not done yet
      if (!this.isInitialized && !this.initializationFailed) {
        try {
          await this.initialize();
        } catch (initError) {
          // Initialization failed during health check
          const responseTimeMs = Date.now() - startTime;
          return {
            available: false,
            responseTimeMs,
            error: `Initialization failed: ${initError instanceof Error ? initError.message : 'Unknown error'}`
          };
        }
      }

      // Check if initialization failed previously
      if (this.initializationFailed) {
        return {
          available: false,
          responseTimeMs: Date.now() - startTime,
          error: 'CLIP model initialization failed (offline mode or model not found)'
        };
      }

      // Check if still not initialized (shouldn't happen, but defensive check)
      if (!this.isInitialized || !this.clipPipeline) {
        return {
          available: false,
          responseTimeMs: Date.now() - startTime,
          error: 'CLIP model not ready'
        };
      }

      // Perform a lightweight dummy inference to verify model is responsive
      // Create a minimal 1x1 white pixel image using RawImage
      const dummyImage = new RawImage(
        new Uint8ClampedArray([255, 255, 255]), // RGB white pixel
        1, // width
        1, // height
        3  // channels (RGB)
      );
      
      await this.clipPipeline(dummyImage);

      const responseTimeMs = Date.now() - startTime;
      return {
        available: true,
        responseTimeMs
      };
    } catch (error) {
      const responseTimeMs = Date.now() - startTime;
      console.error('[ImageProcessor] Health check failed:', error);
      return {
        available: false,
        responseTimeMs,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

export const imageProcessor = new ImageProcessor();
