const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data.json');

const DEFAULT_DB = {
  produtos: [],
  pedidos: [],
  clientes: [],
  cupons: [
    { codigo: 'CUPOM10',    tipo: 'percentual', valor: 10, ativo: true },
    { codigo: 'DESCONTO20', tipo: 'fixo',       valor: 20, ativo: true },
    { codigo: 'PROMO15',    tipo: 'percentual', valor: 15, ativo: true },
  ],
  nextId: { produto: 1, pedido: 1, cliente: 1 },
};

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function resetDB() {
  fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2));
}

module.exports = { readDB, writeDB, resetDB };
