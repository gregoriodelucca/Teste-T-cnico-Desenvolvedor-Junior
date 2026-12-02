const path = require('path');

// Caminhos podem ser trocados por variáveis de ambiente (usadas nos testes e no Docker)
module.exports = {
  // Na Vercel só /tmp é gravável (e não persiste entre inicializações)
  DB_FILE: process.env.DB_FILE || (process.env.VERCEL ? '/tmp/pethouse.db' : path.join(__dirname, 'pethouse.db')),
  BACKUP_DIR: process.env.BACKUP_DIR || (process.env.VERCEL ? '/tmp/backups' : path.join(__dirname, '..', 'backups')),
  MIGRATIONS_DIR: path.join(__dirname, 'migrations'),
  SEEDS_DIR: path.join(__dirname, 'seeds'),
  BACKUPS_MANTIDOS: 14,
};
