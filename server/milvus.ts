import { MilvusClient, DataType } from '@zilliz/milvus2-sdk-node';
import { localVectorStore } from './localVectorStore.js';

const COLLECTION_NAME = 'knowledge_base_embeddings';
const VECTOR_DIM = 384;

let milvusClient: MilvusClient | null = null;

export async function initMilvusClient() {
  // Return existing client if already connected
  if (milvusClient) {
    return milvusClient;
  }

  // Attempt to initialize Milvus
  const milvusAddress = process.env.MILVUS_ADDRESS || 'localhost:19530';
  const milvusUser = process.env.MILVUS_USER;
  const milvusPassword = process.env.MILVUS_PASSWORD;

  const client = new MilvusClient({
    address: milvusAddress,
    username: milvusUser,
    password: milvusPassword,
  });

  try {
    await client.connectPromise;
    console.log('✓ Connected to Milvus');

    const hasCollection = await client.hasCollection({
      collection_name: COLLECTION_NAME,
    });

    if (!hasCollection.value) {
      milvusClient = client;
      await createCollection();
    } else {
      await client.loadCollectionSync({
        collection_name: COLLECTION_NAME,
      });
      console.log('✓ Loaded existing collection');
      milvusClient = client;
    }

    return milvusClient;
  } catch (error) {
    console.error('Failed to initialize Milvus, using local vector store only:', error);
    milvusClient = null;
    return null;
  }
}

async function createCollection() {
  if (!milvusClient) {
    throw new Error('Milvus client not initialized');
  }

  const schema = [
    {
      name: 'id',
      description: 'Primary key',
      data_type: DataType.Int64,
      is_primary_key: true,
      autoID: true,
    },
    {
      name: 'kb_id',
      description: 'Knowledge base document ID',
      data_type: DataType.Int64,
    },
    {
      name: 'chunk_index',
      description: 'Chunk index in document',
      data_type: DataType.Int64,
    },
    {
      name: 'text',
      description: 'Text content',
      data_type: DataType.VarChar,
      max_length: 8000,
    },
    {
      name: 'embedding',
      description: 'Text embedding vector',
      data_type: DataType.FloatVector,
      dim: VECTOR_DIM,
    },
  ];

  await milvusClient.createCollection({
    collection_name: COLLECTION_NAME,
    fields: schema,
  });
  console.log('✓ Created collection');

  await milvusClient.createIndex({
    collection_name: COLLECTION_NAME,
    field_name: 'embedding',
    index_name: 'embedding_index',
    index_type: 'HNSW',
    metric_type: 'COSINE',
    params: {
      M: 16,
      efConstruction: 256,
    },
  });
  console.log('✓ Created index');

  await milvusClient.loadCollectionSync({
    collection_name: COLLECTION_NAME,
  });
  console.log('✓ Loaded collection');
}

export async function insertEmbeddings(data: {
  kbId: number;
  chunks: Array<{ text: string; embedding: number[] }>;
}) {
  // Always persist to local store first for offline fallback
  await localVectorStore.insert(data);
  
  // Then try to insert to Milvus if available
  try {
    const client = await initMilvusClient();
    
    if (!client) {
      console.log(`✓ Inserted ${data.chunks.length} embeddings for KB ID ${data.kbId} (Local only, Milvus unavailable)`);
      return;
    }

    const fieldsData = data.chunks.map((chunk, index) => ({
      kb_id: data.kbId,
      chunk_index: index,
      text: chunk.text,
      embedding: chunk.embedding,
    }));

    await client.insert({
      collection_name: COLLECTION_NAME,
      fields_data: fieldsData,
    });

    console.log(`✓ Inserted ${fieldsData.length} embeddings for KB ID ${data.kbId} (Milvus + Local)`);
  } catch (error) {
    console.log(`✓ Inserted ${data.chunks.length} embeddings for KB ID ${data.kbId} (Local only, Milvus failed)`);
    milvusClient = null; // Reset client to allow reconnection on next attempt
  }
}

export async function searchSimilar(queryEmbedding: number[], limit: number = 10) {
  try {
    const client = await initMilvusClient();
    
    if (!client) {
      console.log('Milvus unavailable, using local vector store');
      const localResults = await localVectorStore.search(queryEmbedding, limit);
      
      // Format to match Milvus response structure
      return {
        status: { error_code: 'Success', reason: '' },
        results: localResults.map(r => ({
          kb_id: r.kbId,
          chunk_index: r.chunkIndex,
          text: r.text,
          score: r.score,
        })),
      };
    }

    const results = await client.search({
      collection_name: COLLECTION_NAME,
      vector: queryEmbedding,
      limit,
      output_fields: ['kb_id', 'chunk_index', 'text'],
      params: {
        ef: 128,
      },
    });

    return results;
  } catch (error) {
    console.log('Milvus search failed, using local vector store');
    milvusClient = null; // Reset client to allow reconnection on next attempt
    const localResults = await localVectorStore.search(queryEmbedding, limit);
    
    // Format to match Milvus response structure
    return {
      status: { error_code: 'Success', reason: '' },
      results: localResults.map(r => ({
        kb_id: r.kbId,
        chunk_index: r.chunkIndex,
        text: r.text,
        score: r.score,
      })),
    };
  }
}

export async function deleteByKbId(kbId: number) {
  // Always delete from local store
  await localVectorStore.deleteByKbId(kbId);
  
  // Then try to delete from Milvus if available
  try {
    const client = await initMilvusClient();
    
    if (!client) {
      console.log(`✓ Deleted embeddings for KB ID ${kbId} (Local only, Milvus unavailable)`);
      return;
    }

    await client.delete({
      collection_name: COLLECTION_NAME,
      filter: `kb_id == ${kbId}`,
    });

    console.log(`✓ Deleted embeddings for KB ID ${kbId} (Milvus + Local)`);
  } catch (error) {
    console.log(`✓ Deleted embeddings for KB ID ${kbId} (Local only, Milvus failed)`);
    milvusClient = null; // Reset client to allow reconnection on next attempt
  }
}

export function getMilvusClient() {
  return milvusClient;
}

export const MILVUS_ENABLED = process.env.MILVUS_ENABLED === 'true' || false;

export interface SearchResult {
  kbId: number;
  chunkIndex: number;
  text: string;
  score: number;
}

export async function searchKnowledgeBase(query: string, limit: number = 10): Promise<SearchResult[]> {
  try {
    // Import embedding service dynamically to avoid circular dependency
    const { generateEmbedding } = await import('./embeddingService.js');
    
    // Generate embedding for query
    const queryEmbedding = await generateEmbedding(query);
    
    // Search in Milvus
    const results = await searchSimilar(queryEmbedding, limit);
    
    if (!results || !results.results || results.results.length === 0) {
      return [];
    }
    
    // Format results
    return results.results.map((result: any) => ({
      kbId: result.kb_id,
      chunkIndex: result.chunk_index,
      text: result.text,
      score: result.score,
      metadata: {
        kbId: result.kb_id,
        chunkIndex: result.chunk_index,
      }
    }));
  } catch (error) {
    console.error('Knowledge base search error:', error);
    return [];
  }
}
