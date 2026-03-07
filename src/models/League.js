const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    teamName: { type: String, default: 'Untitled Team' },
    budget: { type: Number, default: 1000 },
    roster: [{ type: String }], // Array of playerIds
    isActive: { type: Boolean, default: false }
});

const leagueSchema = new mongoose.Schema({
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', required: true },
    auctionDateTime: { type: Date, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    joinCode: { type: String, required: true, unique: true, maxlength: 6 },
    status: { type: String, enum: ['pending', 'active', 'completed'], default: 'pending' },
    participants: [participantSchema]
}, { timestamps: true });

const League = mongoose.model('League', leagueSchema);
module.exports = League;
