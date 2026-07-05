import { env } from '@config/env';
import { logger } from '@utils/logger';
import type { AIProvider, ChatCompletionRequest, StreamChunk } from '../../../types';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL = 'gpt-4o-mini';

/**
 * OpenAI adapter. Talks directly to the REST API and parses the
 * text/event-stream response into normalized StreamChunks so the rest
 * of the app never needs to know which provider is behind a request.
 */
export class OpenAIProvider implements AIProvider {
  readonly name = 'openai' as const;

  isConfigured(): boolean {
    return Boolean(env.OPENAI_API_KEY);
  }

  async *streamChat(request: ChatCompletionRequest): AsyncGenerator<StreamChunk> {
    if (!this.isConfigured()) {
      yield { type: 'error', error: 'OpenAI provider is not configured (missing OPENAI_API_KEY).' };
      return;
    }

    const response = await fetch(OPENAI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: request.model ?? DEFAULT_MODEL,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens ?? 2048,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      const text = await response.text().catch(() => 'Unknown error');
      logger.error({ status: response.status, text }, 'OpenAI request failed');
      yield { type: 'error', error: `OpenAI request failed: ${response.status}` };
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
            logger.warn({ err, payload }, 'Failed to parse OpenAI stream chunk');
          }
        }
      }
      yield { type: 'done' };
    } finally {
      reader.releaseLock();
    }
  }
}
