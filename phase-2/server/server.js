require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./config/db');
const { rateLimit } = require('./middleware/rateLimit');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const notesRoutes = require('./routes/notes');
const tagsRoutes = require('./routes/tags');

const app = express();
const PORT = process.env.PORT || 3000;

// Inicializar base de datos (crea tablas si no existen)
initDB();

// Middleware global
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(rateLimit(100, 60 * 1000)); // 100 solicitudes por minuto por IP

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/tags', tagsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cranny-notes-api' });
});

// Manejador de errores centralizado
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`CrannyNotes API escuchando en http://localhost:${PORT}`);
});
