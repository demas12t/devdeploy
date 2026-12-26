'use strict';

require('dotenv').config({ quiet: true });

const os = require('os');
const pkg = require('../../package.json');

const config = Object.freeze({
  appName: 'DevDeploy',
  appSubtitle: 'Automated Multi-Stage Docker & CI/CD Pipeline Hub',
  version: pkg.version,
  week: 2,
  env: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  port: Number.parseInt(process.env.PORT, 10) || 8000,
  hostname: os.hostname(),
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: process.env.DB_SSL === 'true',
  dbMaxRetries: Number.parseInt(process.env.DB_MAX_RETRIES, 10) || 10,
  dbRetryDelayMs: Number.parseInt(process.env.DB_RETRY_DELAY_MS, 10) || 2000,
  seedSampleNotes: process.env.SEED_SAMPLE_NOTES !== 'false',
});

module.exports = config;
