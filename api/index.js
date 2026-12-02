// Ponto de entrada da função serverless da Vercel: espera o banco estar pronto e entrega a requisição ao Express
const { app, pronto } = require('../server');

module.exports = async (req, res) => {
  await pronto;
  return app(req, res);
};
