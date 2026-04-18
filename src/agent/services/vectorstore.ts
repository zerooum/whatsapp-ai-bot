import dotenv from 'dotenv';
dotenv.config();
import { Chroma } from '@langchain/community/vectorstores/chroma';
import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai';
import { ChromaClient } from 'chromadb';
import { ragPrompt } from '../prompts/rag.prompt.js';
import { ChromaTranslator } from '@langchain/community/structured_query/chroma';
import { withRunConfig } from '../observability/langsmith.js';
import { SelfQueryRetriever } from 'langchain/retrievers/self_query';

import type { Document } from '@langchain/core/documents';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { Embeddings } from '@langchain/core/embeddings';

class VectorStoreService {
  llm: BaseChatModel | null;
  vectorStore: Chroma | null;
  host: string;
  port: number;
  url: string;
  embeddings: Embeddings | null;
  isReady: boolean;
  embeddingModel: string;
  collectionName: string;
  chromaClient: ChromaClient | null;

  constructor(
    collectionName = 'whatsapp-conversations',
    embeddingModel = 'text-embedding-3-small'
  ) {
    this.llm = null;
    this.vectorStore = null;
    this.host = process.env.CHROMA_HOST ?? 'localhost';
    this.port = parseInt(process.env.CHROMA_PORT ?? '8000') || 8000;
    this.url = process.env.CHROMA_URL ?? `http://${this.host}:${this.port}`;
    this.embeddings = null;
    this.isReady = false;
    this.embeddingModel = embeddingModel;
    this.collectionName =
      collectionName + '-' + embeddingModel.replace(/\//g, '-');
    this.chromaClient = null;
  }

  async initialize(): Promise<void> {
    try {
      const baseLLM = new ChatOpenAI({
        model: 'gpt-3.5-turbo',
        temperature: 0.2,
        openAIApiKey: process.env.OPENAI_API_KEY,
      });
      this.llm = withRunConfig(
        baseLLM,
        'Service VectorStore LLM',
        { component: 'services/vectorstore', model: 'gpt-3.5-turbo' },
        ['rag', 'service']
      ) as BaseChatModel;

      this.chromaClient = await this.ensureChromaConnection();
      console.log(`✅ Connected to Chroma at ${this.url} (heartbeat ok)`);
      this.isReady = true;
    } catch (error) {
      console.error('❌ Error initializing vector store:', error);
    }
  }

  async ensureChromaConnection(): Promise<ChromaClient> {
    const client = new ChromaClient({ path: this.url });
    const hb = await client.heartbeat();
    if (!hb) throw new Error('Chroma heartbeat failed.');
    return client;
  }

  async ensureEmbeddings(): Promise<Embeddings> {
    if (this.embeddings) return this.embeddings;

    this.embeddings = new OpenAIEmbeddings({
      model: this.embeddingModel,
      openAIApiKey: process.env.OPENAI_API_KEY,
    });

    return this.embeddings;
  }

  ensureVectorStore(): Chroma {
    if (this.vectorStore) return this.vectorStore;

    this.vectorStore = new Chroma(this.embeddings as Embeddings, {
      collectionName: this.collectionName,
      url: this.url,
    });

    return this.vectorStore;
  }

  async searchConversations(query: string, quantity = 15): Promise<Document[]> {
    if (!this.isReady) return [];

    const embeddings = await this.ensureEmbeddings();
    const vectorStore = this.ensureVectorStore();

    if (!embeddings || !vectorStore) {
      console.log(
        `❌ Error searching conversations. Embeddings or VectorStore not initialized.`
      );
      return [];
    }

    const attributeInfo = [
      {
        name: 'pageContent',
        description: 'Content of 15 messages',
        type: 'string',
        filterable: true,
      },
      {
        name: 'year',
        description: 'The year of messages in chunk (ex: 2022, 2023, 2024)',
        type: 'number',
      },
      {
        name: 'month',
        description: 'The month of messages in chunk (1-12)',
        type: 'number',
      },
      {
        name: 'day',
        description: 'The day of messages in chunk (1-31)',
        type: 'number',
      },
      {
        name: 'start',
        description:
          'UNIX Timestamp (number) of start of messages in chunk - use for precise date/time comparisons when user mentions periods like "recently", "yesterday", "last month"',
        type: 'number',
      },
      {
        name: 'end',
        description:
          'UNIX Timestamp (number) of end of messages in chunk - use for precise date/time comparisons',
        type: 'number',
      },
    ];

    const documentContents = ragPrompt;

    try {
      const selfQueryRetriever = SelfQueryRetriever.fromLLM({
        llm: this.llm!,
        vectorStore,
        documentContents,
        attributeInfo,
        structuredQueryTranslator: new ChromaTranslator(),
        searchParams: {
          k: quantity,
        },
        verbose: false,
      });

      console.log(`🔍 Attempting structured search for: "${query}"`);
      const resp = await selfQueryRetriever.invoke(query);
      console.log(
        `📚 Found ${resp.length} relevant chunks (structured search)`
      );
      return resp;
    } catch (error) {
      const err = error as Error;
      console.warn(
        `⚠️ Error in SelfQueryRetriever (${err.name}): ${err.message.substring(0, 200)}...`
      );
      console.log('🔄 Falling back to simple search...');

      return this.searchNormal(query, quantity);
    }
  }

  async searchNormal(query: string, quantity = 15): Promise<Document[]> {
    if (!this.isReady) return [];

    const embeddings = await this.ensureEmbeddings();
    const vectorStore = this.ensureVectorStore();

    if (!embeddings || !vectorStore) {
      console.log(
        `❌ Error searching conversations. Embeddings or VectorStore not initialized.`
      );
      return [];
    }

    try {
      console.log(`🔍 Attempting simple search for: "${query}"`);
      const results = await vectorStore.similaritySearch(query, quantity);
      console.log(`📚 Found ${results.length} relevant chunks (simple search)`);
      return results;
    } catch (error) {
      console.error('❌ Error in simple search:', (error as Error).message);
      return [];
    }
  }

  async addDocuments(documents: Document[]): Promise<void> {
    if (!this.isReady || documents.length === 0) return;

    await this.ensureEmbeddings();

    const vectorStore = new Chroma(this.embeddings as Embeddings, {
      collectionName: this.collectionName,
      url: this.url,
    });

    try {
      await vectorStore.addDocuments(documents);
    } catch (error) {
      throw new Error('❌ Error adding documents: ' + (error as Error).message);
    }
  }

  async searchCollectionByName(collectionName: string): Promise<unknown> {
    if (!this.isReady) return null;

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const collection = await (this.chromaClient! as any).getCollection({
        name: collectionName,
      });
      return collection;
    } catch (error) {
      console.error(`❌ Error searching collection: ${collectionName}`, error);
      return null;
    }
  }

  async deleteCollection(collectionName: string): Promise<unknown> {
    if (!this.isReady) return null;

    try {
      const collection = await this.chromaClient!.deleteCollection({
        name: collectionName,
      });
      return collection;
    } catch (error) {
      console.error(`❌ Error deleting collection: ${collectionName}`, error);
      return null;
    }
  }
}

const vectorStoreService = new VectorStoreService();
await vectorStoreService.initialize();

export default vectorStoreService;
