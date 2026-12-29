"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const uuid_1 = require("uuid");
const crypto_1 = __importDefault(require("crypto"));
const logger_1 = __importDefault(require("../config/logger"));
const streaming_1 = require("../types/streaming");
class StreamingService {
    constructor() {
        this.streams = new Map();
        this.viewers = new Map();
        this.messages = new Map();
        this.analytics = new Map();
    }
    generateStreamKey(userId) {
        const timestamp = Date.now().toString();
        const randomBytes = crypto_1.default.randomBytes(16).toString('hex');
        return crypto_1.default
            .createHash('sha256')
            .update(`${userId}-${timestamp}-${randomBytes}`)
            .digest('hex');
    }
    async createStream(userId, streamData) {
        try {
            const streamId = (0, uuid_1.v4)();
            const streamKey = this.generateStreamKey(userId);
            const stream = {
                id: streamId,
                userId,
                title: streamData.title,
                description: streamData.description,
                category: streamData.category,
                thumbnailUrl: streamData.thumbnailUrl,
                isLive: false,
                viewerCount: 0,
                startTime: streamData.scheduledStartTime || new Date(),
                streamKey,
                rtmpUrl: `rtmp://stream.connecthub.com/live/${streamKey}`,
                hlsUrl: `https://stream.connecthub.com/hls/${streamKey}/playlist.m3u8`,
                quality: [
                    { resolution: '1080p', bitrate: 6000, fps: 60, url: '' },
                    { resolution: '720p', bitrate: 4000, fps: 30, url: '' },
                    { resolution: '480p', bitrate: 2500, fps: 30, url: '' },
                    { resolution: '360p', bitrate: 1000, fps: 30, url: '' }
                ],
                tags: streamData.tags || [],
                isPrivate: streamData.isPrivate || false,
                allowedViewers: streamData.allowedViewers || [],
                chatEnabled: streamData.chatEnabled !== false,
                recordingEnabled: streamData.recordingEnabled || false,
                monetizationEnabled: streamData.monetizationEnabled || false,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            this.streams.set(streamId, stream);
            this.viewers.set(streamId, []);
            this.messages.set(streamId, []);
            this.analytics.set(streamId, {
                streamId,
                totalViewers: 0,
                uniqueViewers: 0,
                peakViewers: 0,
                averageWatchTime: 0,
                totalWatchTime: 0,
                chatMessages: 0,
                reactions: 0,
                gifts: [],
                viewersByCountry: {},
                viewersByDevice: {},
                revenueGenerated: 0
            });
            logger_1.default.info(`Stream created: ${streamId} by user ${userId}`);
            return stream;
        }
        catch (error) {
            logger_1.default.error('Error creating stream:', error);
            throw new Error('Failed to create stream');
        }
    }
    async startStream(streamId, userId) {
        try {
            const stream = this.streams.get(streamId);
            if (!stream) {
                throw new Error('Stream not found');
            }
            if (stream.userId !== userId) {
                throw new Error('Unauthorized to start this stream');
            }
            stream.isLive = true;
            stream.startTime = new Date();
            stream.updatedAt = new Date();
            this.streams.set(streamId, stream);
            await this.notifyStreamStart(stream);
            logger_1.default.info(`Stream started: ${streamId}`);
            return stream;
        }
        catch (error) {
            logger_1.default.error('Error starting stream:', error);
            throw error;
        }
    }
    async endStream(streamId, userId) {
        try {
            const stream = this.streams.get(streamId);
            if (!stream) {
                throw new Error('Stream not found');
            }
            if (stream.userId !== userId) {
                throw new Error('Unauthorized to end this stream');
            }
            stream.isLive = false;
            stream.endTime = new Date();
            stream.viewerCount = 0;
            stream.updatedAt = new Date();
            this.streams.set(streamId, stream);
            const viewers = this.viewers.get(streamId) || [];
            viewers.forEach(viewer => {
                viewer.isActive = false;
                viewer.leaveTime = new Date();
            });
            await this.finalizeStreamAnalytics(streamId);
            await this.notifyStreamEnd(stream);
            logger_1.default.info(`Stream ended: ${streamId}`);
            return stream;
        }
        catch (error) {
            logger_1.default.error('Error ending stream:', error);
            throw error;
        }
    }
    async joinStream(streamId, userId, username) {
        try {
            const stream = this.streams.get(streamId);
            if (!stream) {
                throw new Error('Stream not found');
            }
            if (!stream.isLive) {
                throw new Error('Stream is not live');
            }
            if (stream.isPrivate && !stream.allowedViewers?.includes(userId)) {
                throw new Error('Access denied to private stream');
            }
            const viewers = this.viewers.get(streamId) || [];
            const existingViewer = viewers.find(v => v.userId === userId && v.isActive);
            if (existingViewer) {
                return existingViewer;
            }
            const viewer = {
                id: (0, uuid_1.v4)(),
                streamId,
                userId,
                username,
                joinTime: new Date(),
                isActive: true,
                isModerator: false,
                watchTime: 0
            };
            viewers.push(viewer);
            this.viewers.set(streamId, viewers);
            stream.viewerCount = viewers.filter(v => v.isActive).length;
            this.streams.set(streamId, stream);
            const analytics = this.analytics.get(streamId);
            if (analytics) {
                analytics.totalViewers++;
                analytics.uniqueViewers = new Set(viewers.map(v => v.userId)).size;
                analytics.peakViewers = Math.max(analytics.peakViewers, stream.viewerCount);
                this.analytics.set(streamId, analytics);
            }
            logger_1.default.info(`User ${userId} joined stream ${streamId}`);
            return viewer;
        }
        catch (error) {
            logger_1.default.error('Error joining stream:', error);
            throw error;
        }
    }
    async leaveStream(streamId, userId) {
        try {
            const viewers = this.viewers.get(streamId) || [];
            const viewerIndex = viewers.findIndex(v => v.userId === userId && v.isActive);
            if (viewerIndex === -1) {
                return;
            }
            const viewer = viewers[viewerIndex];
            viewer.isActive = false;
            viewer.leaveTime = new Date();
            viewer.watchTime = Math.floor((viewer.leaveTime.getTime() - viewer.joinTime.getTime()) / 1000);
            this.viewers.set(streamId, viewers);
            const stream = this.streams.get(streamId);
            if (stream) {
                stream.viewerCount = viewers.filter(v => v.isActive).length;
                this.streams.set(streamId, stream);
            }
            const analytics = this.analytics.get(streamId);
            if (analytics) {
                analytics.totalWatchTime += viewer.watchTime;
                analytics.averageWatchTime = analytics.totalWatchTime / analytics.uniqueViewers;
                this.analytics.set(streamId, analytics);
            }
            logger_1.default.info(`User ${userId} left stream ${streamId}`);
        }
        catch (error) {
            logger_1.default.error('Error leaving stream:', error);
            throw error;
        }
    }
    async sendStreamMessage(streamId, userId, username, message, type = streaming_1.StreamMessageType.CHAT) {
        try {
            const stream = this.streams.get(streamId);
            if (!stream) {
                throw new Error('Stream not found');
            }
            if (!stream.chatEnabled) {
                throw new Error('Chat is disabled for this stream');
            }
            const streamMessage = {
                id: (0, uuid_1.v4)(),
                streamId,
                userId,
                username,
                message,
                type,
                timestamp: new Date(),
                isFromStreamer: userId === stream.userId,
                isPinned: false,
                reactions: []
            };
            const messages = this.messages.get(streamId) || [];
            messages.push(streamMessage);
            if (messages.length > 1000) {
                messages.splice(0, messages.length - 1000);
            }
            this.messages.set(streamId, messages);
            const analytics = this.analytics.get(streamId);
            if (analytics) {
                analytics.chatMessages++;
                this.analytics.set(streamId, analytics);
            }
            logger_1.default.info(`Message sent in stream ${streamId} by user ${userId}`);
            return streamMessage;
        }
        catch (error) {
            logger_1.default.error('Error sending stream message:', error);
            throw error;
        }
    }
    async sendGift(streamId, fromUserId, giftType, quantity, message) {
        try {
            const stream = this.streams.get(streamId);
            if (!stream) {
                throw new Error('Stream not found');
            }
            if (!stream.monetizationEnabled) {
                throw new Error('Monetization is disabled for this stream');
            }
            const giftValues = {
                'rose': 1,
                'heart': 5,
                'star': 10,
                'diamond': 50,
                'crown': 100
            };
            const giftValue = giftValues[giftType] || 1;
            const gift = {
                id: (0, uuid_1.v4)(),
                streamId,
                fromUserId,
                toUserId: stream.userId,
                giftType,
                quantity,
                value: giftValue * quantity,
                message,
                timestamp: new Date()
            };
            const analytics = this.analytics.get(streamId);
            if (analytics) {
                analytics.gifts.push(gift);
                analytics.revenueGenerated += gift.value;
                this.analytics.set(streamId, analytics);
            }
            await this.sendStreamMessage(streamId, fromUserId, 'System', `Sent ${quantity}x ${giftType} to ${stream.title}`, streaming_1.StreamMessageType.GIFT);
            logger_1.default.info(`Gift sent in stream ${streamId}: ${giftType} x${quantity}`);
            return gift;
        }
        catch (error) {
            logger_1.default.error('Error sending gift:', error);
            throw error;
        }
    }
    getStream(streamId) {
        return this.streams.get(streamId);
    }
    getLiveStreams(category, limit = 20) {
        const liveStreams = Array.from(this.streams.values())
            .filter(stream => stream.isLive && !stream.isPrivate)
            .sort((a, b) => b.viewerCount - a.viewerCount);
        if (category) {
            return liveStreams
                .filter(stream => stream.category === category)
                .slice(0, limit);
        }
        return liveStreams.slice(0, limit);
    }
    getStreamMessages(streamId, limit = 100) {
        const messages = this.messages.get(streamId) || [];
        return messages.slice(-limit);
    }
    getStreamViewers(streamId) {
        return this.viewers.get(streamId)?.filter(v => v.isActive) || [];
    }
    getStreamAnalytics(streamId) {
        return this.analytics.get(streamId);
    }
    async updateStream(streamId, userId, updates) {
        try {
            const stream = this.streams.get(streamId);
            if (!stream) {
                throw new Error('Stream not found');
            }
            if (stream.userId !== userId) {
                throw new Error('Unauthorized to update this stream');
            }
            const updatedStream = {
                ...stream,
                ...updates,
                updatedAt: new Date()
            };
            this.streams.set(streamId, updatedStream);
            logger_1.default.info(`Stream updated: ${streamId}`);
            return updatedStream;
        }
        catch (error) {
            logger_1.default.error('Error updating stream:', error);
            throw error;
        }
    }
    async notifyStreamStart(stream) {
        logger_1.default.info(`Notifying followers about stream start: ${stream.id}`);
    }
    async notifyStreamEnd(stream) {
        logger_1.default.info(`Stream ended notification: ${stream.id}`);
    }
    async finalizeStreamAnalytics(streamId) {
        const analytics = this.analytics.get(streamId);
        const viewers = this.viewers.get(streamId) || [];
        if (analytics) {
            const totalWatchTime = viewers.reduce((sum, viewer) => sum + viewer.watchTime, 0);
            analytics.totalWatchTime = totalWatchTime;
            analytics.averageWatchTime = analytics.uniqueViewers > 0 ? totalWatchTime / analytics.uniqueViewers : 0;
            this.analytics.set(streamId, analytics);
            logger_1.default.info(`Analytics finalized for stream: ${streamId}`);
        }
    }
    async cleanup() {
        const now = new Date();
        const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        for (const [streamId, stream] of this.streams.entries()) {
            if (!stream.isLive && stream.updatedAt < cutoff) {
                this.streams.delete(streamId);
                this.viewers.delete(streamId);
                this.messages.delete(streamId);
                logger_1.default.info(`Cleaned up old stream: ${streamId}`);
            }
        }
    }
}
exports.default = new StreamingService();
//# sourceMappingURL=streamingService.js.map