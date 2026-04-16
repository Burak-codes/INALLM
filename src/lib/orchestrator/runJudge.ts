import { getProviderForRole, getModelForRole, getProviderNameForRole } from '@/lib/llm';
import { withRetry } from '@/lib/llm/retry';
import type { LlmMessage, ProviderMeta } from '@/lib/llm/types';
import { JUDGE_SYSTEM_PROMPT } from './prompts';

export type JudgeDecision = 'PROCEED' | 'REVISE' | 'MORE_ROUND';

interface JudgeInput {
  goal: string;
  builderOutput: string;
  solutionText: string;
  executionPromptDraft: string;
  reviewerOutput: string;
}

interface JudgeResult {
  decision: JudgeDecision;
  score: number;
  reasoning: string;
  refinedExecutionPrompt: string;
  fullText: string;
  providerMeta: ProviderMeta;
}

const VALID_DECISIONS: JudgeDecision[] = ['PROCEED', 'REVISE', 'MORE_ROUND'];

/**
 * Enforce consistency between score and decision.
 * If the LLM returns a score-decision mismatch, override the decision.
 */
function enforceScoreConsistency(score: number): JudgeDecision {
  if (score < 0 || score > 100 || isNaN(score)) {
    // Invalid score, default to MORE_ROUND for safety
    return 'MORE_ROUND';
  }
  if (score <= 59) return 'REVISE';
  if (score <= 79) return 'MORE_ROUND';
  return 'PROCEED';
}

function parseJudgeOutput(text: string): {
  decision: JudgeDecision;
  score: number;
  reasoning: string;
  refinedExecutionPrompt: string;
} {
  // Try JSON parse
  try {
    let cleaned = text.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
    }
    const parsed = JSON.parse(cleaned);
    if (parsed.score !== undefined && parsed.decision) {
      const rawScore = Number(parsed.score);
      const score = isNaN(rawScore) ? 50 : Math.max(0, Math.min(100, rawScore));
      const rawDecision = String(parsed.decision).toUpperCase() as JudgeDecision;
      const decision = VALID_DECISIONS.includes(rawDecision) ? rawDecision : 'MORE_ROUND';
      const enforced = enforceScoreConsistency(score);

      return {
        decision: enforced,
        score,
        reasoning: String(parsed.rationale || parsed.reasoning || 'No rationale provided.').trim(),
        refinedExecutionPrompt: String(parsed.refinedExecutionPrompt || '').trim(),
      };
    }
  } catch {
    // JSON parse failed
  }

  // Regex fallback: try to find JSON in text
  try {
    const jsonMatch = text.match(/\{[\s\S]*"score"\s*:\s*\d+[\s\S]*"decision"\s*:\s*"[A-Z_]+"[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const rawScore = Number(parsed.score);
      const score = isNaN(rawScore) ? 50 : Math.max(0, Math.min(100, rawScore));
      const rawDecision = String(parsed.decision).toUpperCase() as JudgeDecision;
      const decision = VALID_DECISIONS.includes(rawDecision) ? rawDecision : 'MORE_ROUND';
      const enforced = enforceScoreConsistency(score);

      return {
        decision: enforced,
        score,
        reasoning: String(parsed.rationale || parsed.reasoning || text).trim(),
        refinedExecutionPrompt: String(parsed.refinedExecutionPrompt || '').trim(),
      };
    }
  } catch {
    // Regex extraction also failed
  }

  // Legacy fallback: parse old-style format (first line = decision keyword)
  const lines = text.trim().split('\n');
  const firstLine = lines[0]?.trim().toUpperCase() || '';

  for (const d of VALID_DECISIONS) {
    if (firstLine.includes(d)) {
      return {
        decision: d,
        score: d === 'PROCEED' ? 80 : d === 'MORE_ROUND' ? 65 : 40,
        reasoning: lines.slice(1).join('\n').trim() || 'No reasoning provided.',
        refinedExecutionPrompt: '',
      };
    }
  }

  // Search entire text for decision keywords
  for (const d of VALID_DECISIONS) {
    if (text.toUpperCase().includes(d)) {
      return {
        decision: d,
        score: d === 'PROCEED' ? 80 : d === 'MORE_ROUND' ? 65 : 40,
        reasoning: text,
        refinedExecutionPrompt: '',
      };
    }
  }

  // Default fallback
  return {
    decision: 'MORE_ROUND',
    score: 50,
    reasoning: 'Could not parse judge output. Defaulting to MORE_ROUND.\n\n' + text,
    refinedExecutionPrompt: '',
  };
}

export async function runJudge(input: JudgeInput): Promise<JudgeResult> {
  const provider = getProviderForRole('judge');
  const model = getModelForRole('judge');

  const userContent = [
    `Original Goal:\n${input.goal}`,
    `\n--- Solution Text ---\n${input.solutionText}`,
    `\n--- Execution Prompt Draft ---\n${input.executionPromptDraft}`,
    `\n--- Reviewer Critique ---\n${input.reviewerOutput}`,
  ].join('\n');

  const messages: LlmMessage[] = [
    { role: 'system', content: JUDGE_SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ];

  const result = await withRetry(
    () => provider.generate({ messages, model }),
    2,
    'Judge'
  );

  const fullText = result.text.trim() || '[Judge returned empty output]';
  const parsed = parseJudgeOutput(fullText);

  return {
    decision: parsed.decision,
    score: parsed.score,
    reasoning: parsed.reasoning,
    refinedExecutionPrompt: parsed.refinedExecutionPrompt,
    fullText,
    providerMeta: {
      provider: getProviderNameForRole('judge'),
      model,
    },
  };
}
