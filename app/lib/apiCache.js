/**
 * app/lib/apiCache.js
 *
 * Lightweight in-memory cache for client-side API responses.
 * Lives at module scope — persists across re-renders within a browser session,
 * but is cleared on hard refresh or tab close (intentional: no stale IndexedDB/LS).
 *
 * TTL default: 12 hours (43 200 000 ms)
 */

const DEFAULT_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

/** @type {Map<string, { data: any, expiresAt: number }>} */
const _cache = new Map();

/**
 * Read a cached value. Returns null if missing or expired.
 * @param {string} key
 * @returns {any | null}
 */
export function cacheGet(key) {
    const entry = _cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        _cache.delete(key);
        return null;
    }
    return entry.data;
}

/**
 * Write a value into the cache.
 * @param {string} key
 * @param {any} data
 * @param {number} [ttlMs]  — defaults to DEFAULT_TTL_MS (12 h)
 */
export function cacheSet(key, data, ttlMs = DEFAULT_TTL_MS) {
    _cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

/**
 * Invalidate one or more cache keys by exact match or prefix.
 * Pass a string → removes exact key.
 * Pass a string ending with '*' → removes all keys that start with that prefix.
 *
 * @param {string} keyOrPrefix
 */
export function cacheInvalidate(keyOrPrefix) {
    if (keyOrPrefix.endsWith('*')) {
        const prefix = keyOrPrefix.slice(0, -1);
        for (const key of _cache.keys()) {
            if (key.startsWith(prefix)) _cache.delete(key);
        }
    } else {
        _cache.delete(keyOrPrefix);
    }
}

/**
 * Convenience: fetch with caching.
 * If cached → returns immediately from memory.
 * Otherwise → calls the native fetch, stores result, returns it.
 *
 * @param {string} url          — full URL to fetch
 * @param {RequestInit} [opts]  — standard fetch options (ignored on cache hit)
 * @param {number} [ttlMs]      — TTL override
 * @returns {Promise<any>}      — parsed JSON
 */
export async function cachedFetch(url, opts = {}, ttlMs = DEFAULT_TTL_MS) {
    const cacheKey = `fetch:${url}`;
    const hit = cacheGet(cacheKey);
    if (hit !== null) return hit;

    const res = await fetch(url, opts);
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
    }
    const data = await res.json();
    cacheSet(cacheKey, data, ttlMs);
    return data;
}

/**
 * Cache key helpers — keep naming consistent across all callers.
 */
export const CACHE_KEYS = {
    hospital:  (hospCode)              => `fetch:/api/get-hospital/${encodeURIComponent(hospCode)}`,
    doctors:   (hospCode)              => `fetch:/api/get-doctors/${encodeURIComponent(hospCode)}`,
    patient:   (hospCode, email)       => `fetch:/api/${encodeURIComponent(hospCode)}/${encodeURIComponent(email)}`,
    patientHistory: (email)            => `fetch:/api/Patient/get-AcDetails?email=${encodeURIComponent(email)}`,
    allPatients: (hospCode)            => `fetch:/api/all-patients/${encodeURIComponent(hospCode)}`,
    doctorPatients: (hospCode, doctorEmail) => `fetch:/api/get-patients?HospCode=${encodeURIComponent(hospCode)}&doctorEmail=${encodeURIComponent(doctorEmail)}`,
    /** Wipe ALL entries for a given hospCode (call on hospital change) */
    allForHosp: (hospCode)             => `fetch:/api/get-hospital/${encodeURIComponent(hospCode)}`,
};

/**
 * Call this whenever the active hospital changes.
 * Removes the cached hospital + doctors data for the OLD hospCode
 * so the next fetch always gets fresh data.
 *
 * @param {string} oldHospCode  — the hospCode being replaced
 */
export function invalidateHospitalCache(oldHospCode) {
    if (!oldHospCode) return;
    cacheInvalidate(CACHE_KEYS.hospital(oldHospCode));
    cacheInvalidate(CACHE_KEYS.doctors(oldHospCode));
    cacheInvalidate(CACHE_KEYS.allPatients(oldHospCode));
}

/**
 * Call this after any mutation that changes patient data
 * (cancel appointment, reschedule, follow-up, etc.).
 * Forces the next getPatientByGmail() call to re-fetch from the network.
 *
 * @param {string} hospCode
 * @param {string} email
 */
export function invalidatePatientCache(hospCode, email, doctorEmail = null) {
    if (!hospCode) return;
    if (email) {
        cacheInvalidate(CACHE_KEYS.patient(hospCode, email));
        cacheInvalidate(CACHE_KEYS.patientHistory(email));
    }
    if (doctorEmail) {
        cacheInvalidate(CACHE_KEYS.doctorPatients(hospCode, doctorEmail));
    }
    cacheInvalidate(CACHE_KEYS.allPatients(hospCode));
}
