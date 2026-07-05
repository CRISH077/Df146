export type AIProviderName = 'openai' | 'openrouter';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
}

export interface ChatCompletionRequest {
  provider?: AIProviderName;
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

/** A single normalized chunk emitted while streaming, regardless of provider. */
export interface StreamChunk {
  type: 'delta' | 'done' | 'error';
  content?: string;
  error?: string;
}

/** Every AI provider adapter must implement this contract. */
export interface AIProvider {
  readonly name: AIProviderName;
  isConfigured(): boolean;
  streamChat(request: ChatCompletionRequest): AsyncGenerator<StreamChunk>;
}

export interface JwtPayload {
  sub: string;
  email: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface PluginPermission {
  name: string;
  requiresApproval: boolean;
}

export interface PluginDefinition {
  id: string;
  name: string;
  description: string;
  permissions: PluginPermission[];
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
}
