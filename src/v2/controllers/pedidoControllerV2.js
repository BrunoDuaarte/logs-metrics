/**
 * pedidoControllerV2.js
 * Controller da v2 — responsável apenas por:
 *  1. Ler parâmetros da requisição
 *  2. Chamar o service
 *  3. Montar o envelope de resposta padronizado da v2
 *
 * Nunca contém regra de negócio.
 */

const { listarPedidosV2 } = require('../services/pedidoServiceV2');

// ── Helpers de envelope ───────────────────────────────────────────────────────

function sucessoResponse(res, data, message = 'OK', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function erroResponse(res, httpStatus, message, code = 'INTERNAL_ERROR') {
  return res.status(httpStatus).json({
    success: false,
    message,
    error: { code },
  });
}

// ── Handlers ──────────────────────────────────────────────────────────────────

function listarPedidos(req, res) {
  try {
    // ?status=ABERTO  (opcional)
    const { status } = req.query;
    const pedidos = listarPedidosV2(status);
    const msg = pedidos.length
      ? 'Pedidos listados com sucesso.'
      : 'Nenhum pedido encontrado para o filtro informado.';
    return sucessoResponse(res, pedidos, msg);
  } catch (err) {
    // Erro de validação lançado pelo service
    if (err.code) {
      return erroResponse(res, err.httpStatus, err.message, err.code);
    }
    // Erro inesperado
    console.error('[v2] Erro interno:', err);
    return erroResponse(res, 500, 'Erro interno do servidor.', 'INTERNAL_ERROR');
  }
}

module.exports = { listarPedidos };
