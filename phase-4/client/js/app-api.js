/* ==========================================================================
   CrannyNotes — Notas privadas · Lógica principal (interfaz de 3 paneles)
========================================================================== */

import {
  loadPrefs,
  savePrefs,
  isAuthenticated,
  getCurrentUser,
  login,
  register,
  logout,
  loadNotebooks,
  createNotebook,
  deleteNotebook,
  listNotes,
  createNote,
  updateNote,
  deleteNotePermanent,
  listTags,
  createTag,
  deleteTag,
  listReminders,
  createReminder,
  deleteReminder,
  listAttachments,
  uploadAttachment,
  deleteAttachment,
  stripHtml,
  exportNotes,
  importNoteFiles,
} from './storage-api.js';

import {
  LOCKED_TITLE,
  isEncryptedContent,
  createLock,
  unlockNote,
  reseal,
} from './note-crypto.js';

// -------------------------------------------------
// Iconos SVG pequeños para tarjetas / menús
// -------------------------------------------------

const ICONS = {
  doc: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  pin: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
  star: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  lock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  bell: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  clip: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
  notebook: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><line x1="9" y1="3" x2="9" y2="21"/></svg>',
};

// -------------------------------------------------
// Estado de la aplicación
// -------------------------------------------------

const state = {
  prefs: loadPrefs(),
  notes: [],
  tags: [],
  notebooks: [],
  navMode: 'home', // home | notebooks | tags
  section: 'notes', // notes | favorites | reminders | trash | archive
  activeTagId: null,
  activeNotebookId: null,
  search: '',
  notebookFilter: '',
  tagFilter: '',
  activeNoteId: null,
  openTabs: [], // array of note IDs
  historyStack: [],
  historyIndex: -1,
  unlockedNoteIds: new Set(),
  // id -> { key, saltB64, envelope: {title, content} (cifrado en servidor),
  //        plain: {title, content} (solo memoria) }
  noteSecrets: new Map(),
  authMode: 'login', // login | register
  saveTimer: null,
  saving: false,
  activeReminders: [],
  activeAttachments: [],
  findIndex: 0,
};

// -------------------------------------------------
// Referencias del DOM
// -------------------------------------------------

const $ = (id) => document.getElementById(id);

const els = {
  app: $('app'),
  navPane: $('nav-pane'),
  navOverlayBackdrop: $('navOverlayBackdrop'),
  btnExpandNav: $('btnExpandNav'),
  btnCollapseNav: $('btnCollapseNav'),
  btnMobileNav: $('btnMobileNav'),
  btnBrandHome: $('btnBrandHome'),
  btnUserMenu: $('btnUserMenu'),
  navModeTabs: document.querySelectorAll('.nav-mode-tab'),
  navHomeView: $('navHomeView'),
  navNotebooksView: $('navNotebooksView'),
  navTagsView: $('navTagsView'),
  navItems: document.querySelectorAll('.nav-item[data-section]'),
  countNotes: $('countNotes'),
  countFavorites: $('countFavorites'),
  countReminders: $('countReminders'),
  countTrash: $('countTrash'),
  countArchive: $('countArchive'),
  notebooksList: $('notebooksList'),
  btnAddNotebook: $('btnAddNotebook'),
  filterNotebooksInput: $('filterNotebooksInput'),
  tagsSidebarList: $('tagsSidebarList'),
  btnAddTagSidebar: $('btnAddTagSidebar'),
  filterTagsInput: $('filterTagsInput'),
  btnNavSummary: $('btnNavSummary'),

  listPane: $('list-pane'),
  listResizer: $('listResizer'),
  searchNotes: $('searchNotes'),
  btnClearSearch: $('btnClearSearch'),
  trashBanner: $('trashBanner'),
  btnEmptyTrash: $('btnEmptyTrash'),
  filterBanner: $('filterBanner'),
  filterBannerLabel: $('filterBannerLabel'),
  btnClearFilterBanner: $('btnClearFilterBanner'),
  listHeaderBar: $('listHeaderBar'),
  listSectionLabel: $('listSectionLabel'),
  btnSortMenu: $('btnSortMenu'),
  btnToggleCompact: $('btnToggleCompact'),
  notesList: $('notesList'),
  listEmptyState: $('listEmptyState'),
  emptyTipTitle: $('emptyTipTitle'),
  emptyTipText: $('emptyTipText'),
  btnEmptyAddNote: $('btnEmptyAddNote'),

  btnNewNote: $('btnNewNote'),
  btnNavBack: $('btnNavBack'),
  btnNavForward: $('btnNavForward'),
  editorTabs: $('editorTabs'),
  btnNewTab: $('btnNewTab'),
  btnUndo: $('btnUndo'),
  btnRedo: $('btnRedo'),
  btnToc: $('btnToc'),
  btnFindInNote: $('btnFindInNote'),
  btnProperties: $('btnProperties'),

  findBar: $('findBar'),
  findInput: $('findInput'),
  findCount: $('findCount'),
  btnFindNext: $('btnFindNext'),
  btnCloseFind: $('btnCloseFind'),

  editorToolbar: $('editorToolbar'),
  btnInsertBlock: $('btnInsertBlock'),
  btnMoreFormat: $('btnMoreFormat'),
  btnFontDec: $('btnFontDec'),
  btnFontInc: $('btnFontInc'),
  fontSizeVal: $('fontSizeVal'),
  blockStyleSelect: $('blockStyleSelect'),
  fontFamilySelect: $('fontFamilySelect'),
  btnTaskList: $('btnTaskList'),
  btnInsertLink: $('btnInsertLink'),
  btnInlineCode: $('btnInlineCode'),

  editorScroll: $('editorScroll'),
  editorPanel: $('editorPanel'),
  lockedNoteState: $('lockedNoteState'),
  btnUnlockNote: $('btnUnlockNote'),
  editorWritable: $('editorWritable'),
  editorTitle: $('editorTitle'),
  editorTagChips: $('editorTagChips'),
  editorTagInput: $('editorTagInput'),
  tagsDatalist: $('tagsDatalist'),
  editorAttachmentsStrip: $('editorAttachmentsStrip'),
  editorRemindersStrip: $('editorRemindersStrip'),
  editorContent: $('editorContent'),

  propertiesDrawer: $('propertiesDrawer'),
  btnCloseProperties: $('btnCloseProperties'),
  propPinned: $('propPinned'),
  propFavorite: $('propFavorite'),
  propLocked: $('propLocked'),
  propReadonly: $('propReadonly'),
  propArchived: $('propArchived'),
  propLocalOnly: $('propLocalOnly'),
  propSpellcheck: $('propSpellcheck'),
  propCreatedAt: $('propCreatedAt'),
  propUpdatedAt: $('propUpdatedAt'),
  propReminderInput: $('propReminderInput'),
  btnPropAddReminder: $('btnPropAddReminder'),
  propRemindersList: $('propRemindersList'),
  propAttachmentInput: $('propAttachmentInput'),
  btnPropAddAttachment: $('btnPropAddAttachment'),
  propAttachmentsList: $('propAttachmentsList'),
  propNotebookSelect: $('propNotebookSelect'),
  btnPropExportMd: $('btnPropExportMd'),
  btnPropExportJson: $('btnPropExportJson'),
  btnPropExportTxt: $('btnPropExportTxt'),
  btnPropDeleteNote: $('btnPropDeleteNote'),
  propHistoryList: $('propHistoryList'),

  btnCommandPalette: $('btnCommandPalette'),
  btnToggleMargins: $('btnToggleMargins'),
  btnFocusMode: $('btnFocusMode'),
  btnZoomDec: $('btnZoomDec'),
  zoomValue: $('zoomValue'),
  btnZoomInc: $('btnZoomInc'),
  wordCountStatus: $('wordCountStatus'),
  lastSavedStatus: $('lastSavedStatus'),
  savedStatusIcon: $('savedStatusIcon'),

  userPopover: $('userPopover'),
  userPopoverTitle: $('userPopoverTitle'),
  userPopoverSub: $('userPopoverSub'),
  btnToggleTheme: $('btnToggleTheme'),
  btnOpenSettings: $('btnOpenSettings'),
  btnOpenAuth: $('btnOpenAuth'),
  authMenuLabel: $('authMenuLabel'),
  btnLogout: $('btnLogout'),
  sortPopover: $('sortPopover'),
  insertPopover: $('insertPopover'),
  moreFormatPopover: $('moreFormatPopover'),
  noteContextMenu: $('noteContextMenu'),
  tocPopover: $('tocPopover'),
  tocList: $('tocList'),

  authDialog: $('authDialog'),
  authDialogTitle: $('authDialogTitle'),
  authDialogDesc: $('authDialogDesc'),
  authForm: $('authForm'),
  authEmail: $('authEmail'),
  authPassword: $('authPassword'),
  authError: $('authError'),
  btnToggleAuthMode: $('btnToggleAuthMode'),
  btnAuthSubmit: $('btnAuthSubmit'),
  btnCloseAuth: $('btnCloseAuth'),

  settingsDialog: $('settingsDialog'),
  btnCloseSettings: $('btnCloseSettings'),
  btnExportAllJson: $('btnExportAllJson'),
  btnExportAllMd: $('btnExportAllMd'),
  btnExportAllTxt: $('btnExportAllTxt'),
  btnImportNotes: $('btnImportNotes'),
  importNotesInput: $('importNotesInput'),
  storageModeText: $('storageModeText'),

  commandDialog: $('commandDialog'),
  commandInput: $('commandInput'),
  commandResults: $('commandResults'),

  toastContainer: $('toastContainer'),
};

// -------------------------------------------------
// Utilidades
// -------------------------------------------------

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}

function formatDateShort(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = formatDateShort(iso);
  let hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${datePart} ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
}

function timeAgo(iso) {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `hace ${diff}s`;
  if (diff < 3600) return `hace ${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)}h`;
  return formatDateShort(iso);
}

function countWords(text) {
  const clean = (text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).length;
}

function toast(msg, type = 'default') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  els.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

function getActiveNote() {
  return state.notes.find((n) => n.id === state.activeNoteId) || null;
}

function closeAllPopovers() {
  [
    els.userPopover,
    els.sortPopover,
    els.insertPopover,
    els.moreFormatPopover,
    els.noteContextMenu,
    els.tocPopover,
  ].forEach((p) => {
    if (p) p.hidden = true;
  });
  els.btnUserMenu.setAttribute('aria-expanded', 'false');
  els.btnSortMenu.setAttribute('aria-expanded', 'false');
  els.btnInsertBlock.setAttribute('aria-expanded', 'false');
  els.btnMoreFormat.setAttribute('aria-expanded', 'false');
}

function positionPopover(popover, anchorRect, align = 'left') {
  popover.hidden = false;
  const pw = popover.offsetWidth || 240;
  const ph = popover.offsetHeight || 200;
  let left = align === 'right' ? anchorRect.right - pw : anchorRect.left;
  let top = anchorRect.bottom + 4;

  if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
  if (left < 8) left = 8;
  if (top + ph > window.innerHeight - 28) top = Math.max(8, anchorRect.top - ph - 4);

  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
}

// -------------------------------------------------
// Tema y preferencias visuales
// -------------------------------------------------

