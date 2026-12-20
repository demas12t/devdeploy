'use strict';

const express = require('express');
const config = require('../config/env');
const notesStore = require('../data/notesStore');

const router = express.Router();

function buildWelcomePayload() {
  const stats = notesStore.getStats();
  return {
    app: config.appName,
    subtitle: config.appSubtitle,
    message: `Welcome to ${config.appName} — ${config.appSubtitle}`,
    version: config.version,
    week: config.week,
    milestone: 'Week 1: Git Basics & Your First Dockerfile',
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      hostname: config.hostname,
      environment: config.env,
      uptimeSeconds: Number(process.uptime().toFixed(2)),
    },
    notesSummary: {
      storage: 'in-memory',
      total: stats.total,
      categories: stats.categories,
    },
    endpoints: [
      { method: 'GET', path: '/', description: 'Welcome hub (HTML dashboard or JSON API)' },
      { method: 'GET', path: '/notes', description: 'List in-memory DevOps notes (supports ?tag=, ?category=, ?q=)' },
      { method: 'GET', path: '/notes/:id', description: 'Retrieve a single note by numeric ID' },
      { method: 'GET', path: '/health', description: 'Service liveness & telemetry health check' },
    ],
  };
}

router.get('/', (req, res) => {
  res.json(buildWelcomePayload());
});

module.exports = {
  router,
  buildWelcomePayload,
};
