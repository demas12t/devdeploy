'use strict';

const express = require('express');
const notesStore = require('../data/notesStore');

const router = express.Router();

router.get('/', (req, res) => {
  const { tag, category, q } = req.query;
  const filteredNotes = notesStore.listNotes({ tag, category, q });
  const stats = notesStore.getStats();

  res.json({
    storage: 'in-memory',
    count: filteredNotes.length,
    total: stats.total,
    filters: {
      tag: tag || null,
      category: category || null,
      q: q || null,
    },
    availableTags: stats.tags,
    notes: filteredNotes,
  });
});

router.get('/:id', (req, res) => {
  const note = notesStore.getNoteById(req.params.id);
  if (!note) {
    return res.status(404).json({
      error: 'Note Not Found',
      message: `No note found with id "${req.params.id}".`,
      requestId: req.requestId,
    });
  }

  return res.json({ note });
});

module.exports = router;
