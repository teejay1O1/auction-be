const Tournament = require('../models/Tournament');

// @desc    Get all tournaments
// @route   GET /api/tournaments
// @access  Public
const getTournaments = async (req, res) => {
    try {
        const tournaments = await Tournament.find({});
        res.json(tournaments);
    } catch (error) {
        console.error('Get tournaments error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    getTournaments,
};
