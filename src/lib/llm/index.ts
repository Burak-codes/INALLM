import type { LlmRole, LlmProvider } from './types';
import { GeminiProvider } from './gemini';
import { ClaudeProvider } from './claude';

type ProviderName = 'gemini' | 'claude';

const providerCache: Partial<Record<string, LlmProvider>> = {};

function createProvider(role: LlmRole, name: ProviderName): LlmProvider {
  const cacheKey = `${role}_${name}`;
  if (providerCache[cacheKey]) {
    return providerCache[cacheKey]!;
  }

  let provider: LlmProvider;
  switch (name) {
    case 'gemini':
      const roleSpecificGeminiKey = process.env[`GEMINI_API_KEY_${role.toUpperCase()}`];
      provider = new GeminiProvider(roleSpecificGeminiKey);
      break;
    case 'claude':
      provider = new ClaudeProvider();
      break;
    default:
      throw new Error(`Unknown provider: ${name}`);
  }

  providerCache[cacheKey] = provider;
  return provider;
}

const ROLE_PROVIDER_ENV: Record<LlmRole, string> = {
  builder: 'BUILDER_PROVIDER',
  reviewer: 'REVIEWER_PROVIDER',
  judge: 'JUDGE_PROVIDER',
};

const ROLE_MODEL_ENV: Record<LlmRole, Record<ProviderName, string>> = {
  builder: {
    gemini: 'GEMINI_MODEL_BUILDER',
    claude: 'CLAUDE_MODEL_BUILDER',
  },
  reviewer: {
    gemini: 'GEMINI_MODEL_REVIEWER',
    claude: 'CLAUDE_MODEL_REVIEWER',
  },
  judge: {
    gemini: 'GEMINI_MODEL_JUDGE',
    claude: 'CLAUDE_MODEL_JUDGE',
  },
};

const DEFAULT_MODELS: Record<ProviderName, string> = {
  gemini: 'gemini-2.5-flash',
  claude: 'claude-3-5-haiku-latest',
};

export function getProviderForRole(role: LlmRole): LlmProvider {
  const providerName = (process.env[ROLE_PROVIDER_ENV[role]] || 'gemini') as ProviderName;

  if (providerName !== 'gemini' && providerName !== 'claude') {
    throw new Error(
      `Invalid provider "${providerName}" for role "${role}". Must be "gemini" or "claude".`
    );
  }

  return createProvider(role, providerName);
}

export function getModelForRole(role: LlmRole): string {
  const providerName = (process.env[ROLE_PROVIDER_ENV[role]] || 'gemini') as ProviderName;
  const envKey = ROLE_MODEL_ENV[role][providerName];
  return process.env[envKey] || DEFAULT_MODELS[providerName];
}

export function getProviderNameForRole(role: LlmRole): string {
  return process.env[ROLE_PROVIDER_ENV[role]] || 'gemini';
}

export function getExecutionMode(): 'direct_api' | 'ui_bridge' | 'antigravity_bridge' {
  const mode = process.env.EXECUTION_MODE || 'direct_api';
  if (mode === 'direct_api') {
    return 'direct_api';
  }
  if (mode === 'antigravity_bridge') {
    return 'antigravity_bridge';
  }
  if (mode === 'ui_bridge') {
    return 'ui_bridge';
  }
  return 'direct_api';
}
