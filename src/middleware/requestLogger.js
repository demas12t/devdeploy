'use strict';

const crypto = require('crypto');

/**
 * Structured HTTP request logger writing to stdout for `docker logs` observability.
 */
function requestLogger(req, res, next) {
  const startNs = process.hrtime.bigint();
  const requestId = req.get('x-request-id') || crypto.randomBytes(6).toString('hex');

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    const logEntry = {
      timestamp: new Date().toISOString(),
      level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      ip: req.ip,
    };

    process.stdout.write(`${JSON.stringify(logEntry)}\n`);
  });

  next();
}

module.exports = requestLogger;
