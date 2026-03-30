const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'padoka_secret_2024';

// Credenciais fixas (admin/padoka123)
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'padoka123';

function authMiddleware(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ erro: 'Token não fornecido' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ erro: 'Token inválido' });
  }
}

function login(usuario, senha) {
  if (usuario === ADMIN_USER && senha === ADMIN_PASS) {
    return jwt.sign({ usuario }, SECRET, { expiresIn: '8h' });
  }
  return null;
}

module.exports = { authMiddleware, login };
