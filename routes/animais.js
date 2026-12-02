const express = require('express');
const animalController = require('../controllers/animalController');
const saudeController = require('../controllers/saudeController');
const { exigirAdmin } = require('../middleware/auth');

const router = express.Router();

// A lista de animais agora fica na página inicial
router.get('/', (req, res) => res.redirect('/'));

// Cadastro (/novo deve vir antes de /:id)
router.get('/novo', animalController.novo);
router.post('/', animalController.store);

// Visualização
router.get('/:id', animalController.show);

// Resumo de saúde usado no painel lateral da lista
router.get('/:id/resumo', saudeController.resumo);

// Histórico de saúde: vacinas, consultas e peso
router.get('/:id/saude', saudeController.mostrar);
router.post('/:id/saude', saudeController.criar);
router.post('/:id/saude/:registroId/excluir', exigirAdmin, saudeController.excluir);

// Edição
router.get('/:id/editar', animalController.editar);
router.post('/:id/editar', animalController.atualizar);

// Exclusão: somente administradores (confirmação via GET, remoção via POST)
router.get('/:id/excluir', exigirAdmin, animalController.confirmarExclusao);
router.post('/:id/excluir', exigirAdmin, animalController.excluir);

module.exports = router;
