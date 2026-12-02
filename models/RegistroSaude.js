const { all, get, run } = require('../database');

// Registros de saúde (vacinas, consultas e pesos) de cada animal
const RegistroSaude = {
  listarPorAnimal(animalId) {
    return all('SELECT * FROM registros_saude WHERE animal_id = ? ORDER BY data DESC, id DESC', [animalId]);
  },

  async criar({ animal_id, tipo, data, descricao, validade = null, peso = null }) {
    const { lastID } = await run(
      `INSERT INTO registros_saude (animal_id, tipo, data, descricao, validade, peso)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [animal_id, tipo, data, descricao, validade, peso]
    );
    return lastID;
  },

  // Só remove se o registro pertencer ao animal informado
  remover(id, animalId) {
    return run('DELETE FROM registros_saude WHERE id = ? AND animal_id = ?', [id, animalId]);
  },
};

module.exports = RegistroSaude;
