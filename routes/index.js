const express = require('express');
const homeController = require('../controllers/homeController');

const router = express.Router();

router.get('/', homeController.home);

// Página "Sobre a PetHouse"
router.get('/sobre', (req, res) => {
  res.render('sobre', { activePage: 'sobre', title: 'Sobre a PetHouse' });
});

module.exports = router;
