require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { initDB } = require('./db/database');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }
});

app.set('io', io);

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Servir frontends em desenvolvimento
app.use('/cardapio', express.static(path.join(__dirname, '../frontend/cardapio')));
app.use('/producao', express.static(path.join(__dirname, '../frontend/producao')));
app.use('/admin', express.static(path.join(__dirname, '../frontend/admin')));
app.use('/', express.static(path.join(__dirname, '../frontend/admin')));

// Rotas
const produtosRouter = require('./routes/produtos');
const pedidosRouter = require('./routes/pedidos');
const outrosRouter = require('./routes/outros');

app.use('/api/produtos', produtosRouter);
app.use('/api/pedidos', pedidosRouter);
app.use('/api', outrosRouter);

// WebSocket
io.on('connection', (socket) => {
  console.log(`🔌 Cliente conectado: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`❌ Cliente desconectado: ${socket.id}`);
  });
});

// Init
initDB();

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║         🥐 PADOKA BACKEND 🥐           ║
║  Server rodando em http://localhost:${PORT}  ║
║                                        ║
║  Cardápio:  http://localhost:${PORT}/cardapio ║
║  Produção:  http://localhost:${PORT}/producao ║
║  Admin:     http://localhost:${PORT}/admin   ║
╚════════════════════════════════════════╝
  `);
});
