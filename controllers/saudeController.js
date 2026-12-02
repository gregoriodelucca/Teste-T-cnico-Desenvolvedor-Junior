const Animal = require('../models/Animal');
const RegistroSaude = require('../models/RegistroSaude');
const { t } = require('../i18n');

const TIPOS = ['vacina', 'consulta', 'peso'];
const DIAS_AVISO_VACINA = 30;
const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;
const DIA_MS = 86400000;

// Faixas de referência de peso por porte (conferência do cadastro, não é avaliação veterinária)
const LIMITE_PEQUENO_KG = 10;
const LIMITE_MEDIO_KG = 25;

// ---------- Datas ----------

// Data de hoje no fuso de São Paulo, no formato AAAA-MM-DD
function hojeSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

// Converte AAAA-MM-DD em milissegundos (UTC), para contar dias sem problemas de fuso
const emMs = (data) => {
  const [a, m, d] = data.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};

// Dias entre duas datas (b - a)
const diasEntre = (a, b) => Math.round((emMs(b) - emMs(a)) / DIA_MS);

function dataValida(texto) {
  if (!REGEX_DATA.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// Situação de uma vacina: vencida, perto de vencer ou em dia
function situacaoVacina(validade, hoje) {
  const dias = diasEntre(hoje, validade);
  let situacao = 'emDia';
  if (dias < 0) situacao = 'vencida';
  else if (dias <= DIAS_AVISO_VACINA) situacao = 'breve';
  return { situacao, dias };
}

// ---------- Resumo ----------

function pesoNaFaixa(porte, peso) {
  if (porte === 'Pequeno') return peso <= LIMITE_PEQUENO_KG;
  if (porte === 'Médio') return peso > LIMITE_PEQUENO_KG && peso <= LIMITE_MEDIO_KG;
  return peso > LIMITE_MEDIO_KG;
}

// Pontos do gráfico de peso (SVG 600 x 160)
function montarGrafico(pesos) {
  if (pesos.length < 2) return null;
  const largura = 600;
  const altura = 160;
  const margem = 20;
  const valores = pesos.map((p) => p.peso);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const amplitude = max - min || 1;

  const circulos = pesos.map((p, i) => ({
    x: Math.round(margem + (i * (largura - 2 * margem)) / (pesos.length - 1)),
    y: Math.round(altura - margem - ((p.peso - min) / amplitude) * (altura - 2 * margem)),
    valor: p.peso,
    data: p.data,
  }));

  return {
    largura,
    altura,
    pontos: circulos.map((c) => `${c.x},${c.y}`).join(' '),
    circulos,
    min,
    max,
  };
}

// Reúne tudo que as telas de saúde precisam, a partir dos registros do animal
async function montarSaude(animal) {
  const hoje = hojeSaoPaulo();
  const registros = await RegistroSaude.listarPorAnimal(animal.id);

  const vacinas = registros
    .filter((r) => r.tipo === 'vacina')
    .map((v) => ({ ...v, ...situacaoVacina(v.validade, hoje) }));
  const consultas = registros.filter((r) => r.tipo === 'consulta');
  const pesos = registros
    .filter((r) => r.tipo === 'peso')
    .sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);

  // Peso atual: último pesagem registrada; sem registros, usa o peso do cadastro
  const pesoAtual = pesos.length ? pesos[pesos.length - 1].peso : animal.peso;
  const temPeso = pesoAtual !== null && pesoAtual !== undefined;

  const temIdade = animal.idade !== null && animal.idade !== undefined;
  const proxima = vacinas
    .filter((v) => v.dias >= 0)
    .sort((a, b) => a.validade.localeCompare(b.validade))[0] || null;

  return {
    hoje,
    vacinas,
    consultas,
    pesos,
    grafico: montarGrafico(pesos),
    pesoAtual: temPeso ? pesoAtual : null,
    pesoStatus: !temPeso ? 'semPeso' : pesoNaFaixa(animal.porte, pesoAtual) ? 'dentro' : 'fora',
    faseVida: !temIdade ? 'desconhecida' : animal.idade === 0 ? 'filhote' : 'adulto',
    proxima,
    resumo: {
      total: vacinas.length,
      emDia: vacinas.filter((v) => v.situacao === 'emDia').length,
      breve: vacinas.filter((v) => v.situacao === 'breve').length,
      vencidas: vacinas.filter((v) => v.situacao === 'vencida').length,
    },
    limitePequeno: LIMITE_PEQUENO_KG,
    limiteMedio: LIMITE_MEDIO_KG,
  };
}

// ---------- Validação do formulário ----------

function validarRegistro(body, idioma) {
  const m = (chave) => t(chave, idioma);
  const erros = {};

  const tipo = String(body.tipo || '').trim();
  if (!TIPOS.includes(tipo)) erros.tipo = m('saude.erroTipo');

  const data = String(body.data || '').trim();
  if (!dataValida(data)) erros.data = m('saude.erroData');

  const descricao = String(body.descricao || '').trim();
  if (descricao.length < 2 || descricao.length > 120) erros.descricao = m('saude.erroDescricao');

  let validade = null;
  let peso = null;
  if (tipo === 'vacina') {
    validade = String(body.validade || '').trim();
    if (!dataValida(validade) || (dataValida(data) && validade < data)) {
      erros.validade = m('saude.erroValidade');
    }
  }
  if (tipo === 'peso') {
    const numero = Number(String(body.peso || '').trim().replace(',', '.'));
    if (!(numero > 0 && numero <= 200)) erros.peso = m('saude.erroPeso');
    else peso = numero;
  }

  const dados = { tipo, data, descricao, validade, peso };
  const valores = { tipo, data, descricao, validade: validade || '', peso: String(body.peso || '').trim() };
  return { erros, dados, valores };
}

// ---------- Handlers ----------

async function buscarAnimal(id) {
  if (!/^\d+$/.test(String(id))) return undefined;
  return Animal.findById(id);
}

function naoEncontrado(res) {
  return res.status(404).render('not-found', { title: t('titulo.animalNaoEncontrado', res.locals.idioma) });
}

async function renderPagina(res, animal, extras = {}) {
  const saude = await montarSaude(animal);
  res.status(extras.status || 200).render('animais/saude', {
    activePage: 'animais',
    title: t('saude.paginaTitulo', res.locals.idioma, { nome: animal.nome }),
    animal,
    saude,
    msg: extras.msg,
    erros: extras.erros || {},
    valores: extras.valores || { tipo: 'vacina', data: saude.hoje, descricao: '', validade: '', peso: '' },
    temErros: Object.keys(extras.erros || {}).length > 0,
    erroGeral: extras.erroGeral,
  });
}

// GET /animais/:id/saude — histórico e situação de saúde
async function mostrar(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);
  return renderPagina(res, animal, { msg: req.query.msg });
}

// POST /animais/:id/saude — registra vacina, consulta ou peso
async function criar(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  const { erros, dados, valores } = validarRegistro(req.body, res.locals.idioma);
  if (Object.keys(erros).length) {
    return renderPagina(res, animal, { status: 400, erros, valores, erroGeral: t('saude.erroGeral', res.locals.idioma) });
  }

  await RegistroSaude.criar({ animal_id: animal.id, ...dados });
  res.redirect(`/animais/${animal.id}/saude?msg=${encodeURIComponent(t('saude.salvo', res.locals.idioma))}`);
}

// POST /animais/:id/saude/:registroId/excluir — somente administradores (rota protegida)
async function excluir(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  await RegistroSaude.remover(req.params.registroId, animal.id);
  res.redirect(`/animais/${animal.id}/saude?msg=${encodeURIComponent(t('saude.removido', res.locals.idioma))}`);
}

// GET /animais/:id/resumo — trecho usado no painel lateral da lista
async function resumo(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return res.status(404).send('');

  const saude = await montarSaude(animal);
  res.render('partials/resumo-saude', { layout: false, animal, saude });
}

module.exports = { mostrar, criar, excluir, resumo, validarRegistro, situacaoVacina, diasEntre, dataValida };
