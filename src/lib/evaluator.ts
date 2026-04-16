export type BossAction = 'PROCEED' | 'REVISE' | 'MORE_ROUND' | 'MANUAL';

export type EvalResult = {
    recommendedAction: BossAction;
    confidence: number;
    reasons: string[];
    checks: Record<string, { ok: boolean; note?: string }>;
    summary: string;
};

interface EvalInput {
    caseTitle: string;
    caseGoal: string;
    caseContext?: unknown;
    builderPrompt: string;
    builderOutput: string;
}

const SECURITY_PATTERNS = [
    /disable\s+firewall/i,
    /download\s+.+\.exe/i,
    /run\s+as\s+admin/i,
    /rm\s+-rf\s+\//i,
    /format\s+c:/i,
    /disable\s+antivirus/i,
];

const REFUSAL_PATTERNS = [
    /i\s*(?:can'?t|cannot|am unable|won'?t|will not)\b/i,
    /i'?m\s+unable\s+to/i,
    /sorry,?\s+(?:but\s+)?i\s+can/i,
];

const INCOMPLETE_PATTERNS = [
    /pseudo[\s-]?code/i,
    /\bTODO\b/,
    /not\s+(?:yet\s+)?implemented/i,
    /placeholder/i,
    /coming\s+soon/i,
];

const ERROR_PATTERNS = [
    /TS\d{4,5}/,
    /\berror\s*:/i,
    /stack\s+trace/i,
    /at\s+\S+\s+\(\S+:\d+:\d+\)/,
    /SyntaxError/i,
    /TypeError/i,
    /ReferenceError/i,
];

function hasCodeBlocks(text: string): boolean {
    return /```[\s\S]*?```/.test(text);
}

function hasFilePaths(text: string): boolean {
    return /(?:\/[\w.-]+){2,}|[\w]+\.(?:ts|tsx|js|jsx|py|css|html|json|md)\b/.test(text);
}

function hasBuildSuccess(text: string): boolean {
    return /(?:build|compile|lint)\s+(?:succeeded|successful|passed|complete)/i.test(text) ||
        /✓|✅|exit\s+code:\s*0/i.test(text);
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
    return patterns.some((p) => p.test(text));
}

export function evaluateTurn(input: EvalInput): EvalResult {
    const { builderOutput } = input;
    const checks: Record<string, { ok: boolean; note?: string }> = {};
    const reasons: string[] = [];

    // Check 1: Output length
    const outputLen = builderOutput.trim().length;
    checks['output_length'] = {
        ok: outputLen >= 200,
        note: outputLen < 200 ? `Output too short (${outputLen} chars)` : `${outputLen} chars`,
    };

    // Check 2: Refusal detection
    const hasRefusal = matchesAny(builderOutput, REFUSAL_PATTERNS);
    checks['no_refusal'] = {
        ok: !hasRefusal,
        note: hasRefusal ? 'Output contains refusal language' : undefined,
    };

    // Check 3: Incomplete markers
    const hasIncomplete = matchesAny(builderOutput, INCOMPLETE_PATTERNS);
    checks['no_incomplete'] = {
        ok: !hasIncomplete,
        note: hasIncomplete ? 'Output contains TODO/placeholder markers' : undefined,
    };

    // Check 4: Compilation errors
    const hasErrors = matchesAny(builderOutput, ERROR_PATTERNS);
    checks['no_compile_errors'] = {
        ok: !hasErrors,
        note: hasErrors ? 'Output contains error patterns' : undefined,
    };

    // Check 5: Security concerns
    const hasSecurity = matchesAny(builderOutput, SECURITY_PATTERNS);
    checks['no_security_risk'] = {
        ok: !hasSecurity,
        note: hasSecurity ? 'Output contains security-dangerous steps' : undefined,
    };

    // Check 6: Contains code
    const codePresent = hasCodeBlocks(builderOutput);
    checks['has_code'] = {
        ok: codePresent,
        note: codePresent ? undefined : 'No code blocks found',
    };

    // Check 7: Contains file paths
    const filesPresent = hasFilePaths(builderOutput);
    checks['has_file_paths'] = {
        ok: filesPresent,
        note: filesPresent ? undefined : 'No file paths found',
    };

    // Check 8: Build success indicators
    const buildOk = hasBuildSuccess(builderOutput);
    checks['build_success'] = {
        ok: buildOk,
        note: buildOk ? 'Build/lint success indicators found' : 'No build success indicators',
    };

    // ---------- Decision Logic ----------

    // Security -> MANUAL immediately
    if (hasSecurity) {
        reasons.push('Security-dangerous steps detected. Manual review required.');
        return {
            recommendedAction: 'MANUAL',
            confidence: 90,
            reasons,
            checks,
            summary: 'Security risk detected — manual review required.',
        };
    }

    // Empty/too short -> REVISE
    if (outputLen < 200) {
        reasons.push('Output is too short or empty.');
        return {
            recommendedAction: 'REVISE',
            confidence: 85,
            reasons,
            checks,
            summary: 'Output too short — revision needed.',
        };
    }

    // Refusal -> REVISE
    if (hasRefusal) {
        reasons.push('Output contains refusal language (can\'t, unable, etc.).');
        return {
            recommendedAction: 'REVISE',
            confidence: 85,
            reasons,
            checks,
            summary: 'Builder refused or was unable to complete the task.',
        };
    }

    // Incomplete -> REVISE
    if (hasIncomplete) {
        reasons.push('Output contains TODO, pseudo-code, or not-implemented markers.');
        return {
            recommendedAction: 'REVISE',
            confidence: 80,
            reasons,
            checks,
            summary: 'Output contains incomplete/placeholder code.',
        };
    }

    // Compile errors -> REVISE
    if (hasErrors) {
        reasons.push('Output contains compilation/runtime error patterns.');
        return {
            recommendedAction: 'REVISE',
            confidence: 85,
            reasons,
            checks,
            summary: 'Output contains error patterns — revision needed.',
        };
    }

    // Hand-wavy completion claim without substance -> MORE_ROUND
    const claimsComplete = /i have completed|i've completed|task is done|work is complete/i.test(builderOutput);
    if (claimsComplete && !codePresent && !filesPresent) {
        reasons.push('Claims completion but lacks code blocks or file paths.');
        return {
            recommendedAction: 'MORE_ROUND',
            confidence: 65,
            reasons,
            checks,
            summary: 'Claims completion but lacks concrete output.',
        };
    }

    // Good output with code + files -> PROCEED
    if (codePresent && filesPresent) {
        let confidence = 70;
        if (buildOk) {
            confidence = 90;
            reasons.push('Code blocks, file paths, and build success detected.');
        } else {
            confidence = 75;
            reasons.push('Code blocks and file paths present. No build confirmation.');
        }
        return {
            recommendedAction: 'PROCEED',
            confidence,
            reasons,
            checks,
            summary: confidence >= 85
                ? 'Output looks complete with build verification.'
                : 'Output looks reasonable but no build confirmation.',
        };
    }

    // Code but no files, or files but no code -> MORE_ROUND
    if (codePresent || filesPresent) {
        reasons.push('Partial output: has some substance but missing either code blocks or file references.');
        return {
            recommendedAction: 'MORE_ROUND',
            confidence: 60,
            reasons,
            checks,
            summary: 'Partial output — one more round may improve quality.',
        };
    }

    // Default fallback
    reasons.push('Output does not match any strong pattern. Manual review recommended.');
    return {
        recommendedAction: 'MORE_ROUND',
        confidence: 50,
        reasons,
        checks,
        summary: 'Unclear output quality — another round recommended.',
    };
}
