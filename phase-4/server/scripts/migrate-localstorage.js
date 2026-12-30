// scripts/migrate-localstorage.js
//
// Importa notas exportadas desde localStorage del cliente (Fase 1) a la base de datos SQLite (Fase 2).
//
// Uso:
//   1. Desde el navegador (consola), exportar:
//      JSON.stringify(localStorage.getItem('cranny_notes_v1'))
//   2. Guardar el JSON en un archivo, por ejemplo: notas_export.json
//   3. Ejecutar: node scripts/migrate-localstorage.js notas_export.json [email] [password]
//
// Si se proporcionan email y password, se crea/usa ese usuario para la migración.
// Si no, se usa un usuario por defecto (id: default-user-migrated).

const { db, initDB } = require('../config/db');
const fs = require('fs');

const FILE = process.argv[2];
const EMAIL = process.argv[3];
const PASSWORD = process.argv[4];

if (!FILE) {
  console.error('Uso: node scripts/migrate-localstorage.js <archivo.json> [email] [password]');
  process.exit(1);
}

initDB();

const raw = fs.readFileSync(FILE, 'utf8');
const data = JSON.parse(raw);

let userId = data.userId || 'default-user-migrated';

if (EMAIL) {
  // Intenta buscar usuario existente; si no existe, lo crea (sin hash, solo para migración local demo)
  const { db: database } = require('../config/db');
  const existing = database
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(EMAIL);
  if (existing) {
    userId = existing.id;
  } else {
    const crypto = require('crypto');
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    database
      .prepare(
        'INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)'
      )
      .run(id, EMAIL, PASSWORD ? require('bcryptjs').hashSync(PASSWORD, 10) : '', now);
    userId = id;
    console.log(`Usuario creado: ${EMAIL} (id: ${id})`);
  }
}

let imported = 0;
for (const note of data.notes || []) {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO notes (id, user_id, title, content, favorite, archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  stmt.run(
    note.id,
    userId,
    note.title || '',
    note.content || '',
    note.favorite ? 1 : 0,
    note.archived ? 1 : 0,
    note.createdAt || new Date().toISOString(),
    note.updatedAt || new Date().toISOString()
  );
  imported++;
}

console.log(`Importadas ${imported} notas para el usuario ${userId}`);
