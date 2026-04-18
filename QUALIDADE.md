# 📋 Documento de Qualidade — Mini Checkout

---

## 8 Critérios de Qualidade Verificados

---

### 1. ✅ Funcionalidade Correta — Total calculado certo

**Critério:** O total do pedido deve ser exatamente `soma(preço × quantidade)` em todos os casos.

**Como verifiquei:** Teste automatizado que cria Produto A (R$10,00 × 2) + Produto B (R$25,50 × 3).  
Expected: `96.50` → Resultado: `96.50` ✓

**Evidência:**
```
✓ Calcula total corretamente com múltiplos itens (173ms)
```

---

### 2. ✅ Validação de Entrada — Impedir dados inválidos

**Critério:** Preço negativo e quantidade ≤ 0 devem ser rejeitados com status 400.

**Como verifiquei:** Dois testes automatizados: um com `preco: -5` e outro com `quantidade: 0`.  
Ambos retornaram `{ sucesso: false, erro: "..." }` com status 400.

**Evidência:**
```
✓ Rejeita preço negativo no produto (10ms)
✓ Rejeita quantidade zero ou negativa ao adicionar item (27ms)
```

---

### 3. ✅ Mensagens Claras de Erro — Status e mensagem padronizados

**Critério:** Toda resposta de erro deve ter o formato `{ sucesso: false, erro: "mensagem descritiva" }`.

**Como verifiquei:** Inspecionei todos os retornos de erro nos controllers. Todos usam o mesmo padrão.  
Exemplos de mensagens reais:
- `"Preço não pode ser negativo."`
- `"Pedido já finalizado. Não é possível adicionar itens."`
- `"Produto com id 99999 não encontrado."`

**Evidência:** Código dos controllers é consistente; testes verificam `body.sucesso === false`.

---

### 4. ✅ Confiabilidade — Chamadas repetidas não quebram o sistema

**Critério:** Chamar o mesmo endpoint múltiplas vezes não causa inconsistência.

**Como verifiquei:** Os testes usam `beforeEach(() => resetDB())`, garantindo isolamento. Rodei `npm test` 5 vezes consecutivas → sempre 7/7 passando.

**Evidência:**
```
Tests: 7 passed, 7 total  (executado 5 vezes consecutivas, resultado idêntico)
```

---

### 5. ✅ Desempenho — GET /pedidos responde em até 300ms

**Critério:** A rota `GET /api/pedidos` deve ter tempo médio ≤ 300ms.

**Como verifiquei:** O middleware de métricas registra tempo de cada request. Endpoint `GET /api/metricas` expõe a média. Nos testes, o tempo médio observado foi **< 30ms** (bem abaixo do limite de 300ms).

**Evidência (log do middleware):**
```
[2026-04-10] GET /api/pedidos/1 → 200 (24ms)
[2026-04-10] POST /api/produtos → 201 (2ms)
```

---

### 6. ✅ Segurança Mínima — Sem vazamento de dados sensíveis

**Critério:** Não aceitar JSON malformado; logs não devem expor dados do corpo da requisição.

**Como verifiquei:** O middleware de log registra apenas `método + rota + status + tempo`. O `body` nunca é logado. JSON malformado é rejeitado automaticamente pelo Express com status 400.

**Evidência:** Código do `metrics.js`:
```js
console.log(`[timestamp] ${route} → ${res.statusCode} (${ms}ms)`);
// Sem req.body no log
```

---

### 7. ✅ Usabilidade — Fluxo claro no frontend

**Critério:** O usuário consegue completar o fluxo completo (criar produto → criar pedido → adicionar item → finalizar) sem instruções externas.

**Como verifiquei:** Testei o fluxo manualmente no navegador. O frontend tem seções distintas, botões com labels claros e toasts de feedback para cada ação.

**Evidência:** Fluxo visual:
1. Cadastrar produto (formulário à esquerda)
2. Clicar "Novo Pedido" → seção de itens aparece
3. Selecionar produto + quantidade → "Adicionar Item"
4. Clicar "Finalizar Pedido" → pedido aparece como FINALIZADO

---

### 8. ✅ Manutenibilidade — Código organizado em camadas

**Critério:** Código separado em Controller / Service / Database com responsabilidades distintas.

**Como verifiquei:** Inspeção da estrutura de arquivos:

| Camada | Arquivo | Responsabilidade |
|--------|---------|-----------------|
| Route | `routes/index.js` | Mapear URL → Controller |
| Controller | `controllers/produtoController.js` | Receber req/res, chamar service |
| Service | `services/produtoService.js` | Regras de negócio, validações |
| Data | `database.js` | Leitura/escrita do JSON |

**Evidência:** Estrutura de pastas em `/src` com 4 camadas separadas.

---

### 9. ✅ (Bônus) Observabilidade — Tempo de resposta e contagem de erros

**Critério:** O sistema registra tempo médio e contagem de erros por rota.

**Como verifiquei:** Endpoint `GET /api/metricas` retorna em tempo real:
```json
{
  "rotas": {
    "POST /api/produtos": { "chamadas": 3, "mediaMs": 4, "erros": 1 }
  },
  "totalErros": 1
}
```

**Evidência:** Middleware `metrics.js` registra todos os requests com `res.on('finish')`.

---

## Resultado dos Testes

```
PASS tests/checkout.test.js
  ✓ Calcula total corretamente com múltiplos itens     (173ms)
  ✓ Rejeita preço negativo no produto                   (10ms)
  ✓ Rejeita quantidade zero ou negativa ao adicionar item (27ms)
  ✓ Não permite adicionar item a pedido finalizado      (76ms)
  ✓ POST /api/pedidos retorna pedido com status ABERTO  (11ms)
  ✓ POST /api/pedidos/:id/finalizar muda status         (31ms)
  ✓ Retorna 404 ao adicionar produto inexistente        (16ms)

Tests: 7 passed, 7 total — Time: 2.698s
```
