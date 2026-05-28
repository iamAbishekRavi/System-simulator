/**
 * ArchitectFlow Express API.
 * Provides topology presets, JSON-file persistence for custom topologies,
 * and lightweight runtime health telemetry.
 */

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const fs = require('fs/promises');
const path = require('path');
const os = require('os');

const config = {
  port: Number(process.env.PORT) || 3001,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jsonLimit: process.env.JSON_LIMIT || '256kb',
  dataDir: process.env.DATA_DIR || path.join(__dirname, 'data')
};

const DATA_FILE = path.join(config.dataDir, 'customTopologies.json');

const logger = {
  info: (...args) => console.log('[info]', ...args),
  warn: (...args) => console.warn('[warn]', ...args),
  error: (...args) => console.error('[error]', ...args)
};

const DEFAULT_PRESETS = [
  {
    id: 'server-synced-monolith',
    name: 'Standard Three-Tier Stack (Sync Preset)',
    description: 'A classic Gateway, single Web Application instance, and SQL database configuration fetched from the remote server API.',
    nodes: [
      { id: 'client-api', type: 'client', name: 'Web Traffic API', x: 100, y: 250, config: { rps: 15, pattern: 'constant' }, metrics: {} },
      { id: 'api-gate', type: 'gateway', name: 'Cloud Gateway', x: 350, y: 250, config: { rateLimit: 25, bucketCapacity: 30 }, metrics: {} },
      { id: 'app-server', type: 'service', name: 'App Node (Single)', x: 600, y: 250, config: { replicas: 1, processingTime: 80, errorRate: 2, circuitBreakerEnabled: true, cbFailureThreshold: 3 }, metrics: {} },
      { id: 'sql-db', type: 'database', name: 'MySQL Main DB', x: 850, y: 250, config: { processingTime: 120, maxConnections: 12, outage: false }, metrics: {} }
    ],
    connections: [
      { id: 'srv-c1', from: 'client-api', to: 'api-gate' },
      { id: 'srv-c2', from: 'api-gate', to: 'app-server' },
      { id: 'srv-c3', from: 'app-server', to: 'sql-db' }
    ]
  }
];

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

async function ensureDataStore() {
  await fs.mkdir(config.dataDir, { recursive: true });

  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, '[]\n', 'utf8');
  }
}

async function readCustomTopologies() {
  await ensureDataStore();

  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    logger.error('Unable to read topology store', { file: DATA_FILE, error: error.message });
    throw new HttpError(500, 'Failed to read persistent topology storage.');
  }
}

async function writeCustomTopologies(topologies) {
  await ensureDataStore();

  const tempFile = `${DATA_FILE}.${process.pid}.tmp`;
  try {
    await fs.writeFile(tempFile, `${JSON.stringify(topologies, null, 2)}\n`, 'utf8');
    await fs.rename(tempFile, DATA_FILE);
  } catch (error) {
    logger.error('Unable to write topology store', { file: DATA_FILE, error: error.message });
    try {
      await fs.unlink(tempFile);
    } catch {
      // The temp file may not exist if the write failed before creation.
    }
    throw new HttpError(500, 'Failed to write persistent topology storage.');
  }
}

function validateTopologyPayload(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    throw new HttpError(400, 'Validation failed: Request body must be a JSON object.');
  }

  const { name, description, nodes, connections } = payload;

  if (typeof name !== 'string' || name.trim().length === 0) {
    errors.push('name is required');
  }

  if (description !== undefined && typeof description !== 'string') {
    errors.push('description must be a string');
  }

  if (!Array.isArray(nodes) || nodes.length === 0) {
    errors.push('nodes must be a non-empty array');
  }

  if (!Array.isArray(connections)) {
    errors.push('connections must be an array');
  }

  if (errors.length > 0) {
    throw new HttpError(400, `Validation failed: ${errors.join(', ')}.`);
  }

  return {
    name: name.trim().slice(0, 120),
    description: description?.trim().slice(0, 500) || 'User-designed custom system topology blueprint.',
    nodes,
    connections
  };
}

function createHealthTelemetry() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const processMemory = process.memoryUsage();

  return {
    status: 'UP',
    timestamp: new Date().toISOString(),
    system: {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      cpuCores: os.cpus().length,
      loadAverage: os.loadavg(),
      uptimeSeconds: Math.round(os.uptime())
    },
    process: {
      uptimeSeconds: Math.round(process.uptime()),
      pid: process.pid,
      memoryUsage: {
        rss: `${(processMemory.rss / (1024 * 1024)).toFixed(1)} MB`,
        heapTotal: `${(processMemory.heapTotal / (1024 * 1024)).toFixed(1)} MB`,
        heapUsed: `${(processMemory.heapUsed / (1024 * 1024)).toFixed(1)} MB`
      }
    },
    hardwareMemory: {
      total: `${(totalMem / (1024 * 1024 * 1024)).toFixed(1)} GB`,
      free: `${(freeMem / (1024 * 1024 * 1024)).toFixed(1)} GB`,
      utilization: `${((usedMem / totalMem) * 100).toFixed(1)}%`
    }
  };
}

function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: config.jsonLimit }));

  app.get('/api/presets', (req, res) => {
    res.status(200).json({
      status: 'success',
      data: DEFAULT_PRESETS
    });
  });

  app.get('/api/topologies', asyncRoute(async (req, res) => {
    const customList = await readCustomTopologies();
    res.status(200).json({
      status: 'success',
      count: customList.length,
      data: customList
    });
  }));

  app.post('/api/topologies', asyncRoute(async (req, res) => {
    const payload = validateTopologyPayload(req.body);
    const customList = await readCustomTopologies();
    const newTopology = {
      id: `custom-${crypto.randomUUID()}`,
      ...payload,
      createdAt: new Date().toISOString()
    };

    await writeCustomTopologies([...customList, newTopology]);

    res.status(201).json({
      status: 'success',
      message: 'Architecture blueprint saved successfully to database.',
      data: newTopology
    });
  }));

  app.delete('/api/topologies/:id', asyncRoute(async (req, res) => {
    const { id } = req.params;
    const customList = await readCustomTopologies();
    const filtered = customList.filter((topology) => topology.id !== id);

    if (customList.length === filtered.length) {
      throw new HttpError(404, `Topology blueprint with ID [${id}] was not found.`);
    }

    await writeCustomTopologies(filtered);

    res.status(200).json({
      status: 'success',
      message: `Successfully decommissioned blueprint [${id}] from persistent database.`
    });
  }));

  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'success',
      data: createHealthTelemetry()
    });
  });

  app.use((req, res) => {
    res.status(404).json({
      status: 'error',
      message: 'API route not found.'
    });
  });

  app.use((error, req, res, next) => {
    void req;
    void next;

    const statusCode = error.statusCode || 500;
    if (statusCode >= 500) {
      logger.error(error.message);
    }

    res.status(statusCode).json({
      status: 'error',
      message: error.message || 'Unexpected server error.'
    });
  });

  return app;
}

async function startServer() {
  await ensureDataStore();
  const app = createApp();

  app.listen(config.port, () => {
    logger.info(`ArchitectFlow API listening on port ${config.port}`);
    logger.info(`Persistence store: ${DATA_FILE}`);
    logger.info(`Health endpoint: http://localhost:${config.port}/api/health`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    logger.error('Failed to start server', error);
    process.exit(1);
  });
}

module.exports = {
  createApp,
  validateTopologyPayload,
  createHealthTelemetry
};
