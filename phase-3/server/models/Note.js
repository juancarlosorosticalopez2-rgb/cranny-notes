const { db } = require('../config/db');
const crypto = require('crypto');

function generateId() {
  return crypto.randomUUID();
}

function mapNote(note) {
  if (!note) return null;
  const tags = db.prepare(
    `SELECT t.id, t.name FROM tags t
     JOIN note_tags nt ON nt.tag_id = t.id
     WHERE nt.note_id = ?`
  ).all(note.id);

  const reminders = db.prepare(
    'SELECT id, note_id AS noteId, remind_at AS remindAt, sent, created_at AS createdAt FROM reminders WHERE note_id = ? ORDER BY remind_at ASC'
  ).all(note.id);

  const attachments = db.prepare(
    'SELECT id, note_id AS noteId, filename, original_name AS originalName, mime_type AS mimeType, size, created_at AS createdAt FROM attachments WHERE note_id = ? ORDER BY created_at DESC'
  ).all(note.id);

  return {
    id: note.id,
    userId: note.user_id,
    title: note.title || '',
    content: note.content || '',
    favorite: Boolean(note.favorite),
    archived: Boolean(note.archived),
    pinned: Boolean(note.pinned),
    locked: Boolean(note.locked),
    readonly: Boolean(note.readonly),
    localOnly: Boolean(note.local_only),
    trashed: Boolean(note.trashed),
    notebookId: note.notebook_id || '',
    tags,
    reminders,
    attachments,
    createdAt: note.created_at,
    updatedAt: note.updated_at,
  };
}

class Note {
  static create({
    userId,
    title,
    content,
    favorite = false,
    archived = false,
    pinned = false,
    locked = false,
    readonly = false,
    localOnly = false,
    trashed = false,
    notebookId = '',
    tagIds = [],
  }) {
    const id = generateId();
    const now = new Date().toISOString();

    const stmt = db.prepare(
      `INSERT INTO notes (
        id, user_id, title, content, favorite, archived,
        pinned, locked, readonly, local_only, trashed, notebook_id,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      id,
      userId,
      title,
      content,
      favorite ? 1 : 0,
      archived ? 1 : 0,
      pinned ? 1 : 0,
      locked ? 1 : 0,
      readonly ? 1 : 0,
      localOnly ? 1 : 0,
      trashed ? 1 : 0,
      notebookId || '',
      now,
      now
    );

    if (tagIds && tagIds.length) {
      const insertTag = db.prepare('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)');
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
    return mapNote(note);
  }

  static getTags(noteId) {
    return db.prepare(
      `SELECT t.id, t.name FROM tags t
       JOIN note_tags nt ON nt.tag_id = t.id
       WHERE nt.note_id = ?`
    ).all(noteId);
  }

  static list({ userId, search = '', favorite, archived, tagId, limit = 500, offset = 0 }) {
    let query = `SELECT n.* FROM notes n WHERE n.user_id = ?`;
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

    return db.prepare(query).all(params).map(mapNote);
  }

  static update(id, userId, changes) {
    const fields = [];
    const params = [];

    if (changes.title !== undefined) { fields.push('title = ?'); params.push(changes.title); }
    if (changes.content !== undefined) { fields.push('content = ?'); params.push(changes.content); }
    if (changes.favorite !== undefined) { fields.push('favorite = ?'); params.push(changes.favorite ? 1 : 0); }
    if (changes.archived !== undefined) { fields.push('archived = ?'); params.push(changes.archived ? 1 : 0); }
    if (changes.pinned !== undefined) { fields.push('pinned = ?'); params.push(changes.pinned ? 1 : 0); }
    if (changes.locked !== undefined) { fields.push('locked = ?'); params.push(changes.locked ? 1 : 0); }
    if (changes.readonly !== undefined) { fields.push('readonly = ?'); params.push(changes.readonly ? 1 : 0); }
    if (changes.localOnly !== undefined) { fields.push('local_only = ?'); params.push(changes.localOnly ? 1 : 0); }
    if (changes.trashed !== undefined) { fields.push('trashed = ?'); params.push(changes.trashed ? 1 : 0); }
    if (changes.notebookId !== undefined) { fields.push('notebook_id = ?'); params.push(changes.notebookId || ''); }

    if (fields.length > 0) {
      fields.push('updated_at = ?');
      params.push(new Date().toISOString());
      params.push(id, userId);
      db.prepare(`UPDATE notes SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`).run(...params);
    }

    if (changes.tagIds !== undefined) {
      db.prepare('DELETE FROM note_tags WHERE note_id = ?').run(id);
      if (changes.tagIds && changes.tagIds.length) {
        const insertTag = db.prepare('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)');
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
