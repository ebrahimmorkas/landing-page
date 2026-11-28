const { createClient } = require('redis');
const logger = require('../utils/logger.js');

// Wait between reconnection attempts: grows 0.5s, 1s, 1.5s... up to 5s, and
// retries FOREVER, so the cache comes back by itself when Redis does.
const MAX_RECONNECT_DELAY_MS = 5000;
// Log a reconnect attempt only every Nth time (about once a minute at the
// maximum delay) instead of every 5 seconds.
const LOG_EVERY_N_RECONNECTS = 12;

let client = null;
// true while Redis is unreachable - so an outage is logged once, not on
// every failed attempt.
let isDown = false;

const reconnectStrategy = (retries) => {
    try {
        if (retries % LOG_EVERY_N_RECONNECTS === 0) {
            logger.logInfo('Redis still unreachable - retrying', { attempt: retries + 1 });
        }
        return Math.min((retries + 1) * 500, MAX_RECONNECT_DELAY_MS);
    } catch (error) {
        return MAX_RECONNECT_DELAY_MS;
    }
};

// Starts connecting and returns at once - never blocks server startup. Until
// Redis is ready, getRedisClient() returns null and every read goes to
// MongoDB.
const connectRedis = () => {
    try {
        if (client) return client;

        client = createClient({
            url: process.env.REDIS_URL || 'redis://localhost:6379',
            password: process.env.REDIS_PASSWORD || undefined,
            // Fail a command immediately while disconnected instead of queueing
            // it until Redis returns - otherwise requests hang during an outage.
            disableOfflineQueue: true,
            socket: {
                reconnectStrategy,
                connectTimeout: 5000
            }
        });

        // Must exist: an unhandled 'error' event would crash the process.
        client.on('error', (error) => {
            try {
                if (!isDown) {
                    isDown = true;
                    logger.logWarning('Redis unavailable - falling back to MongoDB until it reconnects', { error });
                }
            } catch (logError) {
                console.error('Failed to log Redis error', logError);
            }
        });

        client.on('ready', () => {
            try {
                isDown = false;
                logger.logInfo('Redis connected');
            } catch (logError) {
                console.error('Failed to log Redis ready', logError);
            }
        });

        client.on('end', () => {
            try {
                logger.logInfo('Redis connection closed');
            } catch (logError) {
                console.error('Failed to log Redis end', logError);
            }
        });

        // Not awaited: with an endless reconnectStrategy this promise only
        // settles once Redis is reachable.
        client.connect().catch((error) => {
            try {
                logger.logWarning('Redis connection stopped', { error });
            } catch (logError) {
                console.error('Failed to log Redis connect failure', logError);
            }
        });

        return client;
    } catch (error) {
        logger.logWarning('Redis client could not be created', { error });
        return null;
    }
};

// The client only when it can answer right now; null while connecting or
// reconnecting, so callers go straight to MongoDB.
const getRedisClient = () => {
    try {
        return client && client.isReady ? client : null;
    } catch (error) {
        return null;
    }
};

const closeRedis = async () => {
    try {
        if (!client) return;
        const closing = client;
        client = null;
        if (closing.isReady) {
            await closing.close();
        } else {
            // Still trying to (re)connect - stop the retry loop.
            closing.destroy();
        }
        logger.logInfo('Redis connection closed gracefully');
    } catch (error) {
        logger.logWarning('Error closing Redis', { error });
    }
};

module.exports = {
    connectRedis,
    getRedisClient,
    closeRedis
};
