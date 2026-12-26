'use strict';

const path = require('path');
const express = require('express');
const config = require('../config/env');
const notesStore = require('../data/notesStore');

const router = express.Router();
const DASHBOARD_PATH = path.join(__dirname, '..', 'public', 'index.html');

async function buildWelcomePayload() {
  const stats = await notesStore.getStats();
  return {
    app: config.appName,
    subtitle: config.appSubtitle,
    message: `Welcome to ${config.appName} — ${config.appSubtitle}`,
    version: config.version,
    week: config.week,
    milestone: 'Week 2: App + Database with Docker Compose',
    runtime: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      hostname: config.hostname,
      environment: config.env,
      uptimeSeconds: Number(process.uptime().toFixed(2)),
    },
    notesSummary: {
      storage: notesStore.getStorageMode(),
      total: stats.total,
      categories: stats.categories,
    },
    endpoints: [
      { method: 'GET', path: '/', description: 'Welcome hub (HTML dashboard or JSON API)' },
      { method: 'GET', path: '/notes', description: 'List persisted notes (supports ?tag=, ?category=, ?q=)' },
      { method: 'POST', path: '/notes', description: 'Create and persist a new note in PostgreSQL' },
      { method: 'GET', path: '/notes/:id', description: 'Retrieve a single note by numeric ID' },
      { method: 'DELETE', path: '/notes/:id', description: 'Delete a note by numeric ID' },
      { method: 'GET', path: '/health', description: 'Service & PostgreSQL liveness health check' },
    ],
  };
}

router.get('/', async (req, res, next) => {
  try {
    const acceptHeader = (req.get('accept') || '').toLowerCase();
    const wantsHtml =
      req.query.format !== 'json' &&
      acceptHeader.includes('text/html');

    if (wantsHtml) {
      return res.sendFile(DASHBOARD_PATH);
    }

    const payload = await buildWelcomePayload();
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

module.exports = {
  router,
  buildWelcomePayload,
};
