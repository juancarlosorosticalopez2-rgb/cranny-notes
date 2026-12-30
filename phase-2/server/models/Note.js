const { db } = require('../config/db');
const crypto = require('crypto');

function generateId() {
  return crypto.randomUUID();
}

class Note {
  static create({ userId, title, content, favorite = false, archived = false, tagIds = [] }) {
    const id = generateId();
    const now = new Date().toISOString();

    const stmt = db.prepare(
      `INSERT INTO notes (id, user_id, title, content, favorite, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      userId,
      title,
      content,
      favorite ? 1 : 0,
      archived ? 1 : 0,
      now,
      now
    );

    // Asociar etiquetas
    if (tagIds && tagIds.length) {
      const insertTag = db.prepare('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)');
      const insertMany = db.transaction((tags) => {
        for (const tagId of tags) insertTag.run(id, tagId);
      });
      insertMany(tagIds);
    }

    return Note.findById(id, userId);
  }

  static findById(id, userId) {
    const note = db.prepare(
      'SELECT * FROM notes WHERE id = ? AND user_id = ?'
    ).get(id, userId);
    if (!note) return null;
    note.favorite = Boolean(note.favorite);
    note.archived = Boolean(note.archived);
    note.tags = Note.getTags(id);
    return note;
  }

  static getTags(noteId) {
    const rows = db.prepare(
      `SELECT t.id, t.name FROM tags t
       JOIN note_tags nt ON nt.tag_id = t.id
       WHERE nt.note_id = ?`
    ).all(noteId);
    return rows;
  }

  static list({ userId, search = '', favorite, archived, tagId, limit = 100, offset = 0 }) {
    let query = `
      SELECT n.* FROM notes n
      WHERE n.user_id = ?
    `;
    const params = [userId];

    if (search) {
      query += ` AND (n.title LIKE ? OR n.content LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (favorite !== undefined) {
      query += ` AND n.favorite = ?`;
      params.push(favorite ? 1 : 0);
    }

    if (archived !== undefined) {
      query += ` AND n.archived = ?`;
      params.push(archived ? 1 : 0);
    }

    if (tagId) {
      query += ` AND n.id IN (SELECT note_id FROM note_tags WHERE tag_id = ?)`;
      params.push(tagId);
    }

    query += ` ORDER BY n.updated_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const rows = db.prepare(query).all(params);
    return rows.map((n) => {
      n.favorite = Boolean(n.favorite);
      n.archived = Boolean(n.archived);
      n.tags = Note.getTags(n.id);
      return n;
    });
  }

  static update(id, userId, changes) {
    const fields = [];
    const params = [];

    if (changes.title !== undefined) { fields.push('title = ?'); params.push(changes.title); }
    if (changes.content !== undefined) { fields.push('content = ?'); params.push(changes.content); }
    if (changes.favorite !== undefined) { fields.push('favorite = ?'); params.push(changes.favorite ? 1 : 0); }
    if (changes.archived !== undefined) { fields.push('archived = ?'); params.push(changes.archived ? 1 : 0); }

    if (fields.length === 0) return Note.findById(id, userId);

    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id, userId);

    const query = `UPDATE notes SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`;
    db.prepare(query).run(...params);

    // Reemplazar etiquetas si se proporcionan
    if (changes.tagIds !== undefined) {
      db.prepare('DELETE FROM note_tags WHERE note_id = ?').run(id);
      if (changes.tagIds && changes.tagIds.length) {
        const insertTag = db.prepare('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)');
        const insertMany = db.transaction((tags) => {
          for (const tagId of tags) insertTag.run(id, tagId);
        });
        insertMany(changes.tagIds);
      }
    }

    return Note.findById(id, userId);
  }

  static delete(id, userId) {
    const info = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(id, userId);
    return info.changes > 0;
  }

  static toggle(id, userId, field) {
    const row = db.prepare(`SELECT ${field} FROM notes WHERE id = ? AND user_id = ?`).get(id, userId);
    if (!row) return null;
    const newValue = row[field] === 0 ? 1 : 0;
    db.prepare(
      `UPDATE notes SET ${field} = ?, updated_at = ? WHERE id = ? AND user_id = ?`
    ).run(newValue, new Date().toISOString(), id, userId);
    return Note.findById(id, userId);
  }
}

module.exports = Note;
