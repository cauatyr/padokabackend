const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { db, nextId } = require('../db/database');
const { authMiddleware } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `produto_${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/produtos
router.get('/', (req, res) => {
  let produtos = db.get('produtos').value();
  if (!req.query.todos) produtos = produtos.filter(p => !p.pausado);
  produtos = [...produtos].sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
  res.json(produtos);
});

// POST /api/produtos
router.post('/', authMiddleware, upload.single('foto'), (req, res) => {
  const { nome, descricao, preco, categoria } = req.body;
  if (!nome || !preco || !categoria) return res.status(400).json({ erro: 'Campos obrigatórios faltando' });
  const id = nextId('produtos');
  const produto = {
    id, nome, descricao: descricao || '', preco: parseFloat(preco),
    categoria, foto: req.file ? `/uploads/${req.file.filename}` : null,
    pausado: false, criado_em: new Date().toISOString()
  };
  db.get('produtos').push(produto).write();
  res.status(201).json(produto);
});

// PUT /api/produtos/:id
router.put('/:id', authMiddleware, upload.single('foto'), (req, res) => {
  const id = parseInt(req.params.id);
  const produto = db.get('produtos').find({ id }).value();
  if (!produto) return res.status(404).json({ erro: 'Não encontrado' });
  const updates = {
    nome: req.body.nome || produto.nome,
    descricao: req.body.descricao ?? produto.descricao,
    preco: req.body.preco ? parseFloat(req.body.preco) : produto.preco,
    categoria: req.body.categoria || produto.categoria,
    foto: req.file ? `/uploads/${req.file.filename}` : produto.foto,
    pausado: req.body.pausado !== undefined ? req.body.pausado === 'true' || req.body.pausado === true : produto.pausado,
  };
  db.get('produtos').find({ id }).assign(updates).write();
  res.json(db.get('produtos').find({ id }).value());
});

// PATCH /api/produtos/:id/pausar
router.patch('/:id/pausar', authMiddleware, (req, res) => {
  const id = parseInt(req.params.id);
  const produto = db.get('produtos').find({ id }).value();
  if (!produto) return res.status(404).json({ erro: 'Não encontrado' });
  const pausado = !produto.pausado;
  db.get('produtos').find({ id }).assign({ pausado }).write();
  res.json({ pausado });
});

// DELETE /api/produtos/:id
router.delete('/:id', authMiddleware, (req, res) => {
  const id = parseInt(req.params.id);
  const produto = db.get('produtos').find({ id }).value();
  if (!produto) return res.status(404).json({ erro: 'Não encontrado' });
  if (produto.foto) {
    const fotoPath = path.join(__dirname, '..', produto.foto);
    if (fs.existsSync(fotoPath)) fs.unlinkSync(fotoPath);
  }
  db.get('produtos').remove({ id }).write();
  res.json({ ok: true });
});

module.exports = router;
