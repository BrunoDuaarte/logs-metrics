/**
 * logger.js — tblLogs em banco SQLite real
 *
 * Usa sql.js (SQLite puro em JavaScript, sem dependências nativas).
 * O banco é salvo em disco como arquivo .db — é um banco de dados real,
 * não um JSON. Você pode abrir com qualquer cliente SQLite (DBeaver, TablePlus, etc).
 *
 * Tabela criada:
 *
 *   tblLogs (
 *     id            INTEGER PRIMARY KEY AUTOINCREMENT,
 *     dataHora      TEXT     NOT NULL,
 *     nivel         TEXT     NOT NULL,   -- SUCCESS | CLIENT_ERROR | SERVER_ERROR
 *     metodo        TEXT     NOT NULL,   -- GET, POST, etc.
 *     rota          TEXT     NOT NULL,   -- URL completa
 *     rotaBase      TEXT     NOT NULL,   -- só o path
 *     queryParams   TEXT,                -- JSON serializado
 *     body          TEXT,                -- JSON sanitizado
 *     ip            TEXT,
 *     userAgent     TEXT,
 *     statusCode    INTEGER  NOT NULL,
 *     duracaoMs     INTEGER  NOT NULL,
 *     resumoResposta TEXT,               -- JSON compacto
 *     mensagemErro  TEXT                 -- só quando erro
 *   )
 */

const fs         = require('fs');
const path       = require('path');
const initSqlJs  = require('sql.js');

// ─── Caminho do banco ─────────────────────────────────────────────────────────
const DB_PATH = path.join(__dirname, '..', '..', 'logs.db');

// ─── Estado interno ───────────────────────────────────────────────────────────
let db   = null;   // instância do banco em memória
let pronto = false; // banco inicializado?

// ─── SQL da criação da tabela ─────────────────────────────────────────────────
const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS tblLogs (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    dataHora       TEXT    NOT NULL,
    nivel          TEXT    NOT NULL,
    metodo         TEXT    NOT NULL,
    rota           TEXT    NOT NULL,
    rotaBase       TEXT    NOT NULL,
    queryParams    TEXT,
    body           TEXT,
    ip             TEXT,
    userAgent      TEXT,
    statusCode     INTEGER NOT NULL,
    duracaoMs      INTEGER NOT NULL,
    resumoResposta TEXT,
    mensagemErro   TEXT
  );
`;

// ─── Inicialização assíncrona do banco ────────────────────────────────────────
async function iniciarBanco() {
  const SQL = await initSqlJs();

  // Carrega banco existente do disco, ou cria um novo
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(CREATE_TABLE);
  salvarNoDisco(); // garante que o arquivo .db seja criado imediatamente
  pronto = true;
  console.log(`\x1b[36m[Logger] Banco SQLite pronto → ${DB_PATH}\x1b[0m`);
}

// Persiste o estado em memória no arquivo .db
function salvarNoDisco() {
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.error('[Logger] Erro ao salvar banco:', err.message);
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const CAMPOS_SENSIVEIS = ['senha', 'password', 'token', 'secret', 'authorization', 'cvv'];

function sanitizar(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const limpo = { ...obj };
  for (const campo of CAMPOS_SENSIVEIS) {
    if (campo in limpo) limpo[campo] = '***';
  }
  return limpo;
}

function resolverNivel(status) {
  if (status >= 500) return 'SERVER_ERROR';
  if (status >= 400) return 'CLIENT_ERROR';
  return 'SUCCESS';
}

function inserirLog(entrada) {
  if (!pronto || !db) return;

  try {
    db.run(
      `INSERT INTO tblLogs
        (dataHora, nivel, metodo, rota, rotaBase, queryParams, body,
         ip, userAgent, statusCode, duracaoMs, resumoResposta, mensagemErro)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        entrada.dataHora,
        entrada.nivel,
        entrada.metodo,
        entrada.rota,
        entrada.rotaBase,
        entrada.queryParams  ? JSON.stringify(entrada.queryParams)  : null,
        entrada.body         ? JSON.stringify(entrada.body)         : null,
        entrada.ip,
        entrada.userAgent,
        entrada.statusCode,
        entrada.duracaoMs,
        entrada.resumoResposta ? JSON.stringify(entrada.resumoResposta) : null,
        entrada.mensagemErro,
      ]
    );
    salvarNoDisco(); // persiste cada INSERT imediatamente no arquivo .db
  } catch (err) {
    console.error('[Logger] Erro ao inserir log:', err.message);
  }
}

