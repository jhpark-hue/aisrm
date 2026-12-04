import client from 'prom-client';
import { PerformanceMetrics } from './performanceMonitor';

// Create Prometheus Registry
export const register = new client.Registry();

// Default metrics (process, nodejs)
client.collectDefaultMetrics({ register });

// Custom Gauges for System Metrics
const systemCpuGauge = new client.Gauge({
  name: 'aisrm_system_cpu_usage_percent',
  help: 'System CPU usage percentage',
  registers: [register]
});

const systemMemoryTotalGauge = new client.Gauge({
  name: 'aisrm_system_memory_total_mb',
  help: 'Total system memory in MB',
  registers: [register]
});

const systemMemoryUsedGauge = new client.Gauge({
  name: 'aisrm_system_memory_used_mb',
  help: 'Used system memory in MB',
  registers: [register]
});

const systemMemoryFreeGauge = new client.Gauge({
  name: 'aisrm_system_memory_free_mb',
  help: 'Free system memory in MB',
  registers: [register]
});

const systemMemoryPercentGauge = new client.Gauge({
  name: 'aisrm_system_memory_usage_percent',
  help: 'System memory usage percentage',
  registers: [register]
});

const systemUptimeGauge = new client.Gauge({
  name: 'aisrm_system_uptime_seconds',
  help: 'System uptime in seconds',
  registers: [register]
});

const systemLoadAverage1Gauge = new client.Gauge({
  name: 'aisrm_system_load_average_1m',
  help: 'System load average (1 minute)',
  registers: [register]
});

const systemLoadAverage5Gauge = new client.Gauge({
  name: 'aisrm_system_load_average_5m',
  help: 'System load average (5 minutes)',
  registers: [register]
});

const systemLoadAverage15Gauge = new client.Gauge({
  name: 'aisrm_system_load_average_15m',
  help: 'System load average (15 minutes)',
  registers: [register]
});

// Process Metrics
const processHeapUsedGauge = new client.Gauge({
  name: 'aisrm_process_heap_used_mb',
  help: 'Process heap used in MB',
  registers: [register]
});

const processHeapTotalGauge = new client.Gauge({
  name: 'aisrm_process_heap_total_mb',
  help: 'Process heap total in MB',
  registers: [register]
});

const processRssGauge = new client.Gauge({
  name: 'aisrm_process_rss_mb',
  help: 'Process RSS memory in MB',
  registers: [register]
});

const processExternalGauge = new client.Gauge({
  name: 'aisrm_process_external_mb',
  help: 'Process external memory in MB',
  registers: [register]
});

const processUptimeGauge = new client.Gauge({
  name: 'aisrm_process_uptime_seconds',
  help: 'Process uptime in seconds',
  registers: [register]
});

// Database Metrics
const dbConnectionCountGauge = new client.Gauge({
  name: 'aisrm_database_connections_total',
  help: 'Total database connections',
  registers: [register]
});

const dbActiveQueriesGauge = new client.Gauge({
  name: 'aisrm_database_active_queries',
  help: 'Active database queries',
  registers: [register]
});

const dbCacheHitRateGauge = new client.Gauge({
  name: 'aisrm_database_cache_hit_rate',
  help: 'Database cache hit rate',
  registers: [register]
});

const dbAvgQueryTimeGauge = new client.Gauge({
  name: 'aisrm_database_avg_query_time_ms',
  help: 'Average database query time in milliseconds',
  registers: [register]
});

// Application Metrics
const appErrorCountGauge = new client.Gauge({
  name: 'aisrm_app_error_count',
  help: 'Total error count',
  registers: [register]
});

const appPendingErrorsGauge = new client.Gauge({
  name: 'aisrm_app_pending_errors',
  help: 'Pending errors',
  registers: [register]
});

const appInProgressErrorsGauge = new client.Gauge({
  name: 'aisrm_app_in_progress_errors',
  help: 'Errors in progress',
  registers: [register]
});

const appCompletedErrorsGauge = new client.Gauge({
  name: 'aisrm_app_completed_errors',
  help: 'Completed errors',
  registers: [register]
});

const appAvgResponseTimeGauge = new client.Gauge({
  name: 'aisrm_app_avg_response_time_ms',
  help: 'Average application response time in milliseconds',
  registers: [register]
});

// AI/OCR Metrics
const aiOcrQueueDepthGauge = new client.Gauge({
  name: 'aisrm_ai_ocr_queue_depth',
  help: 'OCR queue depth',
  registers: [register]
});

const aiOcrPoolSizeGauge = new client.Gauge({
  name: 'aisrm_ai_ocr_pool_size',
  help: 'OCR pool size',
  registers: [register]
});

