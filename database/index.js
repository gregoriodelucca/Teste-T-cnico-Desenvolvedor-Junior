const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const { DB_FILE, MIGRATIONS_DIR, SEEDS_DIR } = require('./config');

const db = new sqlite3.Database(DB_FILE);

// Executa uma instrução que altera dados (INSERT, UPDATE, DELETE)
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

// Retorna todas as linhas de uma consulta
function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

// Retorna a primeira linha de uma consulta
function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

// Executa um script SQL com várias instruções
function exec(sql) {
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => (err ? reject(err) : resolve()));
  });
}

// Executa um script dentro de uma transação: ou aplica tudo, ou nada
async function executarEmTransacao(sql) {
  await exec('BEGIN;');
  try {
    await exec(sql);
    await exec('COMMIT;');
  } catch (err) {
    await exec('ROLLBACK;');
    throw err;
  }
}

// Lista os arquivos .sql de uma pasta, em ordem (001_, 002_, ...)
function listarArquivos(pasta) {
  return fs.readdirSync(pasta).filter((f) => f.endsWith('.sql')).sort();
}

// Aplica as migrations que ainda não foram executadas.
// Cada arquivo roda uma única vez: o nome fica registrado na tabela "migrations".
async function migrate() {
  await exec('PRAGMA foreign_keys = ON;');
  await exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      name        TEXT PRIMARY KEY,
      aplicada_em DATETIME DEFAULT CURRENT_TIMESTAMP
    );`);

  const aplicadas = (await all('SELECT name FROM migrations')).map((r) => r.name);
  const novas = [];

  for (const arquivo of listarArquivos(MIGRATIONS_DIR)) {
    if (aplicadas.includes(arquivo)) continue;

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, arquivo), 'utf8');
    try {
      await executarEmTransacao(sql);
      await run('INSERT INTO migrations (name) VALUES (?)', [arquivo]);
    } catch (err) {
      throw new Error(`Falha na migration ${arquivo}: ${err.message}`);
    }
    novas.push(arquivo);
  }

  return novas;
}

// Insere os dados fictícios, somente se a tabela de animais estiver vazia
async function seed() {
  const { total } = await get('SELECT COUNT(*) AS total FROM animais');
  if (total > 0) return false;

  for (const arquivo of listarArquivos(SEEDS_DIR)) {
    const sql = fs.readFileSync(path.join(SEEDS_DIR, arquivo), 'utf8');
    await executarEmTransacao(sql);
  }
  return true;
}

// Usado pelo servidor ao iniciar: só garante que o banco está atualizado
async function init() {
  await migrate();
}

// Cria uma cópia consistente do banco (VACUUM INTO) com data e hora no nome.
// Mantém apenas os backups mais recentes e remove os mais antigos.
async function backup(pasta, manter = 14) {
  fs.mkdirSync(pasta, { recursive: true });
  const carimbo = new Date().toISOString().replace(/[:.]/g, '-');
  const arquivo = path.join(pasta, `pethouse-${carimbo}.db`);
  await run('VACUUM INTO ?', [arquivo]);

  const existentes = fs.readdirSync(pasta)
    .filter((f) => /^pethouse-.*\.db$/.test(f))
    .sort();
  for (const antigo of existentes.slice(0, Math.max(0, existentes.length - manter))) {
    fs.rmSync(path.join(pasta, antigo));
  }

  return arquivo;
}

module.exports = { db, run, all, get, exec, migrate, seed, init, backup };
