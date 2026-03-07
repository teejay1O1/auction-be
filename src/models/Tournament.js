const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema({
    playerId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    seed: { type: Number, required: true, default: 0 },
    basePrice: { type: Number, default: 1 }
});

const tournamentSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    sport: { type: String, default: 'cricket', enum: ['cricket'] },
    startDate: { type: Date },
    endDate: { type: Date },
    players: [playerSchema]
}, { timestamps: true });

const Tournament = mongoose.model('Tournament', tournamentSchema);
module.exports = Tournament;
