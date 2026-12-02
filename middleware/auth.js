const { t } = require('../i18n');

// Exige usuário logado. Requisições do HTMX recebem HX-Redirect para o login.
function exigirLogin(req, res, next) {
  if (req.session && req.session.usuario) return next();

  if (req.get('HX-Request')) {
    res.set('HX-Redirect', '/login');
    return res.status(401).end();
  }
  res.redirect('/login');
}

// Exige papel de administrador (ex.: excluir animais)
function exigirAdmin(req, res, next) {
  if (req.session && req.session.usuario && req.session.usuario.papel === 'admin') return next();

  res.status(403).render('erro', {
    title: t('titulo.acessoNegado', res.locals.idioma),
    mensagem: t('erro.somenteAdmin', res.locals.idioma),
  });
}

// Disponibiliza o usuário logado e o papel para todas as views
function disponibilizarUsuario(req, res, next) {
  const usuario = req.session && req.session.usuario;
  res.locals.usuario = usuario || null;
  res.locals.isAdmin = Boolean(usuario && usuario.papel === 'admin');
  next();
}

module.exports = { exigirLogin, exigirAdmin, disponibilizarUsuario };
