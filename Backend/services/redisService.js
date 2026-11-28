const { getRedisClient } = require('../config/redisConfig');
const logger = require('../utils/logger.js');

const DEFAULT_TTL = 3600;

// Every method is safe to call when Redis is off or down: reads return null
// (a cache miss, so the caller reads MongoDB) and writes return false. Only
// getOrSet's own fetch from MongoDB can throw.
class RedisService {
  constructor() {
    // Keys whose delete could not reach Redis. Their cached copy is stale, so
    // they are never read from the cache, and they are deleted as soon as
    // Redis answers again (or overwritten by a fresh set()). Per process.
    this.pendingDeletes = new Set();
  }

  isRedisEnabled() {
    try {
      return process.env.IS_REDIS_SERVER_ON === "1";
    } catch (error) {
      return false;
    }
  }

  // The client only when Redis is on and ready right now, otherwise null.
  getClient() {
    try {
      if (!this.isRedisEnabled()) return null;
      return getRedisClient();
    } catch (error) {
      return null;
    }
  }

  validateKey(key) {
    try {
      if (!key || typeof key !== "string") {
        logger.logWarning("Invalid redis key", { key });
        return false;
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  safeParse(data, key) {
    try {
      return JSON.parse(data);
    } catch (err) {
      logger.logWarning("Invalid JSON in Redis", { key });
      return null;
    }
  }

  // Retries the deletes that failed earlier. Runs before every cache
  // operation while the list is not empty, so stale entries are cleared as
  // soon as Redis is reachable again.
  async flushPendingDeletes(client) {
    try {
      if (this.pendingDeletes.size === 0) return;
      const keys = [...this.pendingDeletes];
      await client.del(keys);
      keys.forEach((key) => this.pendingDeletes.delete(key));
      logger.logInfo("Cleared cache entries left stale during a Redis outage", { keys });
    } catch (err) {
      // Still failing - they stay pending and are retried next time.
      logger.logWarning("Redis pending DEL error", { err });
    }
  }

  async get(key) {
    try {
      if (!this.validateKey(key)) return null;

      const client = this.getClient();
      if (!client) return null;

      await this.flushPendingDeletes(client);
      // Couldn't be deleted yet, so the cached copy may be old - skip it.
      if (this.pendingDeletes.has(key)) return null;

      const data = await client.get(key);

      if (data === null) {
        logger.logDebug("Cache MISS", { key });
        return null;
      }

      logger.logDebug("Cache HIT", { key });

      return this.safeParse(data, key);
    } catch (err) {
      logger.logWarning("Redis GET error", { key, err });
      return null;
    }
  }

  async set(key, value, ttl = DEFAULT_TTL) {
    try {
      if (!this.validateKey(key)) return false;

      const client = this.getClient();
      if (!client) return false;

      await this.flushPendingDeletes(client);

      if (ttl <= 0) ttl = DEFAULT_TTL;

      await client.setEx(key, ttl, JSON.stringify(value));
      // Fresh data replaced the stale copy, so no delete is needed any more.
      this.pendingDeletes.delete(key);

      logger.logDebug("Cache SET", { key, ttl });

      return true;
    } catch (err) {
      logger.logWarning("Redis SET error", { key, err });
      return false;
    }
  }

  // Clears a cached entry after its data changed. If Redis can't be reached,
  // the key is remembered and deleted once it can - so the old copy is never
  // served after Redis comes back.
  async del(key) {
    try {
      if (!this.validateKey(key)) return false;
      if (!this.isRedisEnabled()) return false;

      const client = this.getClient();
      if (!client) {
        this.pendingDeletes.add(key);
        return false;
      }

      await this.flushPendingDeletes(client);
      await client.del(key);
      this.pendingDeletes.delete(key);

      logger.logDebug("Cache DEL", { key });

      return true;
    } catch (err) {
      this.pendingDeletes.add(key);
      logger.logWarning("Redis DEL error - will retry when Redis answers", { key, err });
      return false;
    }
  }

  // Generic distributed lock (SET NX PX) - for background jobs that must run
  // on only one instance at a time. When Redis is disabled there is only one
  // process coordinating anything, so the lock is trivially "acquired".
  async acquireLock(key, ttlSeconds) {
    try {
      if (!this.validateKey(key)) return false;

      if (!this.isRedisEnabled()) return true;

      const client = getRedisClient();
      if (!client) return true;

      const result = await client.set(key, '1', { NX: true, PX: ttlSeconds * 1000 });
      return result !== null;
    } catch (err) {
      logger.logWarning("Redis acquireLock error", { key, err });
      return false;
    }
  }

  async releaseLock(key) {
    try {
      if (!this.validateKey(key)) return;

      const client = this.getClient();
      if (!client) return;

      await client.del(key);
    } catch (err) {
      logger.logWarning("Redis releaseLock error", { key, err });
    }
  }

  // Several keys in ONE round trip (MGET). Returns an array in the same order:
  // the parsed value, or null for a miss / a key whose delete is pending /
  // Redis being off or down. Never throws.
  async mget(keys) {
    try {
      const misses = keys.map(() => null);
      if (!keys.length || !keys.every((key) => this.validateKey(key))) return misses;

      const client = this.getClient();
      if (!client) return misses;

      await this.flushPendingDeletes(client);
      const values = await client.mGet(keys);

      return keys.map((key, index) => {
        if (this.pendingDeletes.has(key) || values[index] === null || values[index] === undefined) {
          logger.logDebug("Cache MISS", { key });
          return null;
        }
        logger.logDebug("Cache HIT", { key });
        return this.safeParse(values[index], key);
      });
    } catch (err) {
      logger.logWarning("Redis MGET error", { keys, err });
      return keys.map(() => null);
    }
  }

  // getOrSet for several entries at once: one MGET, then only the misses are
  // fetched from MongoDB (in parallel) and cached.
  //   entries = [{ key, fetch: () => Promise<value>, ttl }]
  // Returns the values in the same order.
  async mgetOrSet(entries) {
    try {
      const cached = await this.mget(entries.map((entry) => entry.key));
      return await Promise.all(entries.map(async (entry, index) => {
        if (cached[index] !== null) return cached[index];
        const freshData = await entry.fetch();
        if (freshData !== null && freshData !== undefined) {
          await this.set(entry.key, freshData, entry.ttl);
        }
        return freshData;
      }));
    } catch (error) {
      throw error;
    }
  }

  // The cached value, or fetchFunction()'s result (from MongoDB) which is
  // then cached. get() and set() never throw, so a Redis problem always falls
  // back to MongoDB - and MongoDB is queried at most once. An error from
  // fetchFunction itself is passed on to the caller.
  async getOrSet(key, fetchFunction, ttl = DEFAULT_TTL) {
    try {
      const cached = await this.get(key);
      if (cached !== null) return cached;

      const freshData = await fetchFunction();

      if (freshData !== null && freshData !== undefined) {
        await this.set(key, freshData, ttl);
      }

      return freshData;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = new RedisService();
