// Testes finais de ponta a ponta: sobe o servidor com um banco temporário
// (separado do banco real), testa cada funcionalidade pelo HTTP e confere
// os dados diretamente no SQLite.
const assert = require('assert');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

const ROOT = path.join(__dirname, '..');
const DB = path.join(__dirname, 'e2e-pethouse.db');
const PORT = Number(process.env.E2E_PORT) || 3100;
const BASE = `http://localhost:${PORT}`;
const ENV = { ...process.env, DB_FILE: DB, PORT: String(PORT), SESSION_SECRET: 'segredo-de-teste-e2e' };

const ADMIN = { login: 'admin', senha: 'senha-forte-123' };
const FUNCIONARIO = { login: 'funcionario', senha: 'senha-func-123' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- servidor ----------
let servidor = null;

function iniciarServidor() {
  const p = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: ENV, stdio: 'ignore' });
  servidor = p;
  return esperarServidor();
}

async function esperarServidor() {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(BASE + '/login');
      return;
    } catch {
      await sleep(100);
    }
  }
  throw new Error('o servidor não subiu a tempo');
}

function pararServidor() {
  return new Promise((resolve) => {
    if (!servidor) return resolve();
    servidor.on('exit', () => resolve());
    servidor.kill();
    servidor = null;
  });
}

// ---------- HTTP ----------
// Sessão atual do teste (cookie do admin após o login). Pode ser trocada por requisição.
let sessao = null;

// Busca o token CSRF da página (meta csrf-token) e devolve o cookie de sessão válido
async function obterCsrf(cookie) {
  const r = await fetch(BASE + (cookie ? '/' : '/login'), { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' });
  const novoCookie = (r.headers.get('set-cookie') || '').match(/pethouse\.sid=[^;]+/);
  const html = await r.text();
  const m = html.match(/name="csrf-token" content="([^"]+)"/);
  return { token: m ? m[1] : '', cookie: novoCookie ? novoCookie[0] : cookie };
}

async function http(method, url, { form, htmx, cookie = sessao, semCsrf = false } = {}) {
  const headers = {};
  // Formulários POST levam o token CSRF da sessão, como no navegador
  if (method === 'POST' && !semCsrf && !(form && '_csrf' in form)) {
    const sessaoAtual = await obterCsrf(cookie);
    form = { ...(form || {}), _csrf: sessaoAtual.token };
    cookie = sessaoAtual.cookie;
  }
  if (htmx) headers['HX-Request'] = 'true';
  if (cookie) headers['Cookie'] = cookie;
  let body;
  if (form) {
    body = new URLSearchParams(form).toString();
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  }
  const r = await fetch(BASE + url, { method, headers, body, redirect: 'manual' });
  const setCookie = r.headers.get('set-cookie') || '';
  return {
    status: r.status,
    location: r.headers.get('location') || '',
    hxRedirect: r.headers.get('hx-redirect') || '',
    setCookie,
    html: await r.text(),
  };
}

// Faz login e devolve o cookie de sessão ("pethouse.sid=...")
async function entrar({ login, senha }) {
  const r = await http('POST', '/login', { form: { login, senha }, cookie: null });
  assert.strictEqual(r.status, 302, 'login deveria redirecionar');
  const m = r.setCookie.match(/pethouse\.sid=[^;]+/);
  assert.ok(m, 'o servidor não enviou o cookie de sessão');
  return m[0];
}

// ---------- banco (leitura direta) ----------
function consultar(sql, params = []) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB, sqlite3.OPEN_READONLY, (err) => {
      if (err) return reject(err);
      db.all(sql, params, (e, rows) => {
        db.close();
        e ? reject(e) : resolve(rows);
      });
    });
  });
}

const contarAnimais = async () => (await consultar('SELECT COUNT(*) AS t FROM animais'))[0].t;
const idPorNome = async (nome) => {
  const r = await consultar('SELECT id FROM animais WHERE nome = ?', [nome]);
  return r.length ? r[0].id : null;
};

