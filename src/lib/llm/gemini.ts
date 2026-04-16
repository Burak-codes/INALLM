import { GoogleGenerativeAI } from '@google/generative-ai';
import type { LlmProvider, LlmGenerateInput, LlmGenerateOutput, LlmMessage } from './types';

function buildGeminiContents(messages: LlmMessage[]) {
  const contents: { role: string; parts: { text: string }[] }[] = [];

  for (const msg of messages) {
    if (msg.role === 'system') continue;

    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    });
  }

  return contents;
}

function extractSystemInstruction(messages: LlmMessage[]): string | undefined {
  const systemMsg = messages.find((m) => m.role === 'system');
  return systemMsg?.content;
}

export class GeminiProvider implements LlmProvider {
  name = 'gemini';
  private client: GoogleGenerativeAI;

  constructor(apiKeyOverride?: string) {
    const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not set');
    }
    this.client = new GoogleGenerativeAI(apiKey);
  }

  async generate(input: LlmGenerateInput): Promise<LlmGenerateOutput> {
    const systemInstruction = extractSystemInstruction(input.messages);
    const contents = buildGeminiContents(input.messages);

    const model = this.client.getGenerativeModel({
      model: input.model,
      ...(systemInstruction ? { systemInstruction } : {}),
    });

    const result = await model.generateContent({
      contents,
      generationConfig: {
        maxOutputTokens: input.maxTokens ?? 8192,
      },
    });

    const response = result.response;
    const text = response.text() || '';
    const usage = response.usageMetadata;

    return {
      text,
      model: input.model,
      provider: this.name,
      usage: usage
        ? {
            inputTokens: usage.promptTokenCount,
            outputTokens: usage.candidatesTokenCount,
          }
        : undefined,
    };
  }
}
