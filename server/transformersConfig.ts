import { env } from '@xenova/transformers';
import path from 'node:path';

/**
 * Configure Transformers.js once for the process. Runtime downloads are an
 * explicit development-only opt-in; installation belongs to setup.sh.
 */
export function configureTransformersRuntime(): string {
  const modelPath = process.env.HF_HOME || process.env.TRANSFORMERS_CACHE ||
    path.join(process.cwd(), 'models', 'transformers');
  const allowDownloads = process.env.ALLOW_RUNTIME_MODEL_DOWNLOADS === 'true';
  env.cacheDir = modelPath;
  env.localModelPath = modelPath;
  env.allowLocalModels = true;
  env.allowRemoteModels = allowDownloads;
  return modelPath;
}

export function runtimePipelineOptions(options: Record<string, unknown> = {}) {
  return {
    ...options,
    local_files_only: process.env.ALLOW_RUNTIME_MODEL_DOWNLOADS !== 'true',
  };
}