// Dados válidos de um animal de teste
const NOVO = {
  nome: 'Pluto', tutor: 'Carla Mendes', raca: 'Beagle', idade: '3',
  porte: 'Médio', telefone: '(21) 98888-7777', especie: 'Cão', peso: '9,5',
};

// ---------- runner ----------
const testes = [];
const teste = (nome, fn) => testes.push({ nome, fn });

// ---------- login e permissões ----------
teste('sem login, a página inicial redireciona para /login', async () => {
  const r = await http('GET', '/', { cookie: null });
  assert.strictEqual(r.status, 302);
  assert.strictEqual(r.location, '/login');
});

teste('sem login, requisição HTMX recebe HX-Redirect (não devolve a tabela)', async () => {
  const r = await http('GET', '/?q=Rex', { htmx: true, cookie: null });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.hxRedirect, '/login');
  assert.doesNotMatch(r.html, /Mostrando/);
});

teste('sem login, cadastro e exclusão também ficam protegidos', async () => {
  const antes = await contarAnimais();
  const novo = await http('POST', '/animais', { form: NOVO, cookie: null });
  assert.strictEqual(novo.status, 302);
  assert.strictEqual(novo.location, '/login');
  assert.strictEqual(await contarAnimais(), antes);
});

teste('POST sem token CSRF é recusado com 403', async () => {
  const r = await http('POST', '/login', { form: { login: ADMIN.login, senha: ADMIN.senha }, cookie: null, semCsrf: true });
  assert.strictEqual(r.status, 403, 'sem o token CSRF o login deveria ser recusado');
});

teste('login com senha errada é recusado com mensagem genérica', async () => {
  const r = await http('POST', '/login', { form: { login: ADMIN.login, senha: 'errada-123' }, cookie: null });
  assert.strictEqual(r.status, 401);
  assert.match(r.html, /Usuário ou senha incorretos/);
  assert.doesNotMatch(r.html, /pethouse\.sid=/);
});

teste('login do administrador cria sessão e leva à página inicial', async () => {
  sessao = await entrar(ADMIN);
  const r = await http('GET', '/');
  assert.strictEqual(r.status, 200);
  assert.match(r.html, /Olá, Administrador/);
  assert.match(r.html, /Lista de Animais/);
});

teste('administrador vê o botão Excluir na visualização do animal', async () => {
  const id = await idPorNome('Thor');
  const r = await http('GET', `/animais/${id}`);
  assert.match(r.html, new RegExp(`/animais/${id}/excluir"`));
});

teste('administrador vê Excluir no menu de ações da lista de animais', async () => {
  const r = await http('GET', '/');
  assert.match(r.html, /class="pet-action pet-action-menu"/);
  assert.match(r.html, /href="\/animais\/\d+\/excluir"[^>]*><span class="pet-acao-icone delete">/);
});

teste('resumo de saúde do animal vem no painel e responde 404 para id inexistente', async () => {
  const id = await idPorNome('Thor');
  const r = await http('GET', `/animais/${id}/resumo`);
  assert.equal(r.status, 200);
  assert.match(r.html, /pet-saude-titulo/);
  assert.match(r.html, /Referência: Pequeno até 10 kg/);
  const n = await http('GET', '/animais/999999/resumo');
  assert.equal(n.status, 404);
});

teste('assistente flutuante aparece nas telas logadas', async () => {
  const r = await http('GET', '/');
  assert.match(r.html, /id="assistenteAbrir"/);
  assert.match(r.html, /js\/assistente\.js/);
});

teste('histórico de saúde mostra a página e responde 404 para animal inexistente', async () => {
  const id = await idPorNome('Thor');
  const r = await http('GET', `/animais/${id}/saude`);
  assert.equal(r.status, 200);
  assert.match(r.html, /Histórico de peso/);
  const n = await http('GET', '/animais/999999/saude');
  assert.equal(n.status, 404);
});

