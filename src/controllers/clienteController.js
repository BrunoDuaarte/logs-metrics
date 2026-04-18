const clienteService = require('../services/clienteService');

function criarCliente(req, res) {
  try {
    const cliente = clienteService.criarCliente(req.body);
    return res.status(201).json({ sucesso: true, data: cliente });
  } catch (err) {
    return res.status(err.status || 500).json({ sucesso: false, erro: err.message || 'Erro interno.' });
  }
}

function listarClientes(req, res) {
  try {
    return res.status(200).json({ sucesso: true, data: clienteService.listarClientes() });
  } catch {
    return res.status(500).json({ sucesso: false, erro: 'Erro interno.' });
  }
}

module.exports = { criarCliente, listarClientes };
