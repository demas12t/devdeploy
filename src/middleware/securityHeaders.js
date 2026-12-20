'use strict';

/**
 * Lightweight baseline security headers without extra runtime dependencies.
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Powered-By', 'DevDeploy');
  next();
}

module.exports = securityHeaders;
