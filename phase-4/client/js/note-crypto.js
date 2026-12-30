/* ==========================================================================
   CrannyNotes — Cifrado de notas protegidas con clave (solo cliente)
   AES-GCM 256 + PBKDF2 (SHA-256, 150k iteraciones).
   El servidor solo almacena el sobre cifrado; la clave nunca sale del navegador.
   Formato en note.content:  crannyenc:v1:<base64(JSON({v,s,i,d}))>
   El texto plano cifrado es JSON({ t: titulo, c: contenidoHTML }).
========================================================================== */

export const LOCKED_TITLE = '🔒 Nota privada';
export const ENC_PREFIX = 'crannyenc:v1:';

const ITERATIONS = 150000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

async function deriveKey(passphrase, saltBytes) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptWithKey(key, saltBytes, payload) {
  const iv = randomBytes(12);
  const plain = JSON.stringify({ t: payload.title || '', c: payload.content || '' });
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoder.encode(plain)
    )
  );
  const envelope = {
    v: 1,
    s: bytesToBase64(saltBytes),
    i: bytesToBase64(iv),
    d: bytesToBase64(ciphertext),
  };
  return ENC_PREFIX + bytesToBase64(encoder.encode(JSON.stringify(envelope)));
}

export function isEncryptedContent(content) {
  return typeof content === 'string' && content.startsWith(ENC_PREFIX);
}

function parseEnvelope(storedContent) {
  const jsonBytes = base64ToBytes(storedContent.slice(ENC_PREFIX.length));
  return JSON.parse(decoder.decode(jsonBytes));
}

// Activa la proteccion: genera sal/clave y cifra { title, content }.
export async function createLock(passphrase, payload) {
  const salt = randomBytes(16);
  const key = await deriveKey(passphrase, salt);
  const content = await encryptWithKey(key, salt, payload);
  return { title: LOCKED_TITLE, content, key, saltB64: bytesToBase64(salt) };
}

// Abre una nota protegida: valida la clave y devuelve el texto plano + clave en memoria.
export async function unlockNote(storedContent, passphrase) {
  const envelope = parseEnvelope(storedContent);
  const salt = base64ToBytes(envelope.s);
  const iv = base64ToBytes(envelope.i);
  const ciphertext = base64ToBytes(envelope.d);
  const key = await deriveKey(passphrase, salt);

  let plainBytes;
  try {
    plainBytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  } catch (err) {
    throw new Error('CLAVE_INCORRECTA');
  }

  const payload = JSON.parse(decoder.decode(plainBytes));
  return {
    title: payload.t || '',
    content: payload.c || '',
    key,
    saltB64: envelope.s,
  };
}

// Vuelve a cifrar con la misma clave en memoria (autoguardado de una nota abierta).
export async function reseal(key, saltB64, payload) {
  const salt = base64ToBytes(saltB64);
  return encryptWithKey(key, salt, payload);
}
