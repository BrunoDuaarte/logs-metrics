const express = require('express');
const router  = express.Router();
const produtoController = require('../controllers/produtoController');
const pedidoController  = require('../controllers/pedidoController');
const clienteController = require('../controllers/clienteController');
const { getMetrics }    = require('../middleware/metrics');
const { readDB }        = require('../database');

// Clientes
router.post('/clientes',  clienteController.criarCliente);
router.get('/clientes',   clienteController.listarClientes);

// Produtos
router.post('/produtos',  produtoController.criarProduto);
router.get('/produtos',   produtoController.listarProdutos);   // ?nome=filtro

// Pedidos
router.post('/pedidos',              pedidoController.criarPedido);
router.get('/pedidos',               pedidoController.listarPedidos);  // ?status=ABERTO&clienteId=1
router.get('/pedidos/:id',           pedidoController.buscarPedido);
router.post('/pedidos/:id/itens',    pedidoController.adicionarItem);
router.post('/pedidos/:id/cupom',    pedidoController.aplicarCupom);
router.post('/pedidos/:id/finalizar',pedidoController.finalizarPedido);
router.post('/pedidos/:id/cancelar', pedidoController.cancelarPedido);

// Cupons disponíveis (para o frontend)
router.get('/cupons', (req, res) => {
  const { cupons } = readDB();
  res.json({ sucesso: true, data: cupons.filter(c => c.ativo) });
});

// Métricas de observabilidade
router.get('/metricas', (req, res) => res.json({ sucesso: true, data: getMetrics() }));

module.exports = router;
