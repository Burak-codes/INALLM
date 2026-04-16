import { getProviderForRole, getModelForRole, getProviderNameForRole } from '@/lib/llm';
import { withRetry } from '@/lib/llm/retry';
import type { LlmMessage, ProviderMeta } from '@/lib/llm/types';
import { REVIEWER_SYSTEM_PROMPT } from './prompts';

interface ReviewerInput {
  goal: string;
  builderOutput: string;
  solutionText: string;
  executionPromptDraft: string;
}

interface ReviewerResult {
  text: string;
  providerMeta: ProviderMeta;
}

export async function runReviewer(input: ReviewerInput): Promise<ReviewerResult> {
  const provider = getProviderForRole('reviewer');
  const model = getModelForRole('reviewer');

  const userContent = [
    `Original Goal:\n${input.goal}`,
    `\n--- Solution Text ---\n${input.solutionText}`,
    `\n--- Execution Prompt Draft ---\n${input.executionPromptDraft}`,
  ].join('\n');

  const messages: LlmMessage[] = [
    { role: 'system', content: REVIEWER_SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ];

  const result = await withRetry(
    () => provider.generate({ messages, model }),
    2,
    'Reviewer'
  );

  const text = result.text.trim() || '[Reviewer returned empty output]';

  return {
    text,
    providerMeta: {
      provider: getProviderNameForRole('reviewer'),
      model,
    },
  };
}
