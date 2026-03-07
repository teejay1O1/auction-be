const redisState = require('../utils/redisState');
const { getIo } = require('./index');
const League = require('../models/League');
const Tournament = require('../models/Tournament');

// A map to keep track of active interval timers for each league
const activeTimers = new Map();

const initializeAuction = async (leagueId) => {
    let state = await redisState.getAuctionState(leagueId);
    if (!state) {
        const league = await League.findById(leagueId).populate('tournamentId');
        if (!league || !league.tournamentId) return;

        // Sort players by seed (descending usually, but let's assume higher seed = better)
        const players = [...league.tournamentId.players].sort((a, b) => b.seed - a.seed);

        state = {
            players: players.map(p => ({
                playerId: p.playerId,
                name: p.name,
                basePrice: p.basePrice,
                seed: p.seed
            })),
            currentPlayerIndex: 0,
            currentBid: 0,
            currentBidderId: null,
            timerEndTime: null,
            unsoldPlayers: []
        };
        await redisState.setAuctionState(leagueId, state);
    }

    // Start with the first player
    await presentNextPlayer(leagueId);
};

const emitToParticipants = async (leagueId, eventName, defaultPayload) => {
    const io = getIo();
    const pStates = await redisState.getAllParticipantsState(leagueId);

    // We emit individually so we can send maxBid properly
    const sockets = await io.in(leagueId.toString()).fetchSockets();

    for (const socket of sockets) {
        const userId = socket.user._id.toString();

        let maxBid = 0;
        if (pStates[userId]) {
            const budget = pStates[userId].budget;
            const rosterSize = pStates[userId].roster.length;
            const remainingSlots = 11 - rosterSize;

            if (remainingSlots > 0) {
                maxBid = budget - (remainingSlots - 1) * 1;
            }
        }

        socket.emit(eventName, {
            ...defaultPayload,
            userMaxBid: maxBid
        });
    }
};


const presentNextPlayer = async (leagueId) => {
    const state = await redisState.getAuctionState(leagueId);
    if (!state) return;

    if (state.currentPlayerIndex >= state.players.length) {
        return endAuction(leagueId, false); // No more players
    }

    const player = state.players[state.currentPlayerIndex];

    // Reset state for new player
    state.currentBid = player.basePrice - 1; // It needs to be > basePrice-1 to accept basePrice as first bid
    state.currentBidderId = null;

    // Start initial timer (e.g., 15 seconds to place first bid)
    state.timerEndTime = Date.now() + 15000;

    await redisState.setAuctionState(leagueId, state);

    await emitToParticipants(leagueId, 'new_player', {
        player,
        currentBid: player.basePrice,
        currentBidder: null,
        timerEnd: state.timerEndTime
    });

    startTimer(leagueId);
};

const handleBid = async (leagueId, userId, playerId, bidAmount) => {
    const io = getIo();

    const state = await redisState.getAuctionState(leagueId);
    if (!state) return;

    const player = state.players[state.currentPlayerIndex];
    if (player.playerId !== playerId) {
        return io.to(leagueId.toString()).emit('bid_error', { message: 'Mismatch on active player' });
    }

    // Must beat current bid by at least 1, and be at least base price
    const minRequiredBid = state.currentBidderId === null ? player.basePrice : state.currentBid + 1;
    if (bidAmount < minRequiredBid) {
        return; // We can ignore invalid bids or send narrow error
    }

    const maxAllowed = await calculateMaxBid(leagueId, userId);
    if (bidAmount > maxAllowed) {
        return; // Ignore exceeding budget
    }

    // Valid bid
    state.currentBid = bidAmount;
    state.currentBidderId = userId.toString();
    state.timerEndTime = Date.now() + 7000; // Reset timer to 7 seconds

    await redisState.setAuctionState(leagueId, state);

    // Broadcast valid bid
    io.to(leagueId.toString()).emit('bid_placed', {
        playerId,
        bidAmount,
        bidderId: userId,
        newTimerEnd: state.timerEndTime
    });

    startTimer(leagueId);
};

const calculateMaxBid = async (leagueId, userId) => {
    const pState = await redisState.getParticipantState(leagueId, userId);
    if (!pState) return 0;

    const budget = pState.budget;
    const rosterSize = pState.roster.length;
    const remainingSlots = 11 - rosterSize;

    if (remainingSlots <= 0) return 0;

    return budget - (remainingSlots - 1) * 1;
};

const startTimer = (leagueId) => {
    if (activeTimers.has(leagueId)) {
        clearTimeout(activeTimers.get(leagueId));
    }

    const interval = setInterval(async () => {
        const state = await redisState.getAuctionState(leagueId);
        if (!state) {
            clearInterval(interval);
            return;
        }

        const now = Date.now();
        if (now >= state.timerEndTime) {
            clearInterval(interval);
            activeTimers.delete(leagueId);
            await resolvePlayer(leagueId, state);
        } else {
            // Optional: emit every second
            // getIo().to(leagueId.toString()).emit('timer_update', { remaining: Math.ceil((state.timerEndTime - now)/1000) });
        }
    }, 1000);

    activeTimers.set(leagueId, interval);
};

const resolvePlayer = async (leagueId, state) => {
    const io = getIo();
    const player = state.players[state.currentPlayerIndex];

    if (state.currentBidderId) {
        // Sold
        const winnerId = state.currentBidderId;
        const winningBid = state.currentBid;

        // Deduct from redis
        const pState = await redisState.getParticipantState(leagueId, winnerId);
        if (pState) {
            pState.budget -= winningBid;
            pState.roster.push(player.playerId);
            await redisState.setParticipantState(leagueId, winnerId, pState);
        }

        // Update DB as well for persistence
        await League.updateOne(
            { _id: leagueId, 'participants.userId': winnerId },
            {
                $inc: { 'participants.$.budget': -winningBid },
                $push: { 'participants.$.roster': player.playerId }
            }
        );

        io.to(leagueId.toString()).emit('player_sold', {
            player,
            winnerId,
            winningBid
        });
    } else {
        // Unsold
        state.unsoldPlayers.push(player);
        io.to(leagueId.toString()).emit('player_unsold', { player });
    }

    // Move to next player
    state.currentPlayerIndex++;
    await redisState.setAuctionState(leagueId, state);

    // Give a 3 second breather before next player
    setTimeout(() => presentNextPlayer(leagueId), 3000);
};

const endAuction = async (leagueId, isSecondRound) => {
    const io = getIo();
    const state = await redisState.getAuctionState(leagueId);

    if (!isSecondRound && state && state.unsoldPlayers.length > 0) {
        io.to(leagueId.toString()).emit('auction_ended_round1', { message: 'Main auction ended. Unsold players list available.' });
        // Keeping it simple: Owner must manually trigger second round via API, or we auto trigger here:
        // For now, let's just mark it complete
    } else {
        await League.updateOne({ _id: leagueId }, { status: 'completed' });
        io.to(leagueId.toString()).emit('auction_ended', { message: 'Auction completely finished!' });

        // Clean up redis
        redisState.setAuctionState(leagueId, null);
    }
};

module.exports = {
    initializeAuction,
    handleBid,
    calculateMaxBid
};
