const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Tag = require('../models/Tag');

// GET /api/tags
router.get('/', authenticate, (_req, res) => {
  try {
    const tags = Tag.listByUser(req.user.id);
    return res.json({ tags });
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener etiquetas' });
  }
});

// POST /api/tags
router.post('/', authenticate, (_req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Nombre de etiqueta requerido' });
    }
    const tag = Tag.create({ userId: req.user.id, name: name.trim() });
    return res.status(201).json({ tag });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'La etiqueta ya existe' });
    }
    return res.status(500).json({ error: 'Error al crear etiqueta' });
  }
});

// DELETE /api/tags/:id
router.delete('/:id', authenticate, (_req, res) => {
  try {
    const deleted = Tag.delete(req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'Etiqueta no encontrada' });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Error al eliminar etiqueta' });
  }
});

module.exports = router;
