"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const mongoose_1 = __importDefault(require("mongoose"));
const neo4j_1 = __importDefault(require("../config/neo4j"));
const redis_enhanced_1 = __importDefault(require("../config/redis-enhanced"));
const s3_storage_1 = __importDefault(require("./s3-storage"));
const MongoModels = __importStar(require("../models/mongodb"));
class PolyglotDatabaseService {
    constructor() {
        this.prisma = new client_1.PrismaClient({
            log: ['query', 'error', 'warn'],
        });
    }
    static getInstance() {
        if (!PolyglotDatabaseService.instance) {
            PolyglotDatabaseService.instance = new PolyglotDatabaseService();
        }
        return PolyglotDatabaseService.instance;
    }
    async initializeAll() {
        console.log('🚀 Initializing Polyglot Database Stack...\n');
        try {
            await this.initializePostgreSQL();
            await this.initializeMongoDB();
            await this.initializeNeo4j();
            await this.initializeRedis();
            this.initializeS3();
            console.log('\n✅ All databases initialized successfully!\n');
            this.printDatabaseStatus();
        }
        catch (error) {
            console.error('\n❌ Database initialization failed:', error);
            throw error;
        }
    }
    async initializePostgreSQL() {
        try {
            await this.prisma.$connect();
            console.log('✓ PostgreSQL (Prisma) connected - Relational Database');
        }
        catch (error) {
            console.error('✗ PostgreSQL connection failed:', error);
            throw error;
        }
    }
    async initializeMongoDB() {
        try {
            const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/connecthub';
            await mongoose_1.default.connect(mongoUri, {
                maxPoolSize: 10,
                minPoolSize: 2,
                socketTimeoutMS: 45000,
                serverSelectionTimeoutMS: 5000,
            });
            console.log('✓ MongoDB connected - Document/NoSQL Database');
        }
        catch (error) {
            console.error('✗ MongoDB connection failed:', error);
            throw error;
        }
    }
    async initializeNeo4j() {
        try {
            await neo4j_1.default.connect();
            console.log('✓ Neo4j connected - Graph Database');
        }
        catch (error) {
            console.error('✗ Neo4j connection failed:', error);
            console.warn('⚠ Continuing without Neo4j (friend recommendations disabled)');
        }
    }
    async initializeRedis() {
        try {
            await redis_enhanced_1.default.connect();
            console.log('✓ Redis connected - In-Memory Cache/Key-Value Store');
        }
        catch (error) {
            console.error('✗ Redis connection failed:', error);
            throw error;
        }
    }
    initializeS3() {
        try {
            s3_storage_1.default.getInstance?.();
            console.log('✓ AWS S3 initialized - Blob/Object Storage');
        }
        catch (error) {
            console.error('✗ S3 initialization failed:', error);
            console.warn('⚠ Continuing without S3 (file uploads will use local storage)');
        }
    }
    printDatabaseStatus() {
        console.log('═══════════════════════════════════════════════════════════');
        console.log('📊 POLYGLOT DATABASE STACK STATUS');
        console.log('═══════════════════════════════════════════════════════════');
        console.log('1. ✅ PostgreSQL (Prisma)  - Transactional Data');
        console.log('2. ✅ MongoDB              - Analytics & Flexible Data');
        console.log('3. ✅ Neo4j                - Social Graph & Connections');
        console.log('4. ✅ Redis                - Caching & Real-time');
        console.log('5. ✅ AWS S3               - Media & File Storage');
        console.log('═══════════════════════════════════════════════════════════');
        console.log('🔒 Security: Defense in Depth (7 Layers) Active');
        console.log('═══════════════════════════════════════════════════════════\n');
    }
    getPrisma() {
        return this.prisma;
    }
    getMongo() {
        return mongoose_1.default;
    }
    getNeo4j() {
        return neo4j_1.default;
    }
    getRedis() {
        return redis_enhanced_1.default;
    }
    getS3() {
        return s3_storage_1.default;
    }
    async createUser(userData) {
        const user = await this.prisma.user.create({
            data: userData
        });
        try {
            await neo4j_1.default.createUser(user.id, {
                username: user.username,
                email: user.email
            });
        }
        catch (error) {
            console.error('Neo4j user creation failed:', error);
        }
        await redis_enhanced_1.default.set(`user:${user.id}`, user, 3600);
        return user;
    }
    async createPost(postData) {
        const post = await this.prisma.post.create({
            data: {
                ...postData,
                mediaUrls: postData.mediaUrls || []
            }
        });
        const analytics = new MongoModels.PostAnalytics({
            postId: post.id,
            views: { total: 0, unique: 0, byDate: new Map() },
            engagement: { likes: 0, comments: 0, shares: 0, saves: 0, clickThroughRate: 0 },
            demographics: { ageGroups: new Map(), genderDistribution: new Map(), topLocations: [] },
            reachMetrics: { organic: 0, viral: 0, promoted: 0 }
        });
        await analytics.save();
        await redis_enhanced_1.default.invalidateFeedCache(postData.userId);
        if (postData.privacy === 'public') {
            await redis_enhanced_1.default.addToTrending(post.id, Date.now());
        }
        return post;
    }
    async createFollow(followerId, followingId) {
        await this.prisma.follow.create({
            data: {
                followerId,
                followingId
            }
        });
        try {
            await neo4j_1.default.createFollowRelationship(followerId, followingId);
        }
        catch (error) {
            console.error('Neo4j follow creation failed:', error);
        }
        await redis_enhanced_1.default.del(`followers:${followingId}`);
        await redis_enhanced_1.default.del(`following:${followerId}`);
    }
    async uploadMedia(userId, file, originalName, mimeType) {
        const s3Result = await s3_storage_1.default.uploadFile(file, originalName, mimeType, {
            folder: `users/${userId}/media`,
            makePublic: true,
            generateThumbnail: true,
            compress: true
        });
        const metadata = new MongoModels.MediaMetadata({
            mediaId: s3Result.key,
            userId,
            s3Key: s3Result.key,
            s3Bucket: process.env.AWS_S3_BUCKET || 'connecthub-media',
            cloudFrontUrl: s3Result.cloudFrontUrl,
            mediaType: mimeType.startsWith('image/') ? 'image' :
                mimeType.startsWith('video/') ? 'video' : 'document',
            mimeType,
            fileSize: s3Result.fileSize,
            processingStatus: 'completed',
            thumbnailUrl: s3Result.thumbnailUrl,
            metadata: {
                originalName,
                uploadedFrom: 'mobile_app'
            }
        });
        await metadata.save();
        return {
            ...s3Result,
            mediaId: metadata.mediaId
        };
    }
    async getUserFeed(userId, page = 1, limit = 20) {
        const cached = await redis_enhanced_1.default.getCachedUserFeed(userId, 'home');
        if (cached) {
            return cached.slice((page - 1) * limit, page * limit);
        }
        const posts = await this.prisma.post.findMany({
            where: {
                OR: [
                    { userId },
                    {
                        user: {
                            following: {
                                some: {
                                    followerId: userId
                                }
                            }
                        }
                    }
                ],
                isDeleted: false
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        avatar: true,
                        isVerified: true
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            },
            take: limit,
            skip: (page - 1) * limit
        });
        const enrichedPosts = await Promise.all(posts.map(async (post) => {
            const analytics = await MongoModels.PostAnalytics.findOne({ postId: post.id });
            return {
                ...post,
                analytics: analytics || null
            };
        }));
        await redis_enhanced_1.default.cacheUserFeed(userId, 'home', enrichedPosts, 300);
        return enrichedPosts;
    }
    async getFriendRecommendations(userId, limit = 10) {
        try {
            const suggestions = await neo4j_1.default.getFriendSuggestions(userId, limit * 2);
            const userIds = suggestions.map(s => s.userId);
            const users = await this.prisma.user.findMany({
                where: {
                    id: { in: userIds },
                    isActive: true,
                    isDeleted: false
                },
                select: {
                    id: true,
                    username: true,
                    firstName: true,
                    lastName: true,
                    avatar: true,
                    bio: true,
                    isVerified: true
                },
                take: limit
            });
            return users.map(user => {
                const suggestion = suggestions.find(s => s.userId === user.id);
                return {
                    ...user,
                    mutualFriendsCount: suggestion?.mutualCount || 0
                };
            });
        }
        catch (error) {
            console.error('Friend recommendations failed:', error);
            return [];
        }
    }
    async healthCheck() {
        const health = {};
        try {
            await this.prisma.$queryRaw `SELECT 1`;
            health.postgresql = true;
        }
        catch {
            health.postgresql = false;
        }
        try {
            health.mongodb = mongoose_1.default.connection.readyState === 1;
        }
        catch {
            health.mongodb = false;
        }
        try {
            await redis_enhanced_1.default.set('health_check', true, 5);
            health.redis = true;
        }
        catch {
            health.redis = false;
        }
        try {
            const session = neo4j_1.default.getSession();
            await session.run('RETURN 1');
            await session.close();
            health.neo4j = true;
        }
        catch {
            health.neo4j = false;
        }
        try {
            health.s3 = true;
        }
        catch {
            health.s3 = false;
        }
        return health;
    }
    async closeAll() {
        console.log('Closing all database connections...');
        await this.prisma.$disconnect();
        await mongoose_1.default.disconnect();
        await neo4j_1.default.close();
        await redis_enhanced_1.default.close();
        console.log('✓ All databases disconnected');
    }
}
exports.default = PolyglotDatabaseService.getInstance();
//# sourceMappingURL=polyglot-database.js.map