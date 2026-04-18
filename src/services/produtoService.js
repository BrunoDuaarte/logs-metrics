const { readDB, writeDB } = require('../database');

function criarProduto({ nome, preco }) {
  if (!nome || String(nome).trim() === '') throw { status: 400, message: 'Nome do produto é obrigatório.' };
  const precoNum = parseFloat(preco);
  if (isNaN(precoNum) || precoNum < 0) throw { status: 400, message: 'Preço não pode ser negativo.' };

  const db = readDB();
  const produto = {
    id: db.nextId.produto++,
    nome: String(nome).trim(),
    preco: parseFloat(precoNum.toFixed(2)),
    criadoEm: new Date().toISOString(),
  };
  db.produtos.push(produto);
  writeDB(db);
  return produto;
}

function listarProdutos(filtroNome) {
  const db = readDB();
  if (filtroNome) {
    const q = String(filtroNome).toLowerCase();
    return db.produtos.filter(p => p.nome.toLowerCase().includes(q));
  }
  return db.produtos;
}

function buscarProdutoPorId(id) {
  return readDB().produtos.find(p => p.id === parseInt(id)) || null;
}

module.exports = { criarProduto, listarProdutos, buscarProdutoPorId };
