const fs = require('fs');
const path = require('path');

// Idiomas disponíveis: código -> nome exibido no seletor
const IDIOMAS = {
  pt: 'Português',
  en: 'English (US)',
  es: 'Español',
};

// Código de idioma usado no atributo lang do HTML
const TAG_HTML = { pt: 'pt-BR', en: 'en-US', es: 'es' };

const dicionarios = Object.fromEntries(
  Object.keys(IDIOMAS).map((codigo) => [
    codigo,
    JSON.parse(fs.readFileSync(path.join(__dirname, 'locales', `${codigo}.json`), 'utf8')),
  ])
);

// Aceita só idiomas conhecidos; qualquer outro valor cai no português
function idiomaValido(valor) {
  return Object.prototype.hasOwnProperty.call(IDIOMAS, valor) ? valor : 'pt';
}

// Devolve o texto da chave no idioma pedido. Se faltar, usa o português.
// Em {nome} são substituídos pelos valores de "params".
function t(chave, idioma = 'pt', params = {}) {
  const dicionario = dicionarios[idiomaValido(idioma)];
  const texto = dicionario[chave] ?? dicionarios.pt[chave] ?? chave;
  return texto.replace(/\{(\w+)\}/g, (_, nome) => (params[nome] ?? ''));
}

module.exports = { t, IDIOMAS, TAG_HTML, idiomaValido };
