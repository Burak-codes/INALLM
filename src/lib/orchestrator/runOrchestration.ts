import Turn from '@/models/Turn';
import Case from '@/models/Case';
import Settings from '@/models/Settings';
import { runBuilder } from './runBuilder';
import { runReviewer } from './runReviewer';
import { runJudge } from './runJudge';
import { evaluateTurn } from '@/lib/evaluator';
import { applyDecision, type BossAction } from '@/lib/applyDecision';
import type { TurnProviderMeta } from '@/lib/llm/types';

interface OrchestrationInput {
  caseId: string;
  turnId: string;
  goal: string;
  context?: unknown;
  previousFeedback?: string;
}

interface OrchestrationResult {
  builderOutput: string;
  reviewerOutput: string;
  judgeOutput: string;
  judgeDecision: string;
  judgeScore: number;
  solutionText: string;
  executionPromptDraft: string;
  finalExecutionPrompt: string;
  loopDetected: boolean;
  providerMeta: TurnProviderMeta;
  autoApplied: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  newTurn?: any;
}

/**
 * Compute text similarity using a simple bigram-based Jaccard coefficient.
 * Returns a value between 0 (completely different) and 1 (identical).
 */
function computeTextSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
  const na = normalize(a);
  const nb = normalize(b);

  if (na === nb) return 1;
  if (!na || !nb) return 0;

  const getBigrams = (s: string): Set<string> => {
    const bigrams = new Set<string>();
    for (let i = 0; i < s.length - 1; i++) {
      bigrams.add(s.substring(i, i + 2));
    }
    return bigrams;
  };

  const bigramsA = getBigrams(na);
  const bigramsB = getBigrams(nb);

  let intersection = 0;
  for (const bg of bigramsA) {
    if (bigramsB.has(bg)) intersection++;
  }

  const union = bigramsA.size + bigramsB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Detect if the orchestration is stuck in a loop by comparing
 * the current reviewer output with previous turns.
 */
async function detectLoop(caseId: string, currentReviewerOutput: string, currentTurnIndex: number): Promise<boolean> {
  if (currentTurnIndex < 2) return false;

  try {
    const previousTurns = await Turn.find({
      caseId,
      turnIndex: { $lt: currentTurnIndex },
      reviewerOutput: { $ne: '' },
    })
      .sort({ turnIndex: -1 })
      .limit(2)
      .lean();

    for (const prevTurn of previousTurns) {
      const prev = prevTurn as { reviewerOutput?: string; judgeScore?: number };
      const similarity = computeTextSimilarity(currentReviewerOutput, prev.reviewerOutput || '');
      if (similarity > 0.75) {
        console.log(`[Orchestration] Loop detected: similarity=${(similarity * 100).toFixed(1)}% with previous turn`);
        return true;
      }
    }

    // Also check if judge scores are stagnant
    const recentTurns = await Turn.find({
      caseId,
      judgeScore: { $exists: true },
    })
      .sort({ turnIndex: -1 })
      .limit(3)
      .lean();

    if (recentTurns.length >= 3) {
      const scores = recentTurns.map((t) => (t as { judgeScore?: number }).judgeScore ?? 0);
      const maxDiff = Math.max(...scores) - Math.min(...scores);
      if (maxDiff <= 5) {
        console.log(`[Orchestration] Loop detected: scores stagnant (${scores.join(', ')})`);
        return true;
      }
    }
  } catch (err) {
    console.error('[Orchestration] Loop detection error:', err);
  }

  return false;
}

