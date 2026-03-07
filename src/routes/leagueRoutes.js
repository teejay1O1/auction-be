const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
    createLeague,
    joinLeague,
    getLeague,
    startAuction,
    getAuctionState
} = require('../controllers/leagueController');

router.post('/', protect, createLeague);
router.post('/join', protect, joinLeague);
router.get('/:leagueId', protect, getLeague);
router.put('/:leagueId/start', protect, startAuction);
router.get('/:leagueId/auction/state', protect, getAuctionState);

module.exports = router;
