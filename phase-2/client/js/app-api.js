/* ==========================================================================
   CrannyNotes — Notas privadas · Fase 2 · Lógica de la aplicación (API)
   Same visual as Fase 1 · Backend: http://localhost:3000/api
========================================================================== */

import {
  login,
  register,
  logout,
  isAuthenticated,
  fetchMe,
  fetchNotes,
  fetchNote,
  createNoteApi,
  updateNoteApi,
  deleteNoteApi,
  toggleFavoriteApi,
  toggleArchivedApi,
  fetchTags,
  createTagApi,
  deleteTagApi,
} from './storage-api.js';

// -------------------------------------------------
// Estado
// -------------------------------------------------

let state = {
  user: null,
  notes: [],
  tags: [],
  filter: 'all', // all | favorites | archived
  search: '',
  editingId: null,
};

// -------------------------------------------------
// Elementos del DOM
// -------------------------------------------------

const els = {
  // Auth
  authScreen: document.getElementById('auth-screen'),
  appScreen: document.getElementById('app-screen'),
  loginForm: document.getElementById('loginForm'),
  registerForm: document.getElementById('registerForm'),
  btnShowRegister: document.getElementById('btnShowRegister'),
  btnShowLogin: document.getElementById('btnShowLogin'),
  authMessage: document.getElementById('authMessage'),

  // App
  userEmail: document.getElementById('userEmail'),
  btnLogout: document.getElementById('btnLogout'),
  notesGrid: document.getElementById('notesGrid'),
  emptyState: document.getElementById('emptyState'),
  notesCount: document.getElementById('notesCount'),
  sectionTitle: document.getElementById('sectionTitle'),
  sectionSub: document.getElementById('sectionSub'),
  emptyTitle: document.getElementById('emptyTitle'),
  emptyDesc: document.getElementById('emptyDesc'),

  searchInput: document.getElementById('searchNotes'),
  btnClearSearch: document.getElementById('btnClearSearch'),

  btnNewNote: document.getElementById('btnNewNote'),
  btnHeroNew: document.getElementById('btnHeroNew'),
  btnEmptyNew: document.getElementById('btnEmptyNew'),
  btnTheme: document.getElementById('btnTheme'),

  modal: document.getElementById('noteModal'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  btnCloseModal: document.getElementById('btnCloseModal'),
  noteForm: document.getElementById('noteForm'),
  noteId: document.getElementById('noteId'),
  noteTitle: document.getElementById('noteTitle'),
  noteContent: document.getElementById('noteContent'),
  noteFavorite: document.getElementById('noteFavorite'),
  noteArchived: document.getElementById('noteArchived'),
  btnCancelNote: document.getElementById('btnCancelNote'),
  btnDeleteNote: document.getElementById('btnDeleteNote'),
  modalTitle: document.getElementById('modalTitle'),

  toastContainer: document.getElementById('toastContainer'),

  chips: document.querySelectorAll('.chip'),
};

// -------------------------------------------------
// Utilidades
// -------------------------------------------------

function formatDate(isoString) {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch (e) {
    return isoString;
  }
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function toast(message, type = 'default') {
  const el = document.createElement('div');
  el.className = 'toast';
  if (type === 'danger') el.style.background = '#c62828';
  if (type === 'warning') el.style.background = '#f9a825';
  el.textContent = message;
  els.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    setTimeout(() => el.remove(), 300);
  }, 3000);
}

function setAuthMessage(msg, type = 'danger') {
  els.authMessage.textContent = msg;
  els.authMessage.style.color = type === 'danger' ? '#c62828' : '#2e7d32';
}

// -------------------------------------------------
// Pantallas / Auth
// -------------------------------------------------

function showAuth() {
  els.authScreen.hidden = false;
  els.appScreen.hidden = true;
}

function showApp() {
  els.authScreen.hidden = true;
  els.appScreen.hidden = false;
}