teste('registra vacina vencida e mostra a situação na página de saúde', async () => {
  const id = await idPorNome('Bolt');
  const r = await http('POST', `/animais/${id}/saude`, {
    form: { tipo: 'vacina', data: '2020-01-10', descricao: 'Antirrábica teste', validade: '2020-06-10' },
  });
  assert.equal(r.status, 302);
  const pagina = await http('GET', `/animais/${id}/saude`);
  assert.match(pagina.html, /Antirrábica teste/);
  assert.match(pagina.html, /badge text-bg-danger/);
});

teste('registro de saúde rejeita validade anterior à aplicação e não grava', async () => {
  const id = await idPorNome('Bolt');
  const r = await http('POST', `/animais/${id}/saude`, {
    form: { tipo: 'vacina', data: '2026-05-10', descricao: 'Vacina inválida', validade: '2026-01-01' },
  });
  assert.equal(r.status, 400);
  assert.match(r.html, /validade, igual ou posterior/);
  const pagina = await http('GET', `/animais/${id}/saude`);
  assert.doesNotMatch(pagina.html, /Vacina inválida/);
});

teste('registro de peso aceita vírgula e aparece no histórico', async () => {
  const id = await idPorNome('Bolt');
  const r = await http('POST', `/animais/${id}/saude`, {
    form: { tipo: 'peso', data: '2026-03-01', descricao: 'Pesagem teste', peso: '12,4' },
  });
  assert.equal(r.status, 302);
  const pagina = await http('GET', `/animais/${id}/saude`);
  assert.match(pagina.html, /12\.4 kg/);
});

teste('funcionário não consegue excluir registro de saúde', async () => {
  const cookieFunc = await entrar(FUNCIONARIO);
  const id = await idPorNome('Bolt');
  const r = await http('POST', `/animais/${id}/saude/1/excluir`, { cookie: cookieFunc });
  assert.equal(r.status, 403);
});

teste('planos mostram os três valores mensais', async () => {
  const r = await http('GET', '/planos');
  assert.equal(r.status, 200);
  assert.match(r.html, /R\$\s?39,00/);
  assert.match(r.html, /R\$\s?120,00/);
  assert.match(r.html, /R\$\s?300,00/);
});

teste('pagamento simulado gera link e QR code e pode ser marcado como pago', async () => {
  const inexistente = await http('POST', '/planos/nao-existe/pagamento');
  assert.equal(inexistente.status, 404);

  const criado = await http('POST', '/planos/basico/pagamento');
  assert.equal(criado.status, 302);
  const url = criado.location.replace(/^https?:\/\/[^/]+/, '');
  assert.match(url, /^\/pagamento\/[0-9a-f]{24}$/);

  const pagina = await http('GET', url);
  assert.equal(pagina.status, 200);
  assert.match(pagina.html, /data:image\/png;base64/);
  assert.match(pagina.html, /Aguardando pagamento/);
  assert.match(pagina.html, /R\$\s?39,00/);

  const simulado = await http('POST', `${url}/simular`);
  assert.equal(simulado.status, 302);
  const depois = await http('GET', url);
  assert.match(depois.html, /Pago \(simulado\)/);

  const naoExiste = await http('GET', '/pagamento/000000000000000000000000');
  assert.equal(naoExiste.status, 404);
});

