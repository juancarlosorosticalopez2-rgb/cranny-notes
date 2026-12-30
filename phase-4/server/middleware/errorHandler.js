function errorHandler(err, _req, res, _next) {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = errorHandler;
