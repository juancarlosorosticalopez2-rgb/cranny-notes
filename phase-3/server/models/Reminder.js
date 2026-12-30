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
    remindAt: row.remind_at,
    sent: Boolean(row.sent),
    createdAt: row.created_at,
  };
}

class Reminder {
  static create({ noteId, userId, remindAt }) {
    const id = generateId();
    const now = new Date().toISOString();
    const stmt = db.prepare(
      'INSERT INTO reminders (id, note_id, user_id, remind_at, sent, created_at) VALUES (?, ?, ?, ?, 0, ?)'
    );
    stmt.run(id, noteId, userId, remindAt, now);
    return { id, noteId, userId, remindAt, sent: false, createdAt: now };
  }

  static listByNote(noteId, userId) {
    return db.prepare(
      'SELECT * FROM reminders WHERE note_id = ? AND user_id = ? ORDER BY remind_at ASC'
    ).all(noteId, userId).map(mapRow);
  }

  static listPending() {
    const now = new Date().toISOString();
    return db.prepare(
      'SELECT * FROM reminders WHERE sent = 0 AND remind_at <= ? ORDER BY remind_at ASC'
    ).all(now).map(mapRow);
  }

  static markSent(id) {
    db.prepare('UPDATE reminders SET sent = 1 WHERE id = ?').run(id);
  }

  static delete(id, userId) {
    const info = db.prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?').run(id, userId);
    return info.changes > 0;
  }
}

module.exports = Reminder;
