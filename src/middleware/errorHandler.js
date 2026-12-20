'use strict';

function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} does not exist.`,
    availableRoutes: ['GET /', 'GET /notes', 'GET /notes/:id', 'GET /health'],
    requestId: req.requestId,
  });
}

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  process.stderr.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      requestId: req.requestId,
      message: err.message,
    })}\n`
  );

  res.status(statusCode).json({
    error: statusCode >= 500 ? 'Internal Server Error' : err.name || 'Request Error',
    message: statusCode >= 500 ? 'An unexpected error occurred.' : err.message,
    requestId: req.requestId,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
