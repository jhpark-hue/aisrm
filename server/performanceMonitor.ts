import os from 'os';
import { db } from './db';
import { sql } from 'drizzle-orm';
import { updatePrometheusMetrics } from './prometheusExporter';

export interface PerformanceMetrics {
  // System metrics
  system: {
    cpuUsage: number; // percentage
    memoryUsage: {
      total: number; // MB
      used: number; // MB
      free: number; // MB
      percentage: number;
    };
    uptime: number; // seconds
    loadAverage: number[];
  };

  // Node.js process metrics
  process: {
    heapUsed: number; // MB
    heapTotal: number; // MB
    rss: number; // MB
    external: number; // MB
    pid: number;
    uptime: number; // seconds
  };

  // Database metrics
  database: {
    connectionCount?: number;
    activeQueries?: number;
    cacheHitRate?: number;
    avgQueryTime?: number; // ms
  };

  // Application metrics
  application: {
    errorCount: number;
    pendingErrors: number;
    inProgressErrors: number;
    completedErrors: number;
    avgResponseTime?: number; // ms
  };

  // AI/OCR metrics
  ai: {
    ocrQueueDepth?: number;
    ocrPoolSize?: number;
    ocrAvailableWorkers?: number;
    embeddingQueueDepth?: number;
    clipAvailable: boolean;
    clipResponseTimeMs?: number;
    llmAvailable: boolean;
    llmResponseTimeMs?: number;
  };

  timestamp: number;
}

// Request tracking for response time metrics
const requestTimes: number[] = [];
const MAX_REQUEST_SAMPLES = 1000;

export function trackRequestTime(duration: number): void {
  requestTimes.push(duration);
  if (requestTimes.length > MAX_REQUEST_SAMPLES) {
    requestTimes.shift();
  }
}

// CPU 사용률 측정 (간단한 방법)
let lastCpuUsage = process.cpuUsage();
let lastMeasureTime = Date.now();

function getCpuUsage(): number {
  const currentCpuUsage = process.cpuUsage(lastCpuUsage);
  const currentTime = Date.now();
  const timeDiff = currentTime - lastMeasureTime;

  // CPU 사용률 = (user + system) / elapsed time
  const cpuPercent = (currentCpuUsage.user + currentCpuUsage.system) / (timeDiff * 1000);

  lastCpuUsage = process.cpuUsage();
  lastMeasureTime = currentTime;

  return Math.min(100, cpuPercent * 100);
}

export async function collectMetrics(): Promise<PerformanceMetrics> {
  // System metrics
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;

  const system = {
    cpuUsage: getCpuUsage(),
    memoryUsage: {
      total: Math.round(totalMem / 1024 / 1024),
      used: Math.round(usedMem / 1024 / 1024),
      free: Math.round(freeMem / 1024 / 1024),
      percentage: Math.round((usedMem / totalMem) * 100),
    },
    uptime: os.uptime(),
    loadAverage: os.loadavg(),
  };

  // Process metrics
  const memUsage = process.memoryUsage();
  const processMetrics = {
    heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
    heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
    rss: Math.round(memUsage.rss / 1024 / 1024),
    external: Math.round(memUsage.external / 1024 / 1024),
    pid: process.pid,
    uptime: process.uptime(),
  };

  // Database metrics (simplified)
  let database: PerformanceMetrics['database'] = {};
  try {
    // PostgreSQL의 현재 연결 수 확인
    const [connResult] = await db.execute(sql`
      SELECT count(*) as count FROM pg_stat_activity 
      WHERE datname = current_database()
    `);
    database.connectionCount = parseInt((connResult as any).count || '0');

    // 활성 쿼리 수
    const [activeResult] = await db.execute(sql`
      SELECT count(*) as count FROM pg_stat_activity 
      WHERE datname = current_database() AND state = 'active'
    `);
    database.activeQueries = parseInt((activeResult as any).count || '0');
  } catch (error) {
    console.warn('Failed to collect database metrics:', error);
  }

  // Application metrics
  let application: PerformanceMetrics['application'] = {
    errorCount: 0,
    pendingErrors: 0,
    inProgressErrors: 0,
    completedErrors: 0,
  };

  try {
    const { errors } = await import('@shared/schema');
    const { count, eq } = await import('drizzle-orm');

    // 전체 오류 수
    const [totalResult] = await db.select({ count: count() }).from(errors);
    application.errorCount = totalResult?.count || 0;

    // 상태별 오류 수
    const [pendingResult] = await db.select({ count: count() }).from(errors).where(eq(errors.status, '신청'));
    application.pendingErrors = pendingResult?.count || 0;

    const [inProgressResult] = await db.select({ count: count() }).from(errors).where(eq(errors.status, '처리중'));
    application.inProgressErrors = inProgressResult?.count || 0;

    const [completedResult] = await db.select({ count: count() }).from(errors).where(eq(errors.status, '완료'));
    application.completedErrors = completedResult?.count || 0;

    // 평균 응답 시간
    if (requestTimes.length > 0) {
      const sum = requestTimes.reduce((a, b) => a + b, 0);
      application.avgResponseTime = Math.round(sum / requestTimes.length);
    }
  } catch (error) {
    console.warn('Failed to collect application metrics:', error);
  }

  // AI/OCR metrics with concrete health probes
  const ai: PerformanceMetrics['ai'] = {
    clipAvailable: false,
    llmAvailable: false,
  };

  try {
    // Perform actual CLIP warmup health check
    const { imageProcessor } = await import('./imageProcessor.js');
    const clipHealth = await imageProcessor.healthCheck();
    ai.clipAvailable = clipHealth.available;
    if (clipHealth.responseTimeMs !== undefined) {
      ai.clipResponseTimeMs = clipHealth.responseTimeMs;
    }
  } catch (error) {
    // CLIP not available
    ai.clipAvailable = false;
  }

  try {
    // Perform actual LLM warmup health check
    const { healthCheck: llmHealthCheck } = await import('./llmService.js');
    const llmHealth = await llmHealthCheck();
    ai.llmAvailable = llmHealth.available;
    if (llmHealth.responseTimeMs !== undefined) {
      ai.llmResponseTimeMs = llmHealth.responseTimeMs;
    }
  } catch (error) {
    // LLM not available
    ai.llmAvailable = false;
  }

  try {
    // Get OCR queue depth from Tesseract pool
    const { getTesseractPool } = await import('./tesseractPool.js');
    const pool = getTesseractPool();
    const stats = pool.getStats();
    ai.ocrQueueDepth = stats.queueLength;
    ai.ocrPoolSize = stats.poolSize;
    ai.ocrAvailableWorkers = stats.availableWorkers;
  } catch (error) {
    // OCR pool not available
    ai.ocrQueueDepth = 0;
  }

  return {
    system,
    process: processMetrics,
    database,
    application,
    ai,
    timestamp: Date.now(),
  };
}

