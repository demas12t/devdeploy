'use strict';

const os = require('os');
const pkg = require('../../package.json');

const config = Object.freeze({
  appName: 'DevDeploy',
  appSubtitle: 'Automated Multi-Stage Docker & CI/CD Pipeline Hub',
  version: pkg.version,
  week: 1,
  env: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  port: Number.parseInt(process.env.PORT, 10) || 8000,
  hostname: os.hostname(),
});

module.exports = config;
