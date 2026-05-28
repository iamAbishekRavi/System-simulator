/**
 * ArchitectFlow - Pre-configured System Architecture Topologies
 * These templates demonstrate classic system design patterns.
 */

export const DEFAULT_TOPOLOGIES = [
  {
    id: 'resilient-microservices',
    name: 'Resilient Microservices Cluster',
    description: 'Load balanced cluster with API Gateway, horizontal scaling, Redis caching, and database circuit breakers.',
    nodes: [
      { id: 'client-1', type: 'client', name: 'Web Client', x: 80, y: 150, config: { rps: 15, pattern: 'constant' }, metrics: { rps: 0 } },
      { id: 'client-2', type: 'client', name: 'Mobile App', x: 80, y: 350, config: { rps: 10, pattern: 'spike' }, metrics: { rps: 0 } },
      { id: 'gateway-1', type: 'gateway', name: 'API Gateway', x: 260, y: 250, config: { rateLimit: 40, bucketCapacity: 50 }, metrics: { activeConnections: 0, rateLimitedRequests: 0 } },
      { id: 'lb-1', type: 'load_balancer', name: 'App Load Balancer', x: 440, y: 250, config: { algorithm: 'LEAST_CONNECTIONS' }, metrics: { activeConnections: 0 } },
      { id: 'srv-1', type: 'service', name: 'Auth & User Service (Pod A)', x: 620, y: 120, config: { replicas: 1, processingTime: 40, errorRate: 1, circuitBreakerEnabled: true, cbFailureThreshold: 3 }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'srv-2', type: 'service', name: 'Auth & User Service (Pod B)', x: 620, y: 250, config: { replicas: 1, processingTime: 40, errorRate: 1, circuitBreakerEnabled: true, cbFailureThreshold: 3 }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'srv-3', type: 'service', name: 'Auth & User Service (Pod C)', x: 620, y: 380, config: { replicas: 1, processingTime: 40, errorRate: 1, circuitBreakerEnabled: true, cbFailureThreshold: 3 }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'redis-1', type: 'cache', name: 'Redis Cache (95% Hit Rate)', x: 780, y: 250, config: { hitRate: 95, processingTime: 5 }, metrics: { hits: 0, misses: 0 } },
      { id: 'db-1', type: 'database', name: 'PostgreSQL Main', x: 920, y: 250, config: { processingTime: 120, maxConnections: 30, outage: false }, metrics: { activeConnections: 0 } }
    ],
    connections: [
      { id: 'c1', from: 'client-1', to: 'gateway-1' },
      { id: 'c2', from: 'client-2', to: 'gateway-1' },
      { id: 'c3', from: 'gateway-1', to: 'lb-1' },
      { id: 'c4', from: 'lb-1', to: 'srv-1' },
      { id: 'c5', from: 'lb-1', to: 'srv-2' },
      { id: 'c6', from: 'lb-1', to: 'srv-3' },
      { id: 'c7', from: 'srv-1', to: 'redis-1' },
      { id: 'c8', from: 'srv-2', to: 'redis-1' },
      { id: 'c9', from: 'srv-3', to: 'redis-1' },
      { id: 'c10', from: 'redis-1', to: 'db-1' } // connected for cache misses
    ]
  },
  {
    id: 'async-queue',
    name: 'Asynchronous Event-Driven',
    description: 'Decoupled system where orders are instantly accepted by a gateway, written to a Kafka Message Queue, and consumed asynchronously by backend processors.',
    nodes: [
      { id: 'client-1', type: 'client', name: 'E-commerce Traffic', x: 80, y: 250, config: { rps: 25, pattern: 'constant' }, metrics: { rps: 0 } },
      { id: 'gateway-1', type: 'gateway', name: 'Order API Gateway', x: 260, y: 250, config: { rateLimit: 100, bucketCapacity: 100 }, metrics: { activeConnections: 0, rateLimitedRequests: 0 } },
      { id: 'srv-1', type: 'service', name: 'Order Producer Service', x: 440, y: 250, config: { replicas: 1, processingTime: 20, errorRate: 0, circuitBreakerEnabled: false }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'mq-1', type: 'queue', name: 'Kafka Topic: new-orders', x: 620, y: 250, config: { capacity: 1000, consumptionRate: 15 }, metrics: { size: 0, peakSize: 0 } },
      { id: 'srv-2', type: 'service', name: 'Inventory & DB Worker', x: 800, y: 150, config: { replicas: 1, processingTime: 80, errorRate: 2, circuitBreakerEnabled: true, cbFailureThreshold: 5 }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'srv-3', type: 'service', name: 'Notification Service', x: 800, y: 350, config: { replicas: 1, processingTime: 50, errorRate: 0, circuitBreakerEnabled: false }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'db-1', type: 'database', name: 'PostgreSQL DB', x: 960, y: 150, config: { processingTime: 50, maxConnections: 50, outage: false }, metrics: { activeConnections: 0 } }
    ],
    connections: [
      { id: 'c1', from: 'client-1', to: 'gateway-1' },
      { id: 'c2', from: 'gateway-1', to: 'srv-1' },
      { id: 'c3', from: 'srv-1', to: 'mq-1' },
      { id: 'c4', from: 'mq-1', to: 'srv-2' },
      { id: 'c5', from: 'mq-1', to: 'srv-3' },
      { id: 'c6', from: 'srv-2', to: 'db-1' }
    ]
  },
  {
    id: 'vulnerable-monolith',
    name: 'Vulnerable Monolith (Anti-Pattern)',
    description: 'A classic single-server backend with no caching, load-balancing, or rate-limiting. Perfect for showcasing how a surge in clients triggers database connection pool exhaustion and cascading failure.',
    nodes: [
      { id: 'client-1', type: 'client', name: 'Web Traffic', x: 80, y: 150, config: { rps: 15, pattern: 'constant' }, metrics: { rps: 0 } },
      { id: 'client-2', type: 'client', name: 'API Mobile Clients', x: 80, y: 350, config: { rps: 15, pattern: 'sine' }, metrics: { rps: 0 } },
      { id: 'gateway-1', type: 'gateway', name: 'Bypass API Gateway (Disabled LR)', x: 300, y: 250, config: { rateLimit: 9999, bucketCapacity: 9999 }, metrics: { activeConnections: 0, rateLimitedRequests: 0 } },
      { id: 'srv-1', type: 'service', name: 'Monolith Server (Single Pod)', x: 550, y: 250, config: { replicas: 1, processingTime: 100, errorRate: 1, circuitBreakerEnabled: false }, metrics: { activeConnections: 0, errorCount: 0 } },
      { id: 'db-1', type: 'database', name: 'Single DB (Shared Pool)', x: 820, y: 250, config: { processingTime: 180, maxConnections: 20, outage: false }, metrics: { activeConnections: 0 } }
    ],
    connections: [
      { id: 'c1', from: 'client-1', to: 'gateway-1' },
      { id: 'c2', from: 'client-2', to: 'gateway-1' },
      { id: 'c3', from: 'gateway-1', to: 'srv-1' },
      { id: 'c4', from: 'srv-1', to: 'db-1' }
    ]
  }
];
