const express = require('express');
const router = express.Router();
const { db } = require('../db/database');
const { authMiddleware, login } = require('../middleware/auth');

// POST /api/auth/login
router.post('/auth/login', (req, res) => {
  const { usuario, senha } = req.body;
  const token = login(usuario, senha);
  if (!token) return res.status(401).json({ erro: 'Credenciais inválidas' });
  res.json({ token, usuario });
});

// GET /api/mesas
router.get('/mesas', (req, res) => {
  const mesas = db.get('mesas').sortBy('numero').value();
  res.json(mesas);
});

// GET /api/relatorios/mais-vendidos
router.get('/relatorios/mais-vendidos', authMiddleware, (req, res) => {
  const { periodo } = req.query;
  const agora = new Date();
  
  let pedidosIds = db.get('pedidos').filter(p => p.arquivado).value().map(p => p.id);

  if (periodo === 'dia') {
    const hoje = new Date().toISOString().slice(0, 10);
    const pidsDia = db.get('pedidos').filter(p => p.arquivado && p.criado_em.startsWith(hoje)).value().map(p => p.id);
    pedidosIds = pidsDia;
  } else if (periodo === 'semana') {
    const semanaAtras = new Date(agora - 7 * 24 * 60 * 60 * 1000).toISOString();
    const pidsSem = db.get('pedidos').filter(p => p.arquivado && p.criado_em >= semanaAtras).value().map(p => p.id);
    pedidosIds = pidsSem;
  }

  const itens = db.get('pedido_itens').filter(i => pedidosIds.includes(i.pedido_id)).value();
  
  const mapa = {};
  itens.forEach(i => {
    if (!mapa[i.produto_nome]) mapa[i.produto_nome] = { nome: i.produto_nome, categoria: i.produto_categoria, total_vendido: 0, receita: 0 };
    mapa[i.produto_nome].total_vendido += i.quantidade;
    mapa[i.produto_nome].receita += i.produto_preco * i.quantidade;
  });

  const resultado = Object.values(mapa).sort((a, b) => b.total_vendido - a.total_vendido).slice(0, 20);
  res.json(resultado);
});

// GET /api/relatorios/faturamento
router.get('/relatorios/faturamento', authMiddleware, (req, res) => {
  const trintaDiasAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const comandas = db.get('comandas_fechadas').filter(c => c.fechado_em >= trintaDiasAtras).value();
  
  const mapa = {};
  comandas.forEach(c => {
    const dia = c.fechado_em.slice(0, 10);
    if (!mapa[dia]) mapa[dia] = { dia, faturamento: 0, comandas: 0 };
    mapa[dia].faturamento += c.total;
    mapa[dia].comandas += 1;
  });

  res.json(Object.values(mapa).sort((a, b) => a.dia.localeCompare(b.dia)));
});

// GET /api/relatorios/ticket-medio
router.get('/relatorios/ticket-medio', authMiddleware, (req, res) => {
  const trintaDiasAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const comandas = db.get('comandas_fechadas').filter(c => c.fechado_em >= trintaDiasAtras).value();
  
  const total_comandas = comandas.length;
  const faturamento_total = comandas.reduce((s, c) => s + c.total, 0);
  const ticket_medio = total_comandas > 0 ? faturamento_total / total_comandas : 0;

  res.json({ ticket_medio, total_comandas, faturamento_total });
});

// GET /api/relatorios/hora-pico
router.get('/relatorios/hora-pico', authMiddleware, (req, res) => {
  const trintaDiasAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const pedidos = db.get('pedidos').filter(p => p.arquivado && p.criado_em >= trintaDiasAtras).value();
  
  const mapa = {};
  pedidos.forEach(p => {
    const hora = new Date(p.criado_em).getHours().toString().padStart(2, '0');
    mapa[hora] = (mapa[hora] || 0) + 1;
  });

  const resultado = Object.entries(mapa).map(([hora, pedidos]) => ({ hora, pedidos })).sort((a, b) => a.hora.localeCompare(b.hora));
  res.json(resultado);
});

module.exports = router;
