const express = require('express');
const router = express.Router();
const { db, nextId } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

function getPedidoCompleto(id) {
  const pedido = db.get('pedidos').find({ id }).value();
  if (!pedido) return null;
  const itens = db.get('pedido_itens').filter({ pedido_id: id }).value();
  return { ...pedido, itens };
}

// POST /api/pedidos — cliente
router.post('/', (req, res) => {
  const { mesa_numero, itens, observacao } = req.body;
  if (!mesa_numero || !itens || !itens.length)
    return res.status(400).json({ erro: 'mesa_numero e itens são obrigatórios' });

  const id = nextId('pedidos');
  const pedido = {
    id, mesa_numero: parseInt(mesa_numero),
    observacao: observacao || '', status: 'pendente',
    arquivado: false, criado_em: new Date().toISOString()
  };
  db.get('pedidos').push(pedido).write();

  for (const item of itens) {
    const produto = db.get('produtos').find({ id: parseInt(item.produto_id) }).value();
    if (!produto) continue;
    const itemId = nextId('pedido_itens');
    db.get('pedido_itens').push({
      id: itemId, pedido_id: id,
      produto_id: produto.id, produto_nome: produto.nome,
      produto_preco: produto.preco, produto_categoria: produto.categoria,
      quantidade: parseInt(item.quantidade)
    }).write();
  }

  db.get('mesas').find({ numero: parseInt(mesa_numero) }).assign({ status: 'pendente' }).write();

  const pedidoCompleto = getPedidoCompleto(id);
  const io = req.app.get('io');
  if (io) {
    io.emit('novo_pedido', pedidoCompleto);
    io.emit('mesa_atualizada', { numero: parseInt(mesa_numero), status: 'pendente' });
  }
  res.status(201).json(pedidoCompleto);
});

// GET /api/pedidos/producao
router.get('/producao', (req, res) => {
  const pedidos = db.get('pedidos')
    .filter(p => p.status === 'pendente' && !p.arquivado)
    .sortBy('criado_em').value()
    .map(p => getPedidoCompleto(p.id));
  res.json(pedidos);
});

// GET /api/pedidos/mesa/:numero
router.get('/mesa/:numero', authMiddleware, (req, res) => {
  const numero = parseInt(req.params.numero);
  const pedidos = db.get('pedidos')
    .filter(p => p.mesa_numero === numero && !p.arquivado)
    .sortBy('criado_em').value()
    .map(p => getPedidoCompleto(p.id));
  
  const total = pedidos.reduce((acc, p) =>
    acc + p.itens.reduce((s, i) => s + i.produto_preco * i.quantidade, 0), 0);
  res.json({ pedidos, total });
});

// GET /api/pedidos
router.get('/', authMiddleware, (req, res) => {
  let pedidos = db.get('pedidos').value();
  if (req.query.mesa) pedidos = pedidos.filter(p => p.mesa_numero === parseInt(req.query.mesa));
  if (req.query.status) pedidos = pedidos.filter(p => p.status === req.query.status);
  pedidos = pedidos.filter(p => !p.arquivado);
  pedidos = pedidos.map(p => getPedidoCompleto(p.id));
  res.json(pedidos);
});

// PATCH /api/pedidos/:id/pronto
router.patch('/:id/pronto', (req, res) => {
  const id = parseInt(req.params.id);
  const pedido = db.get('pedidos').find({ id }).value();
  if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado' });

  db.get('pedidos').find({ id }).assign({ status: 'pronto' }).write();

  const pendentes = db.get('pedidos')
    .filter(p => p.mesa_numero === pedido.mesa_numero && p.status === 'pendente' && !p.arquivado)
    .value().length;

  const novoStatus = pendentes > 0 ? 'pendente' : 'ocupada';
  db.get('mesas').find({ numero: pedido.mesa_numero }).assign({ status: novoStatus }).write();

  const io = req.app.get('io');
  if (io) {
    io.emit('pedido_pronto', { id, mesa_numero: pedido.mesa_numero });
    io.emit('mesa_atualizada', { numero: pedido.mesa_numero, status: novoStatus });
  }
  res.json({ ok: true, novoStatus });
});

// POST /api/pedidos/fechar-mesa/:numero
router.post('/fechar-mesa/:numero', authMiddleware, (req, res) => {
  const numero = parseInt(req.params.numero);

  const pedidosMesa = db.get('pedidos').filter(p => p.mesa_numero === numero && !p.arquivado).value();
  const todosPedidosIds = pedidosMesa.map(p => p.id);
  const todosItens = db.get('pedido_itens').filter(i => todosPedidosIds.includes(i.pedido_id)).value();

  const total = todosItens.reduce((acc, i) => acc + i.produto_preco * i.quantidade, 0);

  // Arquivar
  pedidosMesa.forEach(p => {
    db.get('pedidos').find({ id: p.id }).assign({ arquivado: true, status: 'pronto' }).write();
  });

  // Registrar comanda fechada
  const cmdId = nextId('comandas');
  db.get('comandas_fechadas').push({
    id: cmdId, mesa_numero: numero, total, fechado_em: new Date().toISOString()
  }).write();

  db.get('mesas').find({ numero }).assign({ status: 'livre' }).write();

  const io = req.app.get('io');
  if (io) {
    io.emit('mesa_fechada', { numero, total });
    io.emit('mesa_atualizada', { numero, status: 'livre' });
  }
  res.json({ ok: true, total });
});

module.exports = router;
