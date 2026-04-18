import { ChatOpenAI } from '@langchain/openai';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import 'dotenv/config';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import type { LLMInfo, LLMOptions } from '../types/index.js';

class LLMManager {
  llm: BaseChatModel | null;
  provider: string | null;
  modelName: string | null;
  temperature: number;
  maxTokens: number;

  constructor() {
    this.llm = null;
    this.provider = null;
    this.modelName = null;
    this.temperature = Number(process.env.LLM_TEMPERATURE ?? 0.7);
    this.maxTokens = Number(process.env.LLM_MAX_TOKENS ?? 2000);
  }

  configureOpenAI(
    apiKey = process.env.OPENAI_API_KEY,
    modelName = process.env.LLM_OPENAI_MODEL ?? 'gpt-3.5-turbo',
    options: LLMOptions = {}
  ): boolean {
    try {
      const isRestrictedModel =
        modelName.includes('gpt-5-nano') ||
        modelName.includes('gpt-5-mini') ||
        modelName.includes('o1-preview') ||
        modelName.includes('o1-mini');

      const maxTokensValue = options.maxTokens ?? this.maxTokens;
      const usesNewTokenParam =
        modelName.includes('gpt-5') || modelName.includes('o1');

      this.llm = new ChatOpenAI({
        openAIApiKey: apiKey,
        modelName,
        streaming: options.streaming ?? false,
        verbose: options.verbose ?? false,
        ...(isRestrictedModel
          ? {}
          : { temperature: options.temperature ?? this.temperature }),
        ...(usesNewTokenParam
          ? { maxCompletionTokens: maxTokensValue }
          : { maxTokens: maxTokensValue }),
      });

      this.provider = 'openai';
      this.modelName = modelName;

      console.log(`✅ OpenAI LLM configured: ${modelName}`);
      if (isRestrictedModel) {
        console.log(
          `ℹ️  Model ${modelName} configured with default parameters (temperature=1)`
        );
      }
      return true;
    } catch (error) {
      console.error('❌ Error configuring OpenAI:', error);
      return false;
    }
  }

  configureAnthropic(
    apiKey = process.env.ANTHROPIC_API_KEY,
    modelName = 'claude-3-sonnet-20240229',
    options: LLMOptions = {}
  ): boolean {
    try {
      this.llm = new ChatAnthropic({
        anthropicApiKey: apiKey,
        modelName,
        temperature: options.temperature ?? this.temperature,
        maxTokens: options.maxTokens ?? this.maxTokens,
        streaming: options.streaming ?? false,
        verbose: options.verbose ?? false,
      });

      this.provider = 'anthropic';
      this.modelName = modelName;

      console.log(`✅ Anthropic LLM configured: ${modelName}`);
      return true;
    } catch (error) {
      console.error('❌ Error configuring Anthropic:', error);
      return false;
    }
  }

  configureGoogleGenAI(
    apiKey = process.env.GOOGLE_API_KEY,
    modelName = 'gemini-pro',
    options: LLMOptions = {}
  ): boolean {
    try {
      this.llm = new ChatGoogleGenerativeAI({
        apiKey,
        modelName,
        temperature: options.temperature ?? this.temperature,
        maxOutputTokens: options.maxTokens ?? this.maxTokens,
        streaming: options.streaming ?? false,
        verbose: options.verbose ?? false,
      });

      this.provider = 'google';
      this.modelName = modelName;

      console.log(`✅ Google GenAI LLM configured: ${modelName}`);
      return true;
    } catch (error) {
      console.error('❌ Error configuring Google GenAI:', error);
      return false;
    }
  }

  getInfo(): LLMInfo {
    return {
      provider: this.provider,
      modelName: this.modelName,
      temperature: this.temperature,
      maxTokens: this.maxTokens,
      isConfigured: !!this.llm,
    };
  }

  updateConfig(options: LLMOptions): void {
    if (options.temperature !== undefined) {
      this.temperature = options.temperature;
    }
    if (options.maxTokens !== undefined) {
      this.maxTokens = options.maxTokens;
    }

    if (this.llm && this.provider) {
      const currentProvider = this.provider;
      const currentModel = this.modelName ?? undefined;

      switch (currentProvider) {
        case 'openai':
          this.configureOpenAI(
            process.env.OPENAI_API_KEY,
            currentModel,
            options
          );
          break;
        case 'anthropic':
          this.configureAnthropic(
            process.env.ANTHROPIC_API_KEY,
            currentModel,
            options
          );
          break;
        case 'google':
          this.configureGoogleGenAI(
            process.env.GOOGLE_API_KEY,
            currentModel,
            options
          );
          break;
      }
    }
  }

  reset(): void {
    this.llm = null;
    this.provider = null;
    this.modelName = null;
    console.log('🔄 LLM reset');
  }
}

export default LLMManager;
