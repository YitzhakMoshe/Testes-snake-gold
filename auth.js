import jwt from 'jsonwebtoken';

/**
 * Middleware de autenticação JWT
 * @param {string} secret - Secret para validar o token
 * @returns {Function} Middleware function
 */
export default function authMiddleware(secret) {
  return function (req, res, next) {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    
    if (!token) {
      return res.status(401).json({ error: 'Token ausente' });
    }
    
    try {
      const decoded = jwt.verify(token, secret);
      req.user = { id: decoded.id, email: decoded.email };
      next();
    } catch (error) {
      return res.status(401).json({ error: 'Token inválido ou expirado' });
    }
  };
}
