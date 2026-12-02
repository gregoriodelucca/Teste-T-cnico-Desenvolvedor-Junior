// Testes do banco: migrations, seed, inserção, consulta, atualização e exclusão.
// Usa um arquivo de banco separado, que é apagado ao final.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');

process.env.DB_FILE = path.join(__dirname, 'test-pethouse.db');
const { DB_FILE } = require('./config');

// Apaga restos de execuções anteriores antes de abrir a conexão
if (fs.existsSync(DB_FILE)) fs.rmSync(DB_FILE);

const dbm = require('./index');
const Animal = require('../models/Animal');

const testes = [];
const teste = (nome, fn) => testes.push({ nome, fn });
let idCriado;

teste('migration cria a tabela com os campos exigidos', async () => {
  const novas = await dbm.migrate();
  assert.deepStrictEqual(novas, ['001_create_animais.sql', '002_create_usuarios.sql', '003_login_por_usuario.sql', '004_registros_saude.sql', '005_pagamentos_simulados.sql', '006_forma_pagamento.sql']);
  const colunas = (await dbm.all('PRAGMA table_info(animais)')).map((c) => c.name);
  for (const campo of ['id', 'nome', 'tutor', 'raca', 'idade', 'porte', 'telefone']) {
    assert.ok(colunas.includes(campo), `coluna ausente: ${campo}`);
  }
});

teste('migrations já aplicadas não são executadas de novo', async () => {
  assert.deepStrictEqual(await dbm.migrate(), []);
});

teste('seed insere os animais fictícios (apenas uma vez)', async () => {
  assert.strictEqual(await dbm.seed(), true);
  assert.strictEqual(await dbm.seed(), false);
  const { total } = await dbm.get('SELECT COUNT(*) AS total FROM animais');
  assert.strictEqual(total, 13);
});

teste('identificador (id) é único em todos os registros', async () => {
  const { unicos, total } = await dbm.get(
    'SELECT COUNT(DISTINCT id) AS unicos, COUNT(*) AS total FROM animais'
  );
  assert.strictEqual(unicos, total);
});

teste('seed tem diversidade de raças, idades e portes', async () => {
  const { racas } = await dbm.get('SELECT COUNT(DISTINCT raca) AS racas FROM animais');
  const portes = (await dbm.all('SELECT DISTINCT porte FROM animais')).map((p) => p.porte).sort();
  const { min, max } = await dbm.get('SELECT MIN(idade) AS min, MAX(idade) AS max FROM animais');
  assert.ok(racas >= 8, `esperado >= 8 raças, obtido ${racas}`);
  assert.deepStrictEqual(portes, ['Grande', 'Médio', 'Pequeno']);
  assert.ok(max - min >= 5, `faixa de idades pequena: ${min}..${max}`);
});

teste('consulta: lista todos e filtra por nome ou tutor', async () => {
  assert.strictEqual((await Animal.findAll()).length, 13);
  const porNome = await Animal.findAll('Thor');
  assert.ok(porNome.some((a) => a.nome === 'Thor'));
  const porTutor = await Animal.findAll('Ana Souza');
  assert.deepStrictEqual(porTutor.map((a) => a.nome).sort(), ['Bidu', 'Rex']);
});

teste('busca por nome do animal não retorna tutores', async () => {
  const porNome = await Animal.findPage('Rex', 1, 5, 'nome');
  assert.deepStrictEqual(porNome.map((a) => a.nome), ['Rex']);
  assert.strictEqual(await Animal.count('Rex', 'tutor'), 0);
});

teste('busca por nome do tutor retorna todos os animais dele', async () => {
  const tutor = await Animal.findPage('Ana Souza', 1, 5, 'tutor');
  assert.deepStrictEqual(tutor.map((a) => a.nome).sort(), ['Bidu', 'Rex']);
  assert.strictEqual(await Animal.count('Ana Souza', 'tutor'), 2);
  assert.strictEqual(await Animal.count('Ana Souza', 'nome'), 0);
});

teste('busca sem resultado retorna lista vazia e contagem zero', async () => {
  assert.deepStrictEqual(await Animal.findPage('ZZZ inexistente', 1, 5, 'todos'), []);
  assert.strictEqual(await Animal.count('ZZZ inexistente'), 0);
});

teste('paginação da busca divide os resultados', async () => {
  assert.strictEqual(await Animal.count(''), 13);
  const pagina1 = await Animal.findPage('', 1, 5);
  const pagina3 = await Animal.findPage('', 3, 5);
  assert.strictEqual(pagina1.length, 5);
  assert.strictEqual(pagina3.length, 3);
});

