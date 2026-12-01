import pRetry from 'p-retry';

// At startup this service waits for what starts alongside it in Docker (Postgres, Madoc's signing
// key) with a fixed delay between attempts, not a growing one: these come up within seconds.
export function retryAtStartup<T>(attempt: () => Promise<T>, attempts: number, delayMs: number): Promise<T> {
  return pRetry(attempt, { retries: attempts - 1, factor: 1, minTimeout: delayMs, maxTimeout: delayMs, randomize: false });
}
