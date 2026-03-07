const express = require('express');
const router = express.Router();
const { getTournaments } = require('../controllers/tournamentController');

router.get('/', getTournaments);

module.exports = router;
