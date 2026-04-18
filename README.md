# Mini Checkout — API v1 + v2

Sistema de pedidos com **duas versões de API convivendo** na mesma aplicação.

---

## Como rodar

```bash
npm install
npm start        # http://localhost:3000
npm test         # 29 testes automatizados (v1 + v2)
```

---

## Estrutura de pastas

```
src/
├── app.js                        ← monta /api/v2 ANTES de /api (ordem importa!)
├── database.js
├── routes/index.js               ← rotas v1
├── controllers/                  ← controllers v1
├── services/                     ← services v1
├── middleware/metrics.js
└── v2/                           ← TUDO da v2 isolado aqui
    ├── routes/v2.js
    ├── controllers/pedidoControllerV2.js
    └── services/
        ├── pedidoServiceV2.js
        └── calcHelper.js
```

---

## Endpoints

### v1 — `/api/...` (legado, mantido intacto)

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/clientes` | Cadastra cliente |
| GET  | `/api/clientes` | Lista clientes |
| POST | `/api/produtos` | Cadastra produto |
| GET  | `/api/produtos?nome=X` | Busca produtos |
| POST | `/api/pedidos` | Cria pedido |
| GET  | `/api/pedidos?status=X` | Lista pedidos |
| POST | `/api/pedidos/:id/itens` | Adiciona item |
| POST | `/api/pedidos/:id/cupom` | Aplica cupom |
| POST | `/api/pedidos/:id/finalizar` | Finaliza |
| POST | `/api/pedidos/:id/cancelar` | Cancela |
| GET  | `/api/metricas` | Observabilidade |

### v2 — `/api/v2/...` (novo contrato camelCase)

| Método | Rota | Query params | Descrição |
|--------|------|-------------|-----------|
| GET | `/api/v2/pedidos` | `?status=ABERTO\|FINALIZADO\|CANCELADO` | Lista pedidos com resumo completo |

---

## Contrato da v2

### Sucesso — `GET /api/v2/pedidos`

```json
{
  "success": true,
  "message": "Pedidos listados com sucesso.",
  "data": [
    {
      "id": 1,
      "status": "FINALIZADO",
      "cliente": {
        "id": 1,
        "nome": "Ana Lima",
        "email": "ana@email.com"
      },
      "enderecoEntrega": {
        "rua": "Rua das Flores",
        "numero": "42",
        "bairro": "Centro",
        "cidade": "Rondonópolis",
        "estado": null,
        "cep": null,
        "complemento": null
      },
      "itens": [
        {
          "produtoId": 1,
          "nomeProduto": "Tênis",
          "precoUnitario": 100,
          "quantidade": 1,
          "totalItem": 100
        }
      ],
      "subtotal": 100,
      "desconto": 10,
      "totalFinal": 90,
      "cupomAplicado": "CUPOM10",
      "historicoStatus": [
        { "status": "ABERTO",     "dataHora": "2026-04-10T12:00:00.000Z" },
        { "status": "FINALIZADO", "dataHora": "2026-04-10T12:05:00.000Z" }
      ],
      "criadoEm": "2026-04-10T12:00:00.000Z",
      "finalizadoEm": "2026-04-10T12:05:00.000Z",
      "canceladoEm": null
    }
  ]
}
```

### Erro — status inválido

```bash
GET /api/v2/pedidos?status=INVALIDO
```

```json
{
  "success": false,
  "message": "Status inválido: \"INVALIDO\". Valores aceitos: ABERTO, FINALIZADO, CANCELADO.",
  "error": {
    "code": "VALIDATION_ERROR"
  }
}
```

---

## Diferenças v1 vs v2

| Aspecto | v1 | v2 |
|---------|----|----|
| Idioma das chaves | Português (`sucesso`, `endereco`) | Inglês camelCase (`success`, `enderecoEntrega`) |
| Campo total | `total` | `totalFinal` |
| Campo endereço | `endereco` | `enderecoEntrega` |
| Campo histórico | `historico` | `historicoStatus` |
| Campo cupom | `cupom` | `cupomAplicado` |
| Campo de erro | `erro` (string) | `error.code` (objeto) |
| Total por item | ✗ não tem | ✓ `totalItem` calculado |

---

## Testes (29 no total)

```
tests/
├── checkout.test.js   # 18 testes — regras de negócio v1
└── v2.test.js         # 11 testes — contrato, filtros, erros e compatibilidade v2
```

```
PASS tests/v2.test.js       (11 testes)
PASS tests/checkout.test.js (18 testes)
Tests: 29 passed, 29 total
```
