const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { authenticate } = require('../middleware/auth');
const Attachment = require('../models/Attachment');
const Note = require('../models/Note');

const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'data', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    const unique = crypto.randomUUID();
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf', 'text/plain', 'text/markdown',
      'application/json',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de archivo no permitido'), false);
    }
  },
});

// POST /api/attachments (subir archivo a una nota)
router.post('/', authenticate, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se proporcionó archivo' });
    }
    const { noteId } = req.body;
    if (!noteId) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'noteId es requerido' });
    }

    const note = Note.findById(noteId, req.user.id);
    if (!note) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Nota no encontrada' });
    }

    const attachment = Attachment.create({
      noteId,
      userId: req.user.id,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
    });

    return res.status(201).json({ attachment });
  } catch (err) {
    return res.status(500).json({ error: 'Error al subir archivo' });
  }
});

// GET /api/attachments?noteId=...
router.get('/', authenticate, (req, res) => {
  try {
    const { noteId } = req.query;
    if (!noteId) {
      return res.status(400).json({ error: 'noteId es requerido' });
    }
    const attachments = Attachment.listByNote(noteId, req.user.id);
    return res.json({ attachments });
  } catch (err) {
    return res.status(500).json({ error: 'Error al obtener adjuntos' });
  }
});

// DELETE /api/attachments/:id
router.delete('/:id', authenticate, (req, res) => {
  try {
    const result = Attachment.delete(req.params.id, req.user.id);
    if (!result) return res.status(404).json({ error: 'Adjunto no encontrado' });
    if (result.path && fs.existsSync(result.path)) {
      fs.unlinkSync(result.path);
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: 'Error al eliminar adjunto' });
  }
});

module.exports = router;
