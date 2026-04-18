const { readDB, writeDB } = require('../database');
const { buscarProdutoPorId } = require('./produtoService');
const { buscarClientePorId } = require('./clienteService');

// ─── helpers ────────────────────────────────────────────────────────────────

function calcularSubtotal(itens) {
  return parseFloat(itens.reduce((acc, i) => acc + i.precoUnitario * i.quantidade, 0).toFixed(2));
}

function calcularDesconto(subtotal, cupom) {
  if (!cupom) return 0;
  if (cupom.tipo === 'percentual') return parseFloat((subtotal * cupom.valor / 100).toFixed(2));
  if (cupom.tipo === 'fixo') return Math.min(cupom.valor, subtotal);
  return 0;
}

function adicionarHistorico(pedido, status) {
  if (!pedido.historico) pedido.historico = [];
  pedido.historico.push({ status, dataHora: new Date().toISOString() });
  pedido.status = status;
}

function validarEndereco(end) {
  const campos = ['rua', 'numero', 'bairro', 'cidade'];
  for (const c of campos) {
    if (!end[c] || String(end[c]).trim() === '') {
      throw { status: 400, message: `Campo de endereço obrigatório ausente: "${c}".` };
    }
  }
}

function resumoPedido(p) {
  const subtotal = calcularSubtotal(p.itens);
  const desconto = p.cupom ? calcularDesconto(subtotal, p.cupom) : 0;
  return {
    id: p.id,
    status: p.status,
    cliente: p.cliente || null,
    endereco: p.endereco || null,
    itens: p.itens,
    subtotal,
    desconto,
    total: parseFloat((subtotal - desconto).toFixed(2)),
    cupom: p.cupom ? p.cupom.codigo : null,
    historico: p.historico || [],
    criadoEm: p.criadoEm,
    finalizadoEm: p.finalizadoEm || null,
    canceladoEm: p.canceladoEm || null,
  };
}

// ─── ações ───────────────────────────────────────────────────────────────────

function criarPedido({ clienteId, endereco }) {
  if (!clienteId) throw { status: 400, message: 'clienteId é obrigatório para criar um pedido.' };

  const cliente = buscarClientePorId(clienteId);
  if (!cliente) throw { status: 404, message: `Cliente com id ${clienteId} não encontrado.` };

  if (!endereco) throw { status: 400, message: 'Endereço de entrega é obrigatório.' };
  validarEndereco(endereco);

  const db = readDB();
  const pedido = {
    id: db.nextId.pedido++,
    status: 'ABERTO',
    cliente: { id: cliente.id, nome: cliente.nome, email: cliente.email },
    endereco: {
      rua: String(endereco.rua).trim(),
      numero: String(endereco.numero).trim(),
      complemento: endereco.complemento ? String(endereco.complemento).trim() : null,
      bairro: String(endereco.bairro).trim(),
      cidade: String(endereco.cidade).trim(),
      estado: endereco.estado ? String(endereco.estado).trim() : null,
      cep: endereco.cep ? String(endereco.cep).trim() : null,
    },
    itens: [],
    cupom: null,
    historico: [{ status: 'ABERTO', dataHora: new Date().toISOString() }],
    criadoEm: new Date().toISOString(),
  };

  db.pedidos.push(pedido);
  writeDB(db);
  return resumoPedido(pedido);
}

function adicionarItem(pedidoId, { produtoId, quantidade }) {
  const qtd = parseInt(quantidade);
  if (isNaN(qtd) || qtd <= 0) throw { status: 400, message: 'Quantidade deve ser maior que zero.' };

  const produto = buscarProdutoPorId(produtoId);
  if (!produto) throw { status: 404, message: `Produto com id ${produtoId} não encontrado.` };

  const db = readDB();
  const pedido = db.pedidos.find(p => p.id === parseInt(pedidoId));
  if (!pedido) throw { status: 404, message: `Pedido com id ${pedidoId} não encontrado.` };
  if (pedido.status !== 'ABERTO') throw { status: 400, message: `Pedido ${pedido.status.toLowerCase()}. Não é possível adicionar itens.` };

  const existente = pedido.itens.find(i => i.produtoId === produto.id);
  if (existente) existente.quantidade += qtd;
  else pedido.itens.push({ produtoId: produto.id, nomeProduto: produto.nome, precoUnitario: produto.preco, quantidade: qtd });

  pedido.total = calcularSubtotal(pedido.itens);
  writeDB(db);
  return resumoPedido(pedido);
}

function aplicarCupom(pedidoId, { codigo }) {
  if (!codigo) throw { status: 400, message: 'Código do cupom é obrigatório.' };

  const db = readDB();
  const pedido = db.pedidos.find(p => p.id === parseInt(pedidoId));
  if (!pedido) throw { status: 404, message: `Pedido com id ${pedidoId} não encontrado.` };
  if (pedido.status !== 'ABERTO') throw { status: 400, message: `Pedido ${pedido.status.toLowerCase()}. Não é possível aplicar cupom.` };

  const cupom = db.cupons.find(c => c.codigo === codigo.toUpperCase() && c.ativo);
  if (!cupom) throw { status: 404, message: `Cupom "${codigo}" não encontrado ou inativo.` };

  pedido.cupom = cupom;
  writeDB(db);
  return resumoPedido(pedido);
}

function finalizarPedido(pedidoId) {
  const db = readDB();
  const pedido = db.pedidos.find(p => p.id === parseInt(pedidoId));
  if (!pedido) throw { status: 404, message: `Pedido com id ${pedidoId} não encontrado.` };
  if (pedido.status === 'FINALIZADO') throw { status: 400, message: 'Pedido já está finalizado.' };
  if (pedido.status === 'CANCELADO') throw { status: 400, message: 'Pedido cancelado não pode ser finalizado.' };
  if (pedido.itens.length === 0) throw { status: 400, message: 'Não é possível finalizar pedido sem itens.' };

  adicionarHistorico(pedido, 'FINALIZADO');
  pedido.finalizadoEm = new Date().toISOString();
  writeDB(db);
  return resumoPedido(pedido);
}

function cancelarPedido(pedidoId, { motivo } = {}) {
  const db = readDB();
  const pedido = db.pedidos.find(p => p.id === parseInt(pedidoId));
  if (!pedido) throw { status: 404, message: `Pedido com id ${pedidoId} não encontrado.` };
  if (pedido.status === 'CANCELADO') throw { status: 400, message: 'Pedido já está cancelado.' };
  if (pedido.status === 'FINALIZADO') throw { status: 400, message: 'Pedido finalizado não pode ser cancelado.' };

  adicionarHistorico(pedido, 'CANCELADO');
  pedido.canceladoEm = new Date().toISOString();
  pedido.motivoCancelamento = motivo ? String(motivo).trim() : null;
  writeDB(db);
  return resumoPedido(pedido);
}

function listarPedidos({ status, clienteId } = {}) {
  const db = readDB();
  let lista = db.pedidos;

  if (status) lista = lista.filter(p => p.status === status.toUpperCase());
  if (clienteId) lista = lista.filter(p => p.cliente && p.cliente.id === parseInt(clienteId));

  return lista.map(resumoPedido);
}

function buscarPedidoPorId(pedidoId) {
  const db = readDB();
  const pedido = db.pedidos.find(p => p.id === parseInt(pedidoId));
  if (!pedido) return null;
  return resumoPedido(pedido);
}

module.exports = { criarPedido, adicionarItem, aplicarCupom, finalizarPedido, cancelarPedido, listarPedidos, buscarPedidoPorId };
