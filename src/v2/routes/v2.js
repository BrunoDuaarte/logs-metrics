/**
 * routes/v2.js
 * Roteador exclusivo da versão 2 da API.
 * Montado em /api/v2 no app.js.
 * Completamente independente das rotas v1.
 */

const express = require('express');
const router  = express.Router();
const pedidoControllerV2 = require('../controllers/pedidoControllerV2');

// GET /api/v2/pedidos
// Query params opcionais: ?status=ABERTO|FINALIZADO|CANCELADO
router.get('/pedidos', pedidoControllerV2.listarPedidos);

module.exports = router;
