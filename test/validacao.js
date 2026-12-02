// Testes das regras de validação do cadastro de animais.
// Não grava nada: usa um banco em memória.
const assert = require('assert');

process.env.DB_FILE = ':memory:';
const { validar } = require('../controllers/animalController');

const base = {
  nome: 'Rex', tutor: 'Ana Souza', raca: 'Labrador', idade: '4',
  porte: 'Grande', telefone: '(11) 91234-5678', especie: 'Cão', peso: '28,5',
};
const com = (alteracoes) => validar({ ...base, ...alteracoes }).erros;

const testes = [
  ['dados válidos passam sem erros', () => {
    assert.deepStrictEqual(validar(base).erros, {});
  }],
  ['nome do animal é obrigatório', () => {
    assert.ok(com({ nome: '   ' }).nome);
  }],
  ['nome do animal tem no mínimo 2 caracteres', () => {
    assert.ok(com({ nome: 'A' }).nome);
  }],
  ['nome do animal não aceita números ou símbolos', () => {
    assert.ok(com({ nome: 'Rex123' }).nome);
    assert.ok(com({ nome: 'Rex@' }).nome);
  }],
  ['nome do animal aceita acentos, hífen e apóstrofo', () => {
    assert.strictEqual(com({ nome: "São-João d'Ávila" }).nome, undefined);
  }],
  ['nome do tutor é obrigatório e tem no mínimo 3 caracteres', () => {
    assert.ok(com({ tutor: '' }).tutor);
    assert.ok(com({ tutor: 'Al' }).tutor);
  }],
  ['nome do tutor não aceita números', () => {
    assert.ok(com({ tutor: 'Ana 2' }).tutor);
  }],
  ['idade negativa é recusada', () => {
    assert.match(com({ idade: '-1' }).idade, /negativa/);
  }],
  ['idade acima de 100 é recusada', () => {
    assert.ok(com({ idade: '101' }).idade);
  }],
  ['idade fracionada é recusada', () => {
    assert.ok(com({ idade: '2,5' }).idade);
  }],
  ['idade vazia é aceita (campo opcional)', () => {
    assert.strictEqual(com({ idade: '' }).idade, undefined);
  }],
  ['porte fora de Pequeno/Médio/Grande é recusado', () => {
    assert.ok(com({ porte: 'Gigante' }).porte);
    assert.ok(com({ porte: '' }).porte);
  }],
  ['porte Médio é aceito', () => {
    assert.strictEqual(com({ porte: 'Médio' }).porte, undefined);
  }],
  ['telefone com letras é recusado', () => {
    assert.ok(com({ telefone: '(11) abcd-1234' }).telefone);
  }],
  ['telefone com menos de 10 dígitos é recusado', () => {
    assert.ok(com({ telefone: '9123-4567' }).telefone);
  }],
  ['telefone com DDD inválido (00 a 10) é recusado', () => {
    assert.match(com({ telefone: '(05) 91234-5678' }).telefone, /DDD/);
  }],
  ['telefone válido com 10 ou 11 dígitos é aceito', () => {
    assert.strictEqual(com({ telefone: '(11) 9123-4567' }).telefone, undefined);
    assert.strictEqual(com({ telefone: '11912345678' }).telefone, undefined);
  }],
  ['telefone vazio é aceito (campo opcional)', () => {
    assert.strictEqual(com({ telefone: '' }).telefone, undefined);
  }],
  ['peso zero ou negativo é recusado', () => {
    assert.ok(com({ peso: '0' }).peso);
    assert.ok(com({ peso: '-3' }).peso);
  }],
  ['peso acima de 200 kg é recusado', () => {
    assert.ok(com({ peso: '250' }).peso);
  }],
  ['espécie inválida é recusada', () => {
    assert.ok(com({ especie: 'Dragão' }).especie);
  }],
  ['dados convertidos: telefone e peso viram valores corretos', () => {
    const { dados } = validar(base);
    assert.strictEqual(dados.peso, 28.5);
    assert.strictEqual(dados.raca, 'Labrador');
    assert.strictEqual(dados.telefone, '(11) 91234-5678');
  }],
];

let falhas = 0;
console.log('Testes de validação do cadastro');
for (const [nome, fn] of testes) {
  try {
    fn();
    console.log(`  OK     ${nome}`);
  } catch (err) {
    falhas++;
    console.log(`  FALHA  ${nome}\n         ${err.message}`);
  }
}
console.log(`\n${testes.length - falhas}/${testes.length} testes passaram.`);
process.exit(falhas ? 1 : 0);
