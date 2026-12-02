const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.get('/login', authController.mostrarLogin);
router.post('/login', authController.entrar);
router.post('/logout', authController.sair);

module.exports = router;
