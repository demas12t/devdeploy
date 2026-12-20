# Week 1 — Lean Alpine production image (Stretch Goal: slim base image)
FROM node:20-alpine

LABEL org.opencontainers.image.title="DevDeploy" \
      org.opencontainers.image.description="Automated Multi-Stage Docker & CI/CD Pipeline Hub — SkillMe Week 1" \
      org.opencontainers.image.authors="El Adj Malick Adrien Sosthène DIOUF" \
      org.opencontainers.image.version="1.0.0"

# Runtime configuration
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8000

WORKDIR /app

# Copy lockfiles first for optimal Docker layer caching
COPY --chown=node:node package.json package-lock.json ./

# Install production dependencies deterministically and clean npm cache
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source with least-privilege ownership
COPY --chown=node:node src ./src

# Drop root privileges
USER node

EXPOSE 8000

# Native container health probe using Node's built-in http module (no curl bloat)
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "const http=require('http');http.get('http://127.0.0.1:8000/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1));"

CMD ["node", "src/server.js"]
