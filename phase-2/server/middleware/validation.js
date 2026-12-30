function validateAuthInput(req, res, next) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son requeridos' });
  }
  next();
}

function validateNotesInput(req, res, next) {
  const { title, content } = req.body;
  if (title === undefined || content === undefined) {
    return res.status(400).json({ error: 'Título y contenido son requeridos' });
  }
  if (typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'El título no puede estar vacío' });
  }
  next();
}

module.exports = { validateAuthInput, validateNotesInput };
