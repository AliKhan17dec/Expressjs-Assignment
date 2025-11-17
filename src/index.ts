import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import userRoutes from './routes/users';
import { rateLimiter } from './middleware/rateLimiter';

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
});

// Apply rate limiter to all routes
app.use(rateLimiter.middleware());

// Routes
app.use('/users', userRoutes);

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Root endpoint
app.get('/', (_req: Request, res: Response) => {
    res.json({
        message: 'Express User API with TypeScript',
        version: '1.0.0',
        endpoints: {
            'GET /users/:id': 'Get user by ID',
            'POST /users': 'Create a new user',
            'GET /users/cache-status': 'Get cache statistics',
            'DELETE /users/cache': 'Clear cache',
            'GET /health': 'Health check'
        }
    });
});

// 404 handler
app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Error]', err);
    res.status(500).json({
        error: 'Internal server error',
        message: err.message
    });
});

// Start server
app.listen(PORT, () => {
    console.log('='.repeat(50));
    console.log(`🚀 Express User API Server`);
    console.log(`📡 Server running on http://localhost:${PORT}`);
    console.log(`⏱️  Started at ${new Date().toISOString()}`);
    console.log('='.repeat(50));
    console.log('✅ Features enabled:');
    console.log('   - LRU Cache (60s TTL)');
    console.log('   - Rate Limiting (10 req/min, 5 req/10s burst)');
    console.log('   - Async Queue Processing');
    console.log('   - CORS enabled');
    console.log('='.repeat(50));
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('\\n🛑 SIGTERM received, shutting down gracefully...');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('\\n🛑 SIGINT received, shutting down gracefully...');
    process.exit(0);
});
