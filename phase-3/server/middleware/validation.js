function validateAuthInput(req, res, next) {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son requeridos' });
  }
  next();
}

function validateNotesInput(req, res, next) {
  const { title, content } = req.body || {};
  if (title === undefined || title === null || title.toString().trim() === '') {
    return res.status(400).json({ error: 'El título es requerido' });
  }
  if (content === undefined || content === null) {
    return res.status(400).json({ error: 'El contenido es requerido' });
  }
  next();
}

module.exports = { validateAuthInput, validateNotesInput };
