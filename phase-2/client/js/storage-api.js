/* ==========================================================================
   CrannyNotes — Notas privados · Fase 2 · Capa de API (fetch)
   Reemplaza localStorage por llamadas REST al backend.
========================================================================== */

const API_BASE = 'http://localhost:3000/api';

let token = localStorage.getItem('cranny_token');

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    localStorage.removeItem('cranny_token');
    token = null;
    window.location.reload();
    throw new Error('No autorizado');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Error de solicitud');
  }

  return res.json();
}

// ---------- Auth ----------

export function login({ email, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }).then((data) => {
    token = data.token;
    localStorage.setItem('cranny_token', token);
    return data;
  });
}

export function register({ email, password }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }).then((data) => {
    token = data.token;
    localStorage.setItem('cranny_token', token);
    return data;
  });
}

export function logout() {
  token = null;
  localStorage.removeItem('cranny_token');
}

export function getToken() {
  return token;
}

export function isAuthenticated() {
  return !!token;
}

export function fetchMe() {
  return request('/auth/me');
}

// ---------- Notas ----------

export function fetchNotes({ search = '', favorite, archived, tagId } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (favorite !== undefined) params.set('favorite', favorite);
  if (archived !== undefined) params.set('archived', archived);
  if (tagId) params.set('tag', tagId);
  return request(`/notes?${params.toString()}`);
}

export function fetchNote(id) {
  return request(`/notes/${id}`);
}

export function createNoteApi({ title, content, favorite = false, archived = false, tagIds = [] }) {
  return request('/notes', {
    method: 'POST',
    body: JSON.stringify({ title, content, favorite, archived, tagIds }),
  });
}

export function updateNoteApi(id, { title, content, favorite, archived, tagIds }) {
  return request(`/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ title, content, favorite, archived, tagIds }),
  });
}

export function deleteNoteApi(id) {
  return request(`/notes/${id}`, { method: 'DELETE' });
}

export function toggleFavoriteApi(id) {
  return request(`/notes/${id}/favorite`, { method: 'PATCH' });
}

export function toggleArchivedApi(id) {
  return request(`/notes/${id}/archived`, { method: 'PATCH' });
}

// ---------- Etiquetas ----------

export function fetchTags() {
  return request('/tags');
}

export function createTagApi(name) {
  return request('/tags', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function deleteTagApi(id) {
  return request(`/tags/${id}`, { method: 'DELETE' });
}
