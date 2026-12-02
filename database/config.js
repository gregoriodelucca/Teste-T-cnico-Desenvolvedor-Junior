const path = require('path');

// Caminhos podem ser trocados por variáveis de ambiente (usadas nos testes e no Docker)
module.exports = {
  DB_FILE: process.env.DB_FILE || path.join(__dirname, 'pethouse.db'),
  BACKUP_DIR: process.env.BACKUP_DIR || path.join(__dirname, '..', 'backups'),
  MIGRATIONS_DIR: path.join(__dirname, 'migrations'),
  SEEDS_DIR: path.join(__dirname, 'seeds'),
  BACKUPS_MANTIDOS: 14,
};
