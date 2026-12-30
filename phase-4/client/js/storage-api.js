/* ==========================================================================
   CrannyNotes — Notas privadas · Capa de almacenamiento híbrida (Local + API)
   Funciona de inmediato en modo local (localStorage) y se sincroniza con
   el backend Express/SQLite (http://localhost:3000/api) al iniciar sesión.
========================================================================== */

import { isEncryptedContent } from './note-crypto.js';

const API_BASE =
  typeof window !== 'undefined' &&
  window.location &&
  /^https?:/.test(window.location.protocol) &&
  !['8099', '5500', '5501'].includes(window.location.port)
    ? `${window.location.origin}/api`
    : 'http://localhost:3000/api';
const STORAGE_KEYS = {
  token: 'cranny_token',
  user: 'cranny_user',
  notes: 'cranny_local_notes_v2',
  tags: 'cranny_local_tags_v2',
  notebooks: 'cranny_local_notebooks_v2',
  meta: 'cranny_note_meta_v2',
  prefs: 'cranny_ui_prefs_v2',
};

let token = localStorage.getItem(STORAGE_KEYS.token);
let currentUser = safeJsonParse(localStorage.getItem(STORAGE_KEYS.user), null);

// Higiene: la app minima anterior guardaba la contrasena de la cuenta en
// texto plano bajo cranny_password; esta version nunca la usa.
try {
  localStorage.removeItem('cranny_password');
} catch {
  /* almacenamiento no disponible */
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

// -------------------------------------------------
// Preferencias de UI
// -------------------------------------------------

export function loadPrefs() {
  return {
    theme: 'light',
    sidebarCollapsed: true,
    listWidth: 340,
    compactView: false,
    margins: true,
    zoom: 100,
    fontSize: 14,
    fontFamily: 'sans',
    sortBy: 'updatedAt',
    sortDir: 'desc',
    groupBy: 'default',
    ...safeJsonParse(localStorage.getItem(STORAGE_KEYS.prefs), {}),
  };
}

export function savePrefs(prefs) {
  localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
}

// -------------------------------------------------
// Metadatos extendidos locales (fijar, bloquear, etc.)
// -------------------------------------------------

function loadMetaMap() {
  return safeJsonParse(localStorage.getItem(STORAGE_KEYS.meta), {});
}

function saveMetaMap(map) {
  localStorage.setItem(STORAGE_KEYS.meta, JSON.stringify(map));
}

export function getNoteMeta(noteId) {
  const map = loadMetaMap();
  return {
    pinned: false,
    locked: false,
    readonly: false,
    localOnly: false,
    trashed: false,
    notebookId: '',
    history: [],
    ...(map[noteId] || {}),
  };
}

export function setNoteMeta(noteId, patch) {
  const map = loadMetaMap();
  map[noteId] = {
    ...getNoteMeta(noteId),
    ...patch,
  };
  saveMetaMap(map);
  return map[noteId];
}

function deleteNoteMeta(noteId) {
  const map = loadMetaMap();
  delete map[noteId];
  saveMetaMap(map);
}

// -------------------------------------------------
// Helpers HTTP (modo API)
// -------------------------------------------------

async function request(path, options = {}) {
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(
      `No se pudo conectar con el servidor de CrannyNotes (${API_BASE}). Verifica que el servidor esté encendido.`
    );
  }

  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
    // En login/registro, un 401 es un error de credenciales (o cuenta
    // inexistente), no una sesion caducada: no mostrar "sesion expirada".
    if (path.startsWith('/auth/')) {
      const authErr = new Error(body.error || 'Correo o contraseña incorrectos.');
      authErr.code = body.code;
      throw authErr;
    }
    clearAuth();
    // Si el servidor indica que el usuario ya no existe (DB efimera reiniciada),
    // conservar ese mensaje explicativo en lugar del generico de expiracion.
    const err = new Error(
      body.code === 'USER_NOT_FOUND'
        ? body.error
        : 'Sesión expirada. Inicia sesión nuevamente.'
    );
    err.code = body.code;
    throw err;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const error = new Error(err.error || `Error ${res.status}`);
    error.code = err.code;
    throw error;
  }

  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res.text();
}

// -------------------------------------------------
// Autenticación
// -------------------------------------------------