// Performance history tracking
const metricsHistory: PerformanceMetrics[] = [];
const MAX_HISTORY_SIZE = 60; // Keep last 60 samples (5 minutes at 5-second intervals)

export function getMetricsHistory(): PerformanceMetrics[] {
  return metricsHistory;
}

export function addToHistory(metrics: PerformanceMetrics): void {
  metricsHistory.push(metrics);
  if (metricsHistory.length > MAX_HISTORY_SIZE) {
    metricsHistory.shift();
  }
}

// Auto-collect metrics every 5 seconds
let metricsInterval: NodeJS.Timeout | null = null;

export function startMetricsCollection(): void {
  if (metricsInterval) {
    return; // Already running
  }

  console.log('[PerformanceMonitor] Starting metrics collection (5-second intervals)');
  
  // Collect immediately
  collectMetrics().then(addToHistory).catch(console.error);
  
  // Then every 5 seconds
  metricsInterval = setInterval(async () => {
    try {
      const metrics = await collectMetrics();
      addToHistory(metrics);
      
      // Update Prometheus metrics
      updatePrometheusMetrics(metrics);
      
      // Log warnings for critical thresholds
      if (metrics.system.memoryUsage.percentage > 90) {
        console.warn(`[PerformanceMonitor] ⚠️  High memory usage: ${metrics.system.memoryUsage.percentage}%`);
      }
      if (metrics.system.cpuUsage > 90) {
        console.warn(`[PerformanceMonitor] ⚠️  High CPU usage: ${metrics.system.cpuUsage.toFixed(1)}%`);
      }
      if (metrics.database.connectionCount && metrics.database.connectionCount > 27) {
        console.warn(`[PerformanceMonitor] ⚠️  High DB connections: ${metrics.database.connectionCount}/30`);
      }
    } catch (error) {
      console.error('[PerformanceMonitor] Failed to collect metrics:', error);
    }
  }, 5000);
}

export function stopMetricsCollection(): void {
  if (metricsInterval) {
    clearInterval(metricsInterval);
    metricsInterval = null;
    console.log('[PerformanceMonitor] Stopped metrics collection');
  }
}

// Express middleware for request timing
export function performanceMiddleware(req: any, res: any, next: any): void {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    trackRequestTime(duration);
    
    // Log slow requests
    if (duration > 1000) {
      console.warn(`[PerformanceMonitor] Slow request: ${req.method} ${req.path} took ${duration}ms`);
    }
  });
  
  next();
}
