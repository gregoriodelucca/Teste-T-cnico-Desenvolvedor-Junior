const { all, get, run } = require('../database');

// Valores na mesma ordem das colunas do INSERT/UPDATE
function valores(d) {
  return [d.nome, d.tutor, d.raca, d.idade, d.porte, d.telefone, d.especie, d.peso];
}

// Colunas pesquisadas para cada opção de busca
const CAMPOS_BUSCA = {
  todos: ['nome', 'tutor'],
  nome: ['nome'],
  tutor: ['tutor'],
};

// Colunas que o usuário pode usar para ordenar a lista
const COLUNAS_ORDENAVEIS = { nome: 'nome', tutor: 'tutor', idade: 'idade' };

// Monta o WHERE da busca (LIKE com %termo%) para o campo escolhido
function filtroBusca(q = '', campo = 'todos') {
  const termo = `%${String(q).trim()}%`;
  const colunas = CAMPOS_BUSCA[campo] || CAMPOS_BUSCA.todos;
  return {
    where: `WHERE ${colunas.map((c) => `${c} LIKE ?`).join(' OR ')}`,
    params: colunas.map(() => termo),
  };
}

const Animal = {
  // Lista animais, com busca opcional por nome, espécie ou tutor
  findAll(q = '') {
    const termo = `%${q.trim()}%`;
    return all(
      `SELECT * FROM animais
       WHERE nome LIKE ? OR especie LIKE ? OR tutor LIKE ?
       ORDER BY nome`,
      [termo, termo, termo]
    );
  },

  // Quantidade de animais que batem com a busca ('todos', 'nome' ou 'tutor')
  async count(q = '', campo = 'todos') {
    const f = filtroBusca(q, campo);
    const { total } = await get(`SELECT COUNT(*) AS total FROM animais ${f.where}`, f.params);
    return total;
  },

  // Uma página de animais da busca, ordenada pela coluna e sentido escolhidos
  findPage(q = '', pagina = 1, porPagina = 5, campo = 'todos', ordem = 'nome', dir = 'asc') {
    const f = filtroBusca(q, campo);
    // Só colunas da lista são aceitas (o valor vem da URL e vai para o SQL)
    const coluna = COLUNAS_ORDENAVEIS[ordem] || 'nome';
    const sentido = dir === 'desc' ? 'DESC' : 'ASC';
    return all(
      `SELECT * FROM animais ${f.where}
       ORDER BY ${coluna} ${sentido}, id ASC
       LIMIT ? OFFSET ?`,
      [...f.params, porPagina, (pagina - 1) * porPagina]
    );
  },

  findRecent(limite = 5) {
    return all('SELECT * FROM animais ORDER BY criado_em DESC, id DESC LIMIT ?', [limite]);
  },

  findById(id) {
    return get('SELECT * FROM animais WHERE id = ?', [id]);
  },

  async create(dados) {
    const { lastID } = await run(
      `INSERT INTO animais (nome, tutor, raca, idade, porte, telefone, especie, peso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      valores(dados)
    );
    return lastID;
  },

  update(id, dados) {
    return run(
      `UPDATE animais
       SET nome = ?, tutor = ?, raca = ?, idade = ?, porte = ?, telefone = ?, especie = ?, peso = ?
       WHERE id = ?`,
      [...valores(dados), id]
    );
  },

  remove(id) {
    return run('DELETE FROM animais WHERE id = ?', [id]);
  },

  // Totais para os cards do dashboard
  stats() {
    return get(`
      SELECT COUNT(*) AS total,
             COUNT(DISTINCT tutor) AS tutores,
             ROUND(AVG(idade), 1) AS idade_media
      FROM animais`);
  },

  // Quantidade de animais por espécie
  countBySpecies() {
    return all(`
      SELECT especie, COUNT(*) AS total
      FROM animais
      GROUP BY especie
      ORDER BY total DESC, especie`);
  },
};

module.exports = Animal;
