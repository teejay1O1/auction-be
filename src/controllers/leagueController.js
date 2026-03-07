const League = require('../models/League');
const Tournament = require('../models/Tournament');
const generateCode = require('../utils/generateCode');
const redisClient = require('../config/redis');

// @desc    Create new league
// @route   POST /api/leagues
// @access  Private
const createLeague = async (req, res) => {
    try {
        const { tournamentId, auctionDateTime } = req.body;

        if (!tournamentId || !auctionDateTime) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        const tournament = await Tournament.findById(tournamentId);
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }

        let joinCode;
        let codeExists = true;
        while (codeExists) {
            joinCode = generateCode();
            const existing = await League.findOne({ joinCode });
            if (!existing) {
                codeExists = false;
            }
        }

        const league = await League.create({
            tournamentId,
            auctionDateTime,
            createdBy: req.user._id,
            joinCode,
            status: 'pending',
            participants: [{
                userId: req.user._id,
                teamName: `${req.user.name}'s Team`,
                budget: 1000,
                roster: [],
                isActive: false
            }]
        });

        res.status(201).json(league);
    } catch (error) {
        console.error('Create league error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Join league using code
// @route   POST /api/leagues/join
// @access  Private
const joinLeague = async (req, res) => {
    try {
        const { joinCode } = req.body;

        if (!joinCode) {
            return res.status(400).json({ message: 'Join code is required' });
        }

        const league = await League.findOne({ joinCode });

        if (!league) {
            return res.status(404).json({ message: 'League not found' });
        }

        if (league.status !== 'pending') {
            return res.status(400).json({ message: 'Cannot join active or completed league' });
        }

        // Check if user already in league
        const existingParticipant = league.participants.find(p => p.userId.toString() === req.user._id.toString());

        if (existingParticipant) {
            return res.status(400).json({ message: 'You have already joined this league' });
        }

        league.participants.push({
            userId: req.user._id,
            teamName: `${req.user.name}'s Team`,
            budget: 1000,
            roster: [],
            isActive: false
        });

        await league.save();

        res.status(200).json(league);
    } catch (error) {
        console.error('Join league error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get league details
// @route   GET /api/leagues/:leagueId
// @access  Private
const getLeague = async (req, res) => {
    try {
        const league = await League.findById(req.params.leagueId)
            .populate('tournamentId')
            .populate('participants.userId', 'name email avatar');

        if (!league) {
            return res.status(404).json({ message: 'League not found' });
        }

        res.status(200).json(league);
    } catch (error) {
        console.error('Get league error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Owner starts auction
// @route   PUT /api/leagues/:leagueId/start
// @access  Private
const startAuction = async (req, res) => {
    try {
        const league = await League.findById(req.params.leagueId).populate('tournamentId');

        if (!league) {
            return res.status(404).json({ message: 'League not found' });
        }

        if (league.createdBy.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only creator can start auction' });
        }

        if (league.status !== 'pending') {
            return res.status(400).json({ message: 'Auction is already active or completed' });
        }

        league.status = 'active';
        await league.save();

        const io = require('../socket').getIo();

        io.to(league._id.toString()).emit('auction_started', { message: 'Auction is starting!', leagueId: league._id });

        res.status(200).json({ message: 'Auction started successfully', league });
    } catch (error) {
        console.error('Start auction error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get current auction state
// @route   GET /api/leagues/:leagueId/auction/state
// @access  Private
const getAuctionState = async (req, res) => {
    try {
        const leagueId = req.params.leagueId;
        const league = await League.findById(leagueId);

        if (!league) {
            return res.status(404).json({ message: 'League not found' });
        }

        const stateStr = await redisClient.get(`auction_state:${leagueId}`);
        if (!stateStr) {
            return res.status(200).json({ message: 'No active auction state', state: null });
        }

        res.status(200).json(JSON.parse(stateStr));
    } catch (error) {
        console.error('Get auction state error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = {
    createLeague,
    joinLeague,
    getLeague,
    startAuction,
    getAuctionState
};
