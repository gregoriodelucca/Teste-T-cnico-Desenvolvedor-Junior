const Animal = require('../models/Animal');
const { t } = require('../i18n');

// Valores gravados no banco (sempre em português, independente do idioma da tela)
const ESPECIES = ['Cão', 'Gato', 'Pássaro', 'Roedor', 'Réptil', 'Outro'];
const PORTES = ['Pequeno', 'Médio', 'Grande'];

// Letras (com acentos), espaços, apóstrofo, hífen e ponto
const REGEX_NOME = /^[\p{L}\p{M}' .-]+$/u;
// Telefone: apenas dígitos, espaços, parênteses, hífen e +
const REGEX_TELEFONE = /^[\d\s()+-]+$/;

// Valida os campos do formulário e devolve os dados prontos para o banco.
// As mensagens de erro saem no idioma pedido (português por padrão).
function validar(body, idioma = 'pt') {
  const m = (chave) => t(chave, idioma);

  const valores = {
    nome: (body.nome || '').trim(),
    tutor: (body.tutor || '').trim(),
    raca: (body.raca || '').trim(),
    idade: String(body.idade ?? '').trim(),
    porte: (body.porte || '').trim(),
    telefone: String(body.telefone ?? '').trim(),
    especie: (body.especie || '').trim(),
    peso: String(body.peso ?? '').trim(),
  };

  const erros = {};

  // Nome do animal: obrigatório, 2 a 80 letras
  if (!valores.nome) {
    erros.nome = m('val.nomeObrigatorio');
  } else if (valores.nome.length < 2 || valores.nome.length > 80) {
    erros.nome = m('val.nomeTamanho');
  } else if (!REGEX_NOME.test(valores.nome)) {
    erros.nome = m('val.nomeLetras');
  }

  // Nome do tutor: obrigatório, 3 a 80 caracteres
  if (!valores.tutor) {
    erros.tutor = m('val.tutorObrigatorio');
  } else if (valores.tutor.length < 3 || valores.tutor.length > 80) {
    erros.tutor = m('val.tutorTamanho');
  } else if (!REGEX_NOME.test(valores.tutor)) {
    erros.tutor = m('val.tutorLetras');
  }

  // Raça: opcional, até 60 caracteres
  if (valores.raca.length > 60) {
    erros.raca = m('val.racaTamanho');
  }

  if (!ESPECIES.includes(valores.especie)) erros.especie = m('val.especie');
  if (!PORTES.includes(valores.porte)) erros.porte = m('val.porte');

  // Idade: opcional, inteiro entre 0 e 100 (não aceita negativos)
  let idade = null;
  if (valores.idade !== '') {
    idade = Number(valores.idade);
    if (!Number.isInteger(idade)) {
      erros.idade = m('val.idadeInteira');
    } else if (idade < 0) {
      erros.idade = m('val.idadeNegativa');
    } else if (idade > 100) {
      erros.idade = m('val.idadeMax');
    }
  }

  // Telefone: opcional; quando informado, DDD (11 a 99) + 8 ou 9 dígitos
  let telefone = null;
  if (valores.telefone !== '') {
    const digitos = valores.telefone.replace(/\D/g, '');
    if (!REGEX_TELEFONE.test(valores.telefone)) {
      erros.telefone = m('val.telefoneCaracteres');
    } else if (digitos.length !== 10 && digitos.length !== 11) {
      erros.telefone = m('val.telefoneDigitos');
    } else if (Number(digitos.slice(0, 2)) < 11) {
      erros.telefone = m('val.ddd');
    } else {
      telefone = valores.telefone;
    }
  }

  // Peso: opcional, maior que zero e no máximo 200 kg
  let peso = null;
  if (valores.peso !== '') {
    peso = Number(valores.peso.replace(',', '.'));
    if (!Number.isFinite(peso) || peso <= 0) {
      erros.peso = m('val.pesoZero');
    } else if (peso > 200) {
      erros.peso = m('val.pesoMax');
    }
  }

  const dados = {
    nome: valores.nome,
    tutor: valores.tutor,
    raca: valores.raca || null,
    idade,
    porte: valores.porte,
    telefone,
    especie: valores.especie,
    peso,
  };

  return { erros, dados, valores };
}

const temErros = (erros) => Object.keys(erros).length > 0;

// Busca pelo id; ids que não são números inteiros nunca chegam ao banco
function buscarAnimal(id) {
  if (!/^\d+$/.test(String(id))) return Promise.resolve(undefined);
  return Animal.findById(id);
}

// Renderiza o formulário (cadastro ou edição) com os valores e erros atuais
function renderFormulario(res, { status = 200, titulo, action, animal, erros = {}, activePage = 'cadastro' }) {
  res.status(status).render('animais/form', {
    activePage,
    title: titulo,
    titulo,
    action,
    animal,
    erros,
    especies: ESPECIES.map((nome) => ({ nome, selecionada: nome === animal.especie })),
    portes: PORTES.map((nome) => ({ nome, selecionado: nome === animal.porte })),
  });
}

function naoEncontrado(res) {
  return res.status(404).render('not-found', { title: t('titulo.animalNaoEncontrado', res.locals.idioma) });
}

// Erro devolvido pelo SQLite por violação de regra (ex.: CHECK, NOT NULL)
const ehErroDeRegra = (err) => err && err.code === 'SQLITE_CONSTRAINT';

// GET /animais/novo — formulário de cadastro
function novo(req, res) {
  renderFormulario(res, {
    titulo: t('titulo.novo', res.locals.idioma),
    action: '/animais',
    animal: { especie: '', porte: '' },
  });
}

// POST /animais — salva o cadastro
async function store(req, res) {
  const idioma = res.locals.idioma;
  const { erros, dados, valores } = validar(req.body, idioma);
  if (temErros(erros)) {
    return renderFormulario(res, {
      status: 400,
      titulo: t('titulo.novo', idioma),
      action: '/animais',
      animal: valores,
      erros,
    });
  }

  try {
    await Animal.create(dados);
  } catch (err) {
    if (!ehErroDeRegra(err)) throw err; // outros erros vão para o tratador geral (500)
    return renderFormulario(res, {
      status: 400,
      titulo: t('titulo.novo', idioma),
      action: '/animais',
      animal: valores,
      erros: { geral: t('erro.regra', idioma) },
    });
  }

  res.redirect('/?msg=' + encodeURIComponent(t('msg.cadastrado', idioma)));
}

// GET /animais/:id — visualização de um animal
async function show(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  res.render('animais/detalhe', {
    activePage: 'animais',
    title: animal.nome,
    animal,
  });
}

// GET /animais/:id/editar — formulário de edição
async function editar(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  renderFormulario(res, {
    titulo: t('titulo.editar', res.locals.idioma, { nome: animal.nome }),
    action: `/animais/${animal.id}/editar`,
    animal,
    activePage: 'animais',
  });
}

// POST /animais/:id/editar — salva a edição
async function atualizar(req, res) {
  const idioma = res.locals.idioma;
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  const { erros, dados, valores } = validar(req.body, idioma);
  const titulo = t('titulo.editar', idioma, { nome: animal.nome });
  if (temErros(erros)) {
    return renderFormulario(res, {
      status: 400,
      titulo,
      action: `/animais/${animal.id}/editar`,
      animal: { ...valores, id: animal.id },
      erros,
    });
  }

  try {
    await Animal.update(animal.id, dados);
  } catch (err) {
    if (!ehErroDeRegra(err)) throw err;
    return renderFormulario(res, {
      status: 400,
      titulo,
      action: `/animais/${animal.id}/editar`,
      animal: { ...valores, id: animal.id },
      erros: { geral: t('erro.regra', idioma) },
    });
  }

  res.redirect('/?msg=' + encodeURIComponent(t('msg.atualizado', idioma)));
}

// GET /animais/:id/excluir — página de confirmação antes de apagar
async function confirmarExclusao(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  res.render('animais/excluir', {
    activePage: 'animais',
    title: t('titulo.excluir', res.locals.idioma, { nome: animal.nome }),
    animal,
  });
}

// POST /animais/:id/excluir — remove o animal (após confirmação)
async function excluir(req, res) {
  const animal = await buscarAnimal(req.params.id);
  if (!animal) return naoEncontrado(res);

  await Animal.remove(animal.id);
  res.redirect('/?msg=' + encodeURIComponent(t('msg.excluido', res.locals.idioma, { nome: animal.nome })));
}

module.exports = {
  validar,
  novo, store, show, editar, atualizar, confirmarExclusao, excluir,
};
