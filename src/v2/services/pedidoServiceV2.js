/**
 * pedidoServiceV2.js
 * Camada de serviço exclusiva da v2.
 * Reutiliza o banco existente, mas formata os dados
 * no padrão camelCase definido pelo contrato da v2.
 */

const { readDB } = require('../../database');
const { calcularSubtotalRaw, calcularDescontoRaw } = require('./calcHelper');

const STATUS_VALIDOS = ['ABERTO', 'FINALIZADO', 'CANCELADO'];

// ─── Formatação v2 ───────────────────────────────────────────────────────────

function formatarPedidoV2(p) {
  const subtotal  = calcularSubtotalRaw(p.itens);
  const desconto  = calcularDescontoRaw(subtotal, p.cupom);
  const totalFinal = parseFloat((subtotal - desconto).toFixed(2));

  return {
    id: p.id,
    status: p.status,
    cliente: p.cliente
      ? { id: p.cliente.id, nome: p.cliente.nome, email: p.cliente.email }
      : null,
    enderecoEntrega: p.endereco
      ? {
          rua:         p.endereco.rua,
          numero:      p.endereco.numero,
          complemento: p.endereco.complemento || null,
          bairro:      p.endereco.bairro,
          cidade:      p.endereco.cidade,
          estado:      p.endereco.estado || null,
          cep:         p.endereco.cep    || null,
        }
      : null,
    itens: p.itens.map(i => ({
      produtoId:     i.produtoId,
      nomeProduto:   i.nomeProduto,
      precoUnitario: i.precoUnitario,
      quantidade:    i.quantidade,
      totalItem:     parseFloat((i.precoUnitario * i.quantidade).toFixed(2)),
    })),
    subtotal,
    desconto,
    totalFinal,
    cupomAplicado: p.cupom ? p.cupom.codigo : null,
    historicoStatus: (p.historico || []).map(h => ({
      status:   h.status,
      dataHora: h.dataHora,
    })),
    criadoEm:     p.criadoEm,
    finalizadoEm: p.finalizadoEm || null,
    canceladoEm:  p.canceladoEm  || null,
  };
}

// ─── Ação pública ────────────────────────────────────────────────────────────

/**
 * Lista pedidos com filtro opcional de status.
 * @param {string|undefined} status
 * @throws {{ httpStatus, message, code }} erro padronizado da v2
 */
function listarPedidosV2(status) {
  if (status !== undefined && !STATUS_VALIDOS.includes(status.toUpperCase())) {
    throw {
      httpStatus: 400,
      message: `Status inválido: "${status}". Valores aceitos: ${STATUS_VALIDOS.join(', ')}.`,
      code: 'VALIDATION_ERROR',
    };
  }

  const { pedidos } = readDB();
  const lista = status
    ? pedidos.filter(p => p.status === status.toUpperCase())
    : pedidos;

  return lista.map(formatarPedidoV2);
}

module.exports = { listarPedidosV2 };
