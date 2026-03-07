const jwt = require('jsonwebtoken');
const User = require('../models/User');
const League = require('../models/League');
const Tournament = require('../models/Tournament');
const { getIo } = require('./index');
const auctionEngine = require('./auctionEngine');
const redisState = require('../utils/redisState');

const socketAuthMiddleware = async (socket, next) => {
    try {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication error'));
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-passwordHash');
        if (!user) {
            return next(new Error('User not found'));
        }
        socket.user = user;
        next();
    } catch (err) {
        next(new Error('Authentication error'));
    }
};

const setupSocketHandlers = (io) => {
    io.use(socketAuthMiddleware);

    io.on('connection', (socket) => {
        // console.log(`User connected: ${socket.user.name} (${socket.id})`);

        socket.on('join_auction', async (data) => {
            try {
                const { leagueId } = data;
                socket.join(leagueId.toString());

                // Update participant status in DB (and optionally Redis target)
                await League.updateOne(
                    { _id: leagueId, 'participants.userId': socket.user._id },
                    { $set: { 'participants.$.isActive': true } }
                );

                // Initialize Redis participant state if doesn't exist
                const pState = await redisState.getParticipantState(leagueId, socket.user._id);
                if (!pState) {
                    const league = await League.findById(leagueId);
                    const participant = league.participants.find(p => p.userId.toString() === socket.user._id.toString());
                    if (participant) {
                        await redisState.setParticipantState(leagueId, socket.user._id, {
                            budget: participant.budget,
                            roster: participant.roster
                        });
                    }
                }

                // If auction is active, try to boot it up if it isn't running in memory (or send latest state)
                const state = await redisState.getAuctionState(leagueId);
                if (state) {
                    // Calculate max bid for this specific user
                    const maxBid = await auctionEngine.calculateMaxBid(leagueId, socket.user._id);

                    // Emit current state back to the newly joining user
                    socket.emit('auction_update', {
                        ...state,
                        userMaxBid: maxBid
                    });
                } else {
                    // Maybe it needs initialization? Check if league is already active
                    const leagueInfo = await League.findById(leagueId);
                    if (leagueInfo && leagueInfo.status === 'active') {
                        await auctionEngine.initializeAuction(leagueId);
                    }
                }
            } catch (err) {
                console.error('join_auction error', err.message);
                socket.emit('bid_error', { message: 'Failed to join auction' });
            }
        });

        socket.on('place_bid', async (data) => {
            const { leagueId, playerId, bidAmount } = data;
            await auctionEngine.handleBid(leagueId, socket.user._id, playerId, bidAmount);
        });

        socket.on('chat_message', (data) => {
            const { leagueId, message } = data;
            io.to(leagueId.toString()).emit('chat_message', {
                userId: socket.user._id,
                name: socket.user.name,
                message,
                timestamp: new Date()
            });
        });

        socket.on('disconnect_from_auction', async (data) => {
            const { leagueId } = data;
            socket.leave(leagueId.toString());
            await League.updateOne(
                { _id: leagueId, 'participants.userId': socket.user._id },
                { $set: { 'participants.$.isActive': false } }
            );
        });

        socket.on('disconnect', () => {
            // We could mark user as inactive in all their leagues here if we kept track of their active rooms
        });
    });
};

module.exports = setupSocketHandlers;
