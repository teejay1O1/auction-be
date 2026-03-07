require('dotenv').config();
const mongoose = require('mongoose');
const Tournament = require('../src/models/Tournament');
const connectDB = require('../src/config/db');

const iplPlayers = [
    { playerId: 'p1', name: 'Virat Kohli', seed: 100, basePrice: 200 },
    { playerId: 'p2', name: 'MS Dhoni', seed: 95, basePrice: 150 },
    { playerId: 'p3', name: 'Rohit Sharma', seed: 98, basePrice: 200 },
    { playerId: 'p4', name: 'Jasprit Bumrah', seed: 99, basePrice: 200 },
    { playerId: 'p5', name: 'Suryakumar Yadav', seed: 96, basePrice: 150 },
    { playerId: 'p6', name: 'Hardik Pandya', seed: 94, basePrice: 150 },
    { playerId: 'p7', name: 'Rashid Khan', seed: 97, basePrice: 200 },
    { playerId: 'p8', name: 'KL Rahul', seed: 92, basePrice: 100 },
    { playerId: 'p9', name: 'Rishabh Pant', seed: 93, basePrice: 150 },
    { playerId: 'p10', name: 'Shubman Gill', seed: 91, basePrice: 100 },
    { playerId: 'p11', name: 'Glenn Maxwell', seed: 90, basePrice: 150 },
    { playerId: 'p12', name: 'Trent Boult', seed: 89, basePrice: 100 }
];

const t20Players = [
    { playerId: 'w1', name: 'Babar Azam', seed: 98, basePrice: 200 },
    { playerId: 'w2', name: 'Jos Buttler', seed: 97, basePrice: 200 },
    { playerId: 'w3', name: 'Shaheen Afridi', seed: 95, basePrice: 150 },
    { playerId: 'w4', name: 'David Warner', seed: 94, basePrice: 150 },
    { playerId: 'w5', name: 'Quinton de Kock', seed: 93, basePrice: 100 },
];

const seedData = async () => {
    try {
        await connectDB();

        // Clear existing tournaments
        await Tournament.deleteMany();

        // Insert IPL
        await Tournament.create({
            name: 'IPL 2024',
            sport: 'cricket',
            startDate: new Date('2024-03-22'),
            endDate: new Date('2024-05-26'),
            players: iplPlayers
        });

        // Insert T20 World Cup
        await Tournament.create({
            name: 'T20 World Cup 2024',
            sport: 'cricket',
            startDate: new Date('2024-06-01'),
            endDate: new Date('2024-06-29'),
            players: t20Players
        });

        console.log('Data successfully seeded!');
        process.exit();
    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
};

seedData();