async function handleLogin(e) {
  e.preventDefault();
  const email = e.target.email.value.trim();
  const password = e.target.password.value;
  try {
    await login({ email, password });
    const me = await fetchMe();
    state.user = me.user;
    els.userEmail.textContent = state.user.email;
    showApp();
    await loadData();
    render();
    setAuthMessage('');
  } catch (err) {
    setAuthMessage(err.message || 'Error al iniciar sesión');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const email = e.target.email.value.trim();
  const password = e.target.password.value;
  try {
    await register({ email, password });
    const me = await fetchMe();
    state.user = me.user;
    els.userEmail.textContent = state.user.email;
    showApp();
    await loadData();
    render();
    setAuthMessage('');
  } catch (err) {
    setAuthMessage(err.message || 'Error al registrar');
  }
}

async function handleLogout() {
  try {
    await logout();
  } catch (_) {
    // ignore
  }
  state.user = null;
  state.notes = [];
  showAuth();
  render();
}

// -------------------------------------------------
// Carga de datos
// -------------------------------------------------

async function loadData() {
  await Promise.all([loadNotes(), loadTags()]);
}

async function loadNotes() {
  try {
    state.notes = (await fetchNotes({ search: state.search })).notes;
  } catch (err) {
    toast('No se pudieron cargar las notas', 'danger');
  }
}

async function loadTags() {
  try {
    state.tags = (await fetchTags()).tags;
  } catch (err) {
    // tags no críticos
  }
}

// -------------------------------------------------
// Renderizado
// -------------------------------------------------

function render() {
  if (!state.user) return;

  let notes = state.notes.slice();

  if (state.search) {
    const s = state.search.toLowerCase();
    notes = notes.filter(
      (n) =>
        n.title.toLowerCase().includes(s) || n.content.toLowerCase().includes(s)
    );
  }

  if (state.filter === 'favorites') {
    notes = notes.filter((n) => n.favorite);
  } else if (state.filter === 'archived') {
    notes = notes.filter((n) => n.archived);
  }

  els.notesCount.textContent = `${notes.length} nota${notes.length !== 1 ? 's' : ''}`;

  if (state.filter === 'favorites') {
    els.sectionTitle.textContent = 'Favoritas';
    els.sectionSub.textContent = 'Tus notas marcadas como favoritas.';
  } else if (state.filter === 'archived') {
    els.sectionTitle.textContent = 'Archivadas';
    els.sectionSub.textContent = 'Notas archivadas (ocultas de la vista principal).';
  } else {
    els.sectionTitle.textContent = 'Mis notas';
    els.sectionSub.textContent = 'Todas tus notas privadas, organizadas y listas para leer.';
  }

  els.notesGrid.innerHTML = '';

  if (notes.length === 0) {
    els.emptyState.hidden = false;
    if (state.search) {
      els.emptyTitle.textContent = 'No se encontraron resultados';
      els.emptyDesc.textContent = 'Prueba con otros términos de búsqueda o limpia el filtro.';
    } else if (state.filter === 'favorites') {
      els.emptyTitle.textContent = 'Sin notas favoritas';
      els.emptyDesc.textContent = 'Marca una nota con el corazón para que aparezca aquí.';
    } else if (state.filter === 'archived') {
      els.emptyTitle.textContent = 'Sin notas archivadas';
      els.emptyDesc.textContent = 'Las notas archivadas aparecerán aquí.';
    } else {
      els.emptyTitle.textContent = 'Aún no hay notas';
      els.emptyDesc.textContent = 'Crea tu primera nota para comenzar a guardar tus ideas privadas.';
    }
    return;
  }

  els.emptyState.hidden = true;

  notes.forEach((note) => {
    const card = document.createElement('article');
    card.className = `note-card ${note.favorite ? 'favorite' : ''} ${note.archived ? 'archived' : ''}`;
    card.setAttribute('role', 'listitem');
    card.tabIndex = 0;
    card.setAttribute('aria-label', `Nota: ${escapeHtml(note.title)}`);

    const tagsHtml = [];
    if (note.favorite) tagsHtml.push('<span class="tag">★ Favorita</span>');
    if (note.archived) tagsHtml.push('<span class="tag">🗄️ Archivado</span>');
    (note.tags || []).forEach((t) => tagsHtml.push(`<span class="tag">${escapeHtml(t.name)}</span>`));

    card.innerHTML = `
      <div class="note-meta">
        <span>${formatDate(note.updatedAt)}</span>
      </div>
      <h3 class="note-title">${escapeHtml(note.title)}</h3>
      <div class="note-excerpt">${escapeHtml(note.content)}</div>
      <div class="note-tags">${tagsHtml.join('')}</div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
      openModal(note.id);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openModal(note.id);
      }
    });

    els.notesGrid.appendChild(card);
  });
}

// -------------------------------------------------
// Modal
// -------------------------------------------------

async function openModal(id = null) {
  state.editingId = id;

  if (id) {
    try {
      const res = await fetchNote(id);
      const note = res.note;
      els.modalTitle.textContent = 'Editar nota';
      els.noteId.value = note.id;
      els.noteTitle.value = note.title;
      els.noteContent.value = note.content;
      els.noteFavorite.checked = note.favorite === true;
      els.noteArchived.checked = note.archived === true;
      els.btnDeleteNote.hidden = false;
    } catch (err) {
      toast('No se pudo cargar la nota', 'danger');
      return;
    }
  } else {
    els.modalTitle.textContent = 'Nueva nota';
    els.noteId.value = '';
    els.noteTitle.value = '';
    els.noteContent.value = '';
    els.noteFavorite.checked = false;
    els.noteArchived.checked = false;
    els.btnDeleteNote.hidden = true;
  }

  els.modal.showModal();
  els.noteTitle.focus();
}

function closeModal() {
  els.modal.close();
  state.editingId = null;
}

// -------------------------------------------------
// Acciones
// -------------------------------------------------

async function handleSaveNote(e) {
  e.preventDefault();

  const title = els.noteTitle.value.trim();
  const content = els.noteContent.value.trim();
  const favorite = els.noteFavorite.checked;
  const archived = els.noteArchived.checked;

  if (!title) {
    els.noteTitle.focus();
    toast('El título es obligatorio.', 'warning');
    return;
  }

  try {
    if (state.editingId) {
      await updateNoteApi(state.editingId, { title, content, favorite, archived });
      toast('Nota guardada.');
    } else {
      await createNoteApi({ title, content, favorite, archived });
      toast('Nota creada.');
    }
    await loadNotes();
    render();
    closeModal();
  } catch (err) {
    toast(err.message || 'Error al guardar la nota', 'danger');
  }
}

async function handleDeleteNote() {
  if (!state.editingId) return;
  if (!confirm('¿Estás seguro de que quieres eliminar esta nota?')) return;

  try {
    await deleteNoteApi(state.editingId);
    toast('Nota eliminada.');
    await loadNotes();
    render();
    closeModal();
  } catch (err) {
    toast(err.message || 'No se pudo eliminar la nota', 'danger');
  }
}

async function toggleFavorite(noteId) {
  try {
    await toggleFavoriteApi(noteId);
    await loadNotes();
    render();
  } catch (err) {
    toast('Error al actualizar favorito', 'danger');
  }
}

async function toggleArchived(noteId) {
  try {
    await toggleArchivedApi(noteId);
    await loadNotes();
    render();
  } catch (err) {
    toast('Error al archivar nota', 'danger');
  }
}

// -------------------------------------------------
// Tema
// -------------------------------------------------

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('cranny_theme', next);
  const icon = document.getElementById('themeIcon');
  if (icon) icon.textContent = next === 'dark' ? '☀️' : '🌙';
  toast(next === 'dark' ? 'Modo oscuro activado.' : 'Modo claro activado.');
}

// -------------------------------------------------
// Inicialización
// -------------------------------------------------

function init() {
  // Tema guardado
  const savedTheme = localStorage.getItem('cranny_theme');
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
    const icon = document.getElementById('themeIcon');
    if (icon) icon.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
  }

  // Verificar si hay sesión activa
  if (isAuthenticated()) {
    fetchMe()
      .then((data) => {
        state.user = data.user;
        els.userEmail.textContent = state.user.email;
        showApp();
        return loadData();
      })
      .then(() => render())
      .catch(() => {
        logout();
        showAuth();
      });
  } else {
    showAuth();
  }

  // Eventos auth
  els.loginForm.addEventListener('submit', handleLogin);
  els.registerForm.addEventListener('submit', handleRegister);
  els.btnShowRegister.addEventListener('click', () => {
    els.loginForm.hidden = true;
    els.registerForm.hidden = false;
    setAuthMessage('');
  });
  els.btnShowLogin.addEventListener('click', () => {
    els.registerForm.hidden = true;
    els.loginForm.hidden = false;
    setAuthMessage('');
  });
  els.btnLogout.addEventListener('click', handleLogout);

  // Eventos app
  els.btnNewNote.addEventListener('click', () => openModal());
  els.btnHeroNew.addEventListener('click', () => {
    openModal();
    document.getElementById('notas').scrollIntoView({ behavior: 'smooth' });
  });
  els.btnEmptyNew.addEventListener('click', () => openModal());
  els.btnTheme.addEventListener('click', toggleTheme);
  els.btnCloseModal.addEventListener('click', closeModal);
  els.modalBackdrop.addEventListener('click', closeModal);
  els.btnCancelNote.addEventListener('click', closeModal);
  els.noteForm.addEventListener('submit', handleSaveNote);
  els.btnDeleteNote.addEventListener('click', handleDeleteNote);

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value.toLowerCase().trim();
    els.btnClearSearch.hidden = state.search.length > 0;
    render();
  });
  els.btnClearSearch.addEventListener('click', () => {
    els.searchInput.value = '';
    state.search = '';
    els.btnClearSearch.hidden = true;
    render();
  });

  els.chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const filter = chip.dataset.filter;
      if (state.filter === filter) return;
      state.filter = filter;
      els.chips.forEach((c) =>
        c.setAttribute('aria-pressed', c.dataset.filter === filter ? 'true' : 'false')
      );
      render();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.modal.open) closeModal();
  });
}

init();
