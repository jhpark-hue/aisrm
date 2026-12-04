import { createWorker, Worker } from 'tesseract.js';
import fs from 'fs';
import path from 'path';

interface OCRTask {
  imagePath: string;
  resolve: (result: { text: string; confidence: number }) => void;
  reject: (error: Error) => void;
  timeoutId?: NodeJS.Timeout;
}

export class TesseractPool {
  private workers: Worker[] = [];
  private availableWorkers: Worker[] = [];
  private queue: OCRTask[] = [];
  private poolSize: number;
  private isInitialized: boolean = false;
  private isShuttingDown: boolean = false;
  private ocrTimeout: number = 60000; // 60초 타임아웃
  private maxQueueSize: number = 100; // 최대 큐 크기

  constructor(poolSize: number = 2) {
    this.poolSize = poolSize;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    console.log(`[TesseractPool] Initializing pool with ${this.poolSize} workers...`);

    for (let i = 0; i < this.poolSize; i++) {
      try {
        const worker = await this.createWorker();
        this.workers.push(worker);
        this.availableWorkers.push(worker);
        console.log(`[TesseractPool] Worker ${i + 1}/${this.poolSize} initialized`);
      } catch (error) {
        console.error(`[TesseractPool] Failed to initialize worker ${i + 1}:`, error);
        throw error;
      }
    }

    this.isInitialized = true;
    console.log(`[TesseractPool] ✓ Pool initialized successfully with ${this.workers.length} workers`);
  }

