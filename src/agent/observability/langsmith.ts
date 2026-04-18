import type { Runnable, RunnableConfig } from '@langchain/core/runnables';

export function isLangSmithEnabled(): boolean {
  return (
    process.env.LANGCHAIN_TRACING_V2 === 'true' ||
    !!process.env.LANGCHAIN_API_KEY
  );
}

export function runConfig(
  runName: string,
  metadata: Record<string, unknown> = {},
  tags: string[] = []
): Partial<RunnableConfig> {
  if (!isLangSmithEnabled()) return {};

  const mergedTags = ['app:whatsapp-bot', ...tags];
  const mergedMetadata: Record<string, unknown> = {
    service: 'bot-whatsapp',
    env: process.env.NODE_ENV ?? 'development',
    ...metadata,
  };

  return {
    runName,
    tags: mergedTags,
    metadata: mergedMetadata,
  };
}

export function withRunConfig<TInput, TOutput>(
  runnable: Runnable<TInput, TOutput>,
  runName: string,
  metadata: Record<string, unknown> = {},
  tags: string[] = []
): Runnable<TInput, TOutput> {
  const cfg = runConfig(runName, metadata, tags);
  if (!cfg.runName && !cfg.tags && !cfg.metadata) return runnable;
  return runnable.withConfig(cfg) as Runnable<TInput, TOutput>;
}
