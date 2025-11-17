import { Router, type Request, type Response } from 'express';
import mockUsers, { type User } from '../data/mockUsers';
import { userCache } from '../services/cacheService';
import { asyncQueue } from '../services/asyncQueue';

const router = Router();

/**
 * GET /cache-status
 * Get cache statistics
 */
router.get('/cache-status', (_req: Request, res: Response): void => {
    const stats = userCache.getStats();
    const avgResponseTime = userCache.getAverageResponseTime();
    const queueStats = asyncQueue.getStats();

    res.json({
        cache: {
            size: stats.size,
            hits: stats.hits,
            misses: stats.misses,
            hitRate: stats.hits + stats.misses > 0
                ? `${((stats.hits / (stats.hits + stats.misses)) * 100).toFixed(2)}%`
                : '0%',
            averageResponseTime: `${avgResponseTime.toFixed(2)}ms`,
            totalRequests: stats.requestCount
        },
        asyncQueue: {
            activeRequests: queueStats.activeRequests,
            pendingQueues: queueStats.pendingQueues,
            totalPending: queueStats.totalPending
        }
    });
});

/**
 * DELETE /cache
 * Clear all cached data
 */
router.delete('/cache', (_req: Request, res: Response): void => {
    const statsBefore = userCache.getStats();
    userCache.clear();

    console.log(`[API] DELETE /cache - Cleared ${statsBefore.size} entries`);

    res.json({
        message: 'Cache cleared successfully',
        entriesCleared: statsBefore.size
    });
});

/**
 * GET /users/:id
 * Fetch a user by ID, using cache and async queue
 */
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const userId = parseInt(req.params.id || '', 10);

    if (isNaN(userId)) {
        res.status(400).json({ error: 'Invalid user ID' });
        return;
    }

    const cacheKey = `user:${userId}`;

    try {
        // Check cache first
        const cachedUser = userCache.get(cacheKey);

        if (cachedUser) {
            const responseTime = Date.now() - startTime;
            userCache.recordResponseTime(responseTime);
            console.log(`[API] GET /users/${userId} - Cache hit (${responseTime}ms)`);

            res.json({
                data: cachedUser,
                cached: true,
                responseTime: `${responseTime}ms`
            });
            return;
        }

        // If not in cache, fetch from "database" using async queue
        console.log(`[API] GET /users/${userId} - Cache miss, fetching from database`);

        const user = await asyncQueue.simulateDatabaseFetch<User>(
            cacheKey,
            () => mockUsers[userId] || null
        );

        if (!user) {
            const responseTime = Date.now() - startTime;
            userCache.recordResponseTime(responseTime);
            console.log(`[API] GET /users/${userId} - User not found (${responseTime}ms)`);

            res.status(404).json({
                error: 'User not found',
                responseTime: `${responseTime}ms`
            });
            return;
        }

        // Store in cache
        userCache.set(cacheKey, user);

        const responseTime = Date.now() - startTime;
        userCache.recordResponseTime(responseTime);
        console.log(`[API] GET /users/${userId} - Success (${responseTime}ms)`);

        res.json({
            data: user,
            cached: false,
            responseTime: `${responseTime}ms`
        });
    } catch (error) {
        const responseTime = Date.now() - startTime;
        console.error(`[API] GET /users/${userId} - Error:`, error);

        res.status(500).json({
            error: 'Internal server error',
            responseTime: `${responseTime}ms`
        });
    }
});

/**
 * POST /users
 * Create a new user
 */
router.post('/', (req: Request, res: Response): void => {
    const startTime = Date.now();
    const { name, email } = req.body as Partial<User>;

    if (!name || !email) {
        res.status(400).json({ error: 'Name and email are required' });
        return;
    }

    // Generate new user ID
    const userIds = Object.keys(mockUsers).map(Number);
    const newId = Math.max(...userIds, 0) + 1;

    const newUser: User = {
        id: newId,
        name,
        email
    };

    // Add to mock data
    mockUsers[newId] = newUser;

    // Add to cache
    const cacheKey = `user:${newId}`;
    userCache.set(cacheKey, newUser);

    const responseTime = Date.now() - startTime;
    console.log(`[API] POST /users - Created user ${newId} (${responseTime}ms)`);

    res.status(201).json({
        data: newUser,
        message: 'User created successfully',
        responseTime: `${responseTime}ms`
    });
});

export default router;
