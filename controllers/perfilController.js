const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const { t } = require('../i18n');

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TAMANHO_MINIMO_SENHA = 4;

function usuarioAtual(req) {
  return req.session.usuario;
}

// Mostra a página do perfil com os dados atuais e os erros/mensagens, se houver
async function renderPerfil(req, res, { status = 200, erros = {}, msg, valores } = {}) {
  const dados = await Usuario.findById(usuarioAtual(req).id);
  if (!dados) return res.redirect('/login');

  res.status(status).render('perfil', {
    activePage: 'perfil',
    title: t('perfil.titulo', res.locals.idioma),
    usuarioPerfil: dados,
    valores: valores || { nome: dados.nome, email: dados.email || '' },
    erros,
    temErros: Object.keys(erros).length > 0,
    erroGeral: Object.keys(erros).length ? t('perfil.erroGeral', res.locals.idioma) : null,
    msg,
  });
}

// GET /perfil
async function mostrar(req, res) {
  return renderPerfil(req, res, { msg: req.query.msg });
}

// POST /perfil — nome e e-mail
async function salvarDados(req, res) {
  const idioma = res.locals.idioma;
  const m = (chave) => t(chave, idioma);
  const nome = String(req.body.nome || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const erros = {};

  if (nome.length < 2 || nome.length > 80) erros.nome = m('perfil.erroNome');
  if (email && (email.length > 120 || !REGEX_EMAIL.test(email))) erros.email = m('perfil.erroEmail');
  if (!erros.email && email && await Usuario.emailEmUsoPorOutro(email, usuarioAtual(req).id)) {
    erros.email = m('perfil.erroEmailUso');
  }

  if (Object.keys(erros).length) {
    return renderPerfil(req, res, { status: 400, erros, valores: { nome, email } });
  }

  await Usuario.atualizarPerfil(usuarioAtual(req).id, { nome, email: email || null });
  req.session.usuario.nome = nome; // o cabeçalho passa a mostrar o novo nome
  res.redirect(`/perfil?msg=${encodeURIComponent(m('perfil.salvo'))}`);
}

// POST /perfil/senha — troca a senha depois de conferir a atual
async function alterarSenha(req, res) {
  const idioma = res.locals.idioma;
  const m = (chave) => t(chave, idioma);
  const atual = String(req.body.senhaAtual || '');
  const nova = String(req.body.senhaNova || '');
  const confirmar = String(req.body.senhaConfirmar || '');
  const erros = {};

  const usuario = await Usuario.findByIdComSenha(usuarioAtual(req).id);
  if (!usuario || !(await bcrypt.compare(atual, usuario.senha_hash))) {
    erros.senhaAtual = m('perfil.erroSenhaAtual');
  }
  if (nova.length < TAMANHO_MINIMO_SENHA) erros.senhaNova = m('perfil.erroSenhaNova');
  if (nova !== confirmar) erros.senhaConfirmar = m('perfil.erroSenhaConfirmar');

  if (Object.keys(erros).length) {
    return renderPerfil(req, res, { status: 400, erros });
  }

  await Usuario.atualizarSenha(usuario.id, await bcrypt.hash(nova, 10));
  res.redirect(`/perfil?msg=${encodeURIComponent(m('perfil.senhaAlterada'))}`);
}

module.exports = { mostrar, salvarDados, alterarSenha };
