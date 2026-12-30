// ============================================================================
// CrannyNotes — Capa de cifrado (estilo Notesnook)
// Web Crypto API · AES-GCM · Las notas se cifran en el cliente
// El servidor NUNCA ve el contenido en texto plano
// ============================================================================

const Crypto = (() => {
  const ALGORITHM = 'AES-GCM';
  const KEY_LENGTH = 256;
  const IV_LENGTH = 12; // 96 bits para GCM

  // Derivar una clave de cifrado a partir de la contraseña del usuario
  // Usamos PBKDF2 con una sal aleatoria guardada junto con los datos cifrados
  async function deriveKey(password, salt) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: ALGORITHM, length: KEY_LENGTH },
      false,
      ['encrypt', 'decrypt']
    );
  }

  // Generar sal aleatoria
  function generateSalt() {
    return crypto.getRandomValues(new Uint8Array(16));
  }

  // Cifrar texto plano -> retorna { iv, salt, ciphertext } en base64
  async function encrypt(plaintext, password) {
    const salt = generateSalt();
    const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
    const key = await deriveKey(password, salt);

    const encoded = new TextEncoder().encode(plaintext);
    const ciphertext = await crypto.subtle.encrypt(
      { name: ALGORITHM, iv: iv },
      key,
      encoded
    );

    return {
      iv: arrayBufferToBase64(iv),
      salt: arrayBufferToBase64(salt),
      ciphertext: arrayBufferToBase64(new Uint8Array(ciphertext)),
    };
  }

  // Descifrar { iv, salt, ciphertext } -> texto plano
  async function decrypt(encrypted, password) {
    const iv = base64ToArrayBuffer(encrypted.iv);
    const salt = base64ToArrayBuffer(encrypted.salt);
    const ciphertext = base64ToArrayBuffer(encrypted.ciphertext);
    const key = await deriveKey(password, salt);

    const decrypted = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv: iv },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  return { encrypt, decrypt };
})();