teste('backup gera uma cópia legível e remove os mais antigos', async () => {
  const pasta = path.join(__dirname, 'test-backups');
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(pasta);
  // Três arquivos antigos falsos: com manter=2, só os dois mais recentes devem sobrar
  for (const d of ['01', '02', '03']) {
    fs.writeFileSync(path.join(pasta, `pethouse-2000-01-${d}T00-00-00-000Z.db`), '');
  }

  const arquivo = await dbm.backup(pasta, 2);
  const restantes = fs.readdirSync(pasta).sort();
  assert.strictEqual(restantes.length, 2, `esperado 2 backups, obtido ${restantes.length}`);
  assert.ok(restantes.includes(path.basename(arquivo)), 'o backup novo deve permanecer');

  const copia = new sqlite3.Database(arquivo, sqlite3.OPEN_READONLY);
  const { total } = await new Promise((resolve, reject) =>
    copia.get('SELECT COUNT(*) AS total FROM animais', (e, row) => (e ? reject(e) : resolve(row)))
  );
  await new Promise((resolve) => copia.close(resolve));
  assert.strictEqual(total, 13, 'a cópia deve ter os mesmos animais');
  fs.rmSync(pasta, { recursive: true, force: true });
});

teste('usuário: senha guardada como hash e busca de e-mail sem diferenciar maiúsculas', async () => {
  const bcrypt = require('bcryptjs');
  const Usuario = require('../models/Usuario');
  const senhaHash = await bcrypt.hash('segredo-123', 4);
  await Usuario.create({ nome: 'Teste Login', login: 'Gregorio.Teste', email: 'login@pethouse.test', senhaHash, papel: 'funcionario' });

  const u = await Usuario.findByLogin('GREGORIO.teste');
  assert.ok(u, 'usuário não encontrado pelo nome de usuário');
  assert.ok(await Usuario.findByLogin('LOGIN@pethouse.test'), 'usuário não encontrado pelo e-mail');
  assert.strictEqual(u.papel, 'funcionario');
  assert.notStrictEqual(u.senha_hash, 'segredo-123', 'a senha não pode ser gravada em texto puro');
  assert.ok(await bcrypt.compare('segredo-123', u.senha_hash));
});

teste('usuário: o banco rejeita papel inválido', async () => {
  const Usuario = require('../models/Usuario');
  await assert.rejects(
    Usuario.create({ nome: 'X', login: 'papel', senhaHash: 'x', papel: 'chefe' })
  );
});

teste('inserção de um novo registro', async () => {
  idCriado = await Animal.create({
    nome: 'Teste Pet', tutor: 'Tutor Teste', raca: 'SRD', idade: 3,
    porte: 'Médio', telefone: '(11) 90000-0000', especie: 'Cão', peso: 10,
  });
  assert.ok(Number.isInteger(idCriado));
  const a = await Animal.findById(idCriado);
  assert.strictEqual(a.nome, 'Teste Pet');
  assert.strictEqual(a.porte, 'Médio');
  assert.strictEqual(a.telefone, '(11) 90000-0000');
  assert.strictEqual(a.idade, 3);
});

teste('atualização de um registro', async () => {
  await Animal.update(idCriado, {
    nome: 'Teste Pet', tutor: 'Tutor Teste', raca: 'SRD', idade: 4,
    porte: 'Grande', telefone: null, especie: 'Cão', peso: 12,
  });
  const a = await Animal.findById(idCriado);
  assert.strictEqual(a.idade, 4);
  assert.strictEqual(a.porte, 'Grande');
  assert.strictEqual(a.telefone, null);
});

teste('o banco rejeita porte inválido (restrição CHECK)', async () => {
  await assert.rejects(
    Animal.create({ nome: 'X', tutor: 'Y', raca: 'Z', idade: 1, porte: 'Gigante',
      telefone: null, especie: 'Cão', peso: 1 })
  );
});

teste('exclusão de um registro', async () => {
  await Animal.remove(idCriado);
  assert.strictEqual(await Animal.findById(idCriado), undefined);
});

(async () => {
  console.log('Testes do banco de dados PetHouse');
  let falhas = 0;
  for (const t of testes) {
    try {
      await t.fn();
      console.log(`  OK     ${t.nome}`);
    } catch (err) {
      falhas++;
      console.log(`  FALHA  ${t.nome}\n         ${err.message}`);
    }
  }

  await new Promise((resolve) => dbm.db.close(resolve));
  fs.rmSync(DB_FILE, { force: true });

  console.log(`\n${testes.length - falhas}/${testes.length} testes passaram.`);
  process.exit(falhas ? 1 : 0);
})();
