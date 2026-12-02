const express = require('express');
const planosController = require('../controllers/planosController');

const router = express.Router();

// Planos e pagamento simulado (somente com login; o app já exige login nas rotas abaixo)
router.get('/planos', planosController.listar);
router.post('/planos/:id/pagamento', planosController.criarPagamento);
router.get('/pagamento/:token', planosController.mostrarPagamento);
router.post('/pagamento/:token/metodo', planosController.escolherMetodo);
router.post('/pagamento/:token/simular', planosController.simularPagamento);
router.get('/pagamento/:token/boleto.pdf', planosController.boletoPdf);

module.exports = router;
