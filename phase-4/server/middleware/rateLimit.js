/**
 * Rate limiting simple basado en IP.
 * No requiere dependencias externas adicionales.
 */
const requests = new Map();

function rateLimit(maxRequests = 100, windowMs = 60 * 1000) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();
    const windowStart = now - windowMs;

    if (!requests.has(ip)) {
      requests.set(ip, []);
    }
    const timestamps = requests.get(ip).filter((t) => t > windowStart);

    if (timestamps.length >= maxRequests) {
      return res.status(429).json({ error: 'Demasiadas solicitudes, intente de nuevo más tarde' });
    }

    timestamps.push(now);
    requests.set(ip, timestamps);
    next();
  };
}

module.exports = { rateLimit };
