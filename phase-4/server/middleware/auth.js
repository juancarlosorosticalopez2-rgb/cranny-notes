const jwt = require('jsonwebtoken');
const { db } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autorización requerido' });
  }
  const token = header.slice(7);
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }

  // El JWT puede ser válido aunque el usuario ya no exista en la base de
  // datos (por ejemplo, el disco efímero del plan free de Render se reinició).
  // Sin esta comprobación, las inserciones fallan con un error 500 de clave
  // foránea al crear notas. Se devuelve 401 para que el cliente limpie la
  // sesión y pueda continuar en modo local.
  try {
    const user = db
      .prepare('SELECT id, email FROM users WHERE id = ?')
      .get(decoded.userId);
    if (!user) {
      return res.status(401).json({
        error: 'La cuenta ya no existe en este servidor (la base de datos pudo reiniciarse). Inicia sesión de nuevo o usa el modo local.',
        code: 'USER_NOT_FOUND',
      });
    }
    req.user = { id: user.id, email: user.email || decoded.email };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { authenticate };
