const produtoService = require('../services/produtoService');

function criarProduto(req, res) {
  try {
    const produto = produtoService.criarProduto(req.body);
    return res.status(201).json({ sucesso: true, data: produto });
  } catch (err) {
    return res.status(err.status || 500).json({ sucesso: false, erro: err.message || 'Erro interno.' });
  }
}

function listarProdutos(req, res) {
  try {
    const produtos = produtoService.listarProdutos(req.query.nome);
    return res.status(200).json({ sucesso: true, data: produtos });
  } catch {
    return res.status(500).json({ sucesso: false, erro: 'Erro interno.' });
  }
}

module.exports = { criarProduto, listarProdutos };
