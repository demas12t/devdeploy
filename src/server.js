'use strict';

const config = require('./config/env');
const db = require('./db/pool');
const createApp = require('./app');

let server = null;

async function start() {
  await db.connectWithRetry();

  const app = createApp();
  server = app.listen(config.port, config.host, () => {
    process.stdout.write(
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        event: 'server_started',
        service: config.appName,
        version: config.version,
        week: config.week,
        storage: db.isPostgresActive() ? 'postgresql' : 'in-memory',
        url: `http://${config.host}:${config.port}`,
        environment: config.env,
        hostname: config.hostname,
      })}\n`
    );
  });
}

async function shutdown(signal) {
  process.stdout.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'shutdown_initiated',
      signal,
    })}\n`
  );

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await db.closePool();
    process.stdout.write(
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        event: 'shutdown_complete',
      })}\n`
    );
    process.exit(0);
  } catch (err) {
    process.stderr.write(
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        event: 'shutdown_error',
        message: err.message,
      })}\n`
    );
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start().catch((err) => {
  process.stderr.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      event: 'startup_failed',
      message: err.message,
    })}\n`
  );
  process.exit(1);
});
