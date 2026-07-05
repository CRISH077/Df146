import { env } from '@config/env';
import type { AIProvider, AIProviderName } from '../../types';
import { OpenAIProvider } from './providers/openai.provider';
import { OpenRouterProvider } from './providers/openrouter.provider';

/**
 * Currently only OpenAI (paid) and OpenRouter (curated free models) are
 * wired up. Anthropic and Gemini adapters were built but are parked for
 * now — re-add by creating the provider file under ./providers,
 * registering it here, and adding the name back to AIProviderName.
 */
const providers: Record<AIProviderName, AIProvider> = {
  openai: new OpenAIProvider(),
  openrouter: new OpenRouterProvider(),
};

export function getProvider(name?: AIProviderName): AIProvider {
  const providerName = name ?? env.DEFAULT_AI_PROVIDER;
  const provider = providers[providerName];
  if (!provider) {
    throw new Error(`Unknown AI provider: ${providerName}`);
  }
  return provider;
}

export function listProviders(): { name: AIProviderName; configured: boolean }[] {
  return (Object.keys(providers) as AIProviderName[]).map((name) => ({
    name,
    configured: providers[name].isConfigured(),
  }));
}