function applyPrefs() {
  document.documentElement.setAttribute('data-theme', state.prefs.theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', state.prefs.theme === 'dark' ? '#181818' : '#008837');

  els.navPane.classList.toggle('collapsed', Boolean(state.prefs.sidebarCollapsed));
  els.navOverlayBackdrop.hidden = Boolean(state.prefs.sidebarCollapsed) || window.innerWidth > 780;

  if (window.innerWidth > 640 && state.prefs.listWidth) {
    els.listPane.style.width = `${state.prefs.listWidth}px`;
  }

  els.notesList.classList.toggle('compact', Boolean(state.prefs.compactView));
  els.editorScroll.classList.toggle('no-margins', !state.prefs.margins);

  els.fontSizeVal.textContent = `${state.prefs.fontSize}px`;
  els.editorContent.style.fontSize = `${state.prefs.fontSize}px`;

  const fontMap = {
    sans: 'var(--font-ui)',
    serif: 'var(--font-serif)',
    mono: 'var(--font-mono)',
  };
  els.fontFamilySelect.value = state.prefs.fontFamily || 'sans';
  els.editorContent.style.fontFamily = fontMap[state.prefs.fontFamily] || fontMap.sans;

  const zoom = state.prefs.zoom || 100;
  els.zoomValue.textContent = `${zoom}%`;
  els.editorPanel.style.zoom = `${zoom}%`;

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === state.prefs.theme);
  });

  updateAuthUI();
}

function updatePref(patch) {
  state.prefs = { ...state.prefs, ...patch };
  savePrefs(state.prefs);
  applyPrefs();
}

function updateAuthUI() {
  const authed = isAuthenticated();
  const user = getCurrentUser();
  if (authed && user) {
    els.userPopoverTitle.textContent = user.email;
    els.userPopoverSub.textContent = 'Sincronizado con el servidor CrannyNotes';
    els.authMenuLabel.textContent = 'Cambiar cuenta';
    els.btnOpenAuth.hidden = true;
    els.btnLogout.hidden = false;
    const apiOrigin = /^https?:/.test(window.location.protocol) && !['8099', '5500', '5501'].includes(window.location.port)
      ? window.location.origin
      : 'http://localhost:3000';
    els.storageModeText.textContent = `Conectado como ${user.email} (${apiOrigin}/api).`;
  } else {
    els.userPopoverTitle.textContent = 'No has iniciado sesión';
    els.userPopoverSub.textContent = 'Inicia sesión para cifrar y sincronizar tus notas';
    els.authMenuLabel.textContent = 'Iniciar sesión';
    els.btnOpenAuth.hidden = false;
    els.btnLogout.hidden = true;
    els.storageModeText.textContent = 'Guardando en modo local (navegador).';
  }
}

// -------------------------------------------------
// Carga de datos
// -------------------------------------------------

async function loadAllData() {
  try {
    state.notebooks = loadNotebooks();
    const [notes, tags] = await Promise.all([listNotes(), listTags()]);
    state.notes = notes;
    state.tags = tags;
    reconcileUnlockedNotes();

    if (!state.activeNoteId || !state.notes.some((n) => n.id === state.activeNoteId)) {
      const visible = getFilteredNotes();
      if (visible.length > 0) {
        selectNote(visible[0].id, false);
      } else {
        state.activeNoteId = null;
        renderEditor();
      }
    } else {
      await loadNoteExtras(state.activeNoteId);
    }

    renderAll();
  } catch (err) {
    toast(err.message || 'No se pudieron cargar los datos', 'error');
  }
}

// Tras recargar notas desde el servidor o localStorage, las notas
// desbloqueadas en esta sesion recuperan su texto plano desde la memoria:
// la fuente de verdad persistida es el sobre cifrado.
function reconcileUnlockedNotes() {
  for (const [id, secret] of Array.from(state.noteSecrets.entries())) {
    const idx = state.notes.findIndex((n) => n.id === id);
    if (idx === -1) {
      state.noteSecrets.delete(id);
      state.unlockedNoteIds.delete(id);
      continue;
    }
    if (state.unlockedNoteIds.has(id) && secret.plain) {
      state.notes[idx] = {
        ...state.notes[idx],
        title: secret.plain.title,
        content: secret.plain.content,
        history: [],
      };
    }
  }
  for (const id of Array.from(state.unlockedNoteIds)) {
    if (!state.notes.some((n) => n.id === id)) state.unlockedNoteIds.delete(id);
  }
}

async function loadNoteExtras(noteId) {
  if (!noteId) {
    state.activeReminders = [];
    state.activeAttachments = [];
    return;
  }
  const [rems, atts] = await Promise.all([listReminders(noteId), listAttachments(noteId)]);
  state.activeReminders = rems;
  state.activeAttachments = atts;
}

// -------------------------------------------------
// Filtrado y ordenamiento
// -------------------------------------------------

function getFilteredNotes() {
  let list = state.notes.slice();

  if (state.section === 'trash') {
    list = list.filter((n) => n.trashed);
  } else if (state.section === 'archive') {
    list = list.filter((n) => !n.trashed && n.archived);
  } else if (state.section === 'favorites') {
    list = list.filter((n) => !n.trashed && !n.archived && n.favorite);
  } else if (state.section === 'reminders') {
    list = list.filter((n) => !n.trashed && (n.reminders || []).length > 0);
  } else {
    list = list.filter((n) => !n.trashed && !n.archived);
  }

  if (state.activeTagId) {
    list = state.notes.filter(
      (n) => !n.trashed && (n.tags || []).some((t) => t.id === state.activeTagId)
    );
  }

  if (state.activeNotebookId) {
    list = state.notes.filter(
      (n) => !n.trashed && n.notebookId === state.activeNotebookId
    );
  }

  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter((n) => {
      // El contenido cifrado no se busca: solo el titulo visible y etiquetas.
      const lockedHidden = n.locked && !state.unlockedNoteIds.has(n.id);
      const searchableContent = lockedHidden ? '' : stripHtml(n.content);
      const text = `${n.title} ${searchableContent} ${(n.tags || []).map((t) => t.name).join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }

  const { sortBy, sortDir } = state.prefs;
  const dir = sortDir === 'asc' ? 1 : -1;
  list.sort((a, b) => {
    if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '', 'es') * dir;
    }
    const ta = new Date(a[sortBy] || 0).getTime();
    const tb = new Date(b[sortBy] || 0).getTime();
    return (ta - tb) * dir;
  });

  return list;
}

// -------------------------------------------------
// Renderizado principal
// -------------------------------------------------

function renderAll() {
  renderSidebar();
  renderNotesList();
  renderTabs();
  renderEditor();
  renderProperties();
  renderStatusBar();
}

function renderSidebar() {
  const activeNotes = state.notes.filter((n) => !n.trashed && !n.archived);
  els.countNotes.textContent = activeNotes.length;
  els.countFavorites.textContent = activeNotes.filter((n) => n.favorite).length;
  els.countReminders.textContent = state.notes.filter((n) => !n.trashed && (n.reminders || []).length > 0).length;
  els.countTrash.textContent = state.notes.filter((n) => n.trashed).length;
  els.countArchive.textContent = state.notes.filter((n) => !n.trashed && n.archived).length;

  els.navModeTabs.forEach((tab) => {
    const active = tab.dataset.navMode === state.navMode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  const collapsed = Boolean(state.prefs.sidebarCollapsed);
  els.navHomeView.hidden = !collapsed && state.navMode !== 'home';
  els.navNotebooksView.hidden = collapsed || state.navMode !== 'notebooks';
  els.navTagsView.hidden = collapsed || state.navMode !== 'tags';

  els.navItems.forEach((btn) => {
    const active = !state.activeTagId && !state.activeNotebookId && btn.dataset.section === state.section;
    btn.classList.toggle('active', active);
  });

  // Render notebooks
  const nbQuery = state.notebookFilter.toLowerCase();
  const filteredNbs = state.notebooks.filter((nb) => nb.name.toLowerCase().includes(nbQuery));
  els.notebooksList.innerHTML = '';
  if (filteredNbs.length === 0) {
    els.notebooksList.innerHTML = '<div class="nav-sub-empty">Aún no has creado cuadernos.<br/>Pulsa + para crear uno.</div>';
  } else {
    filteredNbs.forEach((nb) => {
      const count = state.notes.filter((n) => !n.trashed && n.notebookId === nb.id).length;
      const btn = document.createElement('button');
      btn.className = `nav-item ${state.activeNotebookId === nb.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="nav-item-icon">${ICONS.notebook}</span><span class="nav-item-label">${escapeHtml(nb.name)}</span><span class="nav-item-count">${count}</span>`;
      btn.addEventListener('click', () => {
        state.activeNotebookId = nb.id;
        state.activeTagId = null;
        renderAll();
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (confirm(`¿Eliminar el cuaderno "${nb.name}"? (Las notas no se borrarán)`)) {
          deleteNotebook(nb.id);
          if (state.activeNotebookId === nb.id) state.activeNotebookId = null;
          state.notebooks = loadNotebooks();
          renderAll();
        }
      });
      els.notebooksList.appendChild(btn);
    });
  }

  // Render tags sidebar
  const tagQuery = state.tagFilter.toLowerCase();
  const filteredTags = state.tags.filter((t) => t.name.toLowerCase().includes(tagQuery));
  els.tagsSidebarList.innerHTML = '';
  if (filteredTags.length === 0) {
    els.tagsSidebarList.innerHTML = '<div class="nav-sub-empty">No hay etiquetas todavía.<br/>Añade una desde el editor o pulsando +.</div>';
  } else {
    filteredTags.forEach((tag) => {
      const count = state.notes.filter(
        (n) => !n.trashed && (n.tags || []).some((t) => t.id === tag.id)
      ).length;
      const btn = document.createElement('button');
      btn.className = `nav-item ${state.activeTagId === tag.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="nav-item-icon" style="font-weight:600">#</span><span class="nav-item-label">${escapeHtml(tag.name)}</span><span class="nav-item-count">${count}</span>`;
      btn.addEventListener('click', () => {
        state.activeTagId = tag.id;
        state.activeNotebookId = null;
        renderAll();
      });
      btn.addEventListener('contextmenu', async (e) => {
        e.preventDefault();
        if (confirm(`¿Eliminar la etiqueta #${tag.name}?`)) {
          try {
            await deleteTag(tag.id);
            if (state.activeTagId === tag.id) state.activeTagId = null;
            await loadAllData();
            toast('Etiqueta eliminada');
          } catch (err) {
            toast(err.message, 'error');
          }
        }
      });
      els.tagsSidebarList.appendChild(btn);
    });
  }

  // Update datalist for tag autocomplete
  els.tagsDatalist.innerHTML = state.tags
    .map((t) => `<option value="${escapeHtml(t.name)}"></option>`)
    .join('');

  // Update notebook selector in properties drawer
  const currentNote = getActiveNote();
  els.propNotebookSelect.innerHTML =
    '<option value="">Sin cuaderno</option>' +
    state.notebooks
      .map(
        (nb) =>
          `<option value="${nb.id}" ${currentNote && currentNote.notebookId === nb.id ? 'selected' : ''}>${escapeHtml(nb.name)}</option>`
      )
      .join('');
}

function renderNotesList() {
  const placeholderMap = {
    notes: 'Buscar en Notas',
    favorites: 'Buscar en Favoritos',
    reminders: 'Buscar en Recordatorios',
    trash: 'Buscar en Papelera',
    archive: 'Buscar en Archivar',
  };
  els.searchNotes.placeholder = placeholderMap[state.section] || 'Buscar en Notas';
  els.btnClearSearch.hidden = !state.search;

  els.trashBanner.hidden = state.section !== 'trash';

  if (state.activeTagId) {
    const tag = state.tags.find((t) => t.id === state.activeTagId);
    els.filterBanner.hidden = false;
    els.filterBannerLabel.textContent = `Etiqueta: #${tag ? tag.name : ''}`;
  } else if (state.activeNotebookId) {
    const nb = state.notebooks.find((n) => n.id === state.activeNotebookId);
    els.filterBanner.hidden = false;
    els.filterBannerLabel.textContent = `Cuaderno: ${nb ? nb.name : ''}`;
  } else {
    els.filterBanner.hidden = true;
  }

  const notes = getFilteredNotes();
  els.notesList.innerHTML = '';

  if (notes.length === 0) {
    els.listHeaderBar.hidden = true;
    els.notesList.hidden = true;
    els.listEmptyState.hidden = false;
    if (state.search) {
      els.emptyTipTitle.textContent = 'SIN RESULTADOS';
      els.emptyTipText.textContent = 'No se encontraron notas que coincidan con tu búsqueda.';
      els.btnEmptyAddNote.hidden = true;
    } else if (state.section === 'trash') {
      els.emptyTipTitle.textContent = 'PAPELERA VACÍA';
      els.emptyTipText.textContent = 'Las notas que muevas a la papelera aparecerán aquí.';
      els.btnEmptyAddNote.hidden = true;
    } else if (state.section === 'archive') {
      els.emptyTipTitle.textContent = 'ARCHIVO VACÍO';
      els.emptyTipText.textContent = 'Archiva notas desde el panel de Propiedades para mantener tu lista limpia.';
      els.btnEmptyAddNote.hidden = true;
    } else if (state.section === 'favorites') {
      els.emptyTipTitle.textContent = 'SIN FAVORITOS';
      els.emptyTipText.textContent = 'Marca tus notas importantes con estrella para acceder rápido a ellas.';
      els.btnEmptyAddNote.hidden = true;
    } else if (state.section === 'reminders') {
      els.emptyTipTitle.textContent = 'RECORDATORIOS';
      els.emptyTipText.textContent = 'Añade una fecha de recordatorio desde las propiedades de cualquier nota.';
      els.btnEmptyAddNote.hidden = true;
    } else {
      els.emptyTipTitle.textContent = 'CONSEJO';
      els.emptyTipText.textContent =
        '¿Te toca desplazarte mucho para encontrar una nota concreta? Fíjala arriba desde las propiedades de la nota.';
      els.btnEmptyAddNote.hidden = false;
    }
    return;
  }

  els.listEmptyState.hidden = true;
  els.notesList.hidden = false;
  els.listHeaderBar.hidden = false;

  const pinned = state.prefs.groupBy === 'default' ? notes.filter((n) => n.pinned) : [];
  const rest = state.prefs.groupBy === 'default' ? notes.filter((n) => !n.pinned) : notes;

  if (pinned.length > 0) {
    els.listSectionLabel.textContent = 'FIJADO';
    pinned.forEach((note) => els.notesList.appendChild(createNoteCard(note)));
    if (rest.length > 0) {
      const sep = document.createElement('div');
      sep.className = 'list-group-header';
      sep.textContent = 'RECIENTE';
      els.notesList.appendChild(sep);
      rest.forEach((note) => els.notesList.appendChild(createNoteCard(note)));
    }
  } else {
    els.listSectionLabel.textContent = state.section === 'trash' ? 'PAPELERA' : 'RECIENTE';
    rest.forEach((note) => els.notesList.appendChild(createNoteCard(note)));
  }
}

function createNoteCard(note) {
  const card = document.createElement('div');
  card.className = `note-card ${note.id === state.activeNoteId ? 'active' : ''}`;
  card.setAttribute('role', 'listitem');
  card.tabIndex = 0;

  const lockedHidden = Boolean(note.locked) && !state.unlockedNoteIds.has(note.id);
  const cardTitle = lockedHidden ? 'Nota privada' : note.title || 'Sin título';
  const excerpt = lockedHidden
    ? 'Contenido protegido con clave'
    : stripHtml(note.content) || 'Sin contenido adicional…';
  const icons = [];
  if (note.pinned) icons.push(`<span class="meta-icon" title="Fijada">${ICONS.pin}</span>`);
  if (note.favorite) icons.push(`<span class="meta-icon active-green" title="Favorita">${ICONS.star}</span>`);
  if (note.locked) icons.push(`<span class="meta-icon" title="Bloqueada">${ICONS.lock}</span>`);
  if ((note.reminders || []).length > 0) icons.push(`<span class="meta-icon active-green" title="Con recordatorio">${ICONS.bell}</span>`);
  if ((note.attachments || []).length > 0) icons.push(`<span class="meta-icon" title="Con adjuntos">${ICONS.clip}</span>`);

  const tagsHtml = (note.tags || [])
    .slice(0, 3)
    .map((t) => `<span class="tag-pill"># ${escapeHtml(t.name)}</span>`)
    .join('');

  const metaHtml = icons.length || tagsHtml ? `<div class="note-card-meta">${icons.join('')}${tagsHtml}</div>` : '';

  card.innerHTML = `
    <div class="note-card-date">${formatDateShort(note.updatedAt)}</div>
    <div class="note-card-title">${escapeHtml(cardTitle)}</div>
    <div class="note-card-excerpt">${escapeHtml(excerpt)}</div>
    ${metaHtml}
  `;

  card.addEventListener('click', () => {
    selectNote(note.id, true);
    if (window.innerWidth <= 640) {
      els.app.classList.add('mobile-editor-open');
    }
  });

  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectNote(note.id, true);
    }
  });

  card.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    openNoteContextMenu(note, e.clientX, e.clientY);
  });

  return card;
}

