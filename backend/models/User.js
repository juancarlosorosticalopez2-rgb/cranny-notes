const { db } = require('../config/db');
const crypto = require('crypto');

function generateId() {
  return crypto.randomUUID();
}

class User {
  static create({ email, passwordHash }) {
    const id = generateId();
    const now = new Date().toISOString();
    const stmt = db.prepare(
      'INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)'
    );
    stmt.run(id, email, passwordHash, now);
    return { id, email, created_at: now };
  }

  static findByEmail(email) {
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  }

  static findById(id) {
    return db.prepare('SELECT id, email, created_at FROM users WHERE id = ?').get(id);
  }
}

module.exports = User;
