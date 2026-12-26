'use strict';

const { Pool } = require('pg');
const config = require('../config/env');

let pool = null;
let connected = false;

const SEED_NOTES = [
  {
    title: 'Bind Container Services to 0.0.0.0',
    content:
      'Always listen on 0.0.0.0 inside Docker containers rather than localhost (127.0.0.1), otherwise port forwarding (-p 8000:8000) cannot route traffic from the host.',
    category: 'docker',
    tags: ['docker', 'networking', 'best-practice'],
  },
  {
    title: 'Optimize Dockerfile Layer Caching',
    content:
      'Copy package.json and package-lock.json first and run npm ci before copying application source files so Docker reuses cached dependency layers across rebuilds.',
    category: 'docker',
    tags: ['dockerfile', 'caching', 'performance'],
  },
  {
    title: 'Use Service Names on Compose Networks',
    content:
      'Inside Docker Compose, containers reach PostgreSQL via the service hostname (db:5432) on the internal bridge network rather than localhost.',
    category: 'compose',
    tags: ['docker-compose', 'postgres', 'networking'],
  },
  {
    title: 'Persist State with Named Volumes',
    content:
      'Mount a named volume (postgres_data:/var/lib/postgresql/data) so database records survive docker compose down and container upgrades intact.',
    category: 'postgres',
    tags: ['volumes', 'persistence', 'postgres'],
  },
  {
    title: 'Keep Secrets Out of Git with .env',
    content:
      'Store database passwords in a local .env file excluded by .gitignore, and commit only .env.example with placeholder values for teammates.',
    category: 'security',
    tags: ['security', 'env', 'git'],
  },
  {
    title: 'Graceful Startup Retries & Healthchecks',
    content:
      'Combine Compose healthcheck + depends_on (condition: service_healthy) with application-level connection retries so the app never crashes when Postgres boots slowly.',
    category: 'operations',
    tags: ['reliability', 'healthcheck', 'devops'],
  },
];

function logEvent(level, event, extra = {}) {
  const stream = level === 'error' ? process.stderr : process.stdout;
  stream.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      event,
      ...extra,
    })}\n`
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getPool() {
  if (!config.databaseUrl) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      ssl: config.dbSsl ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      max: 10,
    });

    pool.on('error', (err) => {
      logEvent('error', 'db_pool_error', { message: err.message });
    });
  }
  return pool;
}

async function ensureSchema() {
  const activePool = getPool();
  if (!activePool) return;

  await activePool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title VARCHAR(160) NOT NULL,
      content TEXT NOT NULL,
      category VARCHAR(40) NOT NULL DEFAULT 'devops',
      tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  logEvent('info', 'db_schema_ready', { table: 'notes' });

  if (config.seedSampleNotes) {
    const { rows } = await activePool.query('SELECT COUNT(*)::int AS count FROM notes');
    if (rows[0].count === 0) {
      for (const note of SEED_NOTES) {
        await activePool.query(
          'INSERT INTO notes (title, content, category, tags) VALUES ($1, $2, $3, $4)',
          [note.title, note.content, note.category, note.tags]
        );
      }
      logEvent('info', 'db_seed_complete', { inserted: SEED_NOTES.length });
    }
  }
}

async function connectWithRetry({
  maxRetries = config.dbMaxRetries,
  retryDelayMs = config.dbRetryDelayMs,
} = {}) {
  if (!config.databaseUrl) {
    logEvent('info', 'db_skipped', {
      reason: 'DATABASE_URL not set; running with in-memory fallback store',
    });
    connected = false;
    return false;
  }

  const activePool = getPool();

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      logEvent('info', 'db_connect_attempt', { attempt, maxRetries });
      await activePool.query('SELECT 1');
      connected = true;
      logEvent('info', 'db_connected', { attempt });
      await ensureSchema();
      return true;
    } catch (err) {
      connected = false;
      logEvent('warn', 'db_connect_retry', {
        attempt,
        maxRetries,
        retryInMs: attempt < maxRetries ? retryDelayMs : 0,
        error: err.message,
      });

      if (attempt === maxRetries) {
        throw new Error(
          `Failed to connect to PostgreSQL after ${maxRetries} attempts: ${err.message}`
        );
      }

      await sleep(retryDelayMs);
    }
  }

  return false;
}

async function checkDatabaseHealth() {
  if (!config.databaseUrl) {
    return {
      configured: false,
      engine: 'in-memory',
      connected: true,
      latencyMs: 0,
    };
  }

  const activePool = getPool();
  const startNs = process.hrtime.bigint();
  try {
    await activePool.query('SELECT 1');
    const latencyMs = Number((Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2));
    connected = true;
    return {
      configured: true,
      engine: 'postgresql',
      connected: true,
      latencyMs,
    };
  } catch (err) {
    connected = false;
    return {
      configured: true,
      engine: 'postgresql',
      connected: false,
      error: err.message,
    };
  }
}

function isPostgresActive() {
  return Boolean(config.databaseUrl) && connected;
}

async function query(text, params) {
  const activePool = getPool();
  if (!activePool) {
    throw new Error('PostgreSQL pool is not configured.');
  }
  return activePool.query(text, params);
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
    connected = false;
    logEvent('info', 'db_pool_closed');
  }
}

module.exports = {
  SEED_NOTES,
  connectWithRetry,
  ensureSchema,
  checkDatabaseHealth,
  isPostgresActive,
  query,
  closePool,
};
