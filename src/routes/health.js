'use strict';

const express = require('express');
const config = require('../config/env');

const router = express.Router();

router.get('/', (req, res) => {
  const memoryUsage = process.memoryUsage();

  res.status(200).json({
    status: 'ok',
    service: config.appName.toLowerCase(),
    version: config.version,
    environment: config.env,
    hostname: config.hostname,
    uptimeSeconds: Number(process.uptime().toFixed(2)),
    memoryMB: {
      rss: Number((memoryUsage.rss / 1024 / 1024).toFixed(2)),
      heapUsed: Number((memoryUsage.heapUsed / 1024 / 1024).toFixed(2)),
    },
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
