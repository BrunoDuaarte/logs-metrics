const request = require('supertest');
const app     = require('../src/app');
const { resetDB } = require('../src/database');

beforeEach(() => resetDB());

// ── helpers ──────────────────────────────────────────────────────────────────
async function criarCliente(dados = {}) {
  const r = await request(app).post('/api/clientes').send({ nome: 'Ana Silva', email: 'ana@email.com', ...dados });
  return r.body.data;
}

async function criarProduto(dados = {}) {
  const r = await request(app).post('/api/produtos').send({ nome: 'Produto Teste', preco: 50, ...dados });
  return r.body.data;
}

const enderecoValido = { rua: 'Rua das Flores', numero: '10', bairro: 'Centro', cidade: 'SP' };

async function criarPedidoCompleto(clienteId) {
  const r = await request(app).post('/api/pedidos').send({ clienteId, endereco: enderecoValido });
  return r.body.data;
}

// ── CLIENTES ─────────────────────────────────────────────────────────────────
describe('Clientes', () => {
  test('Cadastra cliente com sucesso', async () => {
    const { status, body } = await request(app).post('/api/clientes')
      .send({ nome: 'João', email: 'joao@email.com' });
    expect(status).toBe(201);
    expect(body.data.id).toBeDefined();
    expect(body.data.email).toBe('joao@email.com');
  });

  test('Rejeita e-mail duplicado', async () => {
    await criarCliente();
    const { status, body } = await request(app).post('/api/clientes')
      .send({ nome: 'Ana 2', email: 'ana@email.com' });
    expect(status).toBe(409);
    expect(body.sucesso).toBe(false);
  });

  test('Rejeita e-mail inválido', async () => {
    const { status } = await request(app).post('/api/clientes')
      .send({ nome: 'X', email: 'nao-e-email' });
    expect(status).toBe(400);
  });
});

// ── ENDEREÇO ──────────────────────────────────────────────────────────────────
describe('Endereço de entrega', () => {
  test('Rejeita pedido sem endereço', async () => {
    const cliente = await criarCliente();
    const { status, body } = await request(app).post('/api/pedidos').send({ clienteId: cliente.id });
    expect(status).toBe(400);
    expect(body.erro).toMatch(/endereço/i);
  });

  test('Rejeita endereço sem campo obrigatório (cidade)', async () => {
    const cliente = await criarCliente();
    const { status, body } = await request(app).post('/api/pedidos')
      .send({ clienteId: cliente.id, endereco: { rua: 'Rua A', numero: '1', bairro: 'X' } });
    expect(status).toBe(400);
    expect(body.erro).toMatch(/cidade/i);
  });

  test('Cria pedido com endereço válido e cliente associado', async () => {
    const cliente = await criarCliente();
    const { status, body } = await request(app).post('/api/pedidos')
      .send({ clienteId: cliente.id, endereco: enderecoValido });
    expect(status).toBe(201);
    expect(body.data.cliente.id).toBe(cliente.id);
    expect(body.data.endereco.cidade).toBe('SP');
  });
});

// ── CUPOM DE DESCONTO ─────────────────────────────────────────────────────────
describe('Cupom de desconto', () => {
  test('Aplica cupom percentual corretamente (CUPOM10 = 10%)', async () => {
    const cliente = await criarCliente();
    const produto = await criarProduto({ preco: 100 });
    const pedido  = await criarPedidoCompleto(cliente.id);

    await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: produto.id, quantidade: 1 });
    const { body } = await request(app).post(`/api/pedidos/${pedido.id}/cupom`).send({ codigo: 'CUPOM10' });

    expect(body.data.subtotal).toBe(100);
    expect(body.data.desconto).toBe(10);
    expect(body.data.total).toBe(90);
  });

  test('Aplica cupom de valor fixo corretamente (DESCONTO20 = R$20)', async () => {
    const cliente = await criarCliente();
    const produto = await criarProduto({ preco: 80 });
    const pedido  = await criarPedidoCompleto(cliente.id);

    await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: produto.id, quantidade: 1 });
    const { body } = await request(app).post(`/api/pedidos/${pedido.id}/cupom`).send({ codigo: 'DESCONTO20' });

    expect(body.data.subtotal).toBe(80);
    expect(body.data.desconto).toBe(20);
    expect(body.data.total).toBe(60);
  });

  test('Rejeita cupom inexistente', async () => {
    const cliente = await criarCliente();
    const pedido  = await criarPedidoCompleto(cliente.id);
    const { status, body } = await request(app).post(`/api/pedidos/${pedido.id}/cupom`).send({ codigo: 'FALSO99' });
    expect(status).toBe(404);
    expect(body.sucesso).toBe(false);
  });
});

