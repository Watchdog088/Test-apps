import Redis from 'ioredis';
declare class RedisService {
    private client;
    private publisher;
    private subscriber;
    private static instance;
    private constructor();
    static getInstance(): RedisService;
    connect(): Promise<void>;
    getClient(): Redis;
    getPublisher(): Redis;
    getSubscriber(): Redis;
    close(): Promise<void>;
    set(key: string, value: any, expiryInSeconds?: number): Promise<void>;
    get<T = any>(key: string): Promise<T | null>;
    del(key: string): Promise<void>;
    exists(key: string): Promise<boolean>;
    hset(key: string, field: string, value: any): Promise<void>;
    hget<T = any>(key: string, field: string): Promise<T | null>;
    hgetall<T = Record<string, any>>(key: string): Promise<T | null>;
    setSession(sessionToken: string, userId: string, expiryInSeconds?: number): Promise<void>;
    getSession(sessionToken: string): Promise<{
        userId: string;
    } | null>;
    deleteSession(sessionToken: string): Promise<void>;
    incrementRateLimit(key: string, windowInSeconds: number): Promise<number>;
    checkRateLimit(identifier: string, maxRequests: number, windowInSeconds: number): Promise<{
        allowed: boolean;
        remaining: number;
    }>;
    incrementCounter(key: string, by?: number): Promise<number>;
    decrementCounter(key: string, by?: number): Promise<number>;
    getCounter(key: string): Promise<number>;
    publish(channel: string, message: any): Promise<void>;
    subscribe(channel: string, callback: (message: any) => void): Promise<void>;
    unsubscribe(channel: string): Promise<void>;
    setUserOnline(userId: string, expiryInSeconds?: number): Promise<void>;
    setUserOffline(userId: string): Promise<void>;
    isUserOnline(userId: string): Promise<boolean>;
    getOnlineUsersCount(): Promise<number>;
    cacheUserFeed(userId: string, feedType: string, posts: any[], ttl?: number): Promise<void>;
    getCachedUserFeed(userId: string, feedType: string): Promise<any[] | null>;
    invalidateFeedCache(userId: string): Promise<void>;
    addToTrending(postId: string, score: number): Promise<void>;
    getTrendingPosts(limit?: number): Promise<string[]>;
    updateLeaderboard(leaderboardName: string, userId: string, score: number): Promise<void>;
    getLeaderboard(leaderboardName: string, limit?: number): Promise<Array<{
        userId: string;
        score: number;
    }>>;
    getUserRank(leaderboardName: string, userId: string): Promise<number | null>;
}
declare const _default: RedisService;
export default _default;
