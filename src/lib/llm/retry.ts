export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 2,
  label: string = 'LLM call'
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(
        `[${label}] Attempt ${attempt}/${maxAttempts} failed: ${lastError.message}`
      );

      if (attempt < maxAttempts) {
        const delayMs = attempt * 1000;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError ?? new Error(`${label} failed after ${maxAttempts} attempts`);
}
