// ============================================================================
// CrannyNotes — App JavaScript (Vanilla JS, sin módulos)
// Backend: rutas relativas (mismo dominio) · Funciona en Render y como PWA
// Notas cifradas al estilo Notesnook: el servidor nunca ve el contenido
// ============================================================================

// ---------- Estado ----------
let token = localStorage.getItem('cranny_token') || null;
let currentUser = localStorage.getItem('cranny_user') || null;
let userPassword = localStorage.getItem('cranny_password') || null; // solo para cifrado local
let isLoginMode = true;
let notes = [];

// ---------- Elementos ----------
const $ = (id) => document.getElementById(id);
const authScreen = $('auth-screen');
const appScreen = $('app-screen');
const authForm = $('authForm');
const authEmail = $('authEmail');
const authPassword = $('authPassword');
const authMsg = $('authMsg');
const authTitle = $('authTitle');
const authSub = $('authSub');
const authBtn = $('authBtn');
const btnShowLogin = $('btnShowLogin');
const btnShowRegister = $('btnShowRegister');

// ---------- Utilidades ----------
function showMsg(text, type = 'error') {
  if (!authMsg) return;
  authMsg.textContent = text;
  authMsg.style.color = type === 'error' ? '#c62828' : '#2e7d32';
  authMsg.style.display = text ? 'block' : 'none';
}

function toast(msg, type = 'info') {
  const container = $('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.style.background = type === 'error' ? '#c62828' : type === 'success' ? '#2e7d32' : '#226e93';
  el.style.color = '#fff';
  el.style.padding = '10px 16px';
  el.style.borderRadius = '8px';
  el.style.marginTop = '8px';
  el.style.fontSize = '14px';
  el.style.fontWeight = '700';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 300);
  }, 3000);
}

function formatDate(iso) {
  try { return new Date(iso).toLocaleDateString('es-ES'); } catch { return iso; }
}

function saveAllNotes() {
  const allNotes = JSON.parse(localStorage.getItem('cranny_notes_all') || '[]');
  const others = allNotes.filter((n) => n.user !== currentUser);
  localStorage.setItem('cranny_notes_all', JSON.stringify([...others, ...notes]));
}

function loadNotesFromStorage() {
  const allNotes = JSON.parse(localStorage.getItem('cranny_notes_all') || '[]');
  notes = allNotes.filter((n) => n.user === currentUser);
}

// ---------- API (rutas relativas, funciona en Render y como PWA) ----------
async function apiRequest(path, method = 'GET', body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(path, opts);

  if (res.status === 401) {
    token = null;
    localStorage.removeItem('cranny_token');
    localStorage.removeItem('cranny_user');
    localStorage.removeItem('cranny_password');
    location.reload();
    throw new Error('Sesión expirada');
  }
  if (!res.ok) {
    let err = 'Error ' + res.status;
    try { err = (await res.json()).error || err; } catch (_) {}
    throw new Error(err);
  }
  return res.json();
}

// ---------- Pantallas ----------
function showAuth() {
  authScreen.hidden = false;
  appScreen.hidden = true;
}
function showApp() {
  authScreen.hidden = true;
  appScreen.hidden = false;
}

// ---------- Auth ----------
async function handleAuth(e) {
  e.preventDefault();
  showMsg('');

  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (!email || !password) {
    showMsg('Completa correo y contraseña.');
    return;
  }

  try {
    const endpoint = isLoginMode ? '/api/auth/login' : '/api/auth/register';
    const data = await apiRequest(endpoint, 'POST', { email, password });

    token = data.token;
    localStorage.setItem('cranny_token', token);
    localStorage.setItem('cranny_user', email);
    localStorage.setItem('cranny_password', password); // guardar para cifrado local
    currentUser = email;
    userPassword = password;
    $('userEmail').textContent = email;

    showApp();
    loadNotesFromStorage();
    renderNotes();
  } catch (err) {
    console.error('Auth error:', err.message);
    showMsg(err.message || 'Error de autenticación. Intenta de nuevo.');
  }
}

function switchMode(register) {
  isLoginMode = !register;
  authTitle.textContent = register ? 'Crear cuenta' : 'Iniciar sesión';
  authSub.textContent = register
    ? 'Crea tu cuenta para comenzar a guardar tus notas.'
    : 'Accede a tu espacio privado de notas.';
  authBtn.textContent = register ? 'Crear cuenta' : 'Iniciar sesión';
  showMsg('');
}

