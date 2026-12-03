// Comandos de banco de dados e usuários:
//   node database/cli.js migrate                          -> aplica migrations pendentes
//   node database/cli.js seed                             -> insere os dados fictícios (se a tabela estiver vazia)
//   node database/cli.js reset                            -> apaga o banco e refaz migrations + seed
//   node database/cli.js backup                           -> cria uma cópia do banco na pasta de backups
//   node database/cli.js criar-usuario <usuario> <senha> <nome> [admin|funcionario] [email]
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { DB_FILE, BACKUP_DIR, BACKUPS_MANTIDOS } = require('./config');

const COMANDOS = ['migrate', 'seed', 'reset', 'backup', 'criar-usuario'];
const PAPEIS = ['admin', 'funcionario'];
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_LOGIN = /^[a-z0-9._-]{3,30}$/;

async function criarUsuario([login, senha, nome, papel = 'admin', email]) {
  if (!login || !senha || !nome) {
    throw new Error('Uso: criar-usuario <usuario> <senha> <nome> [admin|funcionario] [email]');
  }
  const loginNormalizado = login.trim().toLowerCase();
  if (!REGEX_LOGIN.test(loginNormalizado)) {
    throw new Error('Usuário inválido: use de 3 a 30 letras, números, ponto, hífen ou sublinhado.');
  }
  if (senha.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
  if (!PAPEIS.includes(papel)) throw new Error('Papel inválido: use admin ou funcionario.');
  if (email && !REGEX_EMAIL.test(email)) throw new Error('E-mail inválido.');

  const Usuario = require('../models/Usuario');
  if (await Usuario.findByLogin(loginNormalizado)) throw new Error('Já existe um usuário com esse nome.');
  if (email && (await Usuario.findByLogin(email))) throw new Error('Já existe um usuário com esse e-mail.');

  const senhaHash = await bcrypt.hash(senha, 10);
  await Usuario.create({ nome, login: loginNormalizado, email, senhaHash, papel });
  console.log(`Usuário criado: ${loginNormalizado} (${papel}).`);
}

async function main() {
  const comando = process.argv[2];
  if (!COMANDOS.includes(comando)) {
    console.log(`Uso: node database/cli.js <${COMANDOS.join('|')}>`);
    process.exit(1);
  }

  // O reset apaga o arquivo antes de abrir a conexão
  if (comando === 'reset' && fs.existsSync(DB_FILE)) {
    fs.rmSync(DB_FILE);
    console.log('Banco anterior removido.');
  }

  const { db, migrate, seed, backup } = require('./index');

  const novas = await migrate();
  console.log(novas.length ? `Migrations aplicadas: ${novas.join(', ')}` : 'Nenhuma migration pendente.');

  try {
    if (comando === 'seed' || comando === 'reset') {
      const inseridos = await seed();
      console.log(inseridos ? 'Dados fictícios inseridos.' : 'A tabela já possui animais: seed ignorado.');
    }

    if (comando === 'backup') {
      const arquivo = await backup(BACKUP_DIR, BACKUPS_MANTIDOS);
      console.log(`Backup criado: ${arquivo}`);
    }

    if (comando === 'criar-usuario') {
      await criarUsuario(process.argv.slice(3));
    }
  } finally {
    await new Promise((resolve) => db.close(resolve));
  }
}

main().catch((err) => {
  console.error('Erro:', err.message);
  process.exit(1);
});
