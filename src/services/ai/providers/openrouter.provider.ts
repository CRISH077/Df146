import { env } from '@config/env';
import { logger } from '@utils/logger';
import type { AIProvider, ChatCompletionRequest, StreamChunk } from '../../../types';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * Curated allow-list of $0-priced OpenRouter models, taken from the
 * "Top Free Models on OpenRouter" board. This is deliberately a closed
 * list (not "any model ending in :free") because free-tier availability
 * changes over time — see FREE_MODEL_INFO for per-model notes.
 *
 * To add/remove a model: edit this array and FREE_MODEL_INFO below.
 * Nothing else needs to change.
 */
export const FREE_MODELS = [
  'openrouter/owl-alpha',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'nex-agi/nex-n2-pro:free',
  'poolside/laguna-m.1:free',
  'nvidia/nemotron-3-super-120b-a12b:free',
  'openai/gpt-oss-120b:free',
] as const;

export type FreeModel = (typeof FREE_MODELS)[number];

export const FREE_MODEL_INFO: Record<FreeModel, { label: string; context: string; note?: string }> = {
  'openrouter/owl-alpha': {
    label: 'Owl Alpha',
    context: '1M tokens',
    note: 'Anonymous "stealth" provider — prompts/completions may be logged for training. Availability has fluctuated; verify at openrouter.ai before relying on it.',
  },
  'nvidia/nemotron-3-ultra-550b-a55b:free': {
    label: 'NVIDIA Nemotron 3 Ultra (free)',
    context: '1M tokens',
  },
  'nex-agi/nex-n2-pro:free': {
    label: 'Nex AGI: Nex-N2-Pro (free)',
    context: '262K tokens',
  },
  'poolside/laguna-m.1:free': {
    label: 'Poolside: Laguna M.1 (free)',
    context: '262K tokens',
  },
  'nvidia/nemotron-3-super-120b-a12b:free': {
    label: 'NVIDIA Nemotron 3 Super (free)',
    context: '1M tokens',
  },
  'openai/gpt-oss-120b:free': {
    label: 'OpenAI: gpt-oss-120b (free)',
    context: '131K tokens',
  },
};

// Default pick: broad context, backed by a named lab (not an anonymous
// stealth provider), good general-purpose agentic performance.
const DEFAULT_MODEL: FreeModel = 'nvidia/nemotron-3-ultra-550b-a55b:free';

function isFreeModel(model: string): model is FreeModel {
  return (FREE_MODELS as readonly string[]).includes(model);
}

/** OpenRouter speaks the OpenAI schema, so the parsing logic mirrors OpenAIProvider. */
export class OpenRouterProvider implements AIProvider {
  readonly name = 'openrouter' as const;

  isConfigured(): boolean {
    return Boolean(env.OPENROUTER_API_KEY);
  }

  async *streamChat(request: ChatCompletionRequest): AsyncGenerator<StreamChunk> {
    if (!this.isConfigured()) {
      yield { type: 'error', error: 'OpenRouter provider is not configured (missing OPENROUTER_API_KEY).' };
      return;
    }

    // Enforce the free-only policy server-side, regardless of what a
    // client sends — never silently fall back to a paid model.
    const requestedModel = request.model ?? DEFAULT_MODEL;
    if (!isFreeModel(requestedModel)) {
      yield {
        type: 'error',
        error: `Model "${requestedModel}" is not in the allowed free-model list. Allowed: ${FREE_MODELS.join(', ')}`,
      };
      return;
    }

    const response = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'HTTP-Referer': 'https://kisu.app',
        'X-Title': 'KISU',
      },
      body: JSON.stringify({
        model: requestedModel,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens ?? 2048,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      const text = await response.text().catch(() => 'Unknown error');
      logger.error({ status: response.status, text }, 'OpenRouter request failed');
      yield { type: 'error', error: `OpenRouter request failed: ${response.status}` };
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;

          const payload = trimmed.slice('data:'.length).trim();
          if (payload === '[DONE]') {
            yield { type: 'done' };
            return;
          }

          try {
            const json = JSON.parse(payload);
            const delta: string | undefined = json.choices?.[0]?.delta?.content;
            if (delta) {
              yield { type: 'delta', content: delta };
            }
          } catch (err) {
            logger.warn({ err, payload }, 'Failed to parse OpenRouter stream chunk');
          }
        }
      }
      yield { type: 'done' };
    } finally {
      reader.releaseLock();
    }
  }
}
