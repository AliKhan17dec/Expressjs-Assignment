# Express User API - TypeScript Backend

A complete Express.js backend project in TypeScript featuring LRU caching, rate limiting, async request processing, and user management APIs.

## Features

- ✅ **Express.js Server** with TypeScript
- ✅ **LRU Cache** with 60-second TTL and automatic cleanup
- ✅ **Rate Limiting** (10 requests/minute, 5 requests/10 seconds burst)
- ✅ **Async Queue Processing** to prevent duplicate database fetches
- ✅ **CORS Enabled**
- ✅ **Request Logging**
- ✅ **Mock User Data** with in-memory storage
- ✅ **Cache Statistics** tracking hits, misses, and response times

## Project Structure

```
express-user-api/
├── src/
│   ├── index.ts                 # Main server entry point
│   ├── data/
│   │   └── mockUsers.ts         # Mock user data
│   ├── services/
│   │   ├── cacheService.ts      # LRU cache implementation
│   │   └── asyncQueue.ts        # Async request queue
│   ├── middleware/
│   │   └── rateLimiter.ts       # Rate limiting middleware
│   └── routes/
│       └── users.ts             # User API routes
├── package.json
└── tsconfig.json
```

## Prerequisites

- Node.js (v18 or higher recommended)
- npm or yarn

## Installation

1. Clone the repository (or navigate to the project directory):
```bash
cd express-user-api
```

2. Install dependencies:
```bash
npm install
```

## Running the Application

### Development Mode (with auto-reload)
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm start
```

The server will start on `http://localhost:3000`

## API Endpoints

### 1. Get User by ID
**GET** `/users/:id`

Fetches a user by ID. Uses cache if available, otherwise fetches from mock database with 200ms delay.

**Example:**
```bash
curl http://localhost:3000/users/1
```

**Response:**
```json
{
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com"
  },
  "cached": false,
  "responseTime": "205ms"
}
```

### 2. Create New User
**POST** `/users`

Creates a new user and adds it to the mock database and cache.

**Example:**
```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Bob Williams","email":"bob@example.com"}'
```

**Response:**
```json
{
  "data": {
    "id": 4,
    "name": "Bob Williams",
    "email": "bob@example.com"
  },
  "message": "User created successfully",
  "responseTime": "2ms"
}
```

### 3. Get Cache Status
**GET** `/users/cache-status`

Returns cache statistics including hits, misses, size, and average response time.

**Example:**
```bash
curl http://localhost:3000/users/cache-status
```

**Response:**
```json
{
  "cache": {
    "size": 3,
    "hits": 5,
    "misses": 3,
    "hitRate": "62.50%",
    "averageResponseTime": "89.25ms",
    "totalRequests": 8
  },
  "asyncQueue": {
    "activeRequests": 0,
    "pendingQueues": 0,
    "totalPending": 0
  }
}
```

### 4. Clear Cache
**DELETE** `/users/cache`

Clears all cached data.

**Example:**
```bash
curl -X DELETE http://localhost:3000/users/cache
```

**Response:**
```json
{
  "message": "Cache cleared successfully",
  "entriesCleared": 3
}
```

### 5. Health Check
**GET** `/health`

Returns server health status.

**Example:**
```bash
curl http://localhost:3000/health
```

### 6. API Info
**GET** `/`

Returns API information and available endpoints.

**Example:**
```bash
curl http://localhost:3000/
```

## Testing the API

### Test Rate Limiting

The rate limiter allows:
- **10 requests per minute**
- **5 requests per 10 seconds (burst)**

Test the burst limit:
```bash
# Send 6 requests quickly - the 6th should be rate limited
for i in {1..6}; do
  curl http://localhost:3000/users/1
  echo ""
done
```

Expected: The 6th request returns HTTP 429 (Too Many Requests)

### Test Caching

```bash
# First request (cache miss - ~200ms)
curl http://localhost:3000/users/1

# Second request (cache hit - ~1-2ms)
curl http://localhost:3000/users/1

# Check cache statistics
curl http://localhost:3000/users/cache-status
```

### Test Concurrent Requests

Multiple simultaneous requests for the same user will only trigger one database fetch:

```bash
# In one terminal
curl http://localhost:3000/users/2 &
curl http://localhost:3000/users/2 &
curl http://localhost:3000/users/2 &
wait
```

Check the logs - you should see only one database fetch with queued requests.

### Test Cache Expiration

```bash
# Get a user to cache it
curl http://localhost:3000/users/1

# Wait 61 seconds for cache to expire
sleep 61

# Request again - should be a cache miss
curl http://localhost:3000/users/1
```

## Features Explained

### 1. LRU Cache
- **TTL:** 60 seconds
- **Automatic cleanup:** Background task runs every 30 seconds
- **Tracking:** Records hits, misses, size, and response times
- **LRU eviction:** Removes oldest entry when cache is full

### 2. Rate Limiting
- **Per-minute limit:** 10 requests
- **Burst limit:** 5 requests per 10 seconds
- **Response headers:** Includes `X-RateLimit-*` headers
- **HTTP 429:** Returns when limit exceeded with retry-after information

### 3. Async Queue
- **Prevents duplicate fetches:** Multiple concurrent requests for the same resource wait for the first fetch
- **200ms delay:** Simulates database latency
- **Queue management:** Tracks active and pending requests

### 4. Logging
All operations are logged to the console:
- Request logging (method, path, timestamp)
- Cache hits/misses
- Rate limiting violations
- Database fetch simulations
- Response times

## Configuration

You can modify the following in the source files:

**Cache Settings** (`src/services/cacheService.ts`):
```typescript
export const userCache = new LRUCache<User>(100, 60); // (maxSize, ttlSeconds)
```

**Rate Limiting** (`src/middleware/rateLimiter.ts`):
```typescript
export const rateLimiter = new RateLimiter(10, 5, 10); 
// (maxRequestsPerMinute, maxBurstRequests, burstWindowSeconds)
```

**Database Delay** (`src/services/asyncQueue.ts`):
```typescript
await new Promise(resolve => setTimeout(resolve, 200)); // 200ms delay
```

**Server Port** (`src/index.ts`):
```typescript
const PORT = 3000;
```

## Development

### Watch Mode
The project uses `ts-node-dev` for development with automatic reloading:
```bash
npm run dev
```

### Type Checking
```bash
npx tsc --noEmit
```

### Build
```bash
npm run build
```

## Technologies Used

- **Express.js** - Web framework
- **TypeScript** - Type-safe JavaScript
- **CORS** - Cross-origin resource sharing
- **ts-node-dev** - Development server with auto-reload

## License

ISC

## Author

Built as a demonstration of Express.js backend best practices with TypeScript.
