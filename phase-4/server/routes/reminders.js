const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Reminder = require('../models/Reminder');
const Note = require('../models/Note');

// GET /api/reminders?noteId=...
router.get('/', authenticate, (req, res) => {
  try {
    const { noteId } = req.query;
    if (!noteId) {
      return res.status(400).json({ error: 'noteId es requerido' });
    }
    const note = Note.findById(noteId, req.user.id);
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    const reminders = Reminder.listByNote(noteId, req.user.id);
    return res.json({ reminders });
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener recordatorios' });
  }
});

// POST /api/reminders
router.post('/', authenticate, (req, res) => {
  try {
    const { noteId, remindAt } = req.body;
    if (!noteId || !remindAt) {
      return res.status(400).json({ error: 'noteId y remindAt son requeridos' });
    }
    const note = Note.findById(noteId, req.user.id);
    if (!note) return res.status(404).json({ error: 'Nota no encontrada' });
    const reminder = Reminder.create({ noteId, userId: req.user.id, remindAt });
    return res.status(201).json({ reminder });
  } catch (err) {
    return res.status(500).json({ error: 'Error al crear recordatorio' });
  }
});

// DELETE /api/reminders/:id
router.delete('/:id', authenticate, (req, res) => {
  try {
    const deleted = Reminder.delete(req.params.id, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'Recordatorio no encontrado' });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Error al eliminar recordatorio' });
  }
});

// GET /api/reminders/pending (recordatorios pendientes para envío)
router.get('/pending', authenticate, (req, res) => {
  try {
    const pending = Reminder.listPending();
    return res.json({ reminders: pending });
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener recordatorios pendientes' });
  }
});

// POST /api/reminders/:id/sent (marcar como enviado)
router.post('/:id/sent', authenticate, (req, res) => {
  try {
    Reminder.markSent(req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Error al marcar recordatorio como enviado' });
  }
});

module.exports = router;