const aiOcrAvailableWorkersGauge = new client.Gauge({
  name: 'aisrm_ai_ocr_available_workers',
  help: 'OCR available workers',
  registers: [register]
});

const aiClipAvailableGauge = new client.Gauge({
  name: 'aisrm_ai_clip_available',
  help: 'CLIP model availability (1 = available, 0 = unavailable)',
  registers: [register]
});

const aiClipResponseTimeGauge = new client.Gauge({
  name: 'aisrm_ai_clip_response_time_ms',
  help: 'CLIP model response time in milliseconds',
  registers: [register]
});

const aiLlmAvailableGauge = new client.Gauge({
  name: 'aisrm_ai_llm_available',
  help: 'LLM model availability (1 = available, 0 = unavailable)',
  registers: [register]
});

const aiLlmResponseTimeGauge = new client.Gauge({
  name: 'aisrm_ai_llm_response_time_ms',
  help: 'LLM model response time in milliseconds',
  registers: [register]
});

const aiEmbeddingQueueDepthGauge = new client.Gauge({
  name: 'aisrm_ai_embedding_queue_depth',
  help: 'Embedding queue depth',
  registers: [register]
});

/**
 * Update Prometheus metrics from PerformanceMetrics
 */
export function updatePrometheusMetrics(metrics: PerformanceMetrics): void {
  // System metrics
  systemCpuGauge.set(metrics.system.cpuUsage);
  systemMemoryTotalGauge.set(metrics.system.memoryUsage.total);
  systemMemoryUsedGauge.set(metrics.system.memoryUsage.used);
  systemMemoryFreeGauge.set(metrics.system.memoryUsage.free);
  systemMemoryPercentGauge.set(metrics.system.memoryUsage.percentage);
  systemUptimeGauge.set(metrics.system.uptime);
  systemLoadAverage1Gauge.set(metrics.system.loadAverage[0] || 0);
  systemLoadAverage5Gauge.set(metrics.system.loadAverage[1] || 0);
  systemLoadAverage15Gauge.set(metrics.system.loadAverage[2] || 0);

  // Process metrics
  processHeapUsedGauge.set(metrics.process.heapUsed);
  processHeapTotalGauge.set(metrics.process.heapTotal);
  processRssGauge.set(metrics.process.rss);
  processExternalGauge.set(metrics.process.external);
  processUptimeGauge.set(metrics.process.uptime);

  // Database metrics
  if (metrics.database.connectionCount !== undefined) {
    dbConnectionCountGauge.set(metrics.database.connectionCount);
  }
  if (metrics.database.activeQueries !== undefined) {
    dbActiveQueriesGauge.set(metrics.database.activeQueries);
  }
  if (metrics.database.cacheHitRate !== undefined) {
    dbCacheHitRateGauge.set(metrics.database.cacheHitRate);
  }
  if (metrics.database.avgQueryTime !== undefined) {
    dbAvgQueryTimeGauge.set(metrics.database.avgQueryTime);
  }

  // Application metrics
  appErrorCountGauge.set(metrics.application.errorCount);
  appPendingErrorsGauge.set(metrics.application.pendingErrors);
  appInProgressErrorsGauge.set(metrics.application.inProgressErrors);
  appCompletedErrorsGauge.set(metrics.application.completedErrors);
  if (metrics.application.avgResponseTime !== undefined) {
    appAvgResponseTimeGauge.set(metrics.application.avgResponseTime);
  }

  // AI/OCR metrics
  if (metrics.ai.ocrQueueDepth !== undefined) {
    aiOcrQueueDepthGauge.set(metrics.ai.ocrQueueDepth);
  }
  if (metrics.ai.ocrPoolSize !== undefined) {
    aiOcrPoolSizeGauge.set(metrics.ai.ocrPoolSize);
  }
  if (metrics.ai.ocrAvailableWorkers !== undefined) {
    aiOcrAvailableWorkersGauge.set(metrics.ai.ocrAvailableWorkers);
  }
  if (metrics.ai.embeddingQueueDepth !== undefined) {
    aiEmbeddingQueueDepthGauge.set(metrics.ai.embeddingQueueDepth);
  }

  // CLIP metrics
  aiClipAvailableGauge.set(metrics.ai.clipAvailable ? 1 : 0);
  if (metrics.ai.clipResponseTimeMs !== undefined) {
    aiClipResponseTimeGauge.set(metrics.ai.clipResponseTimeMs);
  }

  // LLM metrics
  aiLlmAvailableGauge.set(metrics.ai.llmAvailable ? 1 : 0);
  if (metrics.ai.llmResponseTimeMs !== undefined) {
    aiLlmResponseTimeGauge.set(metrics.ai.llmResponseTimeMs);
  }
}