function renderTabs() {
  // Keep only tabs that still exist
  state.openTabs = state.openTabs.filter((id) => state.notes.some((n) => n.id === id));
  if (state.activeNoteId && !state.openTabs.includes(state.activeNoteId)) {
    state.openTabs.push(state.activeNoteId);
  }

  els.editorTabs.innerHTML = '';
  state.openTabs.forEach((id) => {
    const note = state.notes.find((n) => n.id === id);
    if (!note) return;
    const tab = document.createElement('div');
    tab.className = `editor-tab ${id === state.activeNoteId ? 'active' : ''}`;
    tab.setAttribute('role', 'tab');
    tab.innerHTML = `
      <span class="tab-doc-icon">${ICONS.doc}</span>
      <span class="tab-title">${escapeHtml(note.locked && !state.unlockedNoteIds.has(note.id) ? 'Nota privada' : (note.title || 'Sin título'))}</span>
      <button class="tab-close" title="Cerrar pestaña" aria-label="Cerrar pestaña">×</button>
    `;
    tab.addEventListener('click', (e) => {
      if (e.target.closest('.tab-close')) {
        closeTab(id);
        return;
      }
      selectNote(id, true);
    });
    els.editorTabs.appendChild(tab);
  });

  els.btnNavBack.disabled = state.historyIndex <= 0;
  els.btnNavForward.disabled = state.historyIndex >= state.historyStack.length - 1;
}

function renderEditor() {
  const note = getActiveNote();
  if (!note) {
    els.lockedNoteState.hidden = true;
    els.editorWritable.hidden = false;
    if (els.editorToolbar) els.editorToolbar.classList.remove('is-locked');
    els.editorTitle.value = '';
    els.editorTitle.disabled = false;
    els.editorContent.innerHTML = '';
    els.editorContent.setAttribute('contenteditable', 'true');
    els.editorTagChips.innerHTML = '';
    els.editorAttachmentsStrip.hidden = true;
    els.editorRemindersStrip.hidden = true;
    return;
  }

  const isLockedView = note.locked && !state.unlockedNoteIds.has(note.id);
  els.lockedNoteState.hidden = !isLockedView;
  els.editorWritable.hidden = isLockedView;
  if (els.editorToolbar) els.editorToolbar.classList.toggle('is-locked', isLockedView);

  if (isLockedView) {
    // No dejar el contenido previo en el DOM oculto.
    if (els.editorTitle) els.editorTitle.value = '';
    if (els.editorContent) els.editorContent.innerHTML = '';
    return;
  }

  if (document.activeElement !== els.editorTitle) {
    els.editorTitle.value = note.title || '';
  }
  els.editorTitle.disabled = Boolean(note.readonly || note.trashed);

  if (document.activeElement !== els.editorContent) {
    els.editorContent.innerHTML = note.content || '';
  }
  els.editorContent.setAttribute('contenteditable', note.readonly || note.trashed ? 'false' : 'true');
  els.editorContent.setAttribute('spellcheck', els.propSpellcheck.checked ? 'true' : 'false');

  // Render tags chips
  els.editorTagChips.innerHTML = '';
  (note.tags || []).forEach((tag) => {
    const chip = document.createElement('span');
    chip.className = 'editor-tag-chip';
    chip.innerHTML = `<span># ${escapeHtml(tag.name)}</span><button type="button" title="Quitar etiqueta" aria-label="Quitar ${escapeHtml(tag.name)}">×</button>`;
    chip.querySelector('button').addEventListener('click', () => removeTagFromActiveNote(tag.id));
    els.editorTagChips.appendChild(chip);
  });

  // Inline attachments strip
  if (state.activeAttachments.length > 0) {
    els.editorAttachmentsStrip.hidden = false;
    els.editorAttachmentsStrip.innerHTML = state.activeAttachments
      .map(
        (a) =>
          `<span class="inline-badge">${ICONS.clip}<span>${escapeHtml(a.originalName || a.filename)}</span></span>`
      )
      .join('');
  } else {
    els.editorAttachmentsStrip.hidden = true;
    els.editorAttachmentsStrip.innerHTML = '';
  }

  // Inline reminders strip
  if (state.activeReminders.length > 0) {
    els.editorRemindersStrip.hidden = false;
    els.editorRemindersStrip.innerHTML = state.activeReminders
      .map(
        (r) =>
          `<span class="inline-badge reminder">${ICONS.bell}<span>${formatDateTime(r.remindAt || r.remind_at)}</span></span>`
      )
      .join('');
  } else {
    els.editorRemindersStrip.hidden = true;
    els.editorRemindersStrip.innerHTML = '';
  }
}

