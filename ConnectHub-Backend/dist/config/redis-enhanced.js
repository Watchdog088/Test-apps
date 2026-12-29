"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ioredis_1 = __importDefault(require("ioredis"));
class RedisService {
    constructor() {
        this.client = null;
        this.publisher = null;
        this.subscriber = null;
    }
    static getInstance() {
        if (!RedisService.instance) {
            RedisService.instance = new RedisService();
        }
        return RedisService.instance;
    }
    async connect() {
        try {
            const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
            this.client = new ioredis_1.default(redisUrl, {
                retryStrategy: (times) => {
                    const delay = Math.min(times * 50, 2000);
                    return delay;
                },
                maxRetriesPerRequest: 3,
                enableReadyCheck: true,
                enableOfflineQueue: false
            });
            this.publisher = new ioredis_1.default(redisUrl);
            this.subscriber = new ioredis_1.default(redisUrl);
            this.client.on('connect', () => {
                console.log('✓ Redis connected successfully');
            });
            this.client.on('error', (error) => {
                console.error('✗ Redis connection error:', error);
            });
            this.client.on('ready', () => {
                console.log('✓ Redis is ready to accept commands');
            });
        }
        catch (error) {
            console.error('✗ Redis initialization failed:', error);
            throw error;
        }
    }
    getClient() {
        if (!this.client) {
            throw new Error('Redis client not initialized. Call connect() first.');
        }
        return this.client;
    }
    getPublisher() {
        if (!this.publisher) {
            throw new Error('Redis publisher not initialized. Call connect() first.');
        }
        return this.publisher;
    }
    getSubscriber() {
        if (!this.subscriber) {
            throw new Error('Redis subscriber not initialized. Call connect() first.');
        }
        return this.subscriber;
    }
    async close() {
        if (this.client)
            await this.client.quit();
        if (this.publisher)
            await this.publisher.quit();
        if (this.subscriber)
            await this.subscriber.quit();
        console.log('✓ Redis connections closed');
    }
    async set(key, value, expiryInSeconds) {
        const client = this.getClient();
        const serialized = JSON.stringify(value);
        if (expiryInSeconds) {
            await client.setex(key, expiryInSeconds, serialized);
        }
        else {
            await client.set(key, serialized);
        }
    }
    async get(key) {
        const client = this.getClient();
        const data = await client.get(key);
        if (!data)
            return null;
        try {
            return JSON.parse(data);
        }
        catch {
            return data;
        }
    }
    async del(key) {
        const client = this.getClient();
        await client.del(key);
    }
    async exists(key) {
        const client = this.getClient();
        const result = await client.exists(key);
        return result === 1;
    }
    async hset(key, field, value) {
        const client = this.getClient();
        const serialized = JSON.stringify(value);
        await client.hset(key, field, serialized);
    }
    async hget(key, field) {
        const client = this.getClient();
        const data = await client.hget(key, field);
        if (!data)
            return null;
        try {
            return JSON.parse(data);
        }
        catch {
            return data;
        }
    }
    async hgetall(key) {
        const client = this.getClient();
        const data = await client.hgetall(key);
        if (!data || Object.keys(data).length === 0)
            return null;
        const parsed = {};
        for (const [field, value] of Object.entries(data)) {
            try {
                parsed[field] = JSON.parse(value);
            }
            catch {
                parsed[field] = value;
            }
        }
        return parsed;
    }
    async setSession(sessionToken, userId, expiryInSeconds = 86400) {
        await this.set(`session:${sessionToken}`, { userId }, expiryInSeconds);
    }
    async getSession(sessionToken) {
        return await this.get(`session:${sessionToken}`);
    }
    async deleteSession(sessionToken) {
        await this.del(`session:${sessionToken}`);
    }
    async incrementRateLimit(key, windowInSeconds) {
        const client = this.getClient();
        const current = await client.incr(key);
        if (current === 1) {
            await client.expire(key, windowInSeconds);
        }
        return current;
    }
    async checkRateLimit(identifier, maxRequests, windowInSeconds) {
        const key = `ratelimit:${identifier}`;
        const current = await this.incrementRateLimit(key, windowInSeconds);
        return {
            allowed: current <= maxRequests,
            remaining: Math.max(0, maxRequests - current)
        };
    }
    async incrementCounter(key, by = 1) {
        const client = this.getClient();
        return await client.incrby(key, by);
    }
    async decrementCounter(key, by = 1) {
        const client = this.getClient();
        return await client.decrby(key, by);
    }
    async getCounter(key) {
        const client = this.getClient();
        const value = await client.get(key);
        return value ? parseInt(value, 10) : 0;
    }
    async publish(channel, message) {
        const publisher = this.getPublisher();
        await publisher.publish(channel, JSON.stringify(message));
    }
    async subscribe(channel, callback) {
        const subscriber = this.getSubscriber();
        await subscriber.subscribe(channel);
        subscriber.on('message', (ch, msg) => {
            if (ch === channel) {
                try {
                    const parsed = JSON.parse(msg);
                    callback(parsed);
                }
                catch {
                    callback(msg);
                }
            }
        });
    }
    async unsubscribe(channel) {
        const subscriber = this.getSubscriber();
        await subscriber.unsubscribe(channel);
    }
    async setUserOnline(userId, expiryInSeconds = 300) {
        await this.set(`online:${userId}`, true, expiryInSeconds);
    }
    async setUserOffline(userId) {
        await this.del(`online:${userId}`);
    }
    async isUserOnline(userId) {
        return await this.exists(`online:${userId}`);
    }
    async getOnlineUsersCount() {
        const client = this.getClient();
        const keys = await client.keys('online:*');
        return keys.length;
    }
    async cacheUserFeed(userId, feedType, posts, ttl = 300) {
        const key = `feed:${userId}:${feedType}`;
        await this.set(key, posts, ttl);
    }
    async getCachedUserFeed(userId, feedType) {
        const key = `feed:${userId}:${feedType}`;
        return await this.get(key);
    }
    async invalidateFeedCache(userId) {
        const client = this.getClient();
        const keys = await client.keys(`feed:${userId}:*`);
        if (keys.length > 0) {
            await client.del(...keys);
        }
    }
    async addToTrending(postId, score) {
        const client = this.getClient();
        await client.zadd('trending:posts', score, postId);
    }
    async getTrendingPosts(limit = 10) {
        const client = this.getClient();
        return await client.zrevrange('trending:posts', 0, limit - 1);
    }
    async updateLeaderboard(leaderboardName, userId, score) {
        const client = this.getClient();
        await client.zadd(`leaderboard:${leaderboardName}`, score, userId);
    }
    async getLeaderboard(leaderboardName, limit = 10) {
        const client = this.getClient();
        const results = await client.zrevrange(`leaderboard:${leaderboardName}`, 0, limit - 1, 'WITHSCORES');
        const leaderboard = [];
        for (let i = 0; i < results.length; i += 2) {
            leaderboard.push({
                userId: results[i],
                score: parseInt(results[i + 1], 10)
            });
        }
        return leaderboard;
    }
    async getUserRank(leaderboardName, userId) {
        const client = this.getClient();
        const rank = await client.zrevrank(`leaderboard:${leaderboardName}`, userId);
        return rank !== null ? rank + 1 : null;
    }
}
exports.default = RedisService.getInstance();
//# sourceMappingURL=redis-enhanced.js.map