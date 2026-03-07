const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const redisClient = require('../config/redis');

// In production, we should probably use a separate pub/sub client for Redis Adapter
const pubClient = redisClient.duplicate();
const subClient = redisClient.duplicate();

let io;

const initSocket = (server) => {
    io = new Server(server, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST', 'PUT']
        }
    });

    io.adapter(createAdapter(pubClient, subClient));

    const setupSocketHandlers = require('./auctionHandler');
    setupSocketHandlers(io);

    io.on('connection', (socket) => {
        console.log(`Socket connected: ${socket.id}`);

        socket.on('disconnect', () => {
            console.log(`Socket disconnected: ${socket.id}`);
        });
    });

    console.log('Socket.io initialized');
    return io;
};

const getIo = () => {
    if (!io) {
        throw new Error('Socket.io not initialized!');
    }
    return io;
}

module.exports = initSocket;
module.exports.getIo = getIo;
