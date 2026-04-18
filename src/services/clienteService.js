const { readDB, writeDB } = require('../database');

const CAMPOS_OBRIGATORIOS = ['nome', 'email'];

function criarCliente({ nome, email, telefone }) {
  if (!nome || String(nome).trim() === '') throw { status: 400, message: 'Nome é obrigatório.' };
  if (!email || String(email).trim() === '') throw { status: 400, message: 'E-mail é obrigatório.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw { status: 400, message: 'E-mail inválido.' };

  const db = readDB();
  if (db.clientes.find(c => c.email.toLowerCase() === email.toLowerCase())) {
    throw { status: 409, message: 'Já existe um cliente com este e-mail.' };
  }

  const cliente = {
    id: db.nextId.cliente++,
    nome: String(nome).trim(),
    email: String(email).trim().toLowerCase(),
    telefone: telefone ? String(telefone).trim() : null,
    criadoEm: new Date().toISOString(),
  };

  db.clientes.push(cliente);
  writeDB(db);
  return cliente;
}

function listarClientes() {
  return readDB().clientes;
}

function buscarClientePorId(id) {
  return readDB().clientes.find(c => c.id === parseInt(id)) || null;
}

module.exports = { criarCliente, listarClientes, buscarClientePorId };
