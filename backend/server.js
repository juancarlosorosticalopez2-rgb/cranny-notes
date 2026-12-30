require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Configuración de base de datos
const { db } = require('./config/db');

// Rutas
const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware global
app.use(cors({
  origin: ['*'],
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));

// Rutas de la API (SIEMPRE primero)
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cranny-notes-api', version: '1.0.0' });
});

// Servir archivos estáticos del cliente (CSS, JS, SW, imágenes, manifest)
// ESTO DEBE IR ANTES DEL FALLBACK SPA
const clientDir = path.join(__dirname, '..', 'frontend');
app.use(express.static(clientDir));

// Fallback a index.html solo para rutas que NO son archivos estáticos ni API
app.get('*', (_req, res, next) => {
  if (_req.path.startsWith('/api') || _req.path.startsWith('/uploads')) {
    return next();
  }
  res.sendFile(path.join(clientDir, 'index.html'));
});

// Manejador de errores centralizado
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`CrannyNotes API escuchando en http://0.0.0.0:${PORT}`);
});
