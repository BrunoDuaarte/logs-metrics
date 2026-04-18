const metrics = { requests: {}, errors: 0 };

function metricsMiddleware(req, res, next) {
  const start = Date.now();
  const route = `${req.method} ${req.path}`;
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (!metrics.requests[route]) metrics.requests[route] = { count: 0, totalMs: 0, errors: 0 };
    metrics.requests[route].count++;
    metrics.requests[route].totalMs += ms;
    if (res.statusCode >= 400) { metrics.requests[route].errors++; metrics.errors++; }
    console.log(`[${new Date().toISOString()}] ${route} → ${res.statusCode} (${ms}ms)`);
  });
  next();
}

function getMetrics() {
  const summary = {};
  for (const [route, d] of Object.entries(metrics.requests)) {
    summary[route] = { chamadas: d.count, mediaMs: d.count > 0 ? Math.round(d.totalMs / d.count) : 0, erros: d.errors };
  }
  return { rotas: summary, totalErros: metrics.errors };
}

module.exports = { metricsMiddleware, getMetrics };