export function isAuthenticated() {
  return Boolean(token && currentUser);
}

export function getCurrentUser() {
  return currentUser;
}

export function clearAuth() {
  token = null;
  currentUser = null;
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
}

export async function login({ email, password }) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  token = data.token;
  currentUser = data.user || { email };
  localStorage.setItem(STORAGE_KEYS.token, token);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(currentUser));
  return data;
}

export async function register({ email, password }) {
  const data = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  token = data.token;
  currentUser = data.user || { email };
  localStorage.setItem(STORAGE_KEYS.token, token);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(currentUser));
  return data;
}

export function logout() {
  clearAuth();
}

// -------------------------------------------------
// Semilla local (primera visita)
// -------------------------------------------------

function ensureLocalSeed() {
  const existing = localStorage.getItem(STORAGE_KEYS.notes);
  if (existing !== null) return;

  const now = new Date().toISOString();
  const tagWelcome = { id: 'tag-bienvenida', name: 'cranny' };
  const noteId = 'note-welcome';

  const seedNotes = [
    {
      id: noteId,
      title: 'Bienvenido a CrannyNotes',
      content:
        '<p>Este es tu espacio privado para capturar ideas, tareas y recuerdos con total tranquilidad.</p>' +
        '<p>Usa la barra de formato superior para dar estilo al texto, el botón <strong>+</strong> para insertar listas de tareas, bloques de código, tablas o citas, y el panel de <strong>Propiedades</strong> (⋮) para fijar, bloquear, archivar o añadir recordatorios.</p>' +
        '<div class="task-item"><input type="checkbox" checked /><span>Explorar la barra lateral y los cuadernos</span></div>' +
        '<div class="task-item"><input type="checkbox" /><span>Probar el modo oscuro desde el icono de usuario</span></div>' +
        '<div class="task-item"><input type="checkbox" /><span>Crear tu primera nota privada</span></div>',
      favorite: true,
      archived: false,
      pinned: true,
      locked: false,
      readonly: false,
      localOnly: false,
      trashed: false,
      notebookId: '',
      tags: [tagWelcome],
      reminders: [],
      attachments: [],
      history: [
        {
          timestamp: now,
          title: 'Bienvenido a CrannyNotes',
          content: '<p>Versión inicial de bienvenida.</p>',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  localStorage.setItem(STORAGE_KEYS.tags, JSON.stringify([tagWelcome]));
  localStorage.setItem(STORAGE_KEYS.notebooks, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(seedNotes));
}

function normalizeNote(raw) {
  const id = raw.id;
  const meta = getNoteMeta(id);
  const createdAt = raw.createdAt || raw.created_at || new Date().toISOString();
  const updatedAt = raw.updatedAt || raw.updated_at || createdAt;
  return {
    id,
    title: raw.title || '',
    content: raw.content || '',
    favorite: Boolean(raw.favorite),
    archived: Boolean(raw.archived),
    pinned: raw.pinned !== undefined ? Boolean(raw.pinned) : meta.pinned,
    locked: raw.locked !== undefined ? Boolean(raw.locked) : meta.locked,
    readonly: raw.readonly !== undefined ? Boolean(raw.readonly) : meta.readonly,
    localOnly: raw.localOnly !== undefined ? Boolean(raw.localOnly) : meta.localOnly,
    trashed: raw.trashed !== undefined ? Boolean(raw.trashed) : meta.trashed,
    notebookId: raw.notebookId !== undefined ? raw.notebookId : meta.notebookId,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    history: Array.isArray(raw.history) ? raw.history : meta.history,
    createdAt,
    updatedAt,
  };
}

function readLocalNotes() {
  ensureLocalSeed();
  return safeJsonParse(localStorage.getItem(STORAGE_KEYS.notes), []).map(normalizeNote);
}

function writeLocalNotes(notes) {
  localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
}

// -------------------------------------------------
// Notebooks (locales en ambos modos)
// -------------------------------------------------

export function loadNotebooks() {
  ensureLocalSeed();
  return safeJsonParse(localStorage.getItem(STORAGE_KEYS.notebooks), []);
}

export function createNotebook(name) {
  const list = loadNotebooks();
  const nb = { id: uid(), name: name.trim(), createdAt: new Date().toISOString() };
  list.push(nb);
  localStorage.setItem(STORAGE_KEYS.notebooks, JSON.stringify(list));
  return nb;
}

export function deleteNotebook(id) {
  const list = loadNotebooks().filter((n) => n.id !== id);
  localStorage.setItem(STORAGE_KEYS.notebooks, JSON.stringify(list));
}

// -------------------------------------------------
// Notas (CRUD híbrido)
// -------------------------------------------------

export async function listNotes() {
  if (isAuthenticated()) {
    try {
      const res = await request('/notes?limit=500');
      return (res.notes || []).map(normalizeNote);
    } catch (err) {
      // 401: request() ya limpio el token. Error de red/5xx: el servidor
      // (p. ej. instancia free de Render dormida) no esta disponible.
      // La app es local-first: las notas locales siguen funcionando.
      console.warn('[CrannyNotes] No se pudieron cargar las notas de la API; usando modo local.', err?.message || err);
      return readLocalNotes();
    }
  }
  return readLocalNotes();
}

// ¿Existe una copia de esta nota en localStorage? Las notas creadas por la
 // via de respaldo ante fallos de API viven solo en local y sus cambios deben
 // seguir en local aunque exista un token en memoria.
function hasLocalNoteCopy(id) {
  const raw = safeJsonParse(localStorage.getItem(STORAGE_KEYS.notes), []);
  return Array.isArray(raw) && raw.some((n) => n && n.id === id);
}

export async function createNote(data = {}) {
  const now = new Date().toISOString();
  const payload = {
    title: (data.title || '').trim(),
    content: data.content || '',
    favorite: Boolean(data.favorite),
    archived: Boolean(data.archived),
    tagIds: Array.isArray(data.tagIds) ? data.tagIds : [],
  };

  if (isAuthenticated()) {
    try {
      // Backend validation requires a non-empty title
      const apiTitle = payload.title || 'Nota sin título';
      const res = await request('/notes', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          title: apiTitle,
          pinned: Boolean(data.pinned),
          locked: Boolean(data.locked),
          readonly: Boolean(data.readonly),
          localOnly: Boolean(data.localOnly),
          trashed: false,
          notebookId: data.notebookId || '',
        }),
      });
      const note = normalizeNote(res.note);
      setNoteMeta(note.id, {
        pinned: note.pinned,
        locked: note.locked,
        readonly: note.readonly,
        localOnly: note.localOnly,
        trashed: note.trashed,
        notebookId: note.notebookId,
        history: [{ timestamp: now, title: note.title, content: note.content }],
      });
      return note;
    } catch (err) {
      // 401: request() ya limpio el token. Red/5xx/arranque en frio: el
      // servidor no responde. No bloqueamos al usuario: la nota se crea en
      // localStorage y sus autoguardados seguiran en local (hasLocalNoteCopy).
      console.warn('[CrannyNotes] createNote API no disponible; guardando en local.', err?.message || err);
    }
  }

  const notes = readLocalNotes();
  const note = normalizeNote({
    id: uid(),
    title: payload.title,
    content: payload.content,
    favorite: payload.favorite,
    archived: payload.archived,
    pinned: Boolean(data.pinned),
    locked: Boolean(data.locked),
    readonly: Boolean(data.readonly),
    localOnly: Boolean(data.localOnly),
    trashed: false,
    notebookId: data.notebookId || '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    reminders: [],
    attachments: [],
    history: [{ timestamp: now, title: payload.title, content: payload.content }],
    createdAt: now,
    updatedAt: now,
  });
  notes.unshift(note);
  writeLocalNotes(notes);
  return note;
}

export async function updateNote(id, changes) {
  const now = new Date().toISOString();

  // Persist extended props in meta map
  const metaPatch = {};
  for (const key of ['pinned', 'locked', 'readonly', 'localOnly', 'trashed', 'notebookId', 'history']) {
    if (changes[key] !== undefined) metaPatch[key] = changes[key];
  }
  if (Object.keys(metaPatch).length) {
    setNoteMeta(id, metaPatch);
  }

  if (isAuthenticated() && !hasLocalNoteCopy(id)) {
    const body = {
      title: (changes.title !== undefined ? changes.title : 'Nota sin título').trim() || 'Nota sin título',
      content: changes.content !== undefined ? changes.content : '',
      favorite: Boolean(changes.favorite),
      archived: Boolean(changes.archived),
      ...(changes.pinned !== undefined ? { pinned: Boolean(changes.pinned) } : {}),
      ...(changes.locked !== undefined ? { locked: Boolean(changes.locked) } : {}),
      ...(changes.readonly !== undefined ? { readonly: Boolean(changes.readonly) } : {}),
      ...(changes.localOnly !== undefined ? { localOnly: Boolean(changes.localOnly) } : {}),
      ...(changes.trashed !== undefined ? { trashed: Boolean(changes.trashed) } : {}),
      ...(changes.notebookId !== undefined ? { notebookId: changes.notebookId || '' } : {}),
      ...(changes.tagIds !== undefined ? { tagIds: changes.tagIds } : {}),
    };
    const res = await request(`/notes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    return normalizeNote({ ...res.note, ...metaPatch });
  }

  const notes = readLocalNotes();
  const idx = notes.findIndex((n) => n.id === id);
  if (idx === -1) return null;

  const updated = normalizeNote({
    ...notes[idx],
    ...changes,
    updatedAt: now,
  });
  notes[idx] = updated;
  writeLocalNotes(notes);
  return updated;
}

export async function deleteNotePermanent(id) {
  deleteNoteMeta(id);
  if (isAuthenticated() && !hasLocalNoteCopy(id)) {
    try {
      await request(`/notes/${id}`, { method: 'DELETE' });
      return;
    } catch (err) {
      // Si el token expiro (401 ya limpio la sesion), se borra en local.
      if (isAuthenticated()) throw err;
    }
  }
  const notes = readLocalNotes().filter((n) => n.id !== id);
  writeLocalNotes(notes);
}

// -------------------------------------------------
// Etiquetas
// -------------------------------------------------

export async function listTags() {
  if (isAuthenticated()) {
    try {
      const res = await request('/tags');
      return res.tags || [];
    } catch (err) {
      console.warn('[CrannyNotes] No se pudieron cargar las etiquetas de la API; usando modo local.', err?.message || err);
      ensureLocalSeed();
      return safeJsonParse(localStorage.getItem(STORAGE_KEYS.tags), []);
    }
  }
  ensureLocalSeed();
  return safeJsonParse(localStorage.getItem(STORAGE_KEYS.tags), []);
}

export async function createTag(name) {
  const clean = name.trim().replace(/^#/, '');
  if (!clean) throw new Error('Nombre de etiqueta inválido');

  if (isAuthenticated()) {
    const res = await request('/tags', {
      method: 'POST',
      body: JSON.stringify({ name: clean }),
    });
    return res.tag;
  }

  const tags = safeJsonParse(localStorage.getItem(STORAGE_KEYS.tags), []);
  const existing = tags.find((t) => t.name.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  const tag = { id: uid(), name: clean };
  tags.push(tag);
  localStorage.setItem(STORAGE_KEYS.tags, JSON.stringify(tags));
  return tag;
}

export async function deleteTag(id) {
  if (isAuthenticated()) {
    await request(`/tags/${id}`, { method: 'DELETE' });
    return;
  }
  const tags = safeJsonParse(localStorage.getItem(STORAGE_KEYS.tags), []).filter((t) => t.id !== id);
  localStorage.setItem(STORAGE_KEYS.tags, JSON.stringify(tags));
  const notes = readLocalNotes().map((n) => ({
    ...n,
    tags: (n.tags || []).filter((t) => t.id !== id),
  }));
  writeLocalNotes(notes);
}

// -------------------------------------------------
// Recordatorios
// -------------------------------------------------

export async function listReminders(noteId) {
  if (isAuthenticated()) {
    try {
      const res = await request(`/reminders?noteId=${encodeURIComponent(noteId)}`);
      return res.reminders || [];
    } catch {
      return [];
    }
  }
  const note = readLocalNotes().find((n) => n.id === noteId);
  return note ? note.reminders || [] : [];
}

export async function createReminder(noteId, remindAt) {
  if (isAuthenticated()) {
    const res = await request('/reminders', {
      method: 'POST',
      body: JSON.stringify({ noteId, remindAt }),
    });
    return res.reminder;
  }
  const notes = readLocalNotes();
  const note = notes.find((n) => n.id === noteId);
  if (!note) return null;
  const reminder = { id: uid(), noteId, remindAt, createdAt: new Date().toISOString() };
  note.reminders = [...(note.reminders || []), reminder];
  writeLocalNotes(notes);
  return reminder;
}

export async function deleteReminder(noteId, reminderId) {
  if (isAuthenticated()) {
    await request(`/reminders/${reminderId}`, { method: 'DELETE' });
    return;
  }
  const notes = readLocalNotes();
  const note = notes.find((n) => n.id === noteId);
  if (!note) return;
  note.reminders = (note.reminders || []).filter((r) => r.id !== reminderId);
  writeLocalNotes(notes);
}

// -------------------------------------------------
// Adjuntos
// -------------------------------------------------

export async function listAttachments(noteId) {
  if (isAuthenticated()) {
    try {
      const res = await request(`/attachments?noteId=${encodeURIComponent(noteId)}`);
      return res.attachments || [];
    } catch {
      return [];
    }
  }
  const note = readLocalNotes().find((n) => n.id === noteId);
  return note ? note.attachments || [] : [];
}

export async function uploadAttachment(noteId, file) {
  if (isAuthenticated()) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('noteId', noteId);
    const res = await request('/attachments', {
      method: 'POST',
      body: formData,
    });
    return res.attachment;
  }
  const notes = readLocalNotes();
  const note = notes.find((n) => n.id === noteId);
  if (!note) return null;
  const attachment = {
    id: uid(),
    noteId,
    originalName: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size || 0,
    createdAt: new Date().toISOString(),
  };
  note.attachments = [...(note.attachments || []), attachment];
  writeLocalNotes(notes);
  return attachment;
}

export async function deleteAttachment(noteId, attachmentId) {
  if (isAuthenticated()) {
    await request(`/attachments/${attachmentId}`, { method: 'DELETE' });
    return;
  }
  const notes = readLocalNotes();
  const note = notes.find((n) => n.id === noteId);
  if (!note) return;
  note.attachments = (note.attachments || []).filter((a) => a.id !== attachmentId);
  writeLocalNotes(notes);
}

// -------------------------------------------------
// Exportación (funciona en ambos modos)
// -------------------------------------------------

export function stripHtml(html) {
  const spaced = (html || '').replace(/<\/(p|div|li|h[1-6]|blockquote|pre|tr)>|<br\s*\/?>/gi, ' ');
  const tmp = document.createElement('div');
  tmp.innerHTML = spaced;
  return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
}

export function exportNotes(notes, format = 'markdown', single = false) {
  const stamp = new Date().toISOString().slice(0, 10);
  const nameSlug = single && notes[0]?.title
    ? notes[0].title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
    : `cranny-notas-${stamp}`;

  let content = '';
  let ext = 'txt';
  let mime = 'text/plain;charset=utf-8';

  if (format === 'json') {
    content = JSON.stringify({ exportedAt: new Date().toISOString(), notes }, null, 2);
    ext = 'json';
    mime = 'application/json;charset=utf-8';
  } else if (format === 'markdown') {
    content = notes
      .map((n) => {
        const tags = (n.tags || []).map((t) => `#${t.name}`).join(' ');
        const body = stripHtml(n.content);
        return `# ${n.title || 'Sin título'}\n\n${body}${tags ? '\n\n' + tags : ''}\n`;
      })
      .join('\n---\n\n');
    ext = 'md';
    mime = 'text/markdown;charset=utf-8';
  } else {
    content = notes
      .map((n) => {
        return `Título: ${n.title || 'Sin título'}\nFecha: ${n.updatedAt}\n\n${stripHtml(n.content)}\n`;
      })
      .join('\n----------------------------------------\n\n');
    ext = 'txt';
    mime = 'text/plain;charset=utf-8';
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nameSlug || 'cranny-nota'}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// -------------------------------------------------
// Importación (JSON, Markdown, TXT)
// -------------------------------------------------

function escapeHtmlBasic(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function plainTextToHtml(text) {
  const normalized = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return '';
  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtmlBasic(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function markdownToSimpleHtml(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let inCode = false;
  let codeBuf = [];

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        html.push(`<pre><code>${escapeHtmlBasic(codeBuf.join('\n'))}</code></pre>`);
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }
    if (/^###\s+/.test(line)) {
      html.push(`<h3>${escapeHtmlBasic(line.replace(/^###\s+/, ''))}</h3>`);
    } else if (/^##\s+/.test(line)) {
      html.push(`<h2>${escapeHtmlBasic(line.replace(/^##\s+/, ''))}</h2>`);
    } else if (/^#\s+/.test(line)) {
      html.push(`<h1>${escapeHtmlBasic(line.replace(/^#\s+/, ''))}</h1>`);
    } else if (/^>\s+/.test(line)) {
      html.push(`<blockquote>${escapeHtmlBasic(line.replace(/^>\s+/, ''))}</blockquote>`);
    } else if (/^[-*]\s+\[(x|X| )\]\s+/.test(line)) {
      const checked = /^[-*]\s+\[(x|X)\]/.test(line);
      const label = line.replace(/^[-*]\s+\[(x|X| )\]\s+/, '');
      html.push(`<div class="task-item"><input type="checkbox" ${checked ? 'checked' : ''} /><span>${escapeHtmlBasic(label)}</span></div>`);
    } else if (/^[-*]\s+/.test(line)) {
      html.push(`<p>• ${escapeHtmlBasic(line.replace(/^[-*]\s+/, ''))}</p>`);
    } else if (/^---+$/.test(line.trim())) {
      html.push('<hr />');
    } else if (line.trim() === '') {
      continue;
    } else {
      const formatted = escapeHtmlBasic(line)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/`(.+?)`/g, '<code>$1</code>');
      html.push(`<p>${formatted}</p>`);
    }
  }
  if (inCode && codeBuf.length) {
    html.push(`<pre><code>${escapeHtmlBasic(codeBuf.join('\n'))}</code></pre>`);
  }
  return html.join('');
}

export async function importNoteFiles(fileList) {
  const files = Array.from(fileList || []);
  let importedCount = 0;

  for (const file of files) {
    const rawText = await file.text();
    const name = file.name || 'nota';
    const lower = name.toLowerCase();
    const baseTitle = name.replace(/\.(json|md|markdown|txt)$/i, '');

    if (lower.endsWith('.json')) {
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new Error(`El archivo "${name}" no es un JSON válido.`);
      }
      const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed.notes) ? parsed.notes : [parsed];
      for (const item of items) {
        if (!item || (typeof item.title !== 'string' && typeof item.content !== 'string')) continue;
        const resolvedTags = [];
        const tagIds = [];
        if (Array.isArray(item.tags)) {
          for (const t of item.tags) {
            const tagName = typeof t === 'string' ? t : t?.name;
            if (!tagName) continue;
            const tagObj = await createTag(tagName);
            resolvedTags.push(tagObj);
            tagIds.push(tagObj.id);
          }
        }
        const rawContent = typeof item.content === 'string' ? item.content : '';
        // Los sobres cifrados se conservan tal cual: convertirlos a HTML
        // romperia el formato crannyenc:v1 y la nota no podria desbloquearse.
        const encrypted = isEncryptedContent(rawContent);
        const content = encrypted
          ? rawContent
          : rawContent
            ? (/<[a-z][\s\S]*>/i.test(rawContent) ? rawContent : plainTextToHtml(rawContent))
            : '';
        await createNote({
          title: item.title || baseTitle,
          content,
          favorite: Boolean(item.favorite),
          archived: Boolean(item.archived),
          pinned: Boolean(item.pinned),
          locked: encrypted || Boolean(item.locked),
          tags: resolvedTags,
          tagIds,
        });
        importedCount++;
      }
    } else if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
      let title = baseTitle;
      let body = rawText;
      const headingMatch = rawText.match(/^\s*#\s+(.+)\r?\n?/);
      if (headingMatch) {
        title = headingMatch[1].trim();
        body = rawText.slice(headingMatch[0].length);
      }
      await createNote({
        title,
        content: markdownToSimpleHtml(body),
      });
      importedCount++;
    } else {
      await createNote({
        title: baseTitle,
        content: plainTextToHtml(rawText),
      });
      importedCount++;
    }
  }

  return importedCount;
}
