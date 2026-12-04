import path from 'path';
import fs from 'fs';
import * as os from 'os';
import type { IStorage } from './storage.js';
import { imageProcessor } from './imageProcessor.js';
import type { ImageMetadata } from '../shared/schema.js';

interface BatchOCRStats {
  totalProcessed: number;
  successCount: number;
  failureCount: number;
  fatalErrorCount: number;
  retriableErrorCount: number;
  memoryAbortCount: number;
  startTime: number;
  endTime?: number;
  isProcessing?: boolean;
  intervalMinutes?: number;
  nextRunTime?: number | null;
  lastMemoryUsagePercent?: number;
}

enum ErrorType {
  FATAL = 'fatal',
  RETRIABLE = 'retriable',
  MEMORY = 'memory',
}

export class OCRScheduler {
  private storage: IStorage;
  private intervalId: NodeJS.Timeout | null = null;
  private isProcessing: boolean = false;
  private intervalMinutes: number = 20;
  private maxFilesPerBatch: number = 5;
  private maxImagesPerBatch: number = 20; // 배치당 최대 이미지 개수
  private maxBatchSizeMB: number = 100; // 배치당 최대 크기 (MB)
  private memoryThresholdPercent: number = 80; // 메모리 사용률 임계값
  private nextRunTime: number | null = null;
  private stats: BatchOCRStats = {
    totalProcessed: 0,
    successCount: 0,
    failureCount: 0,
    fatalErrorCount: 0,
    retriableErrorCount: 0,
    memoryAbortCount: 0,
    startTime: Date.now(),
  };

  constructor(storage: IStorage, intervalMinutes: number = 20) {
    this.storage = storage;
    this.intervalMinutes = intervalMinutes;
  }

  // 다음 새벽 2시까지의 밀리초 계산
  private getMillisecondsUntilNextRun(): number {
    const now = new Date();
    const next = new Date();
    next.setHours(2, 0, 0, 0); // 새벽 2시로 설정
    
    // 이미 새벽 2시가 지났으면 다음날 새벽 2시로
    if (next.getTime() <= now.getTime()) {
      next.setDate(next.getDate() + 1);
    }
    
    return next.getTime() - now.getTime();
  }

