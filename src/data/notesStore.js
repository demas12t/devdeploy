'use strict';

/**
 * In-memory notes repository for Week 1.
 * Isolated behind a repository interface so Week 2 can swap in PostgreSQL cleanly.
 */
const INITIAL_NOTES = [
  {
    id: 1,
    title: 'Bind Container Services to 0.0.0.0',
    content:
      'Always listen on 0.0.0.0 inside Docker containers rather than localhost (127.0.0.1), otherwise port forwarding (-p 8000:8000) cannot route traffic from the host.',
    category: 'docker',
    tags: ['docker', 'networking', 'best-practice'],
    createdAt: '2026-12-20T09:00:00.000Z',
  },
  {
    id: 2,
    title: 'Optimize Dockerfile Layer Caching',
    content:
      'Copy package.json and package-lock.json first and run npm ci before copying application source files so Docker reuses cached dependency layers across rebuilds.',
    category: 'docker',
    tags: ['dockerfile', 'caching', 'performance'],
    createdAt: '2026-12-20T09:15:00.000Z',
  },
  {
    id: 3,
    title: 'Use Slim Alpine Base Images',
    content:
      'Switching from node:20 to node:20-alpine drastically shrinks image footprint, lowers attack surface, and accelerates CI/CD pulls and cloud deployments.',
    category: 'security',
    tags: ['alpine', 'security', 'optimization'],
    createdAt: '2026-12-20T09:30:00.000Z',
  },
  {
    id: 4,
    title: 'Atomic Git Commits Tell a Story',
    content:
      'Small, focused Conventional Commits (chore, feat, build, docs) make code reviews effortless, simplify git bisect debugging, and enable automated changelogs.',
    category: 'git',
    tags: ['git', 'workflow', 'devops'],
    createdAt: '2026-12-20T09:45:00.000Z',
  },
  {
    id: 5,
    title: 'Run Containers as Non-Root Users',
    content:
      'Dropping root privileges with USER node limits container breakout blast radius and aligns with CIS Docker Benchmark hardening guidelines.',
    category: 'security',
    tags: ['security', 'docker', 'hardening'],
    createdAt: '2026-12-20T10:00:00.000Z',
  },
  {
    id: 6,
    title: 'Handle SIGTERM for Graceful Shutdown',
    content:
      'Listening for SIGTERM and closing the HTTP server cleanly ensures zero-downtime rolling deployments and instant container stops on docker stop.',
    category: 'operations',
    tags: ['nodejs', 'reliability', 'containers'],
    createdAt: '2026-12-20T10:15:00.000Z',
  },
];

let notes = INITIAL_NOTES.map((note) => ({ ...note, tags: [...note.tags] }));

function listNotes({ tag, category, q } = {}) {
  let result = notes;

  if (tag) {
    const normalizedTag = String(tag).trim().toLowerCase();
    result = result.filter((note) =>
      note.tags.some((t) => t.toLowerCase() === normalizedTag)
    );
  }

  if (category) {
    const normalizedCategory = String(category).trim().toLowerCase();
    result = result.filter(
      (note) => note.category.toLowerCase() === normalizedCategory
    );
  }

  if (q) {
    const query = String(q).trim().toLowerCase();
    result = result.filter(
      (note) =>
        note.title.toLowerCase().includes(query) ||
        note.content.toLowerCase().includes(query) ||
        note.tags.some((t) => t.toLowerCase().includes(query))
    );
  }

  return result;
}

function getNoteById(id) {
  const numericId = Number.parseInt(id, 10);
  if (Number.isNaN(numericId)) return null;
  return notes.find((note) => note.id === numericId) || null;
}

function getStats() {
  const categories = {};
  const tagSet = new Set();

  for (const note of notes) {
    categories[note.category] = (categories[note.category] || 0) + 1;
    for (const tag of note.tags) {
      tagSet.add(tag);
    }
  }

  return {
    total: notes.length,
    categories,
    tags: Array.from(tagSet).sort(),
  };
}

function resetNotes() {
  notes = INITIAL_NOTES.map((note) => ({ ...note, tags: [...note.tags] }));
}

module.exports = {
  listNotes,
  getNoteById,
  getStats,
  resetNotes,
};
