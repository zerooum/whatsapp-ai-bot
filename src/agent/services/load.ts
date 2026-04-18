import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Document } from '@langchain/core/documents';
import vectorStoreService from './vectorstore.js';
import type { Chunk } from '../../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const chunksPath = path.join(__dirname, '..', 'indexer', 'data', 'chunks.json');

export class LoadService {
  chunksPath: string;

  constructor() {
    this.chunksPath = chunksPath;
  }

  readChunks(): Chunk[] {
    const raw = fs.readFileSync(this.chunksPath, 'utf-8');
    return JSON.parse(raw) as Chunk[];
  }

  chunksToDocuments(chunks: Chunk[]): Document[] {
    return chunks
      .filter((chunk) => chunk.content && chunk.metadata)
      .map(
        (chunk) =>
          new Document({
            pageContent: chunk.content,
            metadata: { ...chunk.metadata },
          })
      );
  }

  async processInBatches(
    documents: Document[],
    batchSize: number
  ): Promise<void> {
    const totalBatches = Math.ceil(documents.length / batchSize);
    if (!vectorStoreService.isReady) {
      throw new Error('VectorStoreService is not ready');
    }

    for (let i = 0; i < documents.length; i += batchSize) {
      const batch = documents.slice(i, i + batchSize);
      const currentBatch = Math.floor(i / batchSize) + 1;
      console.log(
        `   📦 Processing batch ${currentBatch}/${totalBatches} (${batch.length} chunks)`
      );
      try {
        await vectorStoreService.addDocuments(batch);
      } catch (error) {
        throw new Error(
          '❌ Error processing batch: ' + (error as Error).message
        );
      }
    }
  }

  async run(batchSize: number): Promise<void> {
    try {
      const chunks = this.readChunks();
      const documents = this.chunksToDocuments(chunks);
      await this.processInBatches(documents, batchSize);
      console.log('✅ Loading completed successfully!');
    } catch (error) {
      console.error('❌ Error during loading:', error);
    }
  }
}

export default LoadService;
