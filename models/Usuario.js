const { get, run } = require('../database');

const Usuario = {
  // Aceita o nome de usuário (login) ou o e-mail, sem diferenciar maiúsculas
  findByLogin(identificador) {
    const valor = String(identificador).trim().toLowerCase();
    return get('SELECT * FROM usuarios WHERE login = ? OR email = ?', [valor, valor]);
  },

  // Traz também o hash da senha (usado só para conferir a senha atual)
  findByIdComSenha(id) {
    return get('SELECT * FROM usuarios WHERE id = ?', [id]);
  },

  // Verdadeiro se o e-mail já pertence a outro usuário
  async emailEmUsoPorOutro(email, id) {
    return Boolean(await get('SELECT id FROM usuarios WHERE email = ? AND id != ?', [email, id]));
  },

  atualizarPerfil(id, { nome, email }) {
    return run('UPDATE usuarios SET nome = ?, email = ? WHERE id = ?', [nome, email, id]);
  },

  atualizarSenha(id, senhaHash) {
    return run('UPDATE usuarios SET senha_hash = ? WHERE id = ?', [senhaHash, id]);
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
