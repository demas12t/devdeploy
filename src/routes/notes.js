'use strict';

const express = require('express');
const notesStore = require('../data/notesStore');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { tag, category, q } = req.query;
    const [filteredNotes, stats] = await Promise.all([
      notesStore.listNotes({ tag, category, q }),
      notesStore.getStats(),
    ]);

    res.json({
      storage: notesStore.getStorageMode(),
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
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawContent = body.content ?? body.text ?? body.note;
    const rawTitle = body.title;

    if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Field "content" is required and must be a non-empty string.',
        requestId: req.requestId,
      });
    }

    if (rawTitle !== undefined && (typeof rawTitle !== 'string' || rawTitle.trim().length === 0)) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'If provided, field "title" must be a non-empty string.',
        requestId: req.requestId,
      });
    }

    if (rawContent.trim().length > 2000) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Field "content" must not exceed 2000 characters.',
        requestId: req.requestId,
      });
    }

    const createdNote = await notesStore.createNote({
      title: rawTitle,
      content: rawContent,
      category: body.category,
      tags: body.tags,
    });

    return res.status(201).json({
      message: 'Note created successfully',
      storage: notesStore.getStorageMode(),
      note: createdNote,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const note = await notesStore.getNoteById(req.params.id);
    if (!note) {
      return res.status(404).json({
        error: 'Note Not Found',
        message: `No note found with id "${req.params.id}".`,
        requestId: req.requestId,
      });
    }

    return res.json({
      storage: notesStore.getStorageMode(),
      note,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await notesStore.deleteNote(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        error: 'Note Not Found',
        message: `No note found with id "${req.params.id}".`,
        requestId: req.requestId,
      });
    }

    return res.json({
      message: `Note #${req.params.id} deleted successfully`,
      storage: notesStore.getStorageMode(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
