/**
 * calcHelper.js
 * Funções puras de cálculo compartilhadas pela v2.
 * Sem dependência de banco — fáceis de testar isoladamente.
 */

function calcularSubtotalRaw(itens = []) {
  return parseFloat(
    itens.reduce((acc, i) => acc + i.precoUnitario * i.quantidade, 0).toFixed(2)
  );
}

function calcularDescontoRaw(subtotal, cupom) {
  if (!cupom) return 0;
  if (cupom.tipo === 'percentual')
    return parseFloat((subtotal * cupom.valor / 100).toFixed(2));
  if (cupom.tipo === 'fixo')
    return Math.min(parseFloat(cupom.valor), subtotal);
  return 0;
}

module.exports = { calcularSubtotalRaw, calcularDescontoRaw };
