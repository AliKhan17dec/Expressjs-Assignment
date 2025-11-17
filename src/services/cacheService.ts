import type { User } from '../data/mockUsers';

interface CacheEntry<T> {
    value: T;
    timestamp: number;
    expiresAt: number;
}

interface CacheStats {
    hits: number;
    misses: number;
    size: number;
    totalResponseTime: number;
    requestCount: number;
}

class LRUCache<T> {
    private cache: Map<string, CacheEntry<T>>;
    private maxSize: number;
    private ttl: number; // Time to live in milliseconds
    private stats: CacheStats;
    private cleanupInterval: NodeJS.Timeout;

    constructor(maxSize: number = 100, ttlSeconds: number = 60) {
        this.cache = new Map();
        this.maxSize = maxSize;
        this.ttl = ttlSeconds * 1000;
        this.stats = {
            hits: 0,
            misses: 0,
            size: 0,
            totalResponseTime: 0,
            requestCount: 0
        };

        // Background cleanup task - runs every 30 seconds
        this.cleanupInterval = setInterval(() => {
            this.cleanupStaleEntries();
        }, 30000);
    }

    set(key: string, value: T): void {
        const now = Date.now();

        // Remove oldest entry if cache is full
        if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
            const firstKey = this.cache.keys().next().value;
            if (firstKey) {
                this.cache.delete(firstKey);
                console.log(`[Cache] Evicted oldest entry: ${firstKey}`);
            }
        }

        const entry: CacheEntry<T> = {
            value,
            timestamp: now,
            expiresAt: now + this.ttl
        };

        this.cache.set(key, entry);
        this.stats.size = this.cache.size;
        console.log(`[Cache] Set key: ${key}, TTL: ${this.ttl / 1000}s, Size: ${this.cache.size}`);
    }

    get(key: string): T | null {
        const entry = this.cache.get(key);
        const now = Date.now();

        if (!entry) {
            this.stats.misses++;
            console.log(`[Cache] MISS for key: ${key} (Total misses: ${this.stats.misses})`);
            return null;
        }

        // Check if entry has expired
        if (now > entry.expiresAt) {
            this.cache.delete(key);
            this.stats.size = this.cache.size;
            this.stats.misses++;
            console.log(`[Cache] MISS (expired) for key: ${key} (Total misses: ${this.stats.misses})`);
            return null;
        }

        // Move to end (most recently used) for LRU behavior
        this.cache.delete(key);
        this.cache.set(key, entry);

        this.stats.hits++;
        console.log(`[Cache] HIT for key: ${key} (Total hits: ${this.stats.hits})`);
        return entry.value;
    }

    has(key: string): boolean {
        const entry = this.cache.get(key);
        if (!entry) return false;

        const now = Date.now();
        if (now > entry.expiresAt) {
            this.cache.delete(key);
            this.stats.size = this.cache.size;
            return false;
        }

        return true;
    }

    delete(key: string): boolean {
        const deleted = this.cache.delete(key);
        this.stats.size = this.cache.size;
        if (deleted) {
            console.log(`[Cache] Deleted key: ${key}`);
        }
        return deleted;
    }

    clear(): void {
        const size = this.cache.size;
        this.cache.clear();
        this.stats.size = 0;
        console.log(`[Cache] Cleared all entries (${size} entries removed)`);
    }

    private cleanupStaleEntries(): void {
        const now = Date.now();
        let removedCount = 0;

        for (const [key, entry] of this.cache.entries()) {
            if (now > entry.expiresAt) {
                this.cache.delete(key);
                removedCount++;
            }
        }

        if (removedCount > 0) {
            this.stats.size = this.cache.size;
            console.log(`[Cache] Cleanup: Removed ${removedCount} stale entries`);
        }
    }

    getStats(): CacheStats {
        return {
            ...this.stats,
            size: this.cache.size
        };
    }

    recordResponseTime(responseTime: number): void {
        this.stats.totalResponseTime += responseTime;
        this.stats.requestCount++;
    }

    getAverageResponseTime(): number {
        if (this.stats.requestCount === 0) return 0;
        return this.stats.totalResponseTime / this.stats.requestCount;
    }

    destroy(): void {
        clearInterval(this.cleanupInterval);
        this.cache.clear();
    }
}

// Export a singleton instance
export const userCache = new LRUCache<User>(100, 60);
export default LRUCache;
