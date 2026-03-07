const Redis = require('ioredis');

const redisClient = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

redisClient.on('connect', () => {
    console.log('Redis Client Connected');
});

redisClient.on('error', (err) => {
    console.error('Redis Client Error', err);
});

module.exports = redisClient;