teste('pagamento escolhe forma (pix, cartão, débito, boleto) e gera boleto em PDF', async () => {
  const criado = await http('POST', '/planos/profissional/pagamento');
  const url = criado.location.replace(/^https?:\/\/[^/]+/, '');

  const cartao = await http('POST', `${url}/metodo`, { form: { metodo: 'cartao', parcelas: '6' } });
  assert.equal(cartao.status, 302);
  let pagina = await http('GET', url);
  assert.match(pagina.html, /6x de R\$\s?20,00/);

  const debito = await http('POST', `${url}/metodo`, { form: { metodo: 'debito' } });
  assert.equal(debito.status, 302);
  pagina = await http('GET', url);
  assert.match(pagina.html, /Simular débito aprovado/);

  await http('POST', `${url}/metodo`, { form: { metodo: 'boleto' } });
  pagina = await http('GET', url);
  assert.match(pagina.html, /Linha digitável/);
  const linha = pagina.html.match(/id="linhaBoleto"[^>]*value="([^"]+)"/)[1];
  assert.match(linha, /^\d{5}\.\d{5} \d{5}\.\d{6} \d{5}\.\d{6} \d \d{14}$/);

  const pdfResp = await http('GET', `${url}/boleto.pdf`);
  assert.equal(pdfResp.status, 200);
  assert.match(pdfResp.html.slice(0, 8), /%PDF-1\./);

  // Trocar a forma não altera a linha do boleto já gerado
  await http('POST', `${url}/metodo`, { form: { metodo: 'pix' } });
  await http('POST', `${url}/metodo`, { form: { metodo: 'boleto' } });
  pagina = await http('GET', url);
  assert.match(pagina.html, new RegExp(linha.replace(/\./g, '\\.')));

  const naoBoleto = await http('POST', `${url}/metodo`, { form: { metodo: 'pix' } });
  assert.equal(naoBoleto.status, 302);
  const pdfNaoBoleto = await http('GET', `${url}/boleto.pdf`);
  assert.equal(pdfNaoBoleto.status, 302);
});

teste('perfil altera nome e e-mail, troca a senha e recusa senha atual errada', async () => {
  const pagina = await http('GET', '/perfil');
  assert.equal(pagina.status, 200);
  assert.match(pagina.html, /Alterar senha/);

  const salvo = await http('POST', '/perfil', { form: { nome: 'Gregorio Teste', email: 'gregorio.teste@exemplo.com' } });
  assert.equal(salvo.status, 302);
  const depois = await http('GET', '/perfil');
  assert.match(depois.html, /gregorio\.teste@exemplo\.com/);

  const invalido = await http('POST', '/perfil', { form: { nome: 'X', email: 'nao-e-email' } });
  assert.equal(invalido.status, 400);

  const senhaErrada = await http('POST', '/perfil/senha', { form: { senhaAtual: 'errada-000', senhaNova: 'nova-1234', senhaConfirmar: 'nova-1234' } });
  assert.equal(senhaErrada.status, 400);
  assert.match(senhaErrada.html, /senha atual está incorreta/);

  const trocada = await http('POST', '/perfil/senha', { form: { senhaAtual: ADMIN.senha, senhaNova: 'senha-nova-456', senhaConfirmar: 'senha-nova-456' } });
  assert.equal(trocada.status, 302);
  const senhaAntiga = await http('POST', '/login', { form: { login: ADMIN.login, senha: ADMIN.senha }, cookie: null });
  assert.notEqual(senhaAntiga.status, 302, 'a senha antiga não deveria entrar mais');
  const comNova = await entrar({ login: ADMIN.login, senha: 'senha-nova-456' });
  assert.ok(comNova);
  // Volta à senha, nome e e-mail originais para os demais testes
  await http('POST', '/perfil/senha', { form: { senhaAtual: 'senha-nova-456', senhaNova: ADMIN.senha, senhaConfirmar: ADMIN.senha }, cookie: comNova });
  await http('POST', '/perfil', { form: { nome: 'Administrador', email: '' }, cookie: comNova });
});