  private async createWorker(): Promise<Worker> {
    // Docker와 Replit 배포 모두에서 실제 존재하는 로컬 언어 파일을 사용한다.
    try {
      const dockerLangPath = '/app/tessdata';
      const langPath = process.env.TESSDATA_PREFIX
        || (fs.existsSync(dockerLangPath) ? dockerLangPath : process.cwd());
      const cachePath = process.env.TESSERACT_CACHE_PATH
        || path.join(process.cwd(), '.cache', 'tessdata');

      fs.mkdirSync(cachePath, { recursive: true });

      console.log(`[TesseractPool] Using langPath: ${langPath}, cachePath: ${cachePath}`);

      const worker = await createWorker('kor+eng', 1, {
        logger: (m) => {
          // 진행률 로그는 너무 많아서 생략
          if (m.status === 'recognizing text' && m.progress === 1) {
            console.log(`[TesseractPool] OCR completed`);
          }
        },
        // ✅ 로컬 언어 파일 사용 (CDN 다운로드 방지)
        langPath: langPath,
        cachePath: cachePath,
      });
      return worker;
    } catch (error) {
      console.error(`[TesseractPool] Failed to create worker:`, error);
      throw new Error(`Tesseract worker creation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async performOCR(imagePath: string): Promise<{ text: string; confidence: number }> {
    if (!this.isInitialized) {
      throw new Error('TesseractPool not initialized. Call initialize() first.');
    }

    if (this.isShuttingDown) {
      throw new Error('TesseractPool is shutting down');
    }

    // 큐 크기 제한
    if (this.queue.length >= this.maxQueueSize) {
      throw new Error(`OCR queue is full (${this.maxQueueSize} tasks). Please try again later.`);
    }

    return new Promise((resolve, reject) => {
      const task: OCRTask = { imagePath, resolve, reject };
      this.queue.push(task);
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    // 사용 가능한 worker가 없거나 큐가 비었으면 종료
    if (this.availableWorkers.length === 0 || this.queue.length === 0) {
      return;
    }

    const worker = this.availableWorkers.pop()!;
    const task = this.queue.shift()!;

    let isTimedOut = false;
    let workerNeedsRestart = false;
    let workerRecycled = false; // 중복 재활용 방지 플래그

    // 타임아웃 설정
    const timeoutId = setTimeout(() => {
      isTimedOut = true;
      workerNeedsRestart = true;
      workerRecycled = true; // 타임아웃에서 이미 재활용 시작
      task.reject(new Error(`OCR timeout (${this.ocrTimeout}ms) for ${task.imagePath}`));
      
      // 타임아웃 발생 시 즉시 worker 재활용 (stuck worker 종료 및 새 worker 생성)
      console.warn(`[TesseractPool] Timeout - immediately recycling stuck worker`);
      void this.recycleWorker(worker);
    }, this.ocrTimeout);

    task.timeoutId = timeoutId;

    try {
      const {
        data: { text, confidence },
      } = await worker.recognize(task.imagePath);

      // 타임아웃이 이미 발생했으면 결과를 무시
      if (isTimedOut) {
        console.warn(`[TesseractPool] OCR completed but already timed out, ignoring result`);
        return;
      }

      clearTimeout(timeoutId);
      task.resolve({
        text: text.trim(),
        confidence: Math.round(confidence * 100) / 100,
      });
    } catch (error) {
      // 타임아웃이 이미 발생했으면 에러 처리 스킵
      if (isTimedOut) {
        console.warn(`[TesseractPool] Worker error after timeout, skipping error handling`);
        return;
      }

      clearTimeout(timeoutId);
      const err = error instanceof Error ? error : new Error(String(error));
      task.reject(err);

      // Worker 에러 발생 시 재시작 필요
      console.warn(`[TesseractPool] Worker error, will restart worker:`, err.message);
      workerNeedsRestart = true;
    } finally {
      // Worker 재시작이 필요한 경우 (타임아웃 또는 에러)
      if (workerNeedsRestart && !workerRecycled) {
        // 타임아웃에서 이미 재활용하지 않았을 때만 재활용
        console.log(`[TesseractPool] Recycling failed worker...`);
        await this.recycleWorker(worker);
      } else if (!workerNeedsRestart) {
        // 정상 처리된 경우에만 worker를 pool에 반환
        this.availableWorkers.push(worker);
      }
      // workerRecycled === true인 경우: 타임아웃에서 이미 재활용 시작했으므로 아무것도 하지 않음

      // 큐에 남은 작업이 있으면 계속 처리
      if (this.queue.length > 0) {
        this.processQueue();
      }
    }
  }

  private async restartWorker(oldWorker: Worker): Promise<void> {
    try {
      // 기존 worker 종료
      await oldWorker.terminate();

      // Worker 목록에서 제거
      const index = this.workers.indexOf(oldWorker);
      if (index > -1) {
        this.workers.splice(index, 1);
      }

      const availableIndex = this.availableWorkers.indexOf(oldWorker);
      if (availableIndex > -1) {
        this.availableWorkers.splice(availableIndex, 1);
      }

      // 새 worker 생성
      const newWorker = await this.createWorker();
      this.workers.push(newWorker);
      this.availableWorkers.push(newWorker);

      console.log(`[TesseractPool] Worker restarted successfully`);
    } catch (error) {
      console.error(`[TesseractPool] Failed to restart worker:`, error);
    }
  }

  private async recycleWorker(worker: Worker): Promise<void> {
    // 실패한 worker는 재시작
    // restartWorker가 새 worker를 availableWorkers에 추가함
    await this.restartWorker(worker);
  }

  async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;
    console.log(`[TesseractPool] Shutting down pool...`);

    // 큐에 남은 작업들 거부
    for (const task of this.queue) {
      if (task.timeoutId) {
        clearTimeout(task.timeoutId);
      }
      task.reject(new Error('TesseractPool is shutting down'));
    }
    this.queue = [];

    // 모든 worker 종료
    await Promise.all(this.workers.map((worker) => worker.terminate()));
    this.workers = [];
    this.availableWorkers = [];
    this.isInitialized = false;
    this.isShuttingDown = false;

    console.log(`[TesseractPool] ✓ Pool shut down successfully`);
  }

  getStats(): {
    poolSize: number;
    availableWorkers: number;
    queueLength: number;
    isInitialized: boolean;
  } {
    return {
      poolSize: this.workers.length,
      availableWorkers: this.availableWorkers.length,
      queueLength: this.queue.length,
      isInitialized: this.isInitialized,
    };
  }
}

// 싱글톤 인스턴스
let poolInstance: TesseractPool | null = null;

export function getTesseractPool(): TesseractPool {
  if (!poolInstance) {
    poolInstance = new TesseractPool(2); // 2개의 worker
  }
  return poolInstance;
}

export async function initializeTesseractPool(): Promise<TesseractPool> {
  const pool = getTesseractPool();
  if (!pool.getStats().isInitialized) {
    await pool.initialize();
  }
  return pool;
}

export async function shutdownTesseractPool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.shutdown();
    poolInstance = null;
  }
}
