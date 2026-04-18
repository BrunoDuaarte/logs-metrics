/**
 * v2.test.js
 * Testes automáticos do endpoint GET /api/v2/pedidos
 *
 * Cobre:
 *  ✓ Sucesso — lista todos os pedidos no formato v2 (camelCase)
 *  ✓ Sucesso — filtro por status válido
 *  ✓ Erro    — status inválido retorna VALIDATION_ERROR
 *  ✓ Contrato — v1 continua funcionando (sem quebrar)
 *  ✓ Estrutura — todos os campos camelCase obrigatórios presentes
 */

const request  = require('supertest');
const app      = require('../src/app');
const { resetDB } = require('../src/database');

// ── Helpers ───────────────────────────────────────────────────────────────────
async function api(method, path, body) {
  const r = await request(app)[method]('/api' + path);
  if (body) r.send(body);
  return r;
}

const enderecoValido = {
  rua: 'Rua das Flores', numero: '42',
  bairro: 'Centro', cidade: 'Rondonópolis',
};

async function seedDados() {
  // 1 cliente
  const { body: cliBody } = await request(app).post('/api/clientes')
    .send({ nome: 'Ana Lima', email: 'ana@teste.com' });
  const clienteId = cliBody.data.id;

  // 2 produtos
  const { body: pA } = await request(app).post('/api/produtos').send({ nome: 'Tênis', preco: 100 });
  const { body: pB } = await request(app).post('/api/produtos').send({ nome: 'Meia',  preco: 20  });

  // Pedido FINALIZADO (com cupom CUPOM10)
  const { body: ped1 } = await request(app).post('/api/pedidos').send({ clienteId, endereco: enderecoValido });
  const id1 = ped1.data.id;
  await request(app).post(`/api/pedidos/${id1}/itens`).send({ produtoId: pA.data.id, quantidade: 1 });
  await request(app).post(`/api/pedidos/${id1}/cupom`).send({ codigo: 'CUPOM10' });
  await request(app).post(`/api/pedidos/${id1}/finalizar`);

  // Pedido ABERTO
  const { body: ped2 } = await request(app).post('/api/pedidos').send({ clienteId, endereco: enderecoValido });
  const id2 = ped2.data.id;
  await request(app).post(`/api/pedidos/${id2}/itens`).send({ produtoId: pB.data.id, quantidade: 2 });

  return { clienteId, id1, id2 };
}

// ── Setup ─────────────────────────────────────────────────────────────────────
beforeEach(() => resetDB());

