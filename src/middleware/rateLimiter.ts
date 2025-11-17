import type { Request, Response, NextFunction } from 'express';

interface RateLimitInfo {
    requests: number[];
    burstRequests: number[];
}

class RateLimiter {
    private clients: Map<string, RateLimitInfo>;
    private maxRequestsPerMinute: number;
    private maxBurstRequests: number;
    private burstWindowMs: number;
    private windowMs: number;

    constructor(
        maxRequestsPerMinute: number = 10,
        maxBurstRequests: number = 5,
        burstWindowSeconds: number = 10
    ) {
        this.clients = new Map();
        this.maxRequestsPerMinute = maxRequestsPerMinute;
        this.maxBurstRequests = maxBurstRequests;
        this.burstWindowMs = burstWindowSeconds * 1000;
        this.windowMs = 60 * 1000; // 1 minute

        // Cleanup old entries every 2 minutes
        setInterval(() => {
            this.cleanup();
        }, 2 * 60 * 1000);
    }

    middleware() {
        return (req: Request, res: Response, next: NextFunction): void => {
            const clientId = this.getClientIdentifier(req);
            const now = Date.now();

            // Get or create client info
            let clientInfo = this.clients.get(clientId);
            if (!clientInfo) {
                clientInfo = { requests: [], burstRequests: [] };
                this.clients.set(clientId, clientInfo);
            }

            // Remove requests outside the 1-minute window
            clientInfo.requests = clientInfo.requests.filter(
                timestamp => now - timestamp < this.windowMs
            );

            // Remove burst requests outside the burst window
            clientInfo.burstRequests = clientInfo.burstRequests.filter(
                timestamp => now - timestamp < this.burstWindowMs
            );

            // Check burst limit (5 requests per 10 seconds)
            if (clientInfo.burstRequests.length >= this.maxBurstRequests) {
                const oldestBurstRequest = clientInfo.burstRequests[0];
                const retryAfter = Math.ceil((oldestBurstRequest! + this.burstWindowMs - now) / 1000);

                console.log(`[RateLimiter] Burst limit exceeded for ${clientId} (${clientInfo.burstRequests.length}/${this.maxBurstRequests} in ${this.burstWindowMs / 1000}s)`);

                res.status(429).json({
                    error: 'Too many requests',
                    message: `Burst limit exceeded. Maximum ${this.maxBurstRequests} requests per ${this.burstWindowMs / 1000} seconds.`,
                    retryAfter: `${retryAfter} seconds`
                });
                return;
            }

            // Check per-minute limit (10 requests per minute)
            if (clientInfo.requests.length >= this.maxRequestsPerMinute) {
                const oldestRequest = clientInfo.requests[0];
                const retryAfter = Math.ceil((oldestRequest! + this.windowMs - now) / 1000);

                console.log(`[RateLimiter] Rate limit exceeded for ${clientId} (${clientInfo.requests.length}/${this.maxRequestsPerMinute} per minute)`);

                res.status(429).json({
                    error: 'Too many requests',
                    message: `Rate limit exceeded. Maximum ${this.maxRequestsPerMinute} requests per minute.`,
                    retryAfter: `${retryAfter} seconds`
                });
                return;
            }

            // Add current request timestamp
            clientInfo.requests.push(now);
            clientInfo.burstRequests.push(now);

            // Add rate limit headers
            res.setHeader('X-RateLimit-Limit', this.maxRequestsPerMinute.toString());
            res.setHeader('X-RateLimit-Remaining', (this.maxRequestsPerMinute - clientInfo.requests.length).toString());
            res.setHeader('X-RateLimit-Reset', new Date(now + this.windowMs).toISOString());

            next();
        };
    }

    private getClientIdentifier(req: Request): string {
        // Use IP address as client identifier
        return req.ip || req.socket.remoteAddress || 'unknown';
    }

    private cleanup(): void {
        const now = Date.now();
        let removedCount = 0;

        for (const [clientId, clientInfo] of this.clients.entries()) {
            // Remove clients with no requests in the last minute
            clientInfo.requests = clientInfo.requests.filter(
                timestamp => now - timestamp < this.windowMs
            );

            if (clientInfo.requests.length === 0) {
                this.clients.delete(clientId);
                removedCount++;
            }
        }

        if (removedCount > 0) {
            console.log(`[RateLimiter] Cleanup: Removed ${removedCount} inactive clients`);
        }
    }

    getStats() {
        return {
            activeClients: this.clients.size,
            maxRequestsPerMinute: this.maxRequestsPerMinute,
            maxBurstRequests: this.maxBurstRequests,
            burstWindowSeconds: this.burstWindowMs / 1000
        };
    }
}

// Export singleton instance
export const rateLimiter = new RateLimiter(10, 5, 10);
export default RateLimiter;