// ─── Middleware ───────────────────────────────────────────────────────────────
function loggerMiddleware(req, res, next) {
  const inicio        = Date.now();
  const bodyCapturado = sanitizar(req.body);

  // Intercepta res.json para capturar resposta
  const jsonOriginal = res.json.bind(res);
  let respostaCapturada = null;
  res.json = function (dados) {
    respostaCapturada = dados;
    return jsonOriginal(dados);
  };

  res.on('finish', () => {
    const status = res.statusCode;
    const nivel  = resolverNivel(status);

    const msgErro = respostaCapturada
      ? (respostaCapturada.erro || respostaCapturada.error?.code || null)
      : null;

    let resumo = null;
    if (respostaCapturada?.data !== undefined) {
      const d = respostaCapturada.data;
      resumo = Array.isArray(d) ? { tipo: 'array', qtd: d.length } : { tipo: 'objeto', id: d?.id ?? null };
    }

    inserirLog({
      dataHora:       new Date().toISOString(),
      nivel,
      metodo:         req.method,
      rota:           req.originalUrl,
      rotaBase:       req.path,
      queryParams:    Object.keys(req.query).length ? req.query : null,
      body:           Object.keys(bodyCapturado || {}).length ? bodyCapturado : null,
      ip:             req.ip || req.headers['x-forwarded-for'] || 'desconhecido',
      userAgent:      req.headers['user-agent'] || null,
      statusCode:     status,
      duracaoMs:      Date.now() - inicio,
      resumoResposta: resumo,
      mensagemErro:   nivel !== 'SUCCESS' ? msgErro : null,
    });

    // Console colorido
    const cor = nivel === 'SUCCESS' ? '\x1b[32m' : nivel === 'CLIENT_ERROR' ? '\x1b[33m' : '\x1b[31m';
    console.log(`${cor}[${nivel}]\x1b[0m ${req.method} ${req.path} → ${status} (${Date.now() - inicio}ms)`);
  });

  next();
}

// ─── Consultas SQL reais à tblLogs ────────────────────────────────────────────

function consultarLogs({ nivel, rota, limite = 100 } = {}) {
  if (!pronto || !db) return [];

  let sql    = 'SELECT * FROM tblLogs WHERE 1=1';
  const params = [];

  if (nivel) { sql += ' AND nivel = ?';          params.push(nivel.toUpperCase()); }
  if (rota)  { sql += ' AND rotaBase LIKE ?';     params.push(`%${rota}%`); }

  sql += ' ORDER BY id DESC LIMIT ?';
  params.push(parseInt(limite));

  const resultado = db.exec(sql, params);
  if (!resultado.length) return [];

  const { columns, values } = resultado[0];
  return values.map(row => {
    const obj = {};
    columns.forEach((col, i) => {
      // desserializa campos JSON
      if (['queryParams', 'body', 'resumoResposta'].includes(col) && row[i]) {
        try { obj[col] = JSON.parse(row[i]); } catch { obj[col] = row[i]; }
      } else {
        obj[col] = row[i];
      }
    });
    return obj;
  });
}

function consultarMetricas() {
  if (!pronto || !db) return { totalRequisicoes: 0 };

  // Total de requisições
  const [[total]] = db.exec('SELECT COUNT(*) FROM tblLogs')[0]?.values || [[0]];

  // Distribuição por nível
  const porNivelRes = db.exec(
    "SELECT nivel, COUNT(*) as qtd FROM tblLogs GROUP BY nivel"
  );
  const porNivel = {};
  if (porNivelRes.length) {
    porNivelRes[0].values.forEach(([n, q]) => { porNivel[n] = q; });
  }

  // Métricas por rota (via SQL agregado — isso é o que um banco de verdade permite)
  const porRotaRes = db.exec(`
    SELECT
      metodo || ' ' || rotaBase          AS rota,
      COUNT(*)                           AS chamadas,
      SUM(CASE WHEN nivel != 'SUCCESS' THEN 1 ELSE 0 END) AS erros,
      ROUND(AVG(duracaoMs))              AS mediaDuracaoMs,
      MIN(duracaoMs)                     AS minMs,
      MAX(duracaoMs)                     AS maxMs
    FROM tblLogs
    GROUP BY metodo, rotaBase
    ORDER BY chamadas DESC
  `);

  const porRota = {};
  if (porRotaRes.length) {
    porRotaRes[0].values.forEach(([rota, chamadas, erros, media, min, max]) => {
      porRota[rota] = {
        chamadas,
        erros,
        taxaErro:      `${chamadas > 0 ? ((erros / chamadas) * 100).toFixed(1) : 0}%`,
        mediaDuracaoMs: media,
        minMs:          min,
        maxMs:          max,
      };
    });
  }

  // Log mais recente
  const recenteRes = db.exec('SELECT dataHora FROM tblLogs ORDER BY id DESC LIMIT 1');
  const logMaisRecente = recenteRes[0]?.values[0]?.[0] || null;

  return {
    totalRequisicoes: total,
    distribuicaoPorNivel: porNivel,
    porRota,
    logMaisRecente,
  };
}

// Inicia o banco ao carregar o módulo
iniciarBanco().catch(err => console.error('[Logger] Falha na inicialização:', err));

module.exports = { loggerMiddleware, consultarLogs, consultarMetricas };
