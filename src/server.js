'use strict';

const config = require('./config/env');
const createApp = require('./app');

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  process.stdout.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'server_started',
      service: config.appName,
      version: config.version,
      url: `http://${config.host}:${config.port}`,
      environment: config.env,
      hostname: config.hostname,
    })}\n`
  );
});

function shutdown(signal) {
  process.stdout.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      event: 'shutdown_initiated',
      signal,
    })}\n`
  );

  server.close((err) => {
    if (err) {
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

    process.stdout.write(
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        event: 'shutdown_complete',
      })}\n`
    );
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
