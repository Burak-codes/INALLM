export type LlmRole = 'builder' | 'reviewer' | 'judge';

export type LlmMessageRole = 'system' | 'user' | 'assistant';

export interface LlmMessage {
  role: LlmMessageRole;
  content: string;
}

export interface LlmGenerateInput {
  messages: LlmMessage[];
  model: string;
  maxTokens?: number;
}

export interface LlmGenerateOutput {
  text: string;
  model: string;
  provider: string;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
}

export interface LlmProvider {
  name: string;
  generate(input: LlmGenerateInput): Promise<LlmGenerateOutput>;
}

export interface ProviderMeta {
  provider: string;
  model: string;
}

export interface TurnProviderMeta {
  builder?: ProviderMeta;
  reviewer?: ProviderMeta;
  judge?: ProviderMeta;
}
