const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');

const DB_PATH = path.join(__dirname, '../padoka.db.json');
const adapter = new FileSync(DB_PATH);
const db = low(adapter);

function initDB() {
  db.defaults({
    produtos: [],
    mesas: [],
    pedidos: [],
    pedido_itens: [],
    comandas_fechadas: [],
    _seq: { produtos: 1, pedidos: 1, pedido_itens: 1, comandas: 1 }
  }).write();

  if (db.get('mesas').size().value() === 0) {
    const mesas = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1, numero: i + 1, status: 'livre'
    }));
    db.set('mesas', mesas).write();
  }

  if (db.get('produtos').size().value() === 0) {
    const agora = new Date().toISOString();
    const seed = [
      { nome: 'Pão de Queijo',          descricao: 'Fresquinho, saído do forno',         preco: 4.50,  categoria: 'Salgados' },
      { nome: 'Coxinha de Frango',       descricao: 'Massa crocante com frango cremoso', preco: 7.00,  categoria: 'Salgados' },
      { nome: 'Esfiha de Carne',         descricao: 'Temperada na brasa',                preco: 6.50,  categoria: 'Salgados' },
      { nome: 'Croissant de Presunto',   descricao: 'Com queijo e presunto',              preco: 9.90,  categoria: 'Salgados' },
      { nome: 'Bolo de Cenoura',         descricao: 'Com cobertura de chocolate',        preco: 8.00,  categoria: 'Doces'    },
      { nome: 'Torta de Morango',        descricao: 'Creme com morangos frescos',        preco: 12.00, categoria: 'Doces'    },
      { nome: 'Brigadeiro Gourmet',      descricao: 'Feito com chocolate belga',         preco: 5.00,  categoria: 'Doces'    },
      { nome: 'Café Expresso',           descricao: 'Grão especial torrado aqui',        preco: 5.50,  categoria: 'Bebidas'  },
      { nome: 'Cappuccino',              descricao: 'Com leite vaporizado e canela',     preco: 9.00,  categoria: 'Bebidas'  },
      { nome: 'Suco de Laranja',         descricao: 'Natural, coado na hora',            preco: 8.50,  categoria: 'Bebidas'  },
      { nome: 'Água com Gás',            descricao: 'Gelada 500ml',                      preco: 4.00,  categoria: 'Bebidas'  },
      { nome: 'Chocolate Quente',        descricao: 'Cremoso com chantilly',             preco: 10.00, categoria: 'Bebidas'  },
    ].map((p, i) => ({ id: i + 1, ...p, foto: null, pausado: false, criado_em: agora }));
    db.set('produtos', seed).write();
    db.set('_seq.produtos', seed.length + 1).write();
  }

  console.log('✅ Banco de dados JSON inicializado:', DB_PATH);
}

function nextId(col) {
  const key = `_seq.${col}`;
  const id = db.get(key).value() || 1;
  db.set(key, id + 1).write();
  return id;
}

module.exports = { db, initDB, nextId };
