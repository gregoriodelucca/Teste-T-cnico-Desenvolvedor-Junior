const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const { t } = require('../i18n');

// GET /login — formulário de entrada
function mostrarLogin(req, res) {
  if (req.session.usuario) return res.redirect('/');
  res.render('login', { layout: 'auth', title: t('titulo.login', res.locals.idioma) });
}

// POST /login — valida usuário (ou e-mail) e senha, depois cria a sessão
async function entrar(req, res) {
  const login = String(req.body.login || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');

  const usuario = login ? await Usuario.findByLogin(login) : null;
  const senhaOk = usuario ? await bcrypt.compare(senha, usuario.senha_hash) : false;

  if (!senhaOk) {
    // Mesma mensagem para usuário inexistente e senha errada, para não revelar contas
    return res.status(401).render('login', {
      layout: 'auth',
      title: t('titulo.login', res.locals.idioma),
      erro: t('login.erro', res.locals.idioma),
      login,
    });
  }

  // Gera um novo identificador de sessão ao entrar (evita fixação de sessão)
  await new Promise((resolve, reject) =>
    req.session.regenerate((err) => (err ? reject(err) : resolve()))
  );
  req.session.usuario = { id: usuario.id, nome: usuario.nome, papel: usuario.papel };
  res.redirect('/');
}

// POST /logout — encerra a sessão
function sair(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.redirect('/login');
  });
}

module.exports = { mostrarLogin, entrar, sair };