teste('funcionário entra, edita, mas não vê Excluir e recebe 403 ao excluir', async () => {
  const cookieFunc = await entrar(FUNCIONARIO);
  const id = await idPorNome('Thor');

  const detalhe = await http('GET', `/animais/${id}`, { cookie: cookieFunc });
  assert.strictEqual(detalhe.status, 200);
  assert.doesNotMatch(detalhe.html, new RegExp(`/animais/${id}/excluir"`));

  const lista = await http('GET', '/', { cookie: cookieFunc });
  assert.doesNotMatch(lista.html, /\/excluir"/);

  const edicao = await http('GET', `/animais/${id}/editar`, { cookie: cookieFunc });
  assert.strictEqual(edicao.status, 200);

  const antes = await contarAnimais();
  const tentativa = await http('POST', `/animais/${id}/excluir`, { cookie: cookieFunc });
  assert.strictEqual(tentativa.status, 403);
  assert.strictEqual(await contarAnimais(), antes, 'o funcionário não pode apagar');
});

teste('funcionário ainda pode cadastrar um animal', async () => {
  const cookieFunc = await entrar(FUNCIONARIO);
  const antes = await contarAnimais();
  const r = await http('POST', '/animais', { form: { ...NOVO, nome: 'Funci' }, cookie: cookieFunc });
  assert.strictEqual(r.status, 302);
  assert.strictEqual(await contarAnimais(), antes + 1);
  // Limpeza feita pelo administrador
  await http('POST', `/animais/${await idPorNome('Funci')}/excluir`);
});

// ---------- listagem, pesquisa e CRUD ----------
teste('listagem: página inicial mostra os 13 animais em páginas de 10', async () => {
  const r = await http('GET', '/');
  assert.strictEqual(r.status, 200);
  assert.match(r.html, /Lista de Animais/);
  assert.match(r.html, /Mostrando 1 a 10 de 13 animais/);
});

teste('ordenação: nome decrescente coloca Zeca antes de Amora; crescente faz o contrário', async () => {
  const desc = await http('GET', '/?ordem=nome&dir=desc', { htmx: true });
  assert.match(desc.html, />Zeca</);
  assert.doesNotMatch(desc.html, />Amora</, 'na primeira página de Z a A não deve haver Amora');

  const asc = await http('GET', '/?ordem=nome&dir=asc', { htmx: true });
  assert.match(asc.html, />Amora</);
  assert.doesNotMatch(asc.html, />Zeca</);
});

teste('ordenação: cabeçalho ativo indica o sentido e oferece a inversão', async () => {
  const r = await http('GET', '/?ordem=idade&dir=asc');
  assert.match(r.html, /aria-sort="ascending"/);
  // O HTML escapa "=" como &#x3D;; o navegador lê os dois formatos da mesma forma
  assert.match(r.html, /ordem(=|&#x3D;)idade&amp;dir(=|&#x3D;)desc/);
});

teste('ordenação: valor inválido na URL cai para o padrão (nome, crescente)', async () => {
  const r = await http('GET', '/?ordem=DROP%20TABLE&dir=xyz', { htmx: true });
  assert.strictEqual(r.status, 200);
  assert.match(r.html, />Amora</);
  assert.match(r.html, /Mostrando 1 a 10 de 13/);
});

teste('listagem: paginação mostra a última página', async () => {
  const r = await http('GET', '/?pagina=3');
  assert.match(r.html, /Mostrando 11 a 13 de 13/);
});

teste('listagem: requisição HTMX devolve só a tabela (sem a página inteira)', async () => {
  const r = await http('GET', '/?pagina=2', { htmx: true });
  assert.doesNotMatch(r.html, /<html/);
  assert.match(r.html, /Mostrando 11 a 13 de 13/);
});

teste('pesquisa por nome do animal retorna só o animal buscado', async () => {
  const r = await http('GET', '/?q=Rex&campo=nome', { htmx: true });
  assert.match(r.html, />Rex</);
  assert.doesNotMatch(r.html, />Bidu</);
  assert.match(r.html, /Mostrando 1 a 1 de 1/);
});

teste('pesquisa por nome do tutor retorna todos os animais dele', async () => {
  const r = await http('GET', '/?q=Ana%20Souza&campo=tutor', { htmx: true });
  assert.match(r.html, />Bidu</);
  assert.match(r.html, />Rex</);
  assert.match(r.html, /Mostrando 1 a 2 de 2/);
});

teste('pesquisa por nome do tutor não encontra pelo nome do animal', async () => {
  const r = await http('GET', '/?q=Rex&campo=tutor', { htmx: true });
  assert.match(r.html, /Nenhum animal encontrado/);
});

teste('pesquisa sem resultado mostra mensagem e botão para limpar', async () => {
  const r = await http('GET', '/?q=zzqq&campo=todos', { htmx: true });
  assert.match(r.html, /Nenhum animal encontrado para/);
  assert.match(r.html, /Limpar busca/);
});

teste('cadastro válido grava no SQLite e redireciona com mensagem de sucesso', async () => {
  const antes = await contarAnimais();
  const r = await http('POST', '/animais', { form: NOVO });
  assert.strictEqual(r.status, 302);
  assert.match(decodeURIComponent(r.location), /Animal cadastrado com sucesso/);
  assert.strictEqual(await contarAnimais(), antes + 1);

  const [linha] = await consultar('SELECT * FROM animais WHERE nome = ?', ['Pluto']);
  assert.strictEqual(linha.tutor, 'Carla Mendes');
  assert.strictEqual(linha.porte, 'Médio');
  assert.strictEqual(linha.telefone, '(21) 98888-7777');
  assert.strictEqual(linha.idade, 3);
  assert.strictEqual(linha.peso, 9.5);
});

teste('cadastro inválido mostra erros, não grava nada', async () => {
  const antes = await contarAnimais();
  const r = await http('POST', '/animais', {
    form: { nome: 'R2', tutor: '', especie: 'Dragão', porte: 'Gigante', idade: '-2', telefone: 'abc' },
  });
  assert.strictEqual(r.status, 400);
  assert.match(r.html, /deve conter apenas letras/);
  assert.match(r.html, /Informe o nome do tutor/);
  assert.match(r.html, /A idade não pode ser negativa/);
  assert.match(r.html, /Selecione o porte/);
  assert.strictEqual(await contarAnimais(), antes);
});

teste('visualização mostra todos os dados do animal', async () => {
  const id = await idPorNome('Pluto');
  const r = await http('GET', `/animais/${id}`);
  assert.strictEqual(r.status, 200);
  for (const trecho of ['Pluto', 'Beagle', 'Carla Mendes', '(21) 98888-7777', 'Médio']) {
    assert.ok(r.html.includes(trecho), `falta "${trecho}" na visualização`);
  }
});

teste('visualização de id inexistente ou inválido retorna 404', async () => {
  assert.strictEqual((await http('GET', '/animais/99999')).status, 404);
  assert.strictEqual((await http('GET', '/animais/abc')).status, 404);
});

teste('edição: formulário vem preenchido e a alteração é gravada', async () => {
  const id = await idPorNome('Pluto');
  const form = await http('GET', `/animais/${id}/editar`);
  assert.strictEqual(form.status, 200);
  assert.match(form.html, /value="Pluto"/);

  const r = await http('POST', `/animais/${id}/editar`, {
    form: { ...NOVO, nome: 'Pluto Editado', porte: 'Grande', telefone: '', idade: '4' },
  });
  assert.strictEqual(r.status, 302);
  const [linha] = await consultar('SELECT * FROM animais WHERE id = ?', [id]);
  assert.strictEqual(linha.nome, 'Pluto Editado');
  assert.strictEqual(linha.porte, 'Grande');
  assert.strictEqual(linha.telefone, null);
  assert.strictEqual(linha.idade, 4);
});

teste('edição inválida não altera o registro', async () => {
  const id = await idPorNome('Pluto Editado');
  const r = await http('POST', `/animais/${id}/editar`, { form: { ...NOVO, nome: 'X', idade: '-1' } });
  assert.strictEqual(r.status, 400);
  const [linha] = await consultar('SELECT nome, idade FROM animais WHERE id = ?', [id]);
  assert.strictEqual(linha.nome, 'Pluto Editado');
  assert.strictEqual(linha.idade, 4);
});

teste('exclusão exige confirmação: GET mostra a tela e não apaga', async () => {
  const id = await idPorNome('Pluto Editado');
  const r = await http('GET', `/animais/${id}/excluir`);
  assert.strictEqual(r.status, 200);
  assert.match(r.html, /Sim, excluir/);
  assert.ok(await idPorNome('Pluto Editado'), 'o registro não deve ser apagado pelo GET');
});

teste('exclusão confirmada remove o registro do SQLite', async () => {
  const antes = await contarAnimais();
  const id = await idPorNome('Pluto Editado');
  const r = await http('POST', `/animais/${id}/excluir`);
  assert.strictEqual(r.status, 302);
  assert.strictEqual(await contarAnimais(), antes - 1);
  assert.strictEqual((await http('GET', `/animais/${id}`)).status, 404);
});

teste('todos os campos obrigatórios e inválidos são bloqueados', async () => {
  const casos = {
    'nome de 1 letra': { nome: 'A' },
    'nome com números': { nome: 'Rex1' },
    'tutor de 2 letras': { tutor: 'Al' },
    'telefone com DDD inválido': { telefone: '(05) 91234-5678' },
    'telefone curto': { telefone: '1234' },
    'porte vazio': { porte: '' },
    'espécie inválida': { especie: 'Dragão' },
    'peso zero': { peso: '0' },
    'idade acima de 100': { idade: '101' },
    'idade fracionada': { idade: '2,5' },
  };
  const antes = await contarAnimais();
  for (const [nome, alteracao] of Object.entries(casos)) {
    const r = await http('POST', '/animais', { form: { ...NOVO, ...alteracao } });
    assert.strictEqual(r.status, 400, `"${nome}" deveria ser bloqueado`);
  }
  assert.strictEqual(await contarAnimais(), antes, 'nenhum caso inválido pode gravar');
});

teste('resumo mostra total, tutores e espécies', async () => {
  const r = await http('GET', '/');
  assert.match(r.html, /Animais cadastrados/);
  assert.match(r.html, /<div class="pet-stat-value">13<\/div>/);
  assert.match(r.html, /<div class="pet-stat-value">9<\/div>/); // 9 tutores distintos na seed
});

teste('celular: a lista usa cartões e a tabela fica só em telas médias ou maiores', async () => {
  const r = await http('GET', '/');
  assert.match(r.html, /class="pet-mcard"/);
  assert.match(r.html, /class="table-responsive d-none d-md-block"/);
});

teste('bibliotecas são servidas localmente (sem CDN)', async () => {
  const r = await http('GET', '/');
  assert.doesNotMatch(r.html, /cdn\.jsdelivr|unpkg\.com|fonts\.googleapis/);
  for (const url of [
    '/vendor/bootstrap/css/bootstrap.min.css',
    '/vendor/bootstrap-icons/font/bootstrap-icons.min.css',
    '/vendor/htmx/htmx.min.js',
    '/vendor/bootstrap/js/bootstrap.bundle.min.js',
    '/vendor/inter/inter-latin-400-normal.woff2',
  ]) {
    const res = await fetch(BASE + url);
    assert.strictEqual(res.status, 200, `${url} não foi servido`);
  }
});

teste('mensagem de sucesso fecha sozinha (data-autodismiss)', async () => {
  const r = await http('GET', `/?msg=${encodeURIComponent('Teste de aviso')}`);
  assert.match(r.html, /data-autodismiss="5000"/);
  assert.match(r.html, /Teste de aviso/);
});

teste('página Sobre existe e marca "Sobre" como ativo no menu', async () => {
  const r = await http('GET', '/sobre');
  assert.strictEqual(r.status, 200);
  assert.match(r.html, /Nossos valores/);
  assert.match(r.html, /class="pet-nav-link active" href="\/sobre"/);
});

teste('telas de animal marcam "Animais" como ativo no menu', async () => {
  const id = await idPorNome('Thor');
  for (const url of [`/animais/${id}`, `/animais/${id}/editar`, `/animais/${id}/excluir`]) {
    const r = await http('GET', url);
    assert.match(r.html, /class="pet-nav-link active" href="\/#lista"/, `${url} sem menu ativo`);
  }
});

teste('cadastro marca "Cadastrar Animal" como ativo no menu', async () => {
  const r = await http('GET', '/animais/novo');
  assert.match(r.html, /class="pet-nav-link active" href="\/animais\/novo"/);
});

teste('rota inexistente retorna página 404', async () => {
  const r = await http('GET', '/nao-existe');
  assert.strictEqual(r.status, 404);
  assert.match(r.html, /Página não encontrada|Ops!/);
});

teste('dados persistem no SQLite após reiniciar o servidor', async () => {
  const r = await http('POST', '/animais', { form: { ...NOVO, nome: 'Persiste' } });
  assert.strictEqual(r.status, 302);

  await pararServidor();
  await iniciarServidor();

  // A sessão fica na memória do servidor: após reiniciar, é preciso entrar de novo
  sessao = await entrar(ADMIN);

  const id = await idPorNome('Persiste');
  assert.ok(id, 'o registro sumiu após reiniciar');
  const pagina = await http('GET', `/animais/${id}`);
  assert.match(pagina.html, /Persiste/);
  assert.match(pagina.html, /Carla Mendes/);
});

teste('limpeza: remove o registro de persistência e volta a 13 animais', async () => {
  const id = await idPorNome('Persiste');
  await http('POST', `/animais/${id}/excluir`);
  assert.strictEqual(await contarAnimais(), 13);
});

teste('logout encerra a sessão e bloqueia novas páginas', async () => {
  const saida = await http('POST', '/logout');
  assert.strictEqual(saida.status, 302);
  assert.strictEqual(saida.location, '/login');

  const depois = await http('GET', '/', { cookie: sessao });
  assert.strictEqual(depois.status, 302);
  assert.strictEqual(depois.location, '/login');
});

(async () => {
  // Banco temporário, sempre recriado do zero, com um administrador e um funcionário
  if (fs.existsSync(DB)) fs.rmSync(DB);
  const cli = [path.join(ROOT, 'database', 'cli.js')];
  execFileSync(process.execPath, [...cli, 'reset'], { cwd: ROOT, env: ENV, stdio: 'ignore' });
  execFileSync(process.execPath, [...cli, 'criar-usuario', ADMIN.login, ADMIN.senha, 'Administrador', 'admin'],
    { cwd: ROOT, env: ENV, stdio: 'ignore' });
  execFileSync(process.execPath, [...cli, 'criar-usuario', FUNCIONARIO.login, FUNCIONARIO.senha, 'Funcionária', 'funcionario'],
    { cwd: ROOT, env: ENV, stdio: 'ignore' });

  console.log('Testes finais de ponta a ponta (PetHouse)');
  let falhas = 0;
  try {
    await iniciarServidor();
    for (const t of testes) {
      try {
        await t.fn();
        console.log(`  OK     ${t.nome}`);
      } catch (err) {
        falhas++;
        console.log(`  FALHA  ${t.nome}\n         ${err.message}`);
      }
    }
  } finally {
    await pararServidor();
    if (fs.existsSync(DB)) fs.rmSync(DB);
  }

  console.log(`\n${testes.length - falhas}/${testes.length} testes passaram.`);
  process.exit(falhas ? 1 : 0);
})();
