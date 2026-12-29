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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ErrorLog = exports.Recommendation = exports.MarketplaceListing = exports.FeedCache = exports.GamingProfile = exports.SearchIndex = exports.ChatMessage = exports.StreamSession = exports.MediaMetadata = exports.UserActivity = exports.PostAnalytics = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const PostAnalyticsSchema = new mongoose_1.Schema({
    postId: { type: String, required: true, index: true },
    views: {
        total: { type: Number, default: 0 },
        unique: { type: Number, default: 0 },
        byDate: { type: Map, of: Number, default: new Map() }
    },
    engagement: {
        likes: { type: Number, default: 0 },
        comments: { type: Number, default: 0 },
        shares: { type: Number, default: 0 },
        saves: { type: Number, default: 0 },
        clickThroughRate: { type: Number, default: 0 }
    },
    demographics: {
        ageGroups: { type: Map, of: Number, default: new Map() },
        genderDistribution: { type: Map, of: Number, default: new Map() },
        topLocations: [{ location: String, count: Number }]
    },
    reachMetrics: {
        organic: { type: Number, default: 0 },
        viral: { type: Number, default: 0 },
        promoted: { type: Number, default: 0 }
    },
    timestamp: { type: Date, default: Date.now }
}, {
    timestamps: true,
    collection: 'post_analytics'
});
PostAnalyticsSchema.index({ postId: 1, timestamp: -1 });
exports.PostAnalytics = mongoose_1.default.model('PostAnalytics', PostAnalyticsSchema);
const UserActivitySchema = new mongoose_1.Schema({
    userId: { type: String, required: true, index: true },
    activityType: { type: String, required: true, index: true },
    entityType: String,
    entityId: String,
    metadata: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    deviceInfo: {
        deviceType: String,
        os: String,
        browser: String
    },
    location: {
        country: String,
        city: String,
        coordinates: {
            lat: Number,
            lng: Number
        }
    },
    timestamp: { type: Date, default: Date.now, index: true }
}, {
    timestamps: true,
    collection: 'user_activities'
});
UserActivitySchema.index({ timestamp: 1 }, { expireAfterSeconds: 7776000 });
exports.UserActivity = mongoose_1.default.model('UserActivity', UserActivitySchema);
const MediaMetadataSchema = new mongoose_1.Schema({
    mediaId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    s3Key: { type: String, required: true },
    s3Bucket: { type: String, required: true },
    cloudFrontUrl: String,
    mediaType: { type: String, enum: ['image', 'video', 'audio', 'document'], required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    dimensions: {
        width: Number,
        height: Number
    },
    duration: Number,
    processingStatus: {
        type: String,
        enum: ['pending', 'processing', 'completed', 'failed'],
        default: 'pending'
    },
    thumbnailUrl: String,
    metadata: {
        originalName: String,
        uploadedFrom: String,
        compressionApplied: Boolean,
        watermarked: Boolean
    },
    uploadedAt: { type: Date, default: Date.now },
    expiresAt: Date
}, {
    timestamps: true,
    collection: 'media_metadata'
});
MediaMetadataSchema.index({ userId: 1, uploadedAt: -1 });
MediaMetadataSchema.index({ mediaType: 1 });
exports.MediaMetadata = mongoose_1.default.model('MediaMetadata', MediaMetadataSchema);
const StreamSessionSchema = new mongoose_1.Schema({
    streamId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: String,
    status: {
        type: String,
        enum: ['scheduled', 'live', 'ended', 'cancelled'],
        default: 'scheduled',
        index: true
    },
    streamUrl: String,
    rtmpUrl: String,
    playbackUrl: String,
    viewers: {
        current: { type: Number, default: 0 },
        peak: { type: Number, default: 0 },
        total: { type: Number, default: 0 },
        concurrent: [{
                userId: String,
                joinedAt: Date,
                leftAt: Date
            }]
    },
    engagement: {
        likes: { type: Number, default: 0 },
        comments: { type: Number, default: 0 },
        shares: { type: Number, default: 0 },
        donations: { type: Number, default: 0 },
        totalDonationAmount: { type: Number, default: 0 }
    },
    quality: {
        resolution: String,
        frameRate: Number,
        bitrate: Number
    },
    startTime: Date,
    endTime: Date,
    duration: Number,
    recordingUrl: String,
    thumbnailUrl: String,
    createdAt: { type: Date, default: Date.now }
}, {
    timestamps: true,
    collection: 'stream_sessions'
});
StreamSessionSchema.index({ userId: 1, status: 1 });
StreamSessionSchema.index({ startTime: -1 });
exports.StreamSession = mongoose_1.default.model('StreamSession', StreamSessionSchema);
const ChatMessageSchema = new mongoose_1.Schema({
    conversationId: { type: String, required: true, index: true },
    senderId: { type: String, required: true, index: true },
    recipientId: { type: String, required: true, index: true },
    message: String,
    messageType: {
        type: String,
        enum: ['text', 'image', 'video', 'voice', 'file', 'location'],
        default: 'text'
    },
    mediaUrl: String,
    reactions: { type: Map, of: [String], default: new Map() },
    isRead: { type: Boolean, default: false },
    readAt: Date,
    isDeleted: { type: Boolean, default: false },
    deletedBy: [String],
    replyTo: String,
    forwardedFrom: String,
    timestamp: { type: Date, default: Date.now, index: true }
}, {
    timestamps: true,
    collection: 'chat_messages'
});
ChatMessageSchema.index({ conversationId: 1, timestamp: -1 });
ChatMessageSchema.index({ timestamp: 1 }, { expireAfterSeconds: 31536000 });
exports.ChatMessage = mongoose_1.default.model('ChatMessage', ChatMessageSchema);
const SearchIndexSchema = new mongoose_1.Schema({
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    content: { type: String, required: true },
    tags: [{ type: String, index: true }],
    metadata: mongoose_1.Schema.Types.Mixed,
    popularity: { type: Number, default: 0, index: true },
    lastUpdated: { type: Date, default: Date.now }
}, {
    timestamps: true,
    collection: 'search_index'
});
SearchIndexSchema.index({ content: 'text', tags: 'text' });
SearchIndexSchema.index({ entityType: 1, popularity: -1 });
exports.SearchIndex = mongoose_1.default.model('SearchIndex', SearchIndexSchema);
const GamingProfileSchema = new mongoose_1.Schema({
    userId: { type: String, required: true, unique: true, index: true },
    level: { type: Number, default: 1 },
    experiencePoints: { type: Number, default: 0 },
    games: { type: Map, of: mongoose_1.Schema.Types.Mixed, default: new Map() },
    achievements: [{
            achievementId: String,
            name: String,
            unlockedAt: Date,
            rarity: String
        }],
    leaderboardRanks: { type: Map, of: Number, default: new Map() },
    stats: {
        totalGames: { type: Number, default: 0 },
        totalWins: { type: Number, default: 0 },
        winRate: { type: Number, default: 0 },
        totalPlayTime: { type: Number, default: 0 }
    },
    updatedAt: { type: Date, default: Date.now }
}, {
    timestamps: true,
    collection: 'gaming_profiles'
});
exports.GamingProfile = mongoose_1.default.model('GamingProfile', GamingProfileSchema);
const FeedCacheSchema = new mongoose_1.Schema({
    userId: { type: String, required: true, index: true },
    feedType: {
        type: String,
        enum: ['home', 'trending', 'following', 'discover'],
        required: true
    },
    posts: [{
            postId: String,
            score: Number,
            timestamp: Date
        }],
    lastGenerated: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true }
}, {
    timestamps: true,
    collection: 'feed_cache'
});
FeedCacheSchema.index({ userId: 1, feedType: 1 }, { unique: true });
FeedCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
exports.FeedCache = mongoose_1.default.model('FeedCache', FeedCacheSchema);
const MarketplaceListingSchema = new mongoose_1.Schema({
    listingId: { type: String, required: true, unique: true, index: true },
    sellerId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true, index: true },
    price: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    images: [String],
    condition: String,
    location: { type: String, index: true },
    status: {
        type: String,
        enum: ['active', 'sold', 'removed'],
        default: 'active',
        index: true
    },
    views: { type: Number, default: 0 },
    saves: { type: Number, default: 0 },
    inquiries: { type: Number, default: 0 },
    tags: [{ type: String, index: true }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
}, {
    timestamps: true,
    collection: 'marketplace_listings'
});
MarketplaceListingSchema.index({ title: 'text', description: 'text', tags: 'text' });
exports.MarketplaceListing = mongoose_1.default.model('MarketplaceListing', MarketplaceListingSchema);
const RecommendationSchema = new mongoose_1.Schema({
    userId: { type: String, required: true, index: true },
    recommendationType: {
        type: String,
        enum: ['user', 'post', 'group', 'event', 'dating'],
        required: true
    },
    recommendations: [{
            entityId: String,
            score: Number,
            reason: [String]
        }],
    generatedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true }
}, {
    timestamps: true,
    collection: 'recommendations'
});
RecommendationSchema.index({ userId: 1, recommendationType: 1 }, { unique: true });
RecommendationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
exports.Recommendation = mongoose_1.default.model('Recommendation', RecommendationSchema);
const ErrorLogSchema = new mongoose_1.Schema({
    errorId: { type: String, required: true, unique: true },
    errorType: { type: String, required: true, index: true },
    message: { type: String, required: true },
    stack: String,
    userId: { type: String, index: true },
    endpoint: String,
    method: String,
    requestData: mongoose_1.Schema.Types.Mixed,
    responseStatus: Number,
    severity: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical'],
        default: 'medium',
        index: true
    },
    environment: {
        type: String,
        enum: ['development', 'staging', 'production'],
        required: true
    },
    timestamp: { type: Date, default: Date.now, index: true }
}, {
    timestamps: true,
    collection: 'error_logs'
});
ErrorLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 2592000 });
exports.ErrorLog = mongoose_1.default.model('ErrorLog', ErrorLogSchema);
//# sourceMappingURL=index.js.map