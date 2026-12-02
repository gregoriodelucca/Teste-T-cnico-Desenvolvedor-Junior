const { get, run } = require('../database');

const Usuario = {
  // Aceita o nome de usuário (login) ou o e-mail, sem diferenciar maiúsculas
  findByLogin(identificador) {
    const valor = String(identificador).trim().toLowerCase();
    return get('SELECT * FROM usuarios WHERE login = ? OR email = ?', [valor, valor]);
  },

  findById(id) {
    return get('SELECT id, nome, login, email, papel FROM usuarios WHERE id = ?', [id]);
  },

  // Logins e e-mails são guardados em minúsculas e sem espaços
  async create({ nome, login, email = null, senhaHash, papel }) {
    const { lastID } = await run(
      'INSERT INTO usuarios (nome, login, email, senha_hash, papel) VALUES (?, ?, ?, ?, ?)',
      [
        nome,
        String(login).trim().toLowerCase(),
        email ? String(email).trim().toLowerCase() : null,
        senhaHash,
        papel,
      ]
    );
    return lastID;
  },
};

module.exports = Usuario;
