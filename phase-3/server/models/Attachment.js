const { db } = require('../config/db');
const crypto = require('crypto');

function generateId() {
  return crypto.randomUUID();
}

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    noteId: row.note_id,
    userId: row.user_id,
    filename: row.filename,
    originalName: row.original_name,
    mimeType: row.mime_type,
    size: row.size,
    path: row.path,
    createdAt: row.created_at,
  };
}

class Attachment {
  static create({ noteId, userId, filename, originalName, mimeType, size, path }) {
    const id = generateId();
    const now = new Date().toISOString();
    const stmt = db.prepare(
      `INSERT INTO attachments (id, note_id, user_id, filename, original_name, mime_type, size, path, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(id, noteId, userId, filename, originalName, mimeType, size, path, now);
    return { id, noteId, userId, filename, originalName, mimeType, size, path, createdAt: now };
  }

  static listByNote(noteId, userId) {
    return db.prepare(
      'SELECT * FROM attachments WHERE note_id = ? AND user_id = ? ORDER BY created_at DESC'
    ).all(noteId, userId).map(mapRow);
  }

  static findById(id, userId) {
    return mapRow(
      db.prepare('SELECT * FROM attachments WHERE id = ? AND user_id = ?').get(id, userId)
    );
  }

  static delete(id, userId) {
    const row = db.prepare('SELECT path FROM attachments WHERE id = ? AND user_id = ?').get(id, userId);
    if (!row) return null;
    const info = db.prepare('DELETE FROM attachments WHERE id = ? AND user_id = ?').run(id, userId);
    return { deleted: info.changes > 0, path: row.path };
  }
}

module.exports = Attachment;
