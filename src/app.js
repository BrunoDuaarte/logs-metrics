const express = require('express');
const cors    = require('cors');
const path    = require('path');

// ── Middlewares ───────────────────────────────────────────────────────────────
const { metricsMiddleware } = require('./middleware/metrics');
const { loggerMiddleware }  = require('./middleware/logger');   // ← tblLogs

// ── Rotas ────────────────────────────────────────────────────────────────────
const routesV1   = require('./routes');
const routesV2   = require('./v2/routes/v2');
const logsRoutes = require('./routes/logsRoutes');             // ← /api/logs

const app = express();

app.use(cors());
app.use(express.json());

// Ordem importa:
// 1. metricsMiddleware → contador em memória (rápido)
// 2. loggerMiddleware  → persiste na tblLogs.json (cada requisição)
app.use(metricsMiddleware);
app.use(loggerMiddleware);

// Frontend estático (não gera log — só assets)
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── API routes ────────────────────────────────────────────────────────────────
// IMPORTANTE: /api/v2 deve ser montado ANTES de /api
app.use('/api/v2',   routesV2);
app.use('/api/logs', logsRoutes);
app.use('/api',      routesV1);

// Rota raiz → frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Rota não encontrada.',
    error: { code: 'NOT_FOUND' },
  });
});

module.exports = app;
