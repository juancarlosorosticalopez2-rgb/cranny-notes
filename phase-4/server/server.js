require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Configuración de base de datos (local de Fase 4)
const { initDB } = require('./config/db');

initDB();

// Rutas (locales)
const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const tagsRoutes = require('./routes/tags');
const attachmentsRoutes = require('./routes/attachments');
const remindersRoutes = require('./routes/reminders');
const exportRoutes = require('./routes/export');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/tags', tagsRoutes);
app.use('/api/attachments', attachmentsRoutes);
app.use('/api/reminders', remindersRoutes);
app.use('/api/export', exportRoutes);

// Servir archivos subidos
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, 'data', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cranny-notes-api', phase: 4 });
});

// Servir interfaz web CrannyNotes desde ../client
const clientDir = path.join(__dirname, '..', 'client');
app.use(express.static(clientDir));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
  return res.sendFile(path.join(clientDir, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor' });
});

if (require.main === module) {
  // 0.0.0.0 es obligatorio para que Render/Docker enruten el tráfico público.
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CrannyNotes (API + Interfaz PWA) escuchando en http://0.0.0.0:${PORT}`);
  });
}

module.exports = app;
