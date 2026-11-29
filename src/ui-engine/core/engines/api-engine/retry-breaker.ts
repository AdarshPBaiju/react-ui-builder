import type { ApiControlConfig } from '../control-engine/types';

interface CircuitState {
  failures: number;
  openedAt: number | null;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Exponential backoff + jitter + Retry-After respect + per-endpoint Circuit Breaker.
 */
export class RetryBreaker {
  private circuits = new Map<string, CircuitState>();

  constructor(private config: ApiControlConfig) {}

  isCircuitOpen(endpointKey: string): boolean {
    if (!this.config.circuitBreaker.enabled) return false;
    const state = this.circuits.get(endpointKey);
    if (!state || state.openedAt === null) return false;
    const elapsed = Date.now() - state.openedAt;
    if (elapsed >= this.config.circuitBreaker.cooldownMs) {
      // Half-open probe allowed
      return false;
    }
    return true;
  }

  recordSuccess(endpointKey: string) {
    this.circuits.delete(endpointKey);
  }

  recordFailure(endpointKey: string, status?: number) {
    if (!this.config.circuitBreaker.enabled) return;
    if (status && status < 500) return;
    const cur = this.circuits.get(endpointKey) ?? { failures: 0, openedAt: null };
    const nextFailures = cur.failures + 1;
    this.circuits.set(endpointKey, {
      failures: nextFailures,
      openedAt: nextFailures >= this.config.circuitBreaker.failureThreshold ? Date.now() : null,
    });
  }

  canRetry(method: string, status: number | undefined, attempt: number, hasIdempotencyKey: boolean): boolean {
    if (attempt >= this.config.retry.maxAttempts) return false;
    const isSafeMethod = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
    if (!isSafeMethod && !hasIdempotencyKey) return false;
    if (status === undefined) return true; // Network drop / timeout
    return this.config.retry.retryableStatuses.includes(status);
  }

  computeDelayMs(attempt: number, retryAfterMs?: number): number {
    if (retryAfterMs !== undefined && retryAfterMs > 0) {
      return Math.min(retryAfterMs, this.config.retry.maxDelayMs);
    }
    const exp = this.config.retry.baseDelayMs * Math.pow(2, attempt);
    const jitter = Math.random() * 120;
    return Math.min(exp + jitter, this.config.retry.maxDelayMs);
  }
}
