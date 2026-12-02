const express = require('express');
const perfilController = require('../controllers/perfilController');

const router = express.Router();

// Perfil do usuário logado (o app já exige login antes destas rotas)
router.get('/perfil', perfilController.mostrar);
router.post('/perfil', perfilController.salvarDados);
router.post('/perfil/senha', perfilController.alterarSenha);

module.exports = router;
