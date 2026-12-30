const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Note = require('../models/Note');

// GET /api/export?format=json|markdown|txt&noteId=...
router.get('/', authenticate, (req, res) => {
  try {
    const { format = 'json', noteId } = req.query;

    let notes;
    if (noteId) {
      const note = Note.findById(noteId, req.user.id);
      if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
      notes = [note];
    } else {
      notes = Note.list({ userId: req.user.id });
    }

    if (format === 'json') {
      return res.json({ notes, exportedAt: new Date().toISOString() });
    }

    if (format === 'markdown') {
      const md = notes.map((n) => {
        const tags = (n.tags || []).map((t) => `#${t.name}`).join(' ');
        return `## ${n.title}\n\n${n.content}\n\n${tags}\n\n---\n`;
      }).join('\n');
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="cranny-notas-${new Date().toISOString().slice(0, 10)}.md"`);
      return res.send(md);
    }

    if (format === 'txt') {
      const txt = notes.map((n) => {
        return `Título: ${n.title}\nFecha: ${n.updatedAt}\nContenido:\n${n.content}\n\n---\n`;
      }).join('\n');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="cranny-notas-${new Date().toISOString().slice(0, 10)}.txt"`);
      return res.send(txt);
    }

    return res.status(400).json({ error: 'Formato no soportado. Usa json, markdown o txt' });
  } catch (err) {
    return res.status(500).json({ error: 'Error al exportar' });
  }
});

module.exports = router;