function renderProperties() {
  const note = getActiveNote();
  const hasNote = Boolean(note);
  [
    els.propPinned,
    els.propFavorite,
    els.propLocked,
    els.propReadonly,
    els.propArchived,
    els.propLocalOnly,
    els.propNotebookSelect,
  ].forEach((el) => {
    el.disabled = !hasNote;
  });

  if (!note) {
    els.propCreatedAt.textContent = '—';
    els.propUpdatedAt.textContent = '—';
    els.propRemindersList.innerHTML = '';
    els.propAttachmentsList.innerHTML = '';
    els.propHistoryList.innerHTML = '';
    return;
  }

  els.propPinned.checked = Boolean(note.pinned);
  els.propFavorite.checked = Boolean(note.favorite);
  els.propLocked.checked = Boolean(note.locked);
  els.propReadonly.checked = Boolean(note.readonly);
  els.propArchived.checked = Boolean(note.archived);
  els.propLocalOnly.checked = Boolean(note.localOnly);
  els.propCreatedAt.textContent = formatDateTime(note.createdAt);
  els.propUpdatedAt.textContent = formatDateTime(note.updatedAt);
  els.propNotebookSelect.value = note.notebookId || '';

  els.btnPropDeleteNote.textContent = note.trashed ? 'Eliminar permanentemente' : 'Mover a la papelera';

  // Reminders list
  els.propRemindersList.innerHTML = '';
  state.activeReminders.forEach((r) => {
    const row = document.createElement('div');
    row.className = 'props-mini-item';
    row.innerHTML = `<span>${formatDateTime(r.remindAt || r.remind_at)}</span><button class="icon-btn icon-btn-xs" title="Eliminar">×</button>`;
    row.querySelector('button').addEventListener('click', async () => {
      try {
        await deleteReminder(note.id, r.id);
        await loadNoteExtras(note.id);
        note.reminders = state.activeReminders;
        renderAll();
        toast('Recordatorio eliminado');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    els.propRemindersList.appendChild(row);
  });

  // Attachments list
  els.propAttachmentsList.innerHTML = '';
  state.activeAttachments.forEach((a) => {
    const row = document.createElement('div');
    row.className = 'props-mini-item';
    const kb = Math.max(1, Math.round((a.size || 0) / 1024));
    row.innerHTML = `<span title="${escapeHtml(a.originalName)}">${escapeHtml(a.originalName)} (${kb} KB)</span><button class="icon-btn icon-btn-xs" title="Eliminar">×</button>`;
    row.querySelector('button').addEventListener('click', async () => {
      try {
        await deleteAttachment(note.id, a.id);
        await loadNoteExtras(note.id);
        note.attachments = state.activeAttachments;
        renderAll();
        toast('Adjunto eliminado');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    els.propAttachmentsList.appendChild(row);
  });

  // History list
  els.propHistoryList.innerHTML = '';
  const history = (note.history || []).slice().reverse().slice(0, 10);
  if (history.length === 0) {
    els.propHistoryList.innerHTML = '<div class="props-muted-note">Sin versiones anteriores.</div>';
  } else {
    history.forEach((ver) => {
      const btn = document.createElement('button');
      btn.className = 'history-item';
      btn.title = 'Restaurar esta versión';
      btn.innerHTML = `<span>${formatDateTime(ver.timestamp)}</span><small>${timeAgo(ver.timestamp)}</small>`;
      btn.addEventListener('click', async () => {
        if (activeNoteIsLocked()) {
          toast('Desbloquea la nota con su clave antes de restaurar una versión', 'info');
          return;
        }
        if (confirm('¿Restaurar esta versión de la nota?')) {
          els.editorTitle.value = ver.title || '';
          els.editorContent.innerHTML = ver.content || '';
          await saveActiveNoteNow(true);
          toast('Versión restaurada', 'success');
        }
      });
      els.propHistoryList.appendChild(btn);
    });
  }
}

function renderStatusBar() {
  const note = getActiveNote();
  if (!note) {
    els.wordCountStatus.textContent = '0 palabras';
    els.lastSavedStatus.textContent = '—';
    return;
  }
  if (note.locked && !state.unlockedNoteIds.has(note.id)) {
    els.wordCountStatus.textContent = '🔒 Protegida con clave';
    els.lastSavedStatus.textContent = formatDateTime(note.updatedAt);
    els.savedStatusIcon.classList.toggle('unsaved', state.saving);
    els.savedStatusIcon.title = state.saving ? 'Guardando…' : 'Todos los cambios guardados';
    return;
  }
  const text = `${els.editorTitle.value} ${els.editorContent.innerText || ''}`;
  const words = countWords(text);
  els.wordCountStatus.textContent = `${words} ${words === 1 ? 'palabra' : 'palabras'}`;
  els.lastSavedStatus.textContent = formatDateTime(note.updatedAt);
  els.savedStatusIcon.classList.toggle('unsaved', state.saving);
  els.savedStatusIcon.title = state.saving ? 'Guardando…' : 'Todos los cambios guardados';
}

// -------------------------------------------------
// Selección y pestañas
// -------------------------------------------------

async function selectNote(id, pushHistory = true) {
  state.activeNoteId = id;
  if (!state.openTabs.includes(id)) {
    state.openTabs.push(id);
  }
  if (pushHistory && state.historyStack[state.historyIndex] !== id) {
    state.historyStack = state.historyStack.slice(0, state.historyIndex + 1);
    state.historyStack.push(id);
    state.historyIndex = state.historyStack.length - 1;
  }
  await loadNoteExtras(id);
  renderAll();
}

function closeTab(id) {
  const idx = state.openTabs.indexOf(id);
  if (idx === -1) return;
  state.openTabs.splice(idx, 1);
  if (state.activeNoteId === id) {
    const nextId = state.openTabs[idx] || state.openTabs[idx - 1] || null;
    state.activeNoteId = nextId;
    loadNoteExtras(nextId).then(() => renderAll());
  } else {
    renderTabs();
  }
}

// -------------------------------------------------
// Crear / Guardar / Eliminar notas
// -------------------------------------------------

async function handleNewNote() {
  try {
    const note = await createNote({
      title: '',
      content: '',
      favorite: state.section === 'favorites',
      notebookId: state.activeNotebookId || '',
      tags: state.activeTagId
        ? state.tags.filter((t) => t.id === state.activeTagId)
        : [],
      tagIds: state.activeTagId ? [state.activeTagId] : [],
    });
    state.notes.unshift(note);
    if (state.section === 'trash' || state.section === 'archive') {
      state.section = 'notes';
    }
    await selectNote(note.id, true);
    if (window.innerWidth <= 640) {
      els.app.classList.add('mobile-editor-open');
    }
    els.editorTitle.focus();
  } catch (err) {
    toast(err.message || 'Error al crear la nota', 'error');
  }
}

function scheduleSave() {
  state.saving = true;
  renderStatusBar();
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    saveActiveNoteNow(false);
  }, 420);
}

async function ensureActiveNoteBeforeWrite() {
  if (state.activeNoteId) return getActiveNote();
  const note = await createNote({
    title: els.editorTitle.value.trim(),
    content: els.editorContent.innerHTML,
  });
  state.notes.unshift(note);
  state.activeNoteId = note.id;
  if (!state.openTabs.includes(note.id)) state.openTabs.push(note.id);
  renderTabs();
  return note;
}

async function saveActiveNoteNow(recordHistory = false) {
  clearTimeout(state.saveTimer);
  const note = await ensureActiveNoteBeforeWrite();
  if (!note) return;

  // Proteccion de datos: si la nota sigue bloqueada (no desbloqueada en esta
  // sesion), el editor esta vacio a proposito. No se debe guardar ese vacio
  // porque sobrescribiria el sobre cifrado del servidor/localStorage.
  if (note.locked && !state.unlockedNoteIds.has(note.id)) {
    state.saving = false;
    renderStatusBar();
    return null;
  }

  const title = els.editorTitle.value;
  const content = els.editorContent.innerHTML;
  const now = new Date().toISOString();

  // Una nota bloqueada y desbloqueada en esta sesion se vuelve a cifrar al guardar.
  const secret = state.noteSecrets.get(note.id);
  const protectedSession = Boolean(
    note.locked && state.unlockedNoteIds.has(note.id) && secret
  );

  let history = note.history || [];
  if (protectedSession) {
    // No conservar versiones con texto plano de una nota protegida.
    history = [];
  } else {
    const lastVer = history[history.length - 1];
    const shouldSnap =
      recordHistory ||
      !lastVer ||
      Date.now() - new Date(lastVer.timestamp).getTime() > 60000;
    if (shouldSnap && (title.trim() || stripHtml(content))) {
      history = [...history.slice(-19), { timestamp: now, title, content }];
    }
  }

  let persistTitle = title;
  let persistContent = content;
  if (protectedSession) {
    persistContent = await reseal(secret.key, secret.saltB64, { title, content });
    persistTitle = LOCKED_TITLE;
  }

  try {
    const updated = await updateNote(note.id, {
      title: persistTitle,
      content: persistContent,
      favorite: note.favorite,
      archived: note.archived,
      pinned: note.pinned,
      locked: note.locked,
      readonly: note.readonly,
      localOnly: note.localOnly,
      trashed: note.trashed,
      notebookId: note.notebookId,
      tags: note.tags,
      tagIds: (note.tags || []).map((t) => t.id),
      history,
    });
    if (updated) {
      const idx = state.notes.findIndex((n) => n.id === note.id);
      if (idx !== -1) {
        state.notes[idx] = { ...state.notes[idx], ...updated };
        if (protectedSession) {
          // El texto plano vive solo en memoria mientras la nota este abierta.
          state.notes[idx].title = title;
          state.notes[idx].content = content;
          state.notes[idx].history = [];
          const sec = state.noteSecrets.get(note.id);
          if (sec) {
            sec.envelope = { title: LOCKED_TITLE, content: persistContent };
            sec.plain = { title, content };
          }
        }
      }
    }
    state.saving = false;
    renderNotesList();
    renderTabs();
    renderProperties();
    renderStatusBar();
    return updated;
  } catch (err) {
    state.saving = false;
    renderStatusBar();
    toast(err.message || 'Error al guardar cambios', 'error');
  }
}

async function patchNoteProp(noteId, patch, message) {
  const note = state.notes.find((n) => n.id === noteId);
  if (!note) return;
  try {
    const merged = { ...note, ...patch };
    const secret = state.noteSecrets.get(noteId);
    const protectedSession = Boolean(
      merged.locked && state.unlockedNoteIds.has(noteId) && secret
    );
    let persistTitle = merged.title;
    let persistContent = merged.content;
    let persistHistory = merged.history;
    if (protectedSession) {
      persistContent = await reseal(secret.key, secret.saltB64, {
        title: merged.title,
        content: merged.content,
      });
      persistTitle = LOCKED_TITLE;
      persistHistory = [];
    }
    const updated = await updateNote(note.id, {
      title: persistTitle,
      content: persistContent,
      favorite: merged.favorite,
      archived: merged.archived,
      pinned: merged.pinned,
      locked: merged.locked,
      readonly: merged.readonly,
      localOnly: merged.localOnly,
      trashed: merged.trashed,
      notebookId: merged.notebookId,
      tags: merged.tags,
      tagIds: (merged.tags || []).map((t) => t.id),
      history: persistHistory,
    });
    const idx = state.notes.findIndex((n) => n.id === noteId);
    if (idx !== -1) {
      state.notes[idx] = { ...note, ...updated, ...patch };
      if (protectedSession) {
        // Mantener el texto plano solo en memoria durante la sesion abierta.
        state.notes[idx].title = merged.title;
        state.notes[idx].content = merged.content;
        state.notes[idx].history = [];
        if (secret) {
          secret.envelope = { title: LOCKED_TITLE, content: persistContent };
          secret.plain = { title: merged.title, content: merged.content };
        }
      }
    }
    renderAll();
    if (message) toast(message, 'success');
  } catch (err) {
    toast(err.message || 'No se pudo actualizar la nota', 'error');
  }
}

// -------------------------------------------------
// Proteccion de notas con clave (cifrado en el cliente)
// -------------------------------------------------
const keyPrompt = (() => {
  let resolver = null;
  let mode = 'unlock';

  const el = (id) => document.getElementById(id);

  function elements() {
    return {
      title: el('keyDialogTitle'),
      desc: el('keyDialogDesc'),
      passLabel: el('keyPassLabel'),
      pass: el('keyPassword'),
      confirmField: el('keyConfirmField'),
      confirm: el('keyPasswordConfirm'),
      error: el('keyError'),
      submit: el('keySubmit'),
      cancel: el('keyCancel'),
      closeX: el('keyCloseX'),
      form: el('keyForm'),
      dialog: el('keyDialog'),
    };
  }

  function finish(value) {
    const e = elements();
    const resolve = resolver;
    resolver = null;
    if (e.dialog && e.dialog.open) e.dialog.close();
    if (resolve) resolve(value);
  }

  function open(nextMode, errorMsg = '') {
    mode = nextMode === 'create' || nextMode === 'change' ? nextMode : 'unlock';
    const e = elements();
    const createLike = mode !== 'unlock';
    const labels = {
      create: {
        title: 'Proteger nota con clave',
        desc: 'La nota se cifrará en este navegador con AES-GCM. La clave no se envía al servidor.',
        passLabel: 'Clave de la nota',
        passPlaceholder: 'Mínimo 4 caracteres',
        submit: 'Proteger nota',
      },
      change: {
        title: 'Cambiar clave de la nota',
        desc: 'Se volverá a cifrar el contenido con una clave nueva. La clave anterior dejará de funcionar para esta nota.',
        passLabel: 'Nueva clave',
        passPlaceholder: 'Mínimo 4 caracteres',
        submit: 'Cambiar clave',
      },
      unlock: {
        title: 'Desbloquear nota',
        desc: 'Introduce la clave de esta nota para descifrar su contenido.',
        passLabel: 'Clave',
        passPlaceholder: 'Introduce la clave',
        submit: 'Desbloquear',
      },
    }[mode];
    e.title.textContent = labels.title;
    e.desc.textContent = labels.desc;
    e.passLabel.textContent = labels.passLabel;
    e.pass.placeholder = labels.passPlaceholder;
    e.pass.autocomplete = createLike ? 'new-password' : 'current-password';
    e.confirmField.hidden = !createLike;
    e.confirm.required = createLike;
    e.submit.textContent = labels.submit;
    e.error.textContent = errorMsg || '';
    e.pass.value = '';
    e.confirm.value = '';
    if (!e.dialog.open) e.dialog.showModal();
    setTimeout(() => e.pass.focus(), 40);
    return new Promise((resolve) => {
      resolver = resolve;
    });
  }

  function init() {
    const e = elements();
    e.form.addEventListener('submit', (event) => {
      event.preventDefault();
      const pass = e.pass.value || '';
      if (mode === 'unlock') {
        if (!pass) {
          e.error.textContent = 'Introduce la clave.';
          return;
        }
      } else {
        if (pass.length < 4) {
          e.error.textContent = 'La clave debe tener al menos 4 caracteres.';
          return;
        }
        if (pass !== e.confirm.value) {
          e.error.textContent = 'Las claves no coinciden.';
          return;
        }
      }
      finish(pass);
    });
    e.cancel.addEventListener('click', () => finish(null));
    if (e.closeX) e.closeX.addEventListener('click', () => finish(null));
    e.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(null);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  return { open };
})();

async function unlockActiveNoteWithKey() {
  const note = getActiveNote();
  if (!note) return false;
  clearTimeout(state.saveTimer);

  // Bloqueo legado (solo bandera, sin texto cifrado): se abre como antes.
  if (!isEncryptedContent(note.content)) {
    state.unlockedNoteIds.add(note.id);
    renderAll();
    return true;
  }

  // El sobre permanece fijo aunque el estado se refresque durante el dialogo.
  const envelope = { title: note.title || LOCKED_TITLE, content: note.content };

  let pass = await keyPrompt.open('unlock');
  while (pass) {
    try {
      const data = await unlockNote(envelope.content, pass);
      state.noteSecrets.set(note.id, {
        key: data.key,
        saltB64: data.saltB64,
        envelope: { ...envelope },
        plain: { title: data.title, content: data.content },
      });
      state.unlockedNoteIds.add(note.id);
      const idx = state.notes.findIndex((n) => n.id === note.id);
      if (idx !== -1) {
        state.notes[idx] = { ...state.notes[idx], title: data.title, content: data.content };
      }
      renderAll();
      toast('Nota desbloqueada', 'success');
      return true;
    } catch (err) {
      pass = await keyPrompt.open('unlock', 'Clave incorrecta. Inténtalo de nuevo.');
    }
  }
  return false;
}

// Vuelve a bloquear una nota abierta en sesion: descarta el texto plano de
// la memoria y restaura el sobre cifrado en el estado local.
async function relockNoteNow(note) {
  if (!note || !note.locked) return false;
  if (!state.unlockedNoteIds.has(note.id) || !state.noteSecrets.has(note.id)) return false;

  // Si es la nota activa, persiste antes los ultimos cambios (nuevo sobre).
  if (state.activeNoteId === note.id) {
    await saveActiveNoteNow(false);
  }

  const secret = state.noteSecrets.get(note.id);
  const envelope = secret?.envelope;
  const idx = state.notes.findIndex((n) => n.id === note.id);
  if (idx !== -1 && envelope) {
    state.notes[idx] = {
      ...state.notes[idx],
      title: envelope.title,
      content: envelope.content,
      history: [],
    };
  }
  state.noteSecrets.delete(note.id);
  state.unlockedNoteIds.delete(note.id);
  if (state.activeNoteId === note.id && els.editorTitle && els.editorContent) {
    els.editorTitle.value = '';
    els.editorContent.innerHTML = '';
  }
  renderAll();
  toast('Nota bloqueada', 'success');
  return true;
}

// Bloquea de golpe todas las notas desbloqueadas en esta sesion.
async function relockAllNotes() {
  const active = getActiveNote();
  if (active && active.locked && state.unlockedNoteIds.has(active.id)) {
    await saveActiveNoteNow(false);
  }
  let count = 0;
  for (const id of Array.from(state.unlockedNoteIds)) {
    const secret = state.noteSecrets.get(id);
    const idx = state.notes.findIndex((n) => n.id === id);
    if (idx !== -1 && secret?.envelope) {
      state.notes[idx] = {
        ...state.notes[idx],
        title: secret.envelope.title,
        content: secret.envelope.content,
        history: [],
      };
      count += 1;
    }
    state.noteSecrets.delete(id);
    state.unlockedNoteIds.delete(id);
  }
  if (els.editorTitle && els.editorContent) {
    els.editorTitle.value = '';
    els.editorContent.innerHTML = '';
  }
  renderAll();
  toast(count ? `${count} nota(s) bloqueada(s)` : 'No hay notas desbloqueadas', count ? 'success' : 'info');
}

// Activa la proteccion desde un punto de entrada que no es el checkbox.
async function protectNoteFlow(note) {
  if (!note) return;
  if (state.activeNoteId !== note.id) {
    await selectNote(note.id, true);
  }
  await lockActiveNoteWithKey(getActiveNote());
}

// Desbloquea desde el menu contextual, seleccionando antes la nota.
async function unlockNoteFlow(note) {
  if (!note) return;
  if (state.activeNoteId !== note.id) {
    await selectNote(note.id, true);
  }
  await unlockActiveNoteWithKey();
}

// -------------------------------------------------
// Exportacion consciente del cifrado
// -------------------------------------------------

// Prepara las notas para exportar:
// - JSON (copia de seguridad): conserva siempre el sobre cifrado.
// - MD/TXT: las notas desbloqueadas se exportan legibles; las bloqueadas
//   sin abrir se sustituyen por un marcador (nunca se vuelca el cifrado).
function prepareNotesForExport(notes, format) {
  let hiddenCount = 0;
  const list = notes.map((n) => {
    if (!n.locked) return n;
    const secret = state.noteSecrets.get(n.id);
    const isOpen = state.unlockedNoteIds.has(n.id) && secret;
    if (format === 'json') {
      const envelope = secret?.envelope || { title: LOCKED_TITLE, content: n.content };
      return { ...n, title: envelope.title, content: envelope.content, locked: true };
    }
    if (isOpen) return n;
    hiddenCount += 1;
    return {
      ...n,
      title: '🔒 Nota privada',
      content:
        '<p>Esta nota está protegida con clave. Desbloquéala en CrannyNotes y vuelve a exportar para incluir su contenido.</p>',
    };
  });
  return { list, hiddenCount };
}

function exportNotesSafe(notes, format = 'markdown', single = false) {
  const lockedUnread = notes.filter(
    (n) => n.locked && !(state.unlockedNoteIds.has(n.id) && state.noteSecrets.has(n.id))
  );
  if (single && lockedUnread.length > 0 && format !== 'json') {
    toast('Desbloquea la nota antes de exportarla en este formato. En JSON se exporta cifrada.', 'info');
    return;
  }
  const { list, hiddenCount } = prepareNotesForExport(notes, format);
  exportNotes(list, format, single);
  if (!single && hiddenCount > 0 && format !== 'json') {
    toast(
      `${hiddenCount} nota(s) protegida(s) se exportaron como marcador. Desbloquéalas para incluir su contenido.`,
      'info'
    );
  }
}

async function lockActiveNoteWithKey(note) {
  if (!note) return false;
  clearTimeout(state.saveTimer);

  const title = (els.editorTitle && els.editorTitle.value) || note.title || '';
  const content = (els.editorContent && els.editorContent.innerHTML) || note.content || '';

  const pass = await keyPrompt.open('create');
  if (!pass) {
    els.propLocked.checked = false;
    return false;
  }

  try {
    const locked = await createLock(pass, { title, content });
    state.unlockedNoteIds.delete(note.id);
    state.noteSecrets.delete(note.id);
    await patchNoteProp(
      note.id,
      { locked: true, title: locked.title, content: locked.content, history: [] },
      'Nota protegida con clave'
    );
    els.propLocked.checked = true;
    return true;
  } catch (err) {
    console.error('lock error', err);
    toast('No se pudo proteger la nota', 'error');
    els.propLocked.checked = false;
    return false;
  }
}

async function removeLockFromActiveNote(note) {
  if (!note) return false;
  const title = note.title || (els.editorTitle && els.editorTitle.value) || '';
  const content = note.content || (els.editorContent && els.editorContent.innerHTML) || '';
  state.noteSecrets.delete(note.id);
  state.unlockedNoteIds.delete(note.id);
  await patchNoteProp(note.id, { locked: false, title, content }, 'Protección con clave eliminada');
  els.propLocked.checked = false;
  return true;
}

// Cambia la clave de una nota protegida ya abierta en sesion. Genera un
// nuevo sobre y lo sustituye directamente, sin guardar texto plano en el
// servidor a mitad del proceso.
async function changeNoteKey(note) {
  if (!note || !note.locked) return false;
  if (!state.unlockedNoteIds.has(note.id) || !state.noteSecrets.has(note.id)) {
    toast('Desbloquea la nota con su clave actual antes de cambiarla', 'info');
    return false;
  }

  // Si es la nota activa, persiste antes las ediciones pendientes con la clave actual.
  if (state.activeNoteId === note.id) {
    await saveActiveNoteNow(false);
  }
  const current = state.notes.find((n) => n.id === note.id) || note;
  const plainTitle = current.title || '';
  const plainContent = current.content || '';

  const pass = await keyPrompt.open('change');
  if (!pass) return false;

  try {
    const resealed = await createLock(pass, { title: plainTitle, content: plainContent });
    const updated = await updateNote(note.id, {
      title: resealed.title,
      content: resealed.content,
      favorite: current.favorite,
      archived: current.archived,
      pinned: current.pinned,
      locked: true,
      readonly: current.readonly,
      localOnly: current.localOnly,
      trashed: current.trashed,
      notebookId: current.notebookId,
      tags: current.tags,
      tagIds: (current.tags || []).map((t) => t.id),
    });
    const idx = state.notes.findIndex((n) => n.id === note.id);
    if (idx !== -1) {
      state.notes[idx] = {
        ...state.notes[idx],
        ...(updated || {}),
        title: plainTitle,
        content: plainContent,
        history: [],
      };
      state.noteSecrets.set(note.id, {
        key: resealed.key,
        saltB64: resealed.saltB64,
        envelope: { title: resealed.title, content: resealed.content },
        plain: { title: plainTitle, content: plainContent },
      });
    }
    renderAll();
    toast('Clave actualizada', 'success');
    return true;
  } catch (err) {
    console.error('change key error', err);
    toast('No se pudo cambiar la clave', 'error');
    return false;
  }
}

async function handleDeleteNoteAction(note) {
  if (!note) return;
  if (note.trashed) {
    if (!confirm('¿Eliminar esta nota permanentemente? Esta acción no se puede deshacer.')) return;
    try {
      await deleteNotePermanent(note.id);
      state.notes = state.notes.filter((n) => n.id !== note.id);
      state.openTabs = state.openTabs.filter((id) => id !== note.id);
      if (state.activeNoteId === note.id) {
        const next = getFilteredNotes()[0];
        state.activeNoteId = next ? next.id : null;
      }
      await loadNoteExtras(state.activeNoteId);
      renderAll();
      toast('Nota eliminada permanentemente');
    } catch (err) {
      toast(err.message, 'error');
    }
  } else {
    await patchNoteProp(note.id, { trashed: true, pinned: false }, 'Nota movida a la papelera');
  }
}

// -------------------------------------------------
// Etiquetas en la nota activa
// -------------------------------------------------

async function addTagToActiveNote(rawName) {
  const clean = rawName.trim().replace(/^#/, '');
  if (!clean) return;
  const note = await ensureActiveNoteBeforeWrite();
  if (!note) return;
  try {
    const tag = await createTag(clean);
    if (!state.tags.some((t) => t.id === tag.id)) {
      state.tags.push(tag);
    }
    const existing = note.tags || [];
    if (!existing.some((t) => t.id === tag.id)) {
      const nextTags = [...existing, tag];
      await patchNoteProp(note.id, { tags: nextTags });
    }
    els.editorTagInput.value = '';
  } catch (err) {
    toast(err.message || 'Error al añadir etiqueta', 'error');
  }
}

async function removeTagFromActiveNote(tagId) {
  const note = getActiveNote();
  if (!note) return;
  const nextTags = (note.tags || []).filter((t) => t.id !== tagId);
  await patchNoteProp(note.id, { tags: nextTags });
}

// -------------------------------------------------
// Menú contextual de tarjeta
// -------------------------------------------------

function openNoteContextMenu(note, x, y) {
  closeAllPopovers();
  const menu = els.noteContextMenu;
  menu.innerHTML = '';

  const addItem = (label, onClick, danger = false) => {
    const btn = document.createElement('button');
    btn.className = `popover-item ${danger ? 'danger' : ''}`;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      closeAllPopovers();
      onClick();
    });
    menu.appendChild(btn);
  };

  if (note.trashed) {
    addItem('Restaurar nota', () => patchNoteProp(note.id, { trashed: false }, 'Nota restaurada'));
    addItem('Eliminar permanentemente', () => handleDeleteNoteAction(note), true);
  } else {
    addItem(note.pinned ? 'Desfijar' : 'Fijar arriba', () => patchNoteProp(note.id, { pinned: !note.pinned }));
    addItem(note.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos', () => patchNoteProp(note.id, { favorite: !note.favorite }));
    addItem(note.archived ? 'Desarchivar' : 'Archivar', () => patchNoteProp(note.id, { archived: !note.archived }));

    // Acciones de proteccion con clave
    if (note.locked) {
      if (state.unlockedNoteIds.has(note.id) && state.noteSecrets.has(note.id)) {
        addItem('Cambiar clave…', () => changeNoteKey(note));
        addItem('Bloquear ahora', () => relockNoteNow(note));
      } else {
        addItem('Desbloquear nota', () => unlockNoteFlow(note));
      }
    } else {
      addItem('Proteger con clave…', () => protectNoteFlow(note));
    }

    const sep = document.createElement('div');
    sep.className = 'popover-sep';
    menu.appendChild(sep);
    addItem('Duplicar nota', async () => {
      const isLocked = Boolean(note.locked);
      const isOpen = state.unlockedNoteIds.has(note.id) && state.noteSecrets.has(note.id);
      if (isLocked && !isOpen) {
        toast('Desbloquea la nota con su clave para duplicarla', 'info');
        return;
      }
      const copyTitle = `${note.title || 'Sin título'} (copia)`;
      const basePayload = {
        title: copyTitle,
        content: note.content,
        tags: note.tags,
        tagIds: (note.tags || []).map((t) => t.id),
      };
      if (isLocked) {
        // La copia hereda la proteccion: se vuelve a cifrar con la misma clave
        // e incluyendo el sufijo "(copia)" en el titulo interno.
        const secret = state.noteSecrets.get(note.id);
        try {
          const sealed = await reseal(secret.key, secret.saltB64, {
            title: copyTitle,
            content: note.content || '',
          });
          basePayload.title = LOCKED_TITLE;
          basePayload.content = sealed;
          basePayload.locked = true;
        } catch (err) {
          toast('No se pudo duplicar la nota protegida', 'error');
          return;
        }
      }
      const dup = await createNote(basePayload);
      state.notes.unshift(dup);
      await selectNote(dup.id, true);
      toast('Nota duplicada', 'success');
    });
    addItem('Exportar como Markdown', () => {
      exportNotesSafe([note], 'markdown', true);
    });
    addItem('Exportar como JSON (copia)', () => {
      exportNotesSafe([note], 'json', true);
    });
    const sep2 = document.createElement('div');
    sep2.className = 'popover-sep';
    menu.appendChild(sep2);
    addItem('Mover a la papelera', () => handleDeleteNoteAction(note), true);
  }

  menu.hidden = false;
  const mw = menu.offsetWidth || 210;
  const mh = menu.offsetHeight || 220;
  menu.style.left = `${Math.min(x, window.innerWidth - mw - 8)}px`;
  menu.style.top = `${Math.min(y, window.innerHeight - mh - 28)}px`;
}

// -------------------------------------------------
// Formato del editor enriquecido
// -------------------------------------------------

function activeNoteIsLocked() {
  const note = getActiveNote();
  return Boolean(note && note.locked && !state.unlockedNoteIds.has(note.id));
}

function execFormat(cmd, value = null) {
  if (activeNoteIsLocked()) {
    toast('Desbloquea la nota con su clave para editarla', 'info');
    return;
  }
  els.editorContent.focus();
  document.execCommand(cmd, false, value);
  scheduleSave();
}

function insertBlock(type) {
  if (activeNoteIsLocked()) {
    toast('Desbloquea la nota con su clave para editarla', 'info');
    return;
  }
  els.editorContent.focus();
  if (type === 'task') {
    document.execCommand(
      'insertHTML',
      false,
      '<div class="task-item"><input type="checkbox" /><span>Nueva tarea</span></div><p><br></p>'
    );
  } else if (type === 'hr') {
    document.execCommand('insertHorizontalRule', false, null);
  } else if (type === 'code') {
    document.execCommand(
      'insertHTML',
      false,
      '<pre><code>// Escribe tu código aquí</code></pre><p><br></p>'
    );
  } else if (type === 'callout') {
    document.execCommand(
      'insertHTML',
      false,
      '<div class="callout-block"><strong>Nota destacada:</strong> escribe aquí tu aviso.</div><p><br></p>'
    );
  } else if (type === 'quote') {
    document.execCommand('formatBlock', false, 'blockquote');
  } else if (type === 'image') {
    const url = prompt('URL de la imagen:');
    if (url) document.execCommand('insertImage', false, url);
  } else if (type === 'attachment') {
    els.propertiesDrawer.hidden = false;
    els.propAttachmentInput.click();
  } else if (type === 'table') {
    document.execCommand(
      'insertHTML',
      false,
      '<table><thead><tr><th>Columna 1</th><th>Columna 2</th></tr></thead><tbody><tr><td>Dato</td><td>Dato</td></tr></tbody></table><p><br></p>'
    );
  }
  scheduleSave();
}

function renderToc() {
  const headings = els.editorContent.querySelectorAll('h1, h2, h3');
  els.tocList.innerHTML = '';
  if (headings.length === 0) {
    els.tocList.innerHTML = '<div class="props-muted-note" style="padding:6px 10px;">Esta nota no tiene encabezados (Título 1–3).</div>';
    return;
  }
  headings.forEach((h) => {
    const btn = document.createElement('button');
    btn.className = 'popover-item';
    btn.style.paddingLeft = h.tagName === 'H1' ? '10px' : h.tagName === 'H2' ? '20px' : '30px';
    btn.textContent = h.textContent || 'Encabezado';
    btn.addEventListener('click', () => {
      closeAllPopovers();
      h.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    els.tocList.appendChild(btn);
  });
}

// -------------------------------------------------
// Paleta de comandos
// -------------------------------------------------

function openCommandPalette() {
  els.commandInput.value = '';
  renderCommandResults('');
  els.commandDialog.showModal();
  els.commandInput.focus();
}

function renderCommandResults(query) {
  const q = query.trim().toLowerCase();
  const actions = [
    { label: 'Nueva nota', run: () => handleNewNote() },
    { label: 'Alternar tema claro / oscuro', run: () => updatePref({ theme: state.prefs.theme === 'dark' ? 'light' : 'dark' }) },
    { label: 'Alternar barra lateral', run: () => updatePref({ sidebarCollapsed: !state.prefs.sidebarCollapsed }) },
    { label: 'Modo concentración', run: () => els.app.classList.toggle('focus-mode') },
    { label: 'Abrir propiedades de la nota', run: () => { els.propertiesDrawer.hidden = false; } },
    {
      label: 'Proteger nota actual con clave…',
      run: () => {
        const n = getActiveNote();
        if (n) protectNoteFlow(n);
        else toast('Crea o selecciona una nota primero', 'info');
      },
    },
    {
      label: 'Bloquear nota actual',
      run: () => {
        const n = getActiveNote();
        if (n && n.locked) relockNoteNow(n);
        else toast('La nota actual no está protegida', 'info');
      },
    },
    {
      label: 'Cambiar clave de la nota actual…',
      run: () => {
        const n = getActiveNote();
        if (n && n.locked) changeNoteKey(n);
        else toast('La nota actual no está protegida con clave', 'info');
      },
    },
    { label: 'Bloquear todas las notas protegidas', run: () => relockAllNotes() },
    { label: 'Exportar todas las notas (Markdown)', run: () => exportNotesSafe(state.notes.filter((n) => !n.trashed), 'markdown') },
    { label: 'Exportar copia cifrada (JSON)', run: () => exportNotesSafe(state.notes.filter((n) => !n.trashed), 'json') },
    { label: 'Importar notas (.json, .md, .txt)', run: () => els.importNotesInput.click() },
  ];

  const noteItems = state.notes
    .filter((n) => !n.trashed && (!q || (n.title || '').toLowerCase().includes(q)))
    .slice(0, 8)
    .map((n) => ({
      label: `Nota: ${n.title || 'Sin título'}`,
      run: () => selectNote(n.id, true),
    }));

  const matchedActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
  const combined = [...matchedActions, ...noteItems];

  els.commandResults.innerHTML = '';
  if (combined.length === 0) {
    els.commandResults.innerHTML = '<div class="nav-sub-empty">Sin coincidencias</div>';
    return;
  }
  combined.forEach((item) => {
    const btn = document.createElement('button');
    btn.className = 'popover-item';
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      els.commandDialog.close();
      item.run();
    });
    els.commandResults.appendChild(btn);
  });
}

// -------------------------------------------------
// Sort menu checkmarks
// -------------------------------------------------

function syncSortMenuUI() {
  els.sortPopover.querySelectorAll('[data-sort]').forEach((btn) => {
    btn.querySelector('.check-mark').textContent = btn.dataset.sort === state.prefs.sortBy ? '✓' : '';
  });
  els.sortPopover.querySelectorAll('[data-dir]').forEach((btn) => {
    btn.querySelector('.check-mark').textContent = btn.dataset.dir === state.prefs.sortDir ? '✓' : '';
  });
  els.sortPopover.querySelectorAll('[data-group]').forEach((btn) => {
    btn.querySelector('.check-mark').textContent = btn.dataset.group === state.prefs.groupBy ? '✓' : '';
  });
}

// -------------------------------------------------
// Redimensionar panel de lista
// -------------------------------------------------

function initResizer() {
  let dragging = false;
  els.listResizer.addEventListener('mousedown', (e) => {
    dragging = true;
    els.listResizer.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const navW = els.navPane.getBoundingClientRect().width;
    const nextW = Math.min(520, Math.max(240, e.clientX - navW));
    els.listPane.style.width = `${nextW}px`;
    state.prefs.listWidth = nextW;
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    els.listResizer.classList.remove('dragging');
    document.body.style.cursor = '';
    savePrefs(state.prefs);
  });
}

// -------------------------------------------------
// Eventos
// -------------------------------------------------

function bindEvents() {
  // Sidebar expand / collapse
  els.btnExpandNav.addEventListener('click', () => updatePref({ sidebarCollapsed: false }));
  els.btnCollapseNav.addEventListener('click', () => updatePref({ sidebarCollapsed: true }));
  els.btnMobileNav.addEventListener('click', () => updatePref({ sidebarCollapsed: false }));
  els.navOverlayBackdrop.addEventListener('click', () => updatePref({ sidebarCollapsed: true }));
  els.btnBrandHome.addEventListener('click', () => {
    state.navMode = 'home';
    state.section = 'notes';
    state.activeTagId = null;
    state.activeNotebookId = null;
    renderAll();
  });

  // Nav mode tabs
  els.navModeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.navMode = tab.dataset.navMode;
      if (state.prefs.sidebarCollapsed) {
        updatePref({ sidebarCollapsed: false });
      }
      renderSidebar();
    });
  });

  // Home section buttons
  els.navItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.section = btn.dataset.section;
      state.activeTagId = null;
      state.activeNotebookId = null;
      if (window.innerWidth <= 780) updatePref({ sidebarCollapsed: true });
      if (window.innerWidth <= 640) els.app.classList.remove('mobile-editor-open');
      renderAll();
    });
  });

  // Notebooks / tags sidebar actions
  els.btnAddNotebook.addEventListener('click', () => {
    const name = prompt('Nombre del cuaderno:');
    if (name && name.trim()) {
      createNotebook(name);
      state.notebooks = loadNotebooks();
      renderSidebar();
      toast('Cuaderno creado', 'success');
    }
  });
  els.filterNotebooksInput.addEventListener('input', (e) => {
    state.notebookFilter = e.target.value;
    renderSidebar();
  });
  els.btnAddTagSidebar.addEventListener('click', async () => {
    const name = prompt('Nombre de la etiqueta:');
    if (name && name.trim()) {
      try {
        await createTag(name);
        state.tags = await listTags();
        renderSidebar();
        toast('Etiqueta creada', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });
  els.filterTagsInput.addEventListener('input', (e) => {
    state.tagFilter = e.target.value;
    renderSidebar();
  });
  els.btnNavSummary.addEventListener('click', () => {
    els.settingsDialog.showModal();
  });

  // User profile popover
  els.btnUserMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !els.userPopover.hidden;
    closeAllPopovers();
    if (!isOpen) {
      updateAuthUI();
      positionPopover(els.userPopover, els.btnUserMenu.getBoundingClientRect(), 'left');
      els.btnUserMenu.setAttribute('aria-expanded', 'true');
    }
  });

  els.btnToggleTheme.addEventListener('click', () => {
    closeAllPopovers();
    updatePref({ theme: state.prefs.theme === 'dark' ? 'light' : 'dark' });
  });
  els.btnOpenSettings.addEventListener('click', () => {
    closeAllPopovers();
    els.settingsDialog.showModal();
  });
  els.btnOpenAuth.addEventListener('click', () => {
    closeAllPopovers();
    state.authMode = 'login';
    syncAuthDialog();
    els.authDialog.showModal();
  });
  els.btnLogout.addEventListener('click', async () => {
    closeAllPopovers();
    logout();
    updateAuthUI();
    state.activeNoteId = null;
    state.openTabs = [];
    state.noteSecrets.clear();
    state.unlockedNoteIds.clear();
    await loadAllData();
    toast('Sesión cerrada · Modo local activo');
  });

  // List search & controls
  els.searchNotes.addEventListener('input', (e) => {
    state.search = e.target.value.trim();
    renderNotesList();
  });
  els.btnClearSearch.addEventListener('click', () => {
    state.search = '';
    els.searchNotes.value = '';
    renderNotesList();
  });
  els.btnClearFilterBanner.addEventListener('click', () => {
    state.activeTagId = null;
    state.activeNotebookId = null;
    renderAll();
  });
  els.btnEmptyTrash.addEventListener('click', async () => {
    const trashed = state.notes.filter((n) => n.trashed);
    if (!trashed.length) return;
    if (!confirm(`¿Vaciar la papelera (${trashed.length} nota${trashed.length > 1 ? 's' : ''}) permanentemente?`)) return;
    for (const n of trashed) {
      await deleteNotePermanent(n.id);
    }
    await loadAllData();
    toast('Papelera vaciada');
  });

  els.btnSortMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !els.sortPopover.hidden;
    closeAllPopovers();
    if (!isOpen) {
      syncSortMenuUI();
      positionPopover(els.sortPopover, els.btnSortMenu.getBoundingClientRect(), 'right');
      els.btnSortMenu.setAttribute('aria-expanded', 'true');
    }
  });
  els.sortPopover.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.sort) updatePref({ sortBy: btn.dataset.sort });
    if (btn.dataset.dir) updatePref({ sortDir: btn.dataset.dir });
    if (btn.dataset.group) updatePref({ groupBy: btn.dataset.group });
    syncSortMenuUI();
    renderNotesList();
    closeAllPopovers();
  });
  els.btnToggleCompact.addEventListener('click', () => {
    updatePref({ compactView: !state.prefs.compactView });
    toast(state.prefs.compactView ? 'Vista compacta activada' : 'Vista detallada activada');
  });

  // Create note buttons
  els.btnNewNote.addEventListener('click', handleNewNote);
  els.btnEmptyAddNote.addEventListener('click', handleNewNote);
  els.btnNewTab.addEventListener('click', handleNewNote);

  // Back / Forward
  els.btnNavBack.addEventListener('click', () => {
    if (state.historyIndex > 0) {
      state.historyIndex--;
      selectNote(state.historyStack[state.historyIndex], false);
    }
  });
  els.btnNavForward.addEventListener('click', () => {
    if (state.historyIndex < state.historyStack.length - 1) {
      state.historyIndex++;
      selectNote(state.historyStack[state.historyIndex], false);
    }
  });

  // Undo / Redo / TOC / Find / Properties
  els.btnUndo.addEventListener('click', () => execFormat('undo'));
  els.btnRedo.addEventListener('click', () => execFormat('redo'));
  els.btnToc.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !els.tocPopover.hidden;
    closeAllPopovers();
    if (!isOpen) {
      renderToc();
      positionPopover(els.tocPopover, els.btnToc.getBoundingClientRect(), 'right');
    }
  });
  els.btnFindInNote.addEventListener('click', () => {
    els.findBar.hidden = !els.findBar.hidden;
    if (!els.findBar.hidden) els.findInput.focus();
  });
  els.btnCloseFind.addEventListener('click', () => { els.findBar.hidden = true; });
  els.findInput.addEventListener('input', () => {
    const q = els.findInput.value;
    if (!q) {
      els.findCount.textContent = '0/0';
      return;
    }
    const text = els.editorContent.innerText || '';
    const matches = text.toLowerCase().split(q.toLowerCase()).length - 1;
    els.findCount.textContent = matches > 0 ? `${Math.min(1, matches)}/${matches}` : '0/0';
  });
  els.btnFindNext.addEventListener('click', () => {
    const q = els.findInput.value;
    if (q && window.find) window.find(q);
  });

  els.btnProperties.addEventListener('click', () => {
    const nextHidden = !els.propertiesDrawer.hidden;
    els.propertiesDrawer.hidden = nextHidden;
    els.btnProperties.setAttribute('aria-expanded', String(!nextHidden));
  });
  els.btnCloseProperties.addEventListener('click', () => {
    els.propertiesDrawer.hidden = true;
    els.btnProperties.setAttribute('aria-expanded', 'false');
  });

  // Editor toolbar commands
  els.editorToolbar.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => execFormat(btn.dataset.cmd));
  });
  els.btnTaskList.addEventListener('click', () => insertBlock('task'));
  els.btnInsertLink.addEventListener('click', () => {
    const url = prompt('Introduce la URL del enlace:');
    if (url) execFormat('createLink', url);
  });

  els.btnInsertBlock.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !els.insertPopover.hidden;
    closeAllPopovers();
    if (!isOpen) {
      positionPopover(els.insertPopover, els.btnInsertBlock.getBoundingClientRect(), 'left');
      els.btnInsertBlock.setAttribute('aria-expanded', 'true');
    }
  });
  els.insertPopover.querySelectorAll('[data-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeAllPopovers();
      insertBlock(btn.dataset.insert);
    });
  });

  els.btnMoreFormat.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !els.moreFormatPopover.hidden;
    closeAllPopovers();
    if (!isOpen) {
      positionPopover(els.moreFormatPopover, els.btnMoreFormat.getBoundingClientRect(), 'left');
      els.btnMoreFormat.setAttribute('aria-expanded', 'true');
    }
  });
  els.moreFormatPopover.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeAllPopovers();
      execFormat(btn.dataset.cmd);
    });
  });
  els.btnInlineCode.addEventListener('click', () => {
    closeAllPopovers();
    if (activeNoteIsLocked()) {
      toast('Desbloquea la nota con su clave para editarla', 'info');
      return;
    }
    const sel = window.getSelection();
    const text = sel ? sel.toString() : '';
    document.execCommand('insertHTML', false, `<code>${escapeHtml(text || 'código')}</code>`);
    scheduleSave();
  });
  els.moreFormatPopover.querySelectorAll('[data-hilite]').forEach((sw) => {
    sw.addEventListener('click', () => {
      closeAllPopovers();
      execFormat('hiliteColor', sw.dataset.hilite);
    });
  });
  els.moreFormatPopover.querySelectorAll('[data-fg]').forEach((sw) => {
    sw.addEventListener('click', () => {
      closeAllPopovers();
      execFormat('foreColor', sw.dataset.fg);
    });
  });

  // Font size & family & block style
  els.btnFontDec.addEventListener('click', () => updatePref({ fontSize: Math.max(11, state.prefs.fontSize - 1) }));
  els.btnFontInc.addEventListener('click', () => updatePref({ fontSize: Math.min(24, state.prefs.fontSize + 1) }));
  els.fontFamilySelect.addEventListener('change', (e) => updatePref({ fontFamily: e.target.value }));
  els.blockStyleSelect.addEventListener('change', (e) => {
    execFormat('formatBlock', e.target.value);
    e.target.value = 'p';
  });

  // Title, content, tag input
  els.editorTitle.addEventListener('input', () => scheduleSave());
  els.editorTitle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      els.editorContent.focus();
    }
  });
  els.editorContent.addEventListener('input', () => scheduleSave());
  els.editorContent.addEventListener('change', (e) => {
    if (e.target.type === 'checkbox') {
      if (e.target.checked) e.target.setAttribute('checked', '');
      else e.target.removeAttribute('checked');
      scheduleSave();
    }
  });
  els.editorTagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTagToActiveNote(els.editorTagInput.value);
    }
  });
  els.btnUnlockNote.addEventListener('click', () => {
    unlockActiveNoteWithKey();
  });

  // Properties toggles
  els.propPinned.addEventListener('change', () => {
    const note = getActiveNote();
    if (note) patchNoteProp(note.id, { pinned: els.propPinned.checked });
  });
  els.propFavorite.addEventListener('change', () => {
    const note = getActiveNote();
    if (note) patchNoteProp(note.id, { favorite: els.propFavorite.checked });
  });
  els.propLocked.addEventListener('change', async () => {
    const note = getActiveNote();
    if (!note) return;

    if (els.propLocked.checked) {
      // Activar proteccion: crear clave y cifrar el contenido.
      await lockActiveNoteWithKey(note);
      return;
    }

    // Quitar proteccion: si la nota sigue bloqueada y no esta abierta en sesion,
    // primero se debe demostrar la clave.
    if (note.locked && !state.unlockedNoteIds.has(note.id)) {
      els.propLocked.checked = true;
      const ok = await unlockActiveNoteWithKey();
      if (ok) toast('Nota desbloqueada. Vuelve a desactivar “Bloquear” para quitar la clave.', 'info');
      return;
    }

    await removeLockFromActiveNote(note);
  });
  els.propReadonly.addEventListener('change', () => {
    const note = getActiveNote();
    if (note) patchNoteProp(note.id, { readonly: els.propReadonly.checked });
  });
  els.propArchived.addEventListener('change', () => {
    const note = getActiveNote();
    if (note) patchNoteProp(note.id, { archived: els.propArchived.checked }, els.propArchived.checked ? 'Nota archivada' : 'Nota desarchivada');
  });
  els.propLocalOnly.addEventListener('change', () => {
    const note = getActiveNote();
    if (note) patchNoteProp(note.id, { localOnly: els.propLocalOnly.checked });
  });
  els.propSpellcheck.addEventListener('change', () => renderEditor());
  els.propNotebookSelect.addEventListener('change', () => {
    const note = getActiveNote();
    if (note) patchNoteProp(note.id, { notebookId: els.propNotebookSelect.value });
  });

  // Reminders & Attachments
  els.btnPropAddReminder.addEventListener('click', async () => {
    const note = getActiveNote();
    const remindAt = els.propReminderInput.value;
    if (!note) return toast('Selecciona o crea una nota primero', 'error');
    if (!remindAt) return toast('Elige fecha y hora', 'error');
    try {
      await createReminder(note.id, remindAt);
      els.propReminderInput.value = '';
      await loadNoteExtras(note.id);
      note.reminders = state.activeReminders;
      renderAll();
      toast('Recordatorio añadido', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });
  els.btnPropAddAttachment.addEventListener('click', () => els.propAttachmentInput.click());
  els.propAttachmentInput.addEventListener('change', async () => {
    const note = getActiveNote();
    const file = els.propAttachmentInput.files[0];
    if (!note || !file) return;
    try {
      await uploadAttachment(note.id, file);
      els.propAttachmentInput.value = '';
      await loadNoteExtras(note.id);
      note.attachments = state.activeAttachments;
      renderAll();
      toast('Archivo adjunto añadido', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Export & delete in properties
  els.btnPropExportMd.addEventListener('click', () => {
    const note = getActiveNote();
    if (note) exportNotesSafe([note], 'markdown', true);
  });
  els.btnPropExportJson.addEventListener('click', () => {
    const note = getActiveNote();
    if (note) exportNotesSafe([note], 'json', true);
  });
  els.btnPropExportTxt.addEventListener('click', () => {
    const note = getActiveNote();
    if (note) exportNotesSafe([note], 'txt', true);
  });
  els.btnPropDeleteNote.addEventListener('click', () => handleDeleteNoteAction(getActiveNote()));

  // Status bar
  els.btnCommandPalette.addEventListener('click', openCommandPalette);
  els.btnToggleMargins.addEventListener('click', () => updatePref({ margins: !state.prefs.margins }));
  els.btnFocusMode.addEventListener('click', () => els.app.classList.toggle('focus-mode'));
  els.btnZoomDec.addEventListener('click', () => updatePref({ zoom: Math.max(70, (state.prefs.zoom || 100) - 10) }));
  els.btnZoomInc.addEventListener('click', () => updatePref({ zoom: Math.min(150, (state.prefs.zoom || 100) + 10) }));

  // Auth dialog
  els.btnCloseAuth.addEventListener('click', () => els.authDialog.close());
  els.btnToggleAuthMode.addEventListener('click', () => {
    state.authMode = state.authMode === 'login' ? 'register' : 'login';
    syncAuthDialog();
  });
  els.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.authError.hidden = true;
    const email = els.authEmail.value.trim();
    const password = els.authPassword.value;
    try {
      if (state.authMode === 'login') {
        await login({ email, password });
      } else {
        await register({ email, password });
      }
      els.authDialog.close();
      els.authForm.reset();
      updateAuthUI();
      state.activeNoteId = null;
      state.openTabs = [];
      // Las claves derivadas y textos planos no deben cruzar cuentas/modos.
      state.noteSecrets.clear();
      state.unlockedNoteIds.clear();
      await loadAllData();
      toast('Sesión iniciada correctamente', 'success');
    } catch (err) {
      let message = err.message || 'No se pudo autenticar';
      if (state.authMode === 'login' && /credenciales|incorrect|no existe|requeridos/i.test(message)) {
        message +=
          ' Si el servidor gratuito se reinició, la cuenta anterior ya no existe: cambia a “Crear cuenta” usando el mismo correo y una contraseña nueva.';
      }
      els.authError.textContent = message;
      els.authError.hidden = false;
    }
  });

  // Settings dialog
  els.btnCloseSettings.addEventListener('click', () => els.settingsDialog.close());
  els.settingsDialog.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => updatePref({ theme: btn.dataset.setTheme }));
  });
  els.btnExportAllJson.addEventListener('click', () => exportNotesSafe(state.notes.filter((n) => !n.trashed), 'json'));
  els.btnExportAllMd.addEventListener('click', () => exportNotesSafe(state.notes.filter((n) => !n.trashed), 'markdown'));
  els.btnExportAllTxt.addEventListener('click', () => exportNotesSafe(state.notes.filter((n) => !n.trashed), 'txt'));
  els.btnImportNotes.addEventListener('click', () => els.importNotesInput.click());
  els.importNotesInput.addEventListener('change', async () => {
    const files = els.importNotesInput.files;
    if (!files || !files.length) return;
    try {
      const count = await importNoteFiles(files);
      els.importNotesInput.value = '';
      state.section = 'notes';
      state.activeTagId = null;
      state.activeNotebookId = null;
      await loadAllData();
      els.settingsDialog.close();
      toast(`Se importaron ${count} ${count === 1 ? 'nota' : 'notas'} correctamente`, 'success');
    } catch (err) {
      els.importNotesInput.value = '';
      toast(err.message || 'Error al importar archivos', 'error');
    }
  });

  // Command palette
  els.commandInput.addEventListener('input', (e) => renderCommandResults(e.target.value));
  els.commandDialog.addEventListener('click', (e) => {
    if (e.target === els.commandDialog) els.commandDialog.close();
  });

  // Close popovers on outside click / resize
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.popover') && !e.target.closest('[aria-haspopup="menu"]')) {
      closeAllPopovers();
    }
  });
  window.addEventListener('resize', () => applyPrefs());

  // Global shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllPopovers();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      openCommandPalette();
    } else if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      handleNewNote();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't') {
      e.preventDefault();
      insertBlock('task');
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      insertBlock('code');
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      insertBlock('quote');
    }
  });
}

function syncAuthDialog() {
  const isLogin = state.authMode === 'login';
  els.authDialogTitle.textContent = isLogin ? 'Iniciar sesión en CrannyNotes' : 'Crear cuenta en CrannyNotes';
  els.authDialogDesc.textContent = isLogin
    ? 'Conecta tu cuenta para sincronizar tus notas privadas con el servidor.'
    : 'Regístrate para guardar tus notas en el servidor local de CrannyNotes.';
  els.btnAuthSubmit.textContent = isLogin ? 'Iniciar sesión' : 'Crear cuenta';
  els.btnToggleAuthMode.textContent = isLogin ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión';
  els.authError.hidden = true;
}

// -------------------------------------------------
// Arranque
// -------------------------------------------------

function init() {
  applyPrefs();
  initResizer();
  bindEvents();
  // Si una sesion guardada resulta huerfana (401), request() limpia el token;
  // al terminar la carga sincronizamos el menu de usuario con ese estado.
  loadAllData().finally(() => updateAuthUI());
}

init();
