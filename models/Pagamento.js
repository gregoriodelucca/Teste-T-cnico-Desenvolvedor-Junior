const { get, run } = require('../database');

// Cobranças simuladas dos planos (sem cobrança real)
const Pagamento = {
  async criar({ token, plano, valor }) {
    const { lastID } = await run(
      'INSERT INTO pagamentos_simulados (token, plano, valor) VALUES (?, ?, ?)',
      [token, plano, valor]
    );
    return lastID;
  },

  findByToken(token) {
    return get('SELECT * FROM pagamentos_simulados WHERE token = ?', [token]);
  },

  definirMetodo(token, { metodo, parcelas, vencimento, linha }) {
    return run(
      'UPDATE pagamentos_simulados SET metodo = ?, parcelas = ?, vencimento = ?, linha_digitavel = ? WHERE token = ?',
      [metodo, parcelas, vencimento, linha, token]
    );
  },

  marcarPago(token) {
    return run("UPDATE pagamentos_simulados SET status = 'pago' WHERE token = ?", [token]);
  },
};

module.exports = Pagamento;
