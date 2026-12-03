const crypto = require('crypto');
const { t } = require('../i18n');

const METODOS_SEGUROS = ['GET', 'HEAD', 'OPTIONS'];

// Protege os formulários contra CSRF: cada sessão tem um token secreto, que precisa voltar em
// todo POST (campo _csrf ou cabeçalho X-CSRF-Token). Sites de terceiros não conseguem lê-lo.
function protegerCsrf(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;

  if (METODOS_SEGUROS.includes(req.method)) return next();

  const enviado = String((req.body && req.body._csrf) || req.get('X-CSRF-Token') || '');
  const esperado = req.session.csrfToken;
  const bytesEnviados = Buffer.from(enviado);
  const bytesEsperados = Buffer.from(esperado);
  const confere = bytesEnviados.length === bytesEsperados.length
    && crypto.timingSafeEqual(bytesEnviados, bytesEsperados);

  if (confere) return next();

  res.status(403).render('erro', {
    title: t('titulo.erroInterno', res.locals.idioma),
    mensagem: t('erro.csrf', res.locals.idioma),
  });
}

module.exports = { protegerCsrf };
