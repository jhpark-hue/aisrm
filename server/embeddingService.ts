import { pipeline, env } from '@xenova/transformers';
import { configureTransformersRuntime, runtimePipelineOptions } from './transformersConfig.js';

// One canonical model directory: project-relative locally, /app/models/transformers in Docker.
configureTransformersRuntime();

let embeddingModel: any = null;

export async function initEmbeddingModel() {
  if (embeddingModel) {
    return embeddingModel;
  }

  try {
    console.log('Loading embedding model...');
    embeddingModel = await pipeline(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2',
      runtimePipelineOptions({ quantized: true })
    );
    console.log('✓ Embedding model loaded');
    return embeddingModel;
  } catch (error) {
    console.error('Failed to load embedding model:', error);
    throw error;
  }
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const model = await initEmbeddingModel();

  try {
    const output = await model(text, {
      pooling: 'mean',
      normalize: true,
    });

    return Array.from(output.data);
  } catch (error) {
    console.error('Error generating embedding:', error);
    throw new Error('Failed to generate embedding');
  }
}

export async function generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = [];

  for (const text of texts) {
    const embedding = await generateEmbedding(text);
    embeddings.push(embedding);
  }

  return embeddings;
}
