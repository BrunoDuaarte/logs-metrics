const pedidoService = require('../services/pedidoService');

const handle = fn => async (req, res) => {
  try { return await fn(req, res); }
  catch (err) { return res.status(err.status || 500).json({ sucesso: false, erro: err.message || 'Erro interno.' }); }
};

const criarPedido     = handle((req, res) => res.status(201).json({ sucesso: true, data: pedidoService.criarPedido(req.body) }));
const adicionarItem   = handle((req, res) => res.status(200).json({ sucesso: true, data: pedidoService.adicionarItem(req.params.id, req.body) }));
const aplicarCupom    = handle((req, res) => res.status(200).json({ sucesso: true, data: pedidoService.aplicarCupom(req.params.id, req.body) }));
const finalizarPedido = handle((req, res) => res.status(200).json({ sucesso: true, data: pedidoService.finalizarPedido(req.params.id) }));
const cancelarPedido  = handle((req, res) => res.status(200).json({ sucesso: true, data: pedidoService.cancelarPedido(req.params.id, req.body) }));
const buscarPedido    = handle((req, res) => {
  const p = pedidoService.buscarPedidoPorId(req.params.id);
  if (!p) return res.status(404).json({ sucesso: false, erro: 'Pedido não encontrado.' });
  return res.status(200).json({ sucesso: true, data: p });
});
const listarPedidos   = handle((req, res) => res.status(200).json({ sucesso: true, data: pedidoService.listarPedidos(req.query) }));

module.exports = { criarPedido, adicionarItem, aplicarCupom, finalizarPedido, cancelarPedido, buscarPedido, listarPedidos };
