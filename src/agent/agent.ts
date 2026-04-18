import LLMManager from './llm.js';
import { withRunConfig } from './observability/langsmith.js';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { readCacheMessages } from './cache/cache-messages.js';
import vectorStoreService from './services/vectorstore.js';
import { agentPrompt } from './prompts/agent.prompt.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class AIAgent {
  model: LLMManager;
  isInitialized: boolean;
  systemPrompt: string;
  logDirectory: string;

  constructor() {
    this.model = new LLMManager();
    this.isInitialized = false;
    this.systemPrompt = agentPrompt;
    this.logDirectory = path.join(__dirname, 'logs');
    this.ensureLogDirectory();
  }

  ensureLogDirectory(): void {
    if (!fs.existsSync(this.logDirectory)) {
      fs.mkdirSync(this.logDirectory, { recursive: true });
    }
  }

  async initialize(): Promise<boolean> {
    try {
      console.log('🤖 Initializing AI Agent...');

      const configured = this.model.configureOpenAI();

      if (!configured) {
        console.error(
          '❌ No LLM was configured. Check your environment variables.'
        );
        return false;
      }

      const testResult = await this.testLLMConnection();
      if (!testResult) {
        console.error('❌ Failed to test LLM connection');
        return false;
      }

      this.isInitialized = true;
      console.log('✅ AI Agent initialized successfully!');
      console.log('📋 LLM Info:', this.model.getInfo());

      return true;
    } catch (error) {
      console.error('❌ Error initializing AI Agent:', error);
      return false;
    }
  }

  async testLLMConnection(): Promise<boolean> {
    try {
      const testMessage = 'Respond only "OK" if you can hear me.';
      const llm = this.model.llm;
      if (!llm) throw new Error('LLM not configured');

      const response = await withRunConfig(
        llm,
        'LLM healthcheck',
        { provider: this.model.provider, model: this.model.modelName },
        ['healthcheck']
      ).invoke([new HumanMessage(testMessage)]);

      console.log(`✅ LLM connection test successful`);
      console.log(`📤 Test sent: ${testMessage}`);
      console.log(`📥 Response received: ${String(response.content)}`);

      return true;
    } catch (error) {
      console.error('❌ LLM connection test failed:', error);
      return false;
    }
  }

  async sendMessageToLLM(message: string): Promise<string> {
    const llm = this.model.llm;
    if (!llm) {
      throw new Error('LLM not configured');
    }

    try {
      const messages: (HumanMessage | SystemMessage)[] = [];

      let ragContext = '';
      if (vectorStoreService.isReady) {
        try {
          console.log('🔄 Initializing vectorstore for context search...');

          const ragResults = await vectorStoreService.searchNormal(message);

          if (ragResults && ragResults.length > 0) {
            console.log(
              `📚 Found ${ragResults.length} relevant chunks for context`
            );

            ragContext = '\n\n--- CONTEXT FROM PREVIOUS CONVERSATIONS ---\n';
            ragResults.forEach((doc, index) => {
              const metadata = doc.metadata as {
                start?: number;
                messageCount?: number;
              };
              const startDate = new Date(metadata.start ?? 0);

              ragContext += `\n[Conversation ${index + 1}] ${startDate.toLocaleDateString('pt-BR')} (${metadata.messageCount ?? 0} messages):\n`;
              ragContext += doc.pageContent.substring(0, 800) + '...\n';
            });
            ragContext += '\n--- END OF CONTEXT ---\n';
          }
        } catch (error) {
          console.warn(
            '⚠️ Error fetching RAG context, continuing without context:',
            (error as Error).message
          );
        }
      }

      let todayMessages = readCacheMessages();
      if (todayMessages.length > 50) {
        todayMessages = todayMessages.slice(-50);
      }

      messages.push(new SystemMessage(this.systemPrompt));

      const humanMessage = `${ragContext}
These are recent messages from the group:

${todayMessages.join('\n')}

Based on the information above, interact with the following message:
${message}`;

      messages.push(new HumanMessage(humanMessage));

      const response = await withRunConfig(
        llm,
        'Answer message',
        {
          provider: this.model.provider,
          model: this.model.modelName,
          source: 'whatsapp',
        },
        ['agent', 'chat']
      ).invoke(messages);

      return response.content as string;
    } catch (error) {
      console.error('❌ Error sending message to LLM:', error);
      throw error;
    }
  }
}

const aiAgent = new AIAgent();
await aiAgent.initialize();

export default aiAgent;
