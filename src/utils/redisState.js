const redisClient = require('../config/redis');

const setAuctionState = async (leagueId, state) => {
    await redisClient.set(`auction_state:${leagueId}`, JSON.stringify(state));
};

const getAuctionState = async (leagueId) => {
    const data = await redisClient.get(`auction_state:${leagueId}`);
    return data ? JSON.parse(data) : null;
};

const updateAuctionState = async (leagueId, updates) => {
    const state = await getAuctionState(leagueId);
    if (state) {
        const newState = { ...state, ...updates };
        await setAuctionState(leagueId, newState);
        return newState;
    }
    return null;
};

const setParticipantState = async (leagueId, userId, data) => {
    await redisClient.hset(`league:${leagueId}:participants`, userId.toString(), JSON.stringify(data));
};

const getParticipantState = async (leagueId, userId) => {
    const data = await redisClient.hget(`league:${leagueId}:participants`, userId.toString());
    return data ? JSON.parse(data) : null;
};

const getAllParticipantsState = async (leagueId) => {
    const data = await redisClient.hgetall(`league:${leagueId}:participants`);
    const participants = {};
    for (const [userId, participantData] of Object.entries(data)) {
        participants[userId] = JSON.parse(participantData);
    }
    return participants;
};

module.exports = {
    setAuctionState,
    getAuctionState,
    updateAuctionState,
    setParticipantState,
    getParticipantState,
    getAllParticipantsState
};