// ---------- Notas ----------
function renderNotes() {
  const grid = $('notesGrid');
  const count = $('notesCount');
  const empty = $('emptyState');
  if (!grid) return;

  grid.innerHTML = '';
  count.textContent = notes.length + ' notas';

  if (notes.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  const sorted = [...notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  sorted.forEach((n) => {
    const card = document.createElement('div');
    card.className = 'note-card';
    card.innerHTML = `
      <div style="font-size:12px; color:#666; margin-bottom:6px;">${formatDate(n.updatedAt)}</div>
      <h3 style="font-size:18px; font-weight:700; color:#144c65; margin-bottom:4px;">${n.title}</h3>
      <p style="color:#666; font-size:14px;">${n.content}</p>
    `;
    card.onclick = (ev) => {
      if (ev.target.tagName === 'BUTTON') return;
      openModal(n.id);
    };
    grid.appendChild(card);
  });
}

// ---------- Modal ----------
const modal = $('noteModal');
const modalBackdrop = $('modalBackdrop');
const noteForm = $('noteForm');
const noteId = $('noteId');
const noteTitle = $('noteTitle');
const noteContent = $('noteContent');
const btnDeleteNote = $('btnDeleteNote');
let editingId = null;

function openModal(id = null) {
  editingId = id;

  if (id) {
    const n = notes.find((x) => x.id === id);
    if (!n) return;
    $('modalTitle').textContent = 'Editar nota';
    noteId.value = n.id;
    noteTitle.value = n.title;
    noteContent.value = n.content;
    btnDeleteNote.hidden = false;
  } else {
    $('modalTitle').textContent = 'Nueva nota';
    noteId.value = '';
    noteTitle.value = '';
    noteContent.value = '';
    btnDeleteNote.hidden = true;
  }

  modal.showModal();
}

function closeModal() {
  modal.close();
}

noteForm.onsubmit = async (e) => {
  e.preventDefault();
  const title = noteTitle.value.trim();
  const content = noteContent.value.trim();
  if (!title) { noteTitle.focus(); return; }

  const now = new Date().toISOString();

  // Cifrar contenido antes de enviar (estilo Notesnook)
  let encryptedContent = content;
  try {
    if (userPassword && content) {
      const encrypted = await Crypto.encrypt(content, userPassword);
      encryptedContent = JSON.stringify(encrypted);
    }
  } catch (err) {
    console.error('Encrypt error:', err.message);
    toast('Error al cifrar la nota', 'error');
    return;
  }

  if (editingId) {
    const idx = notes.findIndex((x) => x.id === editingId);
    if (idx !== -1) {
      notes[idx] = { ...notes[idx], title, content: encryptedContent, updatedAt: now };
    }
    toast('Nota guardada', 'success');
  } else {
    const newNote = {
      id: 'note-' + Date.now(),
      user: currentUser,
      title,
      content: encryptedContent,
      favorite: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    notes.push(newNote);
    toast('Nota creada', 'success');
  }

  saveAllNotes();
  renderNotes();
  closeModal();
};

btnDeleteNote.onclick = () => {
  if (!editingId) return;
  if (!confirm('¿Estás seguro de eliminar esta nota?')) return;
  notes = notes.filter((n) => n.id !== editingId);
  saveAllNotes();
  toast('Nota eliminada', 'success');
  closeModal();
  renderNotes();
};

// ---------- Inicialización ----------
authForm.onsubmit = handleAuth;

btnShowLogin.onclick = () => switchMode(false);
btnShowRegister.onclick = () => switchMode(true);

$('btnLogout').onclick = () => {
  token = null;
  currentUser = null;
  userPassword = null;
  localStorage.removeItem('cranny_token');
  localStorage.removeItem('cranny_user');
  localStorage.removeItem('cranny_password');
  showAuth();
};

$('btnNewNote').onclick = () => openModal();
$('btnHeroNew').onclick = () => {
  openModal();
  document.getElementById('notas').scrollIntoView({ behavior: 'smooth' });
};
$('btnEmptyNew').onclick = () => openModal();
$('btnCancelNote').onclick = closeModal;
$('btnCloseModal').onclick = closeModal;
modalBackdrop.onclick = closeModal;

// Tema
$('btnTheme').onclick = () => {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
};

// Cargar tema guardado
const savedTheme = localStorage.getItem('cranny_theme');
if (savedTheme) {
  document.documentElement.setAttribute('data-theme', savedTheme);
}

// Iniciar: verificar si hay sesión
if (token && currentUser) {
  $('userEmail').textContent = currentUser;
  userPassword = localStorage.getItem('cranny_password') || null;
  showApp();
  loadNotesFromStorage();
  renderNotes();
} else {
  showAuth();
}
