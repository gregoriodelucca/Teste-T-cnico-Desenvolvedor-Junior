const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { t } = require('../i18n');

const router = express.Router();

// Limita tentativas de senha: 10 falhas a cada 15 minutos por IP. Logins bem-sucedidos não contam.
const limitarTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).render('login', {
      layout: 'auth',
      title: t('titulo.login', res.locals.idioma),
      erro: t('login.muitasTentativas', res.locals.idioma),
      login: String(req.body.login || '').trim().toLowerCase(),
    });
  },
});

router.get('/login', authController.mostrarLogin);
router.post('/login', limitarTentativas, authController.entrar);
router.post('/logout', authController.sair);

module.exports = router;
