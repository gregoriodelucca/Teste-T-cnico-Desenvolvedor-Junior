const Animal = require('../models/Animal');
const { t } = require('../i18n');

const POR_PAGINA = 10;
const CAMPOS = ['todos', 'nome', 'tutor'];
const CHAVES_OPCAO = { todos: 'opcao.todos', nome: 'opcao.nome', tutor: 'opcao.tutor' };
const ORDENACOES = ['nome', 'tutor', 'idade'];

// Monta um link para a lista. Valores padrão não aparecem na URL, e a página volta para a 1
// quando não é informada.
function montarUrl({ q, campo, ordem, dir, pagina }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (campo !== 'todos') params.set('campo', campo);
  if (ordem !== 'nome') params.set('ordem', ordem);
  if (dir !== 'asc') params.set('dir', dir);
  if (pagina) params.set('pagina', String(pagina));
  const texto = params.toString();
  return texto ? `/?${texto}` : '/';
}

// Links da paginação, preservando busca e ordenação
function montarPaginacao(base, pagina, paginas) {
  const url = (n) => montarUrl({ ...base, pagina: n });

  return {
    temPaginas: paginas > 1,
    anterior: pagina > 1 ? { url: url(pagina - 1) } : null,
    proxima: pagina < paginas ? { url: url(pagina + 1) } : null,
    lista: Array.from({ length: paginas }, (_, i) => ({
      numero: i + 1,
      url: url(i + 1),
      atual: i + 1 === pagina,
    })),
  };
}

// Cabeçalhos ordenáveis: link para a próxima ordenação e ícone da situação atual.
// Clicar na coluna ativa inverte o sentido.
function montarCabecalhos(base) {
  return Object.fromEntries(ORDENACOES.map((coluna) => {
    const ativo = base.ordem === coluna;
    const proximaDir = ativo && base.dir === 'asc' ? 'desc' : 'asc';
    let icone = 'bi-arrow-down-up';
    let aria = 'none';
    if (ativo) {
      icone = base.dir === 'asc' ? 'bi-caret-up-fill' : 'bi-caret-down-fill';
      aria = base.dir === 'asc' ? 'ascending' : 'descending';
    }
    return [coluna, {
      url: montarUrl({ ...base, ordem: coluna, dir: proximaDir }),
      ativo,
      icone,
      aria,
    }];
  }));
}

// GET / — página inicial com a lista de animais, busca, ordenação e paginação.
// Quando a requisição vem do HTMX (digitar, trocar o campo, ordenar ou trocar a página),
// responde só a tabela, sem recarregar a página inteira.
async function home(req, res) {
  const q = String(req.query.q || '').trim();
  const campo = CAMPOS.includes(req.query.campo) ? req.query.campo : 'todos';
  const ordem = ORDENACOES.includes(req.query.ordem) ? req.query.ordem : 'nome';
  const dir = req.query.dir === 'desc' ? 'desc' : 'asc';
  const solicitada = Math.max(parseInt(req.query.pagina, 10) || 1, 1);
  const base = { q, campo, ordem, dir };

  // Resumo geral (não muda com a busca)
  const [stats, especies] = await Promise.all([Animal.stats(), Animal.countBySpecies()]);
  const resumo = {
    total: stats.total,
    tutores: stats.tutores,
    especies: especies.length,
  };

  const total = await Animal.count(q, campo);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(solicitada, paginas);
  const animais = await Animal.findPage(q, pagina, POR_PAGINA, campo, ordem, dir);

  // Saudação conforme a hora do servidor (o contêiner usa o fuso de São Paulo, veja TZ)
  const hora = new Date().getHours();
  const periodo = hora < 12 ? 'saudacaoManha' : hora < 18 ? 'saudacaoTarde' : 'saudacaoNoite';
  const saudacao = t(`inicio.${periodo}`, res.locals.idioma, { nome: res.locals.usuario?.nome || '' });

  const dados = {
    saudacao,
    resumo,
    q,
    campo,
    ordem,
    dir,
    opcoesCampo: CAMPOS.map((valor) => ({
      valor,
      nome: t(CHAVES_OPCAO[valor], res.locals.idioma),
      selecionado: valor === campo,
    })),
    cabecalhos: montarCabecalhos(base),
    animais,
    total,
    inicio: total ? (pagina - 1) * POR_PAGINA + 1 : 0,
    fim: Math.min(pagina * POR_PAGINA, total),
    paginacao: montarPaginacao(base, pagina, paginas),
  };

  if (req.get('HX-Request')) {
    return res.render('partials/tabela-animais', { layout: false, ...dados });
  }

  res.render('dashboard', {
    activePage: 'dashboard',
    title: t('titulo.inicio', res.locals.idioma),
    msg: req.query.msg,
    ...dados,
  });
}

module.exports = { home };
