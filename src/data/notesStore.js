'use strict';

const db = require('../db/pool');

/**
 * Notes repository supporting PostgreSQL (Week 2+) with an automatic
 * in-memory fallback when DATABASE_URL is unset (useful for local & unit tests).
 */
let memoryNotes = db.SEED_NOTES.map((note, idx) => ({
  id: idx + 1,
  ...note,
  tags: [...note.tags],
  createdAt: new Date(Date.UTC(2026, 11, 20, 9, idx * 15, 0)).toISOString(),
}));
let nextMemoryId = memoryNotes.length + 1;

function mapRow(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : row.created_at,
  };
}

function getStorageMode() {
  return db.isPostgresActive() ? 'postgresql' : 'in-memory';
}

function normalizeTags(rawTags) {
  if (!rawTags) return [];
  const arr = Array.isArray(rawTags)
    ? rawTags
    : String(rawTags).split(',');

  const cleaned = arr
    .map((t) => String(t).trim().toLowerCase().replace(/^#/, ''))
    .filter((t) => t.length > 0 && t.length <= 32);

  return Array.from(new Set(cleaned)).slice(0, 8);
}

function normalizeCategory(rawCategory) {
  if (!rawCategory) return 'devops';
  const cleaned = String(rawCategory)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || 'devops';
}

async function listNotes({ tag, category, q } = {}) {
  if (db.isPostgresActive()) {
    const conditions = [];
    const params = [];

    if (tag) {
      params.push(String(tag).trim().toLowerCase());
      conditions.push(`$${params.length} = ANY(tags)`);
    }

    if (category) {
      params.push(String(category).trim().toLowerCase());
      conditions.push(`LOWER(category) = $${params.length}`);
    }

    if (q) {
      params.push(`%${String(q).trim().toLowerCase()}%`);
      conditions.push(
        `(LOWER(title) LIKE $${params.length} OR LOWER(content) LIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(tags) AS t WHERE LOWER(t) LIKE $${params.length}))`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await db.query(
      `SELECT id, title, content, category, tags, created_at
       FROM notes
       ${whereClause}
       ORDER BY id DESC`,
      params
    );

    return rows.map(mapRow);
  }

  let result = [...memoryNotes].sort((a, b) => b.id - a.id);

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
    const queryStr = String(q).trim().toLowerCase();
    result = result.filter(
      (note) =>
        note.title.toLowerCase().includes(queryStr) ||
        note.content.toLowerCase().includes(queryStr) ||
        note.tags.some((t) => t.toLowerCase().includes(queryStr))
    );
  }

  return result;
}

async function getNoteById(id) {
  const numericId = Number.parseInt(id, 10);
  if (Number.isNaN(numericId) || numericId <= 0) return null;

  if (db.isPostgresActive()) {
    const { rows } = await db.query(
      'SELECT id, title, content, category, tags, created_at FROM notes WHERE id = $1',
      [numericId]
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  return memoryNotes.find((note) => note.id === numericId) || null;
}

async function createNote({ title, content, category, tags }) {
  const cleanContent = String(content).trim();
  const cleanTitle =
    title && String(title).trim().length > 0
      ? String(title).trim().slice(0, 160)
      : cleanContent.slice(0, 60) + (cleanContent.length > 60 ? '...' : '');
  const cleanCategory = normalizeCategory(category);
  const cleanTags = normalizeTags(tags);

  if (db.isPostgresActive()) {
    const { rows } = await db.query(
      `INSERT INTO notes (title, content, category, tags)
       VALUES ($1, $2, $3, $4)
       RETURNING id, title, content, category, tags, created_at`,
      [cleanTitle, cleanContent, cleanCategory, cleanTags]
    );
    return mapRow(rows[0]);
  }

  const newNote = {
    id: nextMemoryId,
    title: cleanTitle,
    content: cleanContent,
    category: cleanCategory,
    tags: cleanTags,
    createdAt: new Date().toISOString(),
  };
  nextMemoryId += 1;
  memoryNotes.push(newNote);
  return newNote;
}

async function deleteNote(id) {
  const numericId = Number.parseInt(id, 10);
  if (Number.isNaN(numericId) || numericId <= 0) return false;

  if (db.isPostgresActive()) {
    const { rowCount } = await db.query('DELETE FROM notes WHERE id = $1', [numericId]);
    return rowCount > 0;
  }

  const before = memoryNotes.length;
  memoryNotes = memoryNotes.filter((note) => note.id !== numericId);
  return memoryNotes.length < before;
}

async function getStats() {
  if (db.isPostgresActive()) {
    const [totalRes, catRes, tagRes] = await Promise.all([
      db.query('SELECT COUNT(*)::int AS total FROM notes'),
      db.query('SELECT category, COUNT(*)::int AS count FROM notes GROUP BY category'),
      db.query('SELECT DISTINCT unnest(tags) AS tag FROM notes ORDER BY tag'),
    ]);

    const categories = {};
    for (const row of catRes.rows) {
      categories[row.category] = row.count;
    }

    return {
      total: totalRes.rows[0].total,
      categories,
      tags: tagRes.rows.map((r) => r.tag),
    };
  }

  const categories = {};
  const tagSet = new Set();

  for (const note of memoryNotes) {
    categories[note.category] = (categories[note.category] || 0) + 1;
    for (const tag of note.tags) {
      tagSet.add(tag);
    }
  }

  return {
    total: memoryNotes.length,
    categories,
    tags: Array.from(tagSet).sort(),
  };
}

function resetMemoryNotes() {
  memoryNotes = db.SEED_NOTES.map((note, idx) => ({
    id: idx + 1,
    ...note,
    tags: [...note.tags],
    createdAt: new Date(Date.UTC(2026, 11, 20, 9, idx * 15, 0)).toISOString(),
  }));
  nextMemoryId = memoryNotes.length + 1;
}

module.exports = {
  getStorageMode,
  listNotes,
  getNoteById,
  createNote,
  deleteNote,
  getStats,
  resetMemoryNotes,
};
