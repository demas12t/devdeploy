'use strict';

const path = require('path');
const express = require('express');
const requestLogger = require('./middleware/requestLogger');
const securityHeaders = require('./middleware/securityHeaders');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { router: indexRouter } = require('./routes/index');
const notesRouter = require('./routes/notes');
const healthRouter = require('./routes/health');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(requestLogger);
  app.use(express.json({ limit: '64kb' }));
  app.use('/assets', express.static(path.join(__dirname, 'public')));

  app.use('/', indexRouter);
  app.use('/notes', notesRouter);
  app.use('/health', healthRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
