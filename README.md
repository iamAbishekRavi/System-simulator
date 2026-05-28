# ArchitectFlow

ArchitectFlow is an interactive systems-design sandbox for building distributed-system topologies, simulating live traffic, injecting faults, and watching telemetry change in real time.

## Architecture

```text
shared/
  simulationEngine.js        Core CommonJS simulation primitives used by tests
tests/
  simulationEngine.test.js   Vitest coverage for rate limiting, load balancing, and circuit breakers
server/
  server.js                  Express API, JSON persistence, and health telemetry
client/
  src/
    components/              Canvas, inspector, sidebar, terminal, and telemetry views
    hooks/useSimulation.js   Client-side simulation orchestration
    simulation/              Browser engine classes and default topology templates
```

## Requirements

- Node.js 20.19.0 or newer
- npm

The current Vite, Vitest, and ESLint versions require Node 20+. Running the toolchain on Node 18 will fail before project code is executed.

## Setup

```bash
npm install
npm install --prefix client
```

## Development

```bash
npm run dev
```

This starts the Express API and the Vite client concurrently.

## Verification

```bash
npm test
npm run --prefix client lint
npm run --prefix client build
```

## Runtime Configuration

The server supports these environment variables:

- `PORT`: API port. Defaults to `3001`.
- `CORS_ORIGIN`: Allowed CORS origin. Defaults to `*`.
- `JSON_LIMIT`: Express JSON body size limit. Defaults to `256kb`.
- `DATA_DIR`: Directory for persisted custom topology JSON. Defaults to `server/data`.

## Concepts Demonstrated

- Token bucket rate limiting
- Round-robin, least-connections, and random load balancing
- Circuit breaker state transitions
- Database connection pool pressure
- Queue buffering and asynchronous consumer flow
