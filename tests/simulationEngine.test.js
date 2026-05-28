import { describe, it, expect, beforeEach, vi } from 'vitest';
const { TokenBucketRateLimiter, LoadBalancer, CircuitBreaker } = require('../shared/simulationEngine');

describe('TokenBucketRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('should initialize with full tokens and respect capacity', () => {
    const limiter = new TokenBucketRateLimiter(5, 1);
    expect(limiter.tokens).toBe(5);
    expect(limiter.tryConsume(3)).toBe(true);
    expect(limiter.tokens).toBe(2);
  });

  it('should deny consumption when tokens are insufficient', () => {
    const limiter = new TokenBucketRateLimiter(5, 1);
    expect(limiter.tryConsume(6)).toBe(false);
    expect(limiter.tokens).toBe(5); // unchanged
  });

  it('should refill tokens over time', () => {
    const limiter = new TokenBucketRateLimiter(5, 1); // 1 token per sec
    expect(limiter.tryConsume(5)).toBe(true);
    expect(limiter.tokens).toBe(0);

    // Fast-forward 2 seconds
    vi.advanceTimersByTime(2000);
    
    expect(limiter.tryConsume(2)).toBe(true);
    expect(limiter.tokens).toBe(0);
  });

  it('should not refill beyond capacity', () => {
    const limiter = new TokenBucketRateLimiter(5, 1);
    vi.advanceTimersByTime(10000); // 10 seconds later
    limiter.refill();
    expect(limiter.tokens).toBe(5); // capped at capacity
  });

  it('should reject invalid rate limiter settings', () => {
    expect(() => new TokenBucketRateLimiter(0, 1)).toThrow('capacity');
    expect(() => new TokenBucketRateLimiter(5, -1)).toThrow('refillRate');
  });
});

describe('LoadBalancer', () => {
  let targets;

  beforeEach(() => {
    targets = [
      { id: 'node-1', healthy: true, activeConnections: 5 },
      { id: 'node-2', healthy: true, activeConnections: 2 },
      { id: 'node-3', healthy: true, activeConnections: 8 },
      { id: 'node-4', healthy: false, activeConnections: 0 } // unhealthy
    ];
  });

  it('ROUND_ROBIN should cycle through only healthy targets', () => {
    const lb = new LoadBalancer('ROUND_ROBIN');
    
    const selected1 = lb.select(targets);
    expect(selected1.id).toBe('node-1');

    const selected2 = lb.select(targets);
    expect(selected2.id).toBe('node-2');

    const selected3 = lb.select(targets);
    expect(selected3.id).toBe('node-3');

    const selected4 = lb.select(targets);
    expect(selected4.id).toBe('node-1'); // cycles back to node-1, skips unhealthy node-4
  });

  it('LEAST_CONNECTIONS should pick healthy target with absolute minimum active connections', () => {
    const lb = new LoadBalancer('LEAST_CONNECTIONS');
    const selected = lb.select(targets);
    expect(selected.id).toBe('node-2'); // lowest active connection (2)
  });

  it('RANDOM should pick a healthy target', () => {
    const lb = new LoadBalancer('RANDOM');
    for (let i = 0; i < 20; i++) {
      const selected = lb.select(targets);
      expect(selected.healthy).toBe(true);
      expect(selected.id).not.toBe('node-4');
    }
  });

  it('should return null if no healthy targets are available', () => {
    const lb = new LoadBalancer('ROUND_ROBIN');
    const allUnhealthy = targets.map(t => ({ ...t, healthy: false }));
    expect(lb.select(allUnhealthy)).toBeNull();
  });

  it('should fall back to round robin for unknown algorithms', () => {
    const lb = new LoadBalancer('UNKNOWN');
    expect(lb.select(targets).id).toBe('node-1');
  });
});

describe('CircuitBreaker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('should start in CLOSED state and allow requests', () => {
    const cb = new CircuitBreaker({ failureThreshold: 3 });
    expect(cb.getState()).toBe('CLOSED');
    expect(cb.canRequest()).toBe(true);
  });

  it('should transition to OPEN state when failures exceed threshold', () => {
    const cb = new CircuitBreaker({ failureThreshold: 3 });
    cb.recordFailure();
    cb.recordFailure();
    expect(cb.getState()).toBe('CLOSED');
    cb.recordFailure();
    expect(cb.getState()).toBe('OPEN');
    expect(cb.canRequest()).toBe(false);
  });

  it('should transition to HALF_OPEN after recovery timeout', () => {
    const cb = new CircuitBreaker({ failureThreshold: 2, recoveryTimeout: 3000 });
    cb.recordFailure();
    cb.recordFailure();
    expect(cb.getState()).toBe('OPEN');

    // Fast forward 3 seconds
    vi.advanceTimersByTime(3000);
    expect(cb.getState()).toBe('HALF_OPEN');
    expect(cb.canRequest()).toBe(true);
  });

  it('should close circuit if HALF_OPEN requests succeed enough times', () => {
    const cb = new CircuitBreaker({ failureThreshold: 2, recoveryTimeout: 3000, halfOpenMaxRequests: 2 });
    cb.recordFailure();
    cb.recordFailure();
    vi.advanceTimersByTime(3000); // Transitions to HALF_OPEN
    
    cb.recordSuccess();
    expect(cb.getState()).toBe('HALF_OPEN'); // Still HALF_OPEN, needs 2 successes
    
    cb.recordSuccess();
    expect(cb.getState()).toBe('CLOSED'); // Back to CLOSED!
  });

  it('should reopen circuit immediately on failure in HALF_OPEN state', () => {
    const cb = new CircuitBreaker({ failureThreshold: 2, recoveryTimeout: 3000, halfOpenMaxRequests: 2 });
    cb.recordFailure();
    cb.recordFailure();
    vi.advanceTimersByTime(3000); // Transitions to HALF_OPEN

    cb.recordSuccess();
    cb.recordFailure(); // Fail!
    expect(cb.getState()).toBe('OPEN'); // Instantly open again
  });

  it('should reject invalid state transitions', () => {
    const cb = new CircuitBreaker();
    expect(() => cb.transitionTo('BROKEN')).toThrow('Invalid circuit breaker state');
  });
});
