import Anthropic from '@anthropic-ai/sdk';
import type { LlmProvider, LlmGenerateInput, LlmGenerateOutput, LlmMessage } from './types';

function buildClaudeMessages(messages: LlmMessage[]) {
  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));
}

function extractSystemPrompt(messages: LlmMessage[]): string | undefined {
  const systemMsg = messages.find((m) => m.role === 'system');
  return systemMsg?.content;
}

export class ClaudeProvider implements LlmProvider {
  name = 'claude';
  private client: Anthropic;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set');
    }
    this.client = new Anthropic({ apiKey });
  }

  async generate(input: LlmGenerateInput): Promise<LlmGenerateOutput> {
    const systemPrompt = extractSystemPrompt(input.messages);
    const messages = buildClaudeMessages(input.messages);

    const response = await this.client.messages.create({
      model: input.model,
      max_tokens: input.maxTokens ?? 8192,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages,
    });

    const text =
      response.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('') || '';

    return {
      text,
      model: input.model,
      provider: this.name,
      usage: {
        inputTokens: response.usage?.input_tokens,
        outputTokens: response.usage?.output_tokens,
      },
    };
  }
}
