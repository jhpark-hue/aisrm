import fs from 'fs/promises';
import path from 'path';

interface VectorEntry {
  kbId: number;
  chunkIndex: number;
  text: string;
  embedding: number[];
}

interface VectorStore {
  vectors: VectorEntry[];
  lastUpdated: string;
}

const VECTOR_STORE_PATH = path.join(process.cwd(), 'data', 'vector_store.json');

export class LocalVectorStore {
  private vectors: VectorEntry[] = [];
  private loaded = false;

  async ensureDataDir() {
    const dir = path.dirname(VECTOR_STORE_PATH);
    try {
      await fs.mkdir(dir, { recursive: true });
      console.log(`✓ Data directory ensured: ${dir}`);
    } catch (error: any) {
      // EEXIST is fine - directory already exists
      if (error.code !== 'EEXIST') {
        console.error(`Failed to create data directory: ${dir}`, error);
        throw error;
      }
    }
  }

  async load() {
    if (this.loaded) return;

    try {
      await this.ensureDataDir();
      const data = await fs.readFile(VECTOR_STORE_PATH, 'utf-8');
      const store: VectorStore = JSON.parse(data);
      this.vectors = store.vectors || [];
      this.loaded = true;
      console.log(`✓ Loaded ${this.vectors.length} vectors from local store`);
    } catch (error) {
      // File doesn't exist yet, start with empty store
      this.vectors = [];
      this.loaded = true;
      console.log('✓ Initialized empty local vector store');
    }
  }

  async save() {
    try {
      await this.ensureDataDir();
      const store: VectorStore = {
        vectors: this.vectors,
        lastUpdated: new Date().toISOString(),
      };
      await fs.writeFile(VECTOR_STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
      console.log(`✓ Saved ${this.vectors.length} vectors to local store`);
    } catch (error) {
      console.error(`Failed to save vector store to ${VECTOR_STORE_PATH}:`, error);
      throw error;
    }
  }

  async insert(data: {
    kbId: number;
    chunks: Array<{ text: string; embedding: number[] }>;
  }) {
    await this.load();

    // Remove existing vectors for this kbId
    this.vectors = this.vectors.filter(v => v.kbId !== data.kbId);

    // Add new vectors
    const newVectors = data.chunks.map((chunk, index) => ({
      kbId: data.kbId,
      chunkIndex: index,
      text: chunk.text,
      embedding: chunk.embedding,
    }));

    this.vectors.push(...newVectors);
    await this.save();
    console.log(`✓ Inserted ${newVectors.length} vectors for KB ID ${data.kbId}`);
  }

  async search(queryEmbedding: number[], limit: number = 10) {
    await this.load();

    if (this.vectors.length === 0) {
      return [];
    }

    // Calculate cosine similarity for all vectors
    const results = this.vectors.map(vector => {
      const similarity = this.cosineSimilarity(queryEmbedding, vector.embedding);
      return {
        ...vector,
        score: similarity,
      };
    });

    // Sort by similarity (descending) and take top K
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, limit);
  }

  async deleteByKbId(kbId: number) {
    await this.load();
    const beforeCount = this.vectors.length;
    this.vectors = this.vectors.filter(v => v.kbId !== kbId);
    const deletedCount = beforeCount - this.vectors.length;
    
    if (deletedCount > 0) {
      await this.save();
      console.log(`✓ Deleted ${deletedCount} vectors for KB ID ${kbId}`);
    }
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

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  async getStats() {
    await this.load();
    const uniqueKbs = new Set(this.vectors.map(v => v.kbId));
    return {
      totalVectors: this.vectors.length,
      uniqueDocuments: uniqueKbs.size,
    };
  }
}

export const localVectorStore = new LocalVectorStore();