// ═══════════════════════════════════════════════════════════════════════════════
// TESTE 1 — SUCESSO: lista todos os pedidos com estrutura v2
// ═══════════════════════════════════════════════════════════════════════════════
describe('GET /api/v2/pedidos — Sucesso (sem filtro)', () => {
  test('Retorna envelope { success, message, data } com pedidos em camelCase', async () => {
    await seedDados();
    const { status, body } = await request(app).get('/api/v2/pedidos');

    // Envelope padrão
    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(typeof body.message).toBe('string');
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBe(2);

    // Contrato camelCase do primeiro pedido
    const p = body.data[0];
    expect(p).toHaveProperty('id');
    expect(p).toHaveProperty('status');
    expect(p).toHaveProperty('totalFinal');      // camelCase ✓
    expect(p).toHaveProperty('subtotal');
    expect(p).toHaveProperty('desconto');
    expect(p).toHaveProperty('enderecoEntrega'); // camelCase ✓
    expect(p).toHaveProperty('cupomAplicado');   // camelCase ✓
    expect(p).toHaveProperty('historicoStatus'); // camelCase ✓
    expect(p).toHaveProperty('itens');
    expect(p).toHaveProperty('cliente');

    // Campos v1 proibidos de aparecer (nome errado)
    expect(p).not.toHaveProperty('endereco');      // nome v1
    expect(p).not.toHaveProperty('total');         // nome v1
    expect(p).not.toHaveProperty('historico');     // nome v1
  });

  test('Calcula totalFinal corretamente incluindo desconto do cupom', async () => {
    await seedDados();
    const { body } = await request(app).get('/api/v2/pedidos');

    // Pedido FINALIZADO: Tênis R$100 com CUPOM10 (10%)
    const finalizado = body.data.find(p => p.status === 'FINALIZADO');
    expect(finalizado).toBeDefined();
    expect(finalizado.subtotal).toBe(100);
    expect(finalizado.desconto).toBe(10);
    expect(finalizado.totalFinal).toBe(90);
    expect(finalizado.cupomAplicado).toBe('CUPOM10');
  });

  test('enderecoEntrega tem os campos corretos em camelCase', async () => {
    await seedDados();
    const { body } = await request(app).get('/api/v2/pedidos');
    const end = body.data[0].enderecoEntrega;

    expect(end).toHaveProperty('rua');
    expect(end).toHaveProperty('numero');
    expect(end).toHaveProperty('bairro');
    expect(end).toHaveProperty('cidade');
    expect(end.cidade).toBe('Rondonópolis');
  });

  test('Cada item do pedido tem o campo totalItem calculado', async () => {
    await seedDados();
    const { body } = await request(app).get('/api/v2/pedidos');
    const aberto = body.data.find(p => p.status === 'ABERTO');
    expect(aberto.itens.length).toBeGreaterThan(0);
    const item = aberto.itens[0]; // Meia R$20 × 2
    expect(item).toHaveProperty('totalItem');
    expect(item.totalItem).toBe(40);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// TESTE 2 — SUCESSO: filtro por status
// ═══════════════════════════════════════════════════════════════════════════════
describe('GET /api/v2/pedidos?status=X — Filtro por status', () => {
  test('Filtra apenas pedidos FINALIZADOS', async () => {
    await seedDados();
    const { status, body } = await request(app).get('/api/v2/pedidos?status=FINALIZADO');

    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.every(p => p.status === 'FINALIZADO')).toBe(true);
    expect(body.data.length).toBe(1);
  });

  test('Filtra apenas pedidos ABERTOS', async () => {
    await seedDados();
    const { status, body } = await request(app).get('/api/v2/pedidos?status=ABERTO');

    expect(status).toBe(200);
    expect(body.data.every(p => p.status === 'ABERTO')).toBe(true);
    expect(body.data.length).toBe(1);
  });

  test('Filtro sem resultado retorna array vazio com success: true', async () => {
    await seedDados();
    const { status, body } = await request(app).get('/api/v2/pedidos?status=CANCELADO');

    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// TESTE 3 — ERRO: status inválido → VALIDATION_ERROR
// ═══════════════════════════════════════════════════════════════════════════════
describe('GET /api/v2/pedidos?status=INVALIDO — Erro de validação', () => {
  test('Retorna 400 com envelope de erro padronizado e code VALIDATION_ERROR', async () => {
    const { status, body } = await request(app).get('/api/v2/pedidos?status=INVALIDO');

    expect(status).toBe(400);
    expect(body.success).toBe(false);
    expect(typeof body.message).toBe('string');
    expect(body.message.toLowerCase()).toMatch(/status inválido/i);
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe('VALIDATION_ERROR');

    // Não deve ter campo "data" em erros
    expect(body).not.toHaveProperty('data');
  });

  test('Não retorna campo "data" na resposta de erro', async () => {
    const { body } = await request(app).get('/api/v2/pedidos?status=XPTO');
    expect(body.data).toBeUndefined();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// TESTE 4 — COMPATIBILIDADE: v1 continua funcionando
// ═══════════════════════════════════════════════════════════════════════════════
describe('Compatibilidade — v1 não foi quebrada', () => {
  test('GET /api/pedidos (v1) ainda responde com campo "sucesso" em pt-BR', async () => {
    await seedDados();
    const { status, body } = await request(app).get('/api/pedidos');

    expect(status).toBe(200);
    expect(body.sucesso).toBe(true);   // v1 usa "sucesso" (pt-BR)
    expect(body.success).toBeUndefined(); // v2 usa "success" — não deve vazar aqui
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('v1 e v2 retornam o mesmo número de pedidos', async () => {
    await seedDados();
    const [r1, r2] = await Promise.all([
      request(app).get('/api/pedidos'),
      request(app).get('/api/v2/pedidos'),
    ]);
    expect(r1.body.data.length).toBe(r2.body.data.length);
  });
});
