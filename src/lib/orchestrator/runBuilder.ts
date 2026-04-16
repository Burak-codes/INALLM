import { getProviderForRole, getModelForRole, getProviderNameForRole } from '@/lib/llm';
import { withRetry } from '@/lib/llm/retry';
import type { LlmMessage, ProviderMeta } from '@/lib/llm/types';
import { BUILDER_SYSTEM_PROMPT } from './prompts';

interface BuilderInput {
  goal: string;
  context?: unknown;
  previousFeedback?: string;
}

interface BuilderResult {
  text: string;
  solutionText: string;
  executionPromptDraft: string;
  providerMeta: ProviderMeta;
}

function parseBuilderOutput(raw: string): { solutionText: string; executionPromptDraft: string } {
  // Try to parse as JSON first
  try {
    // Strip markdown code fences if present
    let cleaned = raw.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
    }
    const parsed = JSON.parse(cleaned);
    if (parsed.solutionText && parsed.executionPromptDraft) {
      return {
        solutionText: String(parsed.solutionText).trim(),
        executionPromptDraft: String(parsed.executionPromptDraft).trim(),
      };
    }
  } catch {
    // JSON parse failed, try regex extraction
  }

  // Regex fallback: look for JSON-like structure in the text
  try {
    const jsonMatch = raw.match(/\{[\s\S]*"solutionText"\s*:\s*"[\s\S]*?"[\s\S]*"executionPromptDraft"\s*:\s*"[\s\S]*?"[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.solutionText && parsed.executionPromptDraft) {
        return {
          solutionText: String(parsed.solutionText).trim(),
          executionPromptDraft: String(parsed.executionPromptDraft).trim(),
        };
      }
    }
  } catch {
    // Regex JSON extraction also failed
  }

  // Final fallback: use full text as solution, generate basic prompt
  const solutionText = raw.trim();
  const executionPromptDraft = `Based on the following analysis, implement the required changes:\n\n${solutionText.substring(0, 2000)}`;

  return { solutionText, executionPromptDraft };
}

export async function runBuilder(input: BuilderInput): Promise<BuilderResult> {
  const provider = getProviderForRole('builder');
  const model = getModelForRole('builder');

  let userContent = `Task Goal:\n${input.goal}`;

  if (input.context) {
    userContent += `\n\nContext:\n${JSON.stringify(input.context, null, 2)}`;
  }

  if (input.previousFeedback) {
    userContent += `\n\nPrevious Feedback:\n${input.previousFeedback}`;
  }

  const messages: LlmMessage[] = [
    { role: 'system', content: BUILDER_SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ];

  const result = await withRetry(
    () => provider.generate({ messages, model }),
    2,
    'Builder'
  );

  const rawText = result.text.trim() || '[Builder returned empty output]';
  const parsed = parseBuilderOutput(rawText);

  return {
    text: rawText,
    solutionText: parsed.solutionText || '[No solution text produced]',
    executionPromptDraft: parsed.executionPromptDraft || '[No execution prompt produced]',
    providerMeta: {
      provider: getProviderNameForRole('builder'),
      model,
    },
  };
}
