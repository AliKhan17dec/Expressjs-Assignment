import type { User } from '../data/mockUsers';

interface QueuedRequest<T> {
    resolve: (value: T | null) => void;
    reject: (error: Error) => void;
}

class AsyncQueue {
    private pendingRequests: Map<string, QueuedRequest<any>[]>;
    private activeRequests: Set<string>;

    constructor() {
        this.pendingRequests = new Map();
        this.activeRequests = new Set();
    }

    /**
     * Ensures only one database fetch happens for a given key at a time.
     * Multiple concurrent requests for the same key will wait for the first fetch.
     */
    async processRequest<T>(
        key: string,
        fetchFn: () => Promise<T | null>
    ): Promise<T | null> {
        // If a request is already in progress for this key, queue this request
        if (this.activeRequests.has(key)) {
            console.log(`[AsyncQueue] Request for ${key} queued (already in progress)`);
            return new Promise<T | null>((resolve, reject) => {
                const queue = this.pendingRequests.get(key) || [];
                queue.push({ resolve, reject });
                this.pendingRequests.set(key, queue);
            });
        }

        // Mark this request as active
        this.activeRequests.add(key);
        console.log(`[AsyncQueue] Processing request for ${key}`);

        try {
            // Execute the fetch function
            const result = await fetchFn();

            // Resolve all queued requests with the same result
            const queue = this.pendingRequests.get(key) || [];
            queue.forEach(request => {
                request.resolve(result);
            });

            if (queue.length > 0) {
                console.log(`[AsyncQueue] Resolved ${queue.length} queued requests for ${key}`);
            }

            this.pendingRequests.delete(key);

            return result;
        } catch (error) {
            // Reject all queued requests with the same error
            const queue = this.pendingRequests.get(key) || [];
            queue.forEach(request => {
                request.reject(error as Error);
            });
            this.pendingRequests.delete(key);

            throw error;
        } finally {
            // Remove from active requests
            this.activeRequests.delete(key);
        }
    }

    /**
     * Simulates a database fetch with 200ms delay
     */
    async simulateDatabaseFetch<T>(
        key: string,
        getValue: () => T | null
    ): Promise<T | null> {
        return this.processRequest(key, async () => {
            // Simulate database delay
            await new Promise(resolve => setTimeout(resolve, 200));
            const value = getValue();
            console.log(`[AsyncQueue] Database fetch completed for ${key}`);
            return value;
        });
    }

    getStats() {
        return {
            activeRequests: this.activeRequests.size,
            pendingQueues: this.pendingRequests.size,
            totalPending: Array.from(this.pendingRequests.values())
                .reduce((sum, queue) => sum + queue.length, 0)
        };
    }
}

// Export singleton instance
export const asyncQueue = new AsyncQueue();
export default AsyncQueue;
