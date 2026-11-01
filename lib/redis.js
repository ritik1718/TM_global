import Redis from 'ioredis';

// Prevent multiple Redis instances during Next.js hot-reloads in development
let redis = null;

const REDIS_URL = process.env.REDIS_URL;

if (REDIS_URL && !REDIS_URL.includes('PASTE_PASSWORD_HERE') && !REDIS_URL.includes('*******')) {
    try {
        if (!globalThis._redisClient) {
            globalThis._redisClient = new Redis(REDIS_URL, {
                maxRetriesPerRequest: 2,
                connectTimeout: 5000,
                enableReadyCheck: true,
                lazyConnect: true, // Don't block boot; connect when first command is sent
                retryStrategy(times) {
                    if (times > 3) {
                        console.warn('⚠️ [Redis] Max reconnect attempts reached. Falling back to DB.');
                        return null; // Stop retrying after 3 attempts
                    }
                    return Math.min(times * 100, 1000);
                }
            });

            globalThis._redisClient.on('connect', () => {
                console.log('✅ [Redis] Connected successfully to Redis Cloud');
            });

            globalThis._redisClient.on('error', (err) => {
                console.warn('⚠️ [Redis] Connection warning/error:', err.message);
            });
        }
        redis = globalThis._redisClient;
    } catch (e) {
        console.warn('⚠️ [Redis] Failed to initialize client:', e.message);
        redis = null;
    }
} else {
    console.warn('ℹ️ [Redis] REDIS_URL not configured or has placeholder password. Operating in DB-only fallback mode.');
}

export { redis };

/**
 * Get value from cache (parsed JSON)
 */
export async function getCache(key) {
    if (!redis) return null;
    try {
        const data = await redis.get(key);
        if (!data) return null;
        return JSON.parse(data);
    } catch (err) {
        console.warn(`⚠️ [Redis] Read error on key "${key}":`, err.message);
        return null;
    }
}

/**
 * Set value in cache (JSON stringified) with TTL in seconds
 */
export async function setCache(key, value, ttlSeconds = 86400) {
    if (!redis || value === undefined || value === null) return;
    try {
        const serialized = JSON.stringify(value);
        if (ttlSeconds) {
            await redis.set(key, serialized, 'EX', ttlSeconds);
        } else {
            await redis.set(key, serialized);
        }
    } catch (err) {
        console.warn(`⚠️ [Redis] Write error on key "${key}":`, err.message);
    }
}

/**
 * Delete key(s) from cache. Supports wildcard pattern if ending with '*'
 */
export async function delCache(patternOrKey) {
    if (!redis) return;
    try {
        if (patternOrKey.endsWith('*')) {
            const keys = await redis.keys(patternOrKey);
            if (keys.length > 0) {
                await redis.del(...keys);
                console.log(`🧹 [Redis] Cleared ${keys.length} keys matching "${patternOrKey}"`);
            }
        } else {
            await redis.del(patternOrKey);
            console.log(`🧹 [Redis] Cleared key "${patternOrKey}"`);
        }
    } catch (err) {
        console.warn(`⚠️ [Redis] Delete error on "${patternOrKey}":`, err.message);
    }
}

/**
 * Cache-aside helper:
 * 1. Checks Redis cache.
 * 2. If hit, returns parsed data.
 * 3. If miss (or Redis is offline), calls fetcherFn(), writes to Redis with TTL, and returns data.
 */
export async function getOrSetCache(key, ttlSeconds, fetcherFn) {
    // 1. Try cache
    const cachedData = await getCache(key);
    if (cachedData !== null) {
        return cachedData;
    }

    // 2. Fetch fresh from DB/source
    const freshData = await fetcherFn();

    // 3. Cache the result if truthy
    if (freshData) {
        // Fire and forget cache write
        setCache(key, freshData, ttlSeconds).catch(() => {});
    }

    return freshData;
}
