const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Note = require('../models/Note');

// GET /api/notes
router.get('/', authenticate, (req, res) => {
  try {
    const notes = Note.listByUser(req.user.id, {
      search: req.query.search || '',
      favorite: req.query.favorite === 'true' ? true : req.query.favorite === 'false' ? false : undefined,
      archived: req.query.archived === 'true' ? true : req.query.archived === 'false' ? false : undefined,
    });
    return res.json({ notes });
  } catch (err) {
    console.error('List notes error:', err.message);
    return res.status(500).json({ error: 'Error al obtener notas' });
  }
});

// GET /api/notes/:id
router.get('/:id', authenticate, (req, res) => {
  try {
    const note = Note.findById(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    console.error('Get note error:', err.message);
    return res.status(500).json({ error: 'Error al obtener nota' });
  }
});

// POST /api/notes
router.post('/', authenticate, (req, res) => {
  try {
    const { title, content, favorite = false, archived = false } = req.body;
    if (!title || title.trim() === '') {
      return res.status(400).json({ error: 'El título es requerido' });
    }
    const note = Note.create({
      userId: req.user.id,
      title: title.trim(),
      content: content ? content.trim() : '',
      favorite: Boolean(favorite),
      archived: Boolean(archived),
    });
    return res.status(201).json({ note });
  } catch (err) {
    console.error('Create note error:', err.message);
    return res.status(500).json({ error: 'Error al crear nota' });
  }
});

// PUT /api/notes/:id
router.put('/:id', authenticate, (req, res) => {
  try {
    const { title, content, favorite, archived } = req.body;
    const note = Note.update(req.params.id, req.user.id, {
      title: title !== undefined ? title.trim() : undefined,
      content: content !== undefined ? content.trim() : undefined,
      favorite: favorite !== undefined ? Boolean(favorite) : undefined,
      archived: archived !== undefined ? Boolean(archived) : undefined,
    });
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    console.error('Update note error:', err.message);
    return res.status(500).json({ error: 'Error al actualizar nota' });
  }
});

// DELETE /api/notes/:id
router.delete('/:id', authenticate, (req, res) => {
  try {
    const deleted = Note.delete(req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Delete note error:', err.message);
    return res.status(500).json({ error: 'Error al eliminar nota' });
  }
});

// PATCH /api/notes/:id/favorite
router.patch('/:id/favorite', authenticate, (req, res) => {
  try {
    const note = Note.toggle(req.params.id, req.user.id, 'favorite');
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    console.error('Toggle favorite error:', err.message);
    return res.status(500).json({ error: 'Error al actualizar favorito' });
  }
});

// PATCH /api/notes/:id/archived
router.patch('/:id/archived', authenticate, (req, res) => {
  try {
    const note = Note.toggle(req.params.id, req.user.id, 'archived');
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    return res.json({ note });
  } catch (err) {
    console.error('Toggle archived error:', err.message);
    return res.status(500).json({ error: 'Error al archivar nota' });
  }
});

module.exports = router;