  start(): void {
    if (this.intervalId) {
      console.log('[OCR Scheduler] Already running');
      return;
    }

    const msUntilNextRun = this.getMillisecondsUntilNextRun();
    const nextRun = new Date(Date.now() + msUntilNextRun);
    
    console.log(`[OCR Scheduler] Scheduled for daily execution at 02:00 AM`);
    console.log(`[OCR Scheduler] Next run: ${nextRun.toLocaleString('ko-KR')}`);

    this.nextRunTime = Date.now() + msUntilNextRun;

    // 다음 새벽 2시에 실행되도록 예약
    const scheduleNextRun = () => {
      this.intervalId = setTimeout(async () => {
        await this.runBatchOCR();
        // 실행 후 다음날 새벽 2시로 다시 예약
        scheduleNextRun();
      }, this.getMillisecondsUntilNextRun());
    };

    scheduleNextRun();
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('[OCR Scheduler] Stopped');
    }
  }

  setInterval(minutes: number): void {
    if (minutes < 1 || minutes > 60) {
      throw new Error('Interval must be between 1 and 60 minutes');
    }

    this.intervalMinutes = minutes;
    
    if (this.intervalId) {
      console.log(`[OCR Scheduler] Changing interval to ${minutes} minutes`);
      this.stop();
      this.start();
    }
  }

  getInterval(): number {
    return this.intervalMinutes;
  }

  getStats(): BatchOCRStats {
    const memCheck = this.checkMemoryUsage();
    return { 
      ...this.stats,
      isProcessing: this.isProcessing,
      intervalMinutes: this.intervalMinutes,
      nextRunTime: this.nextRunTime,
      lastMemoryUsagePercent: memCheck.memoryUsagePercent,
    };
  }

  private checkMemoryUsage(): { memoryUsagePercent: number; isOK: boolean } {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memoryUsagePercent = Math.round((usedMem / totalMem) * 100);
    const isOK = memoryUsagePercent < this.memoryThresholdPercent;

    return { memoryUsagePercent, isOK };
  }

  private classifyError(error: Error): ErrorType {
    const errorMessage = error.message.toLowerCase();
    
    // 메모리 관련 에러
    if (
      errorMessage.includes('memory') ||
      errorMessage.includes('out of memory') ||
      errorMessage.includes('cannot allocate') ||
      errorMessage.includes('memory usage too high')
    ) {
      return ErrorType.MEMORY;
    }

    // 치명적인 에러 (재시도해도 소용없음)
    if (
      errorMessage.includes('file not found') ||
      errorMessage.includes('enoent') ||
      errorMessage.includes('invalid') ||
      errorMessage.includes('unsupported')
    ) {
      return ErrorType.FATAL;
    }

    // 재시도 가능한 에러 (일시적인 문제)
    return ErrorType.RETRIABLE;
  }

  async runManual(): Promise<{ success: boolean; message: string; stats?: any }> {
    if (this.isProcessing) {
      return {
        success: false,
        message: 'Previous batch is still processing',
      };
    }

    try {
      await this.runBatchOCR();
      return {
        success: true,
        message: 'Manual OCR batch completed successfully',
        stats: this.getStats(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        message: `Manual OCR batch failed: ${errorMessage}`,
      };
    }
  }

  private async runBatchOCR(): Promise<void> {
    if (this.isProcessing) {
      console.log('[OCR Scheduler] Previous batch still processing, skipping this run');
      return;
    }

    // 메모리 체크
    const memCheck = this.checkMemoryUsage();
    if (!memCheck.isOK) {
      console.warn(`[OCR Scheduler] ⚠️  Memory usage too high (${memCheck.memoryUsagePercent}%), skipping this run`);
      this.stats.memoryAbortCount++;
      return;
    }

    this.isProcessing = true;
    this.stats.startTime = Date.now();
    delete this.stats.endTime;

    try {
      console.log('[OCR Scheduler] Starting batch OCR processing...');
      console.log(`[OCR Scheduler] Memory usage: ${memCheck.memoryUsagePercent}%`);

      const unprocessedErrors = await this.findUnprocessedErrors();
      
      if (unprocessedErrors.length === 0) {
        console.log('[OCR Scheduler] No unprocessed images found');
        this.stats.endTime = Date.now();
        return;
      }

      console.log(`[OCR Scheduler] Found ${unprocessedErrors.length} errors with unprocessed images`);

      // 동적 배치 크기 계산 (이미지 개수/크기 기반)
      const batchErrors = this.selectBatchErrors(unprocessedErrors);
      if (batchErrors.length < unprocessedErrors.length) {
        console.log(`[OCR Scheduler] Limited batch to ${batchErrors.length} errors (${unprocessedErrors.length - batchErrors.length} remaining for next run)`);
      }

      let processedCount = 0;
      let failedCount = 0;

      for (const errorRecord of batchErrors) {
        // 배치 중간에 메모리 체크
        const midBatchMemCheck = this.checkMemoryUsage();
        if (!midBatchMemCheck.isOK) {
          console.warn(`[OCR Scheduler] ⚠️  Memory usage too high during batch (${midBatchMemCheck.memoryUsagePercent}%), stopping batch early`);
          this.stats.memoryAbortCount++;
          break;
        }

        try {
          await this.processErrorImages(errorRecord);
          processedCount++;
          this.stats.successCount++;
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          const errorType = this.classifyError(error);

          console.error(`[OCR Scheduler] Failed to process error ${errorRecord.id} (${errorType}):`, error.message);
          failedCount++;
          this.stats.failureCount++;

          if (errorType === ErrorType.FATAL) {
            this.stats.fatalErrorCount++;
          } else if (errorType === ErrorType.RETRIABLE) {
            this.stats.retriableErrorCount++;
          } else if (errorType === ErrorType.MEMORY) {
            this.stats.memoryAbortCount++;
            console.warn(`[OCR Scheduler] Memory error detected, stopping batch`);
            break; // 메모리 에러 발생 시 배치 중단
          }
        }
      }

      this.stats.endTime = Date.now();
      const batchDuration = ((this.stats.endTime - this.stats.startTime) / 1000).toFixed(2);
      console.log(`[OCR Scheduler] Batch completed: ${processedCount} succeeded, ${failedCount} failed (${batchDuration}s)`);

      this.stats.totalProcessed += processedCount + failedCount;

    } catch (error) {
      console.error('[OCR Scheduler] Batch processing error:', error);
      this.stats.endTime = Date.now();
    } finally {
      this.isProcessing = false;
    }
  }

  private selectBatchErrors(errors: any[]): any[] {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    let selectedErrors: any[] = [];
    let totalImages = 0;
    let totalSizeMB = 0;

    for (const error of errors) {
      // 이 오류의 이미지 개수와 크기 계산
      let imageCount = 0;
      let errorSizeMB = 0;

      // attachments 계산
      if (error.attachments) {
        try {
          const attachments: string[] = JSON.parse(error.attachments);
          imageCount += attachments.length;

          for (const attachment of attachments) {
            const filename = attachment.replace('/uploads/', '');
            const imagePath = path.join(uploadsDir, filename);
            if (fs.existsSync(imagePath)) {
              const stats = fs.statSync(imagePath);
              errorSizeMB += stats.size / (1024 * 1024);
            }
          }
        } catch (e) {
          // 파싱 에러 무시
        }
      }

      // processingImages 계산
      if (error.processingImages) {
        try {
          const processingImages: string[] = JSON.parse(error.processingImages);
          imageCount += processingImages.length;

          for (const processingImage of processingImages) {
            const filename = processingImage.replace('/uploads/', '');
            const imagePath = path.join(uploadsDir, filename);
            if (fs.existsSync(imagePath)) {
              const stats = fs.statSync(imagePath);
              errorSizeMB += stats.size / (1024 * 1024);
            }
          }
        } catch (e) {
          // 파싱 에러 무시
        }
      }

      // 배치 크기 제한 체크
      if (
        selectedErrors.length >= this.maxFilesPerBatch ||
        totalImages + imageCount > this.maxImagesPerBatch ||
        totalSizeMB + errorSizeMB > this.maxBatchSizeMB
      ) {
        break;
      }

      selectedErrors.push(error);
      totalImages += imageCount;
      totalSizeMB += errorSizeMB;
    }

    console.log(`[OCR Scheduler] Selected ${selectedErrors.length} errors (${totalImages} images, ${totalSizeMB.toFixed(2)} MB)`);
    return selectedErrors;
  }

  private async findUnprocessedErrors(): Promise<any[]> {
    try {
      const allErrors = await this.storage.getErrors({
        limit: 10000,
        offset: 0,
      });

      const unprocessedErrors = allErrors.errors.filter((error: any) => {
        let hasUnprocessedAttachments = false;
        let hasUnprocessedProcessingImages = false;

        // attachments 확인
        if (error.attachments) {
          try {
            const attachments = JSON.parse(error.attachments);
            if (Array.isArray(attachments) && attachments.length > 0) {
              if (!error.imageMetadata) {
                hasUnprocessedAttachments = true;
              } else {
                const metadata = JSON.parse(error.imageMetadata);
                if (!Array.isArray(metadata) || metadata.length === 0) {
                  hasUnprocessedAttachments = true;
                }
              }
            }
          } catch (err) {
            console.error(`[OCR Scheduler] Error parsing attachments/metadata for error ${error.id}:`, err);
          }
        }

        // processingImages 확인 (오류 처리 시 첨부한 이미지)
        if (error.processingImages) {
          try {
            const processingImages = JSON.parse(error.processingImages);
            if (Array.isArray(processingImages) && processingImages.length > 0) {
              if (!error.processingImageMetadata) {
                hasUnprocessedProcessingImages = true;
              } else {
                const processingMetadata = JSON.parse(error.processingImageMetadata);
                if (!Array.isArray(processingMetadata)) {
                  hasUnprocessedProcessingImages = true;
                } else {
                  // 메타데이터가 있지만 OCR이 처리되지 않은 경우 확인
                  const hasUnprocessedOCR = processingMetadata.some((meta: any) => 
                    !meta.ocrText && meta.ocrText !== '' // undefined이거나 null인 경우
                  );
                  if (hasUnprocessedOCR) {
                    hasUnprocessedProcessingImages = true;
                  }
                }
              }
            }
          } catch (err) {
            console.error(`[OCR Scheduler] Error parsing processingImages/metadata for error ${error.id}:`, err);
          }
        }

        return hasUnprocessedAttachments || hasUnprocessedProcessingImages;
      });

      return unprocessedErrors;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('[OCR Scheduler] Error finding unprocessed errors:', errorMessage);
      return [];
    }
  }

  private async processErrorImages(error: any): Promise<void> {
    try {
      const uploadsDir = path.join(process.cwd(), 'uploads');
      const updates: any = {};
      
      // 1. attachments 처리
      if (error.attachments && (!error.imageMetadata || JSON.parse(error.imageMetadata).length === 0)) {
        const attachments: string[] = JSON.parse(error.attachments);
        const originalNames: string[] = error.originalNames 
          ? JSON.parse(error.originalNames)
          : attachments.map((_, idx) => `image_${idx}`);

        if (attachments.length > 0) {
          console.log(`[OCR Scheduler] Processing ${attachments.length} attachments for error ${error.id}`);
          const imageMetadataList: ImageMetadata[] = [];

          for (let i = 0; i < attachments.length; i++) {
            const attachment = attachments[i];
            const filename = attachment.replace('/uploads/', '');
            const imagePath = path.join(uploadsDir, filename);
            const originalName = originalNames[i] || filename;

            if (!fs.existsSync(imagePath)) {
              console.warn(`[OCR Scheduler] Image file not found: ${imagePath}`);
              imageMetadataList.push({
                filename,
                originalName,
                ocrText: '',
                ocrConfidence: 0,
                processedAt: Math.floor(Date.now() / 1000),
              });
              continue;
            }

            try {
              const metadata = await imageProcessor.processImage(imagePath, filename, originalName);
              imageMetadataList.push(metadata);
            } catch (err) {
              console.error(`[OCR Scheduler] Failed to process attachment ${filename}:`, err);
              imageMetadataList.push({
                filename,
                originalName,
                ocrText: '',
                ocrConfidence: 0,
                processedAt: Math.floor(Date.now() / 1000),
              });
            }
          }

          if (imageMetadataList.length > 0) {
            updates.imageMetadata = JSON.stringify(imageMetadataList);
            console.log(`[OCR Scheduler] Processed ${imageMetadataList.length} attachments for error ${error.id}`);
          }
        }
      }

      // 2. processingImages 처리 (오류 처리 시 첨부한 이미지)
      if (error.processingImages) {
        const processingImages: string[] = JSON.parse(error.processingImages);
        const processingImageNames: string[] = error.processingImageNames 
          ? JSON.parse(error.processingImageNames)
          : processingImages.map((_, idx) => `processing_image_${idx}`);

        // 기존 메타데이터 확인
        let existingMetadata: ImageMetadata[] = [];
        if (error.processingImageMetadata) {
          try {
            existingMetadata = JSON.parse(error.processingImageMetadata);
          } catch (e) {
            existingMetadata = [];
          }
        }

        // OCR이 처리되지 않은 이미지만 필터링
        const needsProcessing = existingMetadata.some((meta: any) => 
          !meta.ocrText && meta.ocrText !== ''
        ) || existingMetadata.length === 0;

        if (processingImages.length > 0 && needsProcessing) {
          console.log(`[OCR Scheduler] Processing ${processingImages.length} processing images for error ${error.id}`);
          const processingMetadataList: ImageMetadata[] = [];

          for (let i = 0; i < processingImages.length; i++) {
            const processingImage = processingImages[i];
            const filename = processingImage.replace('/uploads/', '');
            const imagePath = path.join(uploadsDir, filename);
            const originalName = processingImageNames[i] || filename;

            // 이미 처리된 이미지는 기존 메타데이터 사용
            const existingMeta = existingMetadata.find((m: ImageMetadata) => m.filename === filename);
            if (existingMeta && existingMeta.ocrText !== undefined) {
              processingMetadataList.push(existingMeta);
              continue;
            }

            if (!fs.existsSync(imagePath)) {
              console.warn(`[OCR Scheduler] Processing image file not found: ${imagePath}`);
              processingMetadataList.push({
                filename,
                originalName,
                ocrText: '',
                ocrConfidence: 0,
                processedAt: Math.floor(Date.now() / 1000),
              });
              continue;
            }

            try {
              const metadata = await imageProcessor.processImage(imagePath, filename, originalName);
              processingMetadataList.push(metadata);
            } catch (err) {
              console.error(`[OCR Scheduler] Failed to process processing image ${filename}:`, err);
              processingMetadataList.push({
                filename,
                originalName,
                ocrText: '',
                ocrConfidence: 0,
                processedAt: Math.floor(Date.now() / 1000),
              });
            }
          }

          if (processingMetadataList.length > 0) {
            updates.processingImageMetadata = JSON.stringify(processingMetadataList);
            console.log(`[OCR Scheduler] Processed ${processingMetadataList.length} processing images for error ${error.id}`);
          }
        }
      }

      // DB 업데이트
      if (Object.keys(updates).length > 0) {
        await this.storage.updateError(error.id, updates);
        console.log(`[OCR Scheduler] Successfully updated error ${error.id} with processed images`);
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error(`[OCR Scheduler] Error processing images for error ${error.id}:`, errorMessage);
      throw err;
    }
  }
}

// 싱글톤 인스턴스
let schedulerInstance: OCRScheduler | null = null;

/**
 * OCR 스케줄러 초기화 및 시작
 */
export function initializeOCRScheduler(storage: IStorage, intervalMinutes: number = 10): OCRScheduler {
  if (schedulerInstance) {
    console.warn('[OCR Scheduler] Already initialized');
    return schedulerInstance;
  }

  schedulerInstance = new OCRScheduler(storage, intervalMinutes);
  schedulerInstance.start();

  return schedulerInstance;
}

/**
 * OCR 스케줄러 인스턴스 가져오기
 */
export function getOCRScheduler(): OCRScheduler | null {
  return schedulerInstance;
}

/**
 * OCR 스케줄러 정지
 */
export function stopOCRScheduler(): void {
  if (schedulerInstance) {
    schedulerInstance.stop();
    schedulerInstance = null;
  }
}