// ── CANCELAMENTO ──────────────────────────────────────────────────────────────
describe('Cancelamento de pedido', () => {
  test('Cancela pedido aberto e muda status para CANCELADO', async () => {
    const cliente = await criarCliente();
    const pedido  = await criarPedidoCompleto(cliente.id);
    const { status, body } = await request(app).post(`/api/pedidos/${pedido.id}/cancelar`)
      .send({ motivo: 'Desisti' });
    expect(status).toBe(200);
    expect(body.data.status).toBe('CANCELADO');
  });

  test('Pedido cancelado não pode receber novos itens', async () => {
    const cliente = await criarCliente();
    const produto = await criarProduto();
    const pedido  = await criarPedidoCompleto(cliente.id);

    await request(app).post(`/api/pedidos/${pedido.id}/cancelar`);
    const { status, body } = await request(app).post(`/api/pedidos/${pedido.id}/itens`)
      .send({ produtoId: produto.id, quantidade: 1 });
    expect(status).toBe(400);
    expect(body.erro).toMatch(/cancelado/i);
  });

  test('Pedido cancelado não pode ser finalizado', async () => {
    const cliente = await criarCliente();
    const produto = await criarProduto();
    const pedido  = await criarPedidoCompleto(cliente.id);

    await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: produto.id, quantidade: 1 });
    await request(app).post(`/api/pedidos/${pedido.id}/cancelar`);
    const { status } = await request(app).post(`/api/pedidos/${pedido.id}/finalizar`);
    expect(status).toBe(400);
  });
});

// ── HISTÓRICO DE STATUS ───────────────────────────────────────────────────────
describe('Histórico de status', () => {
  test('Registra histórico completo ABERTO → FINALIZADO', async () => {
    const cliente = await criarCliente();
    const produto = await criarProduto();
    const pedido  = await criarPedidoCompleto(cliente.id);

    await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: produto.id, quantidade: 1 });
    const { body } = await request(app).post(`/api/pedidos/${pedido.id}/finalizar`);

    const historico = body.data.historico;
    expect(historico.length).toBeGreaterThanOrEqual(2);
    expect(historico[0].status).toBe('ABERTO');
    expect(historico[historico.length - 1].status).toBe('FINALIZADO');
    expect(historico[0].dataHora).toBeDefined();
  });
});

// ── FILTROS ───────────────────────────────────────────────────────────────────
describe('Filtros e busca', () => {
  test('Filtra pedidos por status', async () => {
    const cliente = await criarCliente();
    const p1 = await criarPedidoCompleto(cliente.id);
    const p2 = await criarPedidoCompleto(cliente.id);
    await request(app).post(`/api/pedidos/${p2.id}/cancelar`);

    const { body } = await request(app).get('/api/pedidos?status=CANCELADO');
    expect(body.data.every(p => p.status === 'CANCELADO')).toBe(true);
  });

  test('Busca produto por nome (parcial)', async () => {
    await criarProduto({ nome: 'Tênis Nike Air' });
    await criarProduto({ nome: 'Camiseta Branca' });
    const { body } = await request(app).get('/api/produtos?nome=tênis');
    expect(body.data.length).toBe(1);
    expect(body.data[0].nome).toMatch(/Tênis/i);
  });
});

// ── REGRAS LEGADAS (mantidas do v1) ──────────────────────────────────────────
describe('Regras herdadas do v1', () => {
  test('Calcula total corretamente com múltiplos itens', async () => {
    const cliente = await criarCliente();
    const pA = await criarProduto({ nome: 'A', preco: 10 });
    const pB = await criarProduto({ nome: 'B', preco: 25.50 });
    const pedido = await criarPedidoCompleto(cliente.id);

    await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: pA.id, quantidade: 2 });
    await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: pB.id, quantidade: 3 });

    const { body } = await request(app).get(`/api/pedidos/${pedido.id}`);
    expect(body.data.subtotal).toBe(96.50);
    expect(body.data.total).toBe(96.50);
  });

  test('Rejeita preço negativo', async () => {
    const { status } = await request(app).post('/api/produtos').send({ nome: 'X', preco: -5 });
    expect(status).toBe(400);
  });

  test('Produto inexistente retorna 404', async () => {
    const cliente = await criarCliente();
    const pedido  = await criarPedidoCompleto(cliente.id);
    const { status } = await request(app).post(`/api/pedidos/${pedido.id}/itens`).send({ produtoId: 99999, quantidade: 1 });
    expect(status).toBe(404);
  });
});
