const app = require('./src/app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`\n🛒 Mini Checkout rodando em http://localhost:${PORT}`);
  console.log(`📊 Métricas em: http://localhost:${PORT}/api/metricas\n`);
});
