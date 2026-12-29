import mongoose, { Document } from 'mongoose';
export interface IPostAnalytics extends Document {
    postId: string;
    views: {
        total: number;
        unique: number;
        byDate: Map<string, number>;
    };
    engagement: {
        likes: number;
        comments: number;
        shares: number;
        saves: number;
        clickThroughRate: number;
    };
    demographics: {
        ageGroups: Map<string, number>;
        genderDistribution: Map<string, number>;
        topLocations: Array<{
            location: string;
            count: number;
        }>;
    };
    reachMetrics: {
        organic: number;
        viral: number;
        promoted: number;
    };
    timestamp: Date;
}
export declare const PostAnalytics: mongoose.Model<IPostAnalytics, {}, {}, {}, mongoose.Document<unknown, {}, IPostAnalytics> & IPostAnalytics & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IUserActivity extends Document {
    userId: string;
    activityType: string;
    entityType?: string;
    entityId?: string;
    metadata: Record<string, any>;
    deviceInfo: {
        deviceType: string;
        os: string;
        browser: string;
    };
    location: {
        country?: string;
        city?: string;
        coordinates?: {
            lat: number;
            lng: number;
        };
    };
    timestamp: Date;
}
export declare const UserActivity: mongoose.Model<IUserActivity, {}, {}, {}, mongoose.Document<unknown, {}, IUserActivity> & IUserActivity & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IMediaMetadata extends Document {
    mediaId: string;
    userId: string;
    s3Key: string;
    s3Bucket: string;
    cloudFrontUrl?: string;
    mediaType: 'image' | 'video' | 'audio' | 'document';
    mimeType: string;
    fileSize: number;
    dimensions?: {
        width: number;
        height: number;
    };
    duration?: number;
    processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
    thumbnailUrl?: string;
    metadata: {
        originalName?: string;
        uploadedFrom?: string;
        compressionApplied?: boolean;
        watermarked?: boolean;
    };
    uploadedAt: Date;
    expiresAt?: Date;
}
export declare const MediaMetadata: mongoose.Model<IMediaMetadata, {}, {}, {}, mongoose.Document<unknown, {}, IMediaMetadata> & IMediaMetadata & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IStreamSession extends Document {
    streamId: string;
    userId: string;
    title: string;
    description?: string;
    status: 'scheduled' | 'live' | 'ended' | 'cancelled';
    streamUrl?: string;
    rtmpUrl?: string;
    playbackUrl?: string;
    viewers: {
        current: number;
        peak: number;
        total: number;
        concurrent: Array<{
            userId: string;
            joinedAt: Date;
            leftAt?: Date;
        }>;
    };
    engagement: {
        likes: number;
        comments: number;
        shares: number;
        donations: number;
        totalDonationAmount: number;
    };
    quality: {
        resolution: string;
        frameRate: number;
        bitrate: number;
    };
    startTime?: Date;
    endTime?: Date;
    duration?: number;
    recordingUrl?: string;
    thumbnailUrl?: string;
    createdAt: Date;
}
export declare const StreamSession: mongoose.Model<IStreamSession, {}, {}, {}, mongoose.Document<unknown, {}, IStreamSession> & IStreamSession & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IChatMessage extends Document {
    conversationId: string;
    senderId: string;
    recipientId: string;
    message: string;
    messageType: 'text' | 'image' | 'video' | 'voice' | 'file' | 'location';
    mediaUrl?: string;
    reactions: Map<string, string[]>;
    isRead: boolean;
    readAt?: Date;
    isDeleted: boolean;
    deletedBy?: string[];
    replyTo?: string;
    forwardedFrom?: string;
    timestamp: Date;
}
export declare const ChatMessage: mongoose.Model<IChatMessage, {}, {}, {}, mongoose.Document<unknown, {}, IChatMessage> & IChatMessage & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface ISearchIndex extends Document {
    entityType: 'user' | 'post' | 'group' | 'event' | 'business';
    entityId: string;
    content: string;
    tags: string[];
    metadata: Record<string, any>;
    popularity: number;
    lastUpdated: Date;
}
export declare const SearchIndex: mongoose.Model<ISearchIndex, {}, {}, {}, mongoose.Document<unknown, {}, ISearchIndex> & ISearchIndex & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IGamingProfile extends Document {
    userId: string;
    level: number;
    experiencePoints: number;
    games: Map<string, {
        gamesPlayed: number;
        gamesWon: number;
        highScore: number;
        totalPlayTime: number;
        lastPlayed: Date;
    }>;
    achievements: Array<{
        achievementId: string;
        name: string;
        unlockedAt: Date;
        rarity: string;
    }>;
    leaderboardRanks: Map<string, number>;
    stats: {
        totalGames: number;
        totalWins: number;
        winRate: number;
        totalPlayTime: number;
    };
    updatedAt: Date;
}
export declare const GamingProfile: mongoose.Model<IGamingProfile, {}, {}, {}, mongoose.Document<unknown, {}, IGamingProfile> & IGamingProfile & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IFeedCache extends Document {
    userId: string;
    feedType: 'home' | 'trending' | 'following' | 'discover';
    posts: Array<{
        postId: string;
        score: number;
        timestamp: Date;
    }>;
    lastGenerated: Date;
    expiresAt: Date;
}
export declare const FeedCache: mongoose.Model<IFeedCache, {}, {}, {}, mongoose.Document<unknown, {}, IFeedCache> & IFeedCache & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IMarketplaceListing extends Document {
    listingId: string;
    sellerId: string;
    title: string;
    description: string;
    category: string;
    price: number;
    currency: string;
    images: string[];
    condition: string;
    location: string;
    status: 'active' | 'sold' | 'removed';
    views: number;
    saves: number;
    inquiries: number;
    tags: string[];
    createdAt: Date;
    updatedAt: Date;
}
export declare const MarketplaceListing: mongoose.Model<IMarketplaceListing, {}, {}, {}, mongoose.Document<unknown, {}, IMarketplaceListing> & IMarketplaceListing & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IRecommendation extends Document {
    userId: string;
    recommendationType: 'user' | 'post' | 'group' | 'event' | 'dating';
    recommendations: Array<{
        entityId: string;
        score: number;
        reason: string[];
    }>;
    generatedAt: Date;
    expiresAt: Date;
}
export declare const Recommendation: mongoose.Model<IRecommendation, {}, {}, {}, mongoose.Document<unknown, {}, IRecommendation> & IRecommendation & {
    _id: mongoose.Types.ObjectId;
}, any>;
export interface IErrorLog extends Document {
    errorId: string;
    errorType: string;
    message: string;
    stack?: string;
    userId?: string;
    endpoint?: string;
    method?: string;
    requestData?: Record<string, any>;
    responseStatus?: number;
    severity: 'low' | 'medium' | 'high' | 'critical';
    environment: 'development' | 'staging' | 'production';
    timestamp: Date;
}
export declare const ErrorLog: mongoose.Model<IErrorLog, {}, {}, {}, mongoose.Document<unknown, {}, IErrorLog> & IErrorLog & {
    _id: mongoose.Types.ObjectId;
}, any>;
