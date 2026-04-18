/**
 * logsRoutes.js
 * Rotas de consulta à tblLogs e métricas agregadas.
 * Acessíveis em /api/logs e /api/logs/metricas
 */

const express = require('express');
const router  = express.Router();
const { consultarLogs, consultarMetricas } = require('../middleware/logger');

/**
 * GET /api/logs
 * Consulta os registros da tblLogs.
 *
 * Query params opcionais:
 *  ?nivel=SUCCESS|CLIENT_ERROR|SERVER_ERROR
 *  ?rota=/pedidos
 *  ?limite=50
 */
router.get('/', (req, res) => {
  try {
    const logs = consultarLogs(req.query);
    return res.json({
      sucesso: true,
      total: logs.length,
      filtros: req.query,
      data: logs,
    });
  } catch (err) {
    return res.status(500).json({ sucesso: false, erro: 'Erro ao consultar logs.' });
  }
});

/**
 * GET /api/logs/metricas
 * Retorna métricas agregadas extraídas da tblLogs:
 *  - total de requisições
 *  - distribuição por nível (SUCCESS / CLIENT_ERROR / SERVER_ERROR)
 *  - por rota: chamadas, erros, taxa de erro, duração média
 */
router.get('/metricas', (req, res) => {
  try {
    const metricas = consultarMetricas();
    return res.json({ sucesso: true, data: metricas });
  } catch (err) {
    return res.status(500).json({ sucesso: false, erro: 'Erro ao calcular métricas.' });
  }
});

module.exports = router;
