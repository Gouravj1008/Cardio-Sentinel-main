const { createClient } = require('redis');

let redisClient = null;

const connectRedis = async () => {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  const redisEnabled =
    process.env.REDIS_ENABLED === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.REDIS_ENABLED !== 'false');

  if (!redisEnabled) {
    console.log('Redis disabled. Set REDIS_ENABLED=true to enable caching.');
    return null;
  }

  const host = process.env.REDIS_HOST || '127.0.0.1';
  const port = process.env.REDIS_PORT || 6379;

  redisClient = createClient({
    url: `redis://${host}:${port}`,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: false,
    },
  });

  redisClient.on('error', (err) => {
    console.warn(`Redis unavailable: ${err.message}`);
  });

  try {
    await redisClient.connect();
    console.log('Redis Connected');
    return redisClient;
  } catch (err) {
    console.warn(`Redis connection failed at ${host}:${port}; continuing without cache.`);
    if (redisClient?.isOpen) {
      await redisClient.quit().catch(() => {});
    }
    redisClient = null;
    return null;
  }
};

const getRedisClient = () => redisClient;

module.exports = { connectRedis, getRedisClient };
