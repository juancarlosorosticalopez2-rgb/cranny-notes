const { db } = require('../config/db');
const crypto = require('crypto');

function generateId() {
  return crypto.randomUUID();
}

class Tag {
  static create({ userId, name }) {
    const id = generateId();
    const now = new Date().toISOString();
    const stmt = db.prepare(
      'INSERT INTO tags (id, user_id, name, created_at) VALUES (?, ?, ?, ?)'
    );
    stmt.run(id, userId, name, now);
    return { id, userId, name, created_at: now };
  }

  static listByUser(userId) {
    return db.prepare('SELECT * FROM tags WHERE user_id = ? ORDER BY name ASC').all(userId);
  }

  static findById(id, userId) {
    return db.prepare('SELECT * FROM tags WHERE id = ? AND user_id = ?').get(id, userId);
  }

  static delete(id, userId) {
    const info = db.prepare('DELETE FROM tags WHERE id = ? AND user_id = ?').run(id, userId);
    return info.changes > 0;
  }
}

module.exports = Tag;
