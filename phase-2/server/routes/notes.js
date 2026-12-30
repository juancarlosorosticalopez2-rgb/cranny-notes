const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { validateNotesInput } = require('../middleware/validation');
const Note = require('../models/Note');

// GET /api/notes
router.get('/', authenticate, (_req, res) => {
  try {
    const notes = Note.list({
      userId: req.user.id,
      search: req.query.search || '',
      favorite:
        req.query.favorite === 'true' ? true : req.query.favorite === 'false' ? false : undefined,
      archived:
        req.query.archived === 'true' ? true : req.query.archived === 'false' ? false : undefined,
      tagId: req.query.tag || undefined,
    });
    return res.json({ notes });
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener notas' });
  }
});

// GET /api/notes/:id
router.get('/:id', authenticate, (_req, res) => {
  try {
    const note = Note.findById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener nota' });
  }
});

// POST /api/notes
router.post('/', authenticate, validateNotesInput, (_req, res) => {
  try {
    const { title, content, favorite, archived, tagIds } = req.body;
    const note = Note.create({
      userId: req.user.id,
      title: title.trim(),
      content: content.trim(),
      favorite: Boolean(favorite),
      archived: Boolean(archived),
      tagIds: Array.isArray(tagIds) ? tagIds : [],
    });
    return res.status(201).json({ note });
  } catch (err) {
    return res.status(500).json({ error: 'Error al crear nota' });
  }
});

// PUT /api/notes/:id
router.put('/:id', authenticate, validateNotesInput, (_req, res) => {
  try {
    const { title, content, favorite, archived, tagIds } = req.body;
    const note = Note.update(req.params.id, req.user.id, {
      title: title.trim(),
      content: content.trim(),
      favorite: Boolean(favorite),
      archived: Boolean(archived),
      tagIds: Array.isArray(tagIds) ? tagIds : undefined,
    });
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    return res.status(500).json({ error: 'Error al actualizar nota' });
  }
});

// DELETE /api/notes/:id
router.delete('/:id', authenticate, (_req, res) => {
  try {
    const deleted = Note.delete(req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Error al eliminar nota' });
  }
});

// PATCH /api/notes/:id/favorite
router.patch('/:id/favorite', authenticate, (_req, res) => {
  try {
    const note = Note.toggle(req.params.id, req.user.id, 'favorite');
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    return res.status(500).json({ error: 'Error al actualizar favorito' });
  }
});

// PATCH /api/notes/:id/archived
router.patch('/:id/archived', authenticate, (_req, res) => {
  try {
    const note = Note.toggle(req.params.id, req.user.id, 'archived');
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    return res.status(500).json({ error: 'Error al archivar nota' });
  }
});

module.exports = router;
