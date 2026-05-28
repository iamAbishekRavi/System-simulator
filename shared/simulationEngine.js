const LOAD_BALANCING_ALGORITHMS = ['ROUND_ROBIN', 'LEAST_CONNECTIONS', 'RANDOM'];
const CIRCUIT_BREAKER_STATES = ['CLOSED', 'OPEN', 'HALF_OPEN'];

function assertPositiveNumber(value, fieldName) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new TypeError(`${fieldName} must be a positive number.`);
  }
}

class TokenBucketRateLimiter {
  constructor(capacity, refillRate) {
    assertPositiveNumber(capacity, 'capacity');
    assertPositiveNumber(refillRate, 'refillRate');

    this.capacity = capacity;
    this.refillRate = refillRate;
    this.tokens = capacity;
    this.lastRefilled = Date.now();
  }

  refill() {
    const now = Date.now();
    const elapsedSeconds = (now - this.lastRefilled) / 1000;
    if (elapsedSeconds > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSeconds * this.refillRate);
      this.lastRefilled = now;
    }
  }

  tryConsume(tokensRequired = 1) {
    assertPositiveNumber(tokensRequired, 'tokensRequired');

    this.refill();
    if (this.tokens >= tokensRequired) {
      this.tokens -= tokensRequired;
      return true;
    }
    return false;
  }
}

class LoadBalancer {
  constructor(algorithm = 'ROUND_ROBIN') {
    this.algorithm = LOAD_BALANCING_ALGORITHMS.includes(algorithm) ? algorithm : 'ROUND_ROBIN';
    this.roundRobinIndex = 0;
  }

  setAlgorithm(algorithm) {
    if (LOAD_BALANCING_ALGORITHMS.includes(algorithm)) {
      this.algorithm = algorithm;
    }
  }

  /**
   * Selects an active target node based on the configured algorithm.
   * @param {Array} targets - Array of targets e.g., { id, activeConnections, healthy }
   */
  select(targets) {
    const activeTargets = targets.filter(t => t.healthy);
    if (activeTargets.length === 0) return null;

    switch (this.algorithm) {
      case 'LEAST_CONNECTIONS': {
        // Find the healthy target with the absolute fewest active connections
        let selected = activeTargets[0];
        for (let i = 1; i < activeTargets.length; i++) {
          if ((activeTargets[i].activeConnections || 0) < (selected.activeConnections || 0)) {
            selected = activeTargets[i];
          }
        }
        return selected;
      }
      case 'RANDOM': {
        const index = Math.floor(Math.random() * activeTargets.length);
        return activeTargets[index];
      }
      case 'ROUND_ROBIN':
      default: {
        if (this.roundRobinIndex >= activeTargets.length) {
          this.roundRobinIndex = 0;
        }
        const selected = activeTargets[this.roundRobinIndex];
        this.roundRobinIndex = (this.roundRobinIndex + 1) % activeTargets.length;
        return selected;
      }
    }
  }
}

class CircuitBreaker {
  constructor({ failureThreshold = 3, recoveryTimeout = 5000, halfOpenMaxRequests = 2 } = {}) {
    assertPositiveNumber(failureThreshold, 'failureThreshold');
    assertPositiveNumber(recoveryTimeout, 'recoveryTimeout');
    assertPositiveNumber(halfOpenMaxRequests, 'halfOpenMaxRequests');

    this.state = 'CLOSED';
    this.failureThreshold = failureThreshold;
    this.recoveryTimeout = recoveryTimeout; // milliseconds
    this.halfOpenMaxRequests = halfOpenMaxRequests;

    this.failureCount = 0;
    this.successCountInHalfOpen = 0;
    this.lastStateChange = Date.now();
  }

  getState() {
    this.checkTimeout();
    return this.state;
  }

  checkTimeout() {
    if (this.state === 'OPEN' && Date.now() - this.lastStateChange >= this.recoveryTimeout) {
      this.transitionTo('HALF_OPEN');
    }
  }

  transitionTo(newState) {
    if (!CIRCUIT_BREAKER_STATES.includes(newState)) {
      throw new TypeError(`Invalid circuit breaker state: ${newState}`);
    }

    this.state = newState;
    this.lastStateChange = Date.now();
    if (newState === 'HALF_OPEN') {
      this.successCountInHalfOpen = 0;
    } else if (newState === 'CLOSED' || newState === 'OPEN') {
      this.failureCount = 0;
    }
  }

  recordSuccess() {
    this.checkTimeout();
    if (this.state === 'HALF_OPEN') {
      this.successCountInHalfOpen++;
      if (this.successCountInHalfOpen >= this.halfOpenMaxRequests) {
        this.transitionTo('CLOSED');
      }
    } else if (this.state === 'CLOSED') {
      this.failureCount = 0;
    }
  }

  recordFailure() {
    this.checkTimeout();
    if (this.state === 'CLOSED') {
      this.failureCount++;
      if (this.failureCount >= this.failureThreshold) {
        this.transitionTo('OPEN');
      }
    } else if (this.state === 'HALF_OPEN') {
      // Any failure in HALF_OPEN triggers opening the circuit breaker immediately
      this.transitionTo('OPEN');
    }
  }

  canRequest() {
    this.checkTimeout();
    return this.state === 'CLOSED' || this.state === 'HALF_OPEN';
  }
}

module.exports = {
  TokenBucketRateLimiter,
  LoadBalancer,
  CircuitBreaker,
  LOAD_BALANCING_ALGORITHMS,
  CIRCUIT_BREAKER_STATES
};
