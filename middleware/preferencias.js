const { IDIOMAS, TAG_HTML, idiomaValido } = require('../i18n');

// Sigla mostrada no botão de idioma
const SIGLAS = { pt: 'PT', en: 'US', es: 'ES' };

// Lê os cookies da requisição (sem depender de biblioteca extra)
function lerCookies(cabecalho = '') {
  return Object.fromEntries(
    cabecalho
      .split(';')
      .map((par) => par.trim().split('='))
      .filter(([nome]) => nome)
      .map(([nome, ...valor]) => [nome, decodeURIComponent(valor.join('='))])
  );
}

// Idioma e tema escolhidos pelo usuário (cookies), disponíveis em todas as views e controllers
function preferencias(req, res, next) {
  const cookies = lerCookies(req.headers.cookie);
  const idioma = idiomaValido(cookies.pethouse_idioma);
  const escuro = cookies.pethouse_tema === 'escuro';

  res.locals.idioma = idioma;
  res.locals.htmlLang = TAG_HTML[idioma];
  res.locals.escuro = escuro;
  res.locals.temaBs = escuro ? 'dark' : 'light';
  res.locals.idiomas = Object.entries(IDIOMAS).map(([valor, nome]) => ({
    valor,
    nome,
    sigla: SIGLAS[valor],
    selecionado: valor === idioma,
  }));
  next();
}

module.exports = { preferencias };
