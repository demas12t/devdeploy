'use strict';

const express = require('express');
const config = require('../config/env');
const db = require('../db/pool');

const router = express.Router();

router.get('/', async (req, res) => {
  const memoryUsage = process.memoryUsage();
  const dbHealth = await db.checkDatabaseHealth();
  const isHealthy = dbHealth.connected;

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'error',
    service: config.appName.toLowerCase(),
    version: config.version,
    environment: config.env,
    hostname: config.hostname,
    storage: dbHealth.engine,
    database: dbHealth,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    memoryMB: {
      rss: Number((memoryUsage.rss / 1024 / 1024).toFixed(2)),
      heapUsed: Number((memoryUsage.heapUsed / 1024 / 1024).toFixed(2)),
    },
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