export async function runOrchestration(input: OrchestrationInput): Promise<OrchestrationResult> {
  const { caseId, turnId, goal, context, previousFeedback } = input;

  // Step 1: Builder
  console.log('[Orchestration] Running builder...');
  const builderResult = await runBuilder({ goal, context, previousFeedback });

  // Step 2: Reviewer — now receives solutionText + executionPromptDraft
  console.log('[Orchestration] Running reviewer...');
  const reviewerResult = await runReviewer({
    goal,
    builderOutput: builderResult.text,
    solutionText: builderResult.solutionText,
    executionPromptDraft: builderResult.executionPromptDraft,
  });

  // Step 3: Judge — evaluates all, produces score + refined prompt
  console.log('[Orchestration] Running judge...');
  const judgeResult = await runJudge({
    goal,
    builderOutput: builderResult.text,
    solutionText: builderResult.solutionText,
    executionPromptDraft: builderResult.executionPromptDraft,
    reviewerOutput: reviewerResult.text,
  });

  const providerMeta: TurnProviderMeta = {
    builder: builderResult.providerMeta,
    reviewer: reviewerResult.providerMeta,
    judge: judgeResult.providerMeta,
  };

  // Determine finalExecutionPrompt: use judge refinement if available, otherwise draft
  const finalExecutionPrompt = judgeResult.refinedExecutionPrompt
    ? judgeResult.refinedExecutionPrompt
    : builderResult.executionPromptDraft;

  // Update turn record
  const turn = await Turn.findById(turnId);
  if (!turn) {
    throw new Error('Turn not found during orchestration');
  }

  // Detect loops
  const loopDetected = await detectLoop(caseId, reviewerResult.text, turn.turnIndex);

  turn.builderOutput = builderResult.text;
  turn.reviewerOutput = reviewerResult.text;
  turn.judgeOutput = judgeResult.fullText;
  turn.solutionText = builderResult.solutionText;
  turn.executionPromptDraft = builderResult.executionPromptDraft;
  turn.finalExecutionPrompt = finalExecutionPrompt;
  turn.reviewerFeedback = reviewerResult.text;
  turn.judgeScore = judgeResult.score;
  turn.loopDetected = loopDetected;
  turn.providerMeta = providerMeta;

  // Run the existing evaluator for backward compatibility
  const evalResult = evaluateTurn({
    caseTitle: '',
    caseGoal: goal,
    builderPrompt: turn.builderPrompt,
    builderOutput: builderResult.text,
  });

  turn.evaluator = {
    recommendedAction: judgeResult.decision,
    confidence: judgeResult.score,
    reasons: [judgeResult.reasoning, ...evalResult.reasons],
    summary: `Judge: ${judgeResult.decision} (Score: ${judgeResult.score}/100) | Evaluator: ${evalResult.recommendedAction}`,
    checks: evalResult.checks,
  };

  turn.markModified('evaluator');
  turn.markModified('providerMeta');
  await turn.save();

  // Set case to needs_approval
  const caseDoc = await Case.findById(caseId);
  if (caseDoc) {
    caseDoc.status = 'needs_approval';
    await caseDoc.save();
  }

  // Check auto-decision
  let autoApplied = false;
  let newTurn = null;

  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({ key: 'global' });
  }

  const effectiveConfidence = judgeResult.score;
  const effectiveAction = judgeResult.decision as BossAction;

  if (settings.autoModeEnabled && effectiveConfidence >= settings.autoModeThreshold) {
    const allowed =
      (effectiveAction === 'PROCEED' && settings.autoModeAllowProceed) ||
      (effectiveAction === 'REVISE' && settings.autoModeAllowRevise) ||
      (effectiveAction === 'MORE_ROUND' && settings.autoModeAllowMoreRound) ||
      (effectiveAction === 'MANUAL' && settings.autoModeAllowManual);

    if (allowed && !loopDetected) {
      const autoResult = await applyDecision({
        caseId: caseDoc!._id,
        turnId: turn._id,
        decisionType: effectiveAction,
        decisionNote: `Auto-applied by orchestrator (Judge: ${judgeResult.decision}, Score: ${judgeResult.score}/100)`,
        decidedBy: 'evaluator',
      });
      autoApplied = true;
      newTurn = autoResult.newTurn;
    }
  }

  console.log(`[Orchestration] Complete. Judge decision: ${judgeResult.decision}, Score: ${judgeResult.score}`);

  return {
    builderOutput: builderResult.text,
    reviewerOutput: reviewerResult.text,
    judgeOutput: judgeResult.fullText,
    judgeDecision: judgeResult.decision,
    judgeScore: judgeResult.score,
    solutionText: builderResult.solutionText,
    executionPromptDraft: builderResult.executionPromptDraft,
    finalExecutionPrompt,
    loopDetected,
    providerMeta,
    autoApplied,
    newTurn,
  };
}
