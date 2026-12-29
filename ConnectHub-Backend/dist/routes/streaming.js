"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const mux_service_1 = require("../services/mux-service");
const router = (0, express_1.Router)();
router.post('/create', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        if (!(0, mux_service_1.isMuxConfigured)()) {
            return res.status(503).json({
                error: 'Mux not configured',
                message: 'Set MUX_TOKEN_ID and MUX_TOKEN_SECRET in the backend .env file.',
            });
        }
        const { title, category, tags, privacy } = req.body;
        if (!title?.trim()) {
            return res.status(400).json({ error: 'title is required' });
        }
        const stream = await (0, mux_service_1.createMuxStream)(title.trim());
        return res.status(201).json({
            muxStreamId: stream.id,
            streamKey: stream.streamKey,
            rtmpUrl: stream.rtmpUrl,
            playbackId: stream.playbackId,
            playbackUrl: stream.playbackUrl,
            status: stream.status,
        });
    }
    catch (err) {
        console.error('[streaming/create]', err.message);
        return res.status(500).json({ error: 'Failed to create stream', detail: err.message });
    }
});
router.put('/:muxStreamId/end', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { muxStreamId } = req.params;
        await (0, mux_service_1.endMuxStream)(muxStreamId);
        return res.json({ success: true, message: 'Stream ended' });
    }
    catch (err) {
        console.error('[streaming/end]', err.message);
        return res.status(500).json({ error: 'Failed to end stream', detail: err.message });
    }
});
router.delete('/:muxStreamId', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { muxStreamId } = req.params;
        await (0, mux_service_1.deleteMuxStream)(muxStreamId);
        return res.json({ success: true });
    }
    catch (err) {
        console.error('[streaming/delete]', err.message);
        return res.status(500).json({ error: 'Failed to delete stream', detail: err.message });
    }
});
router.get('/:muxStreamId/vod', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { muxStreamId } = req.params;
        const vod = await (0, mux_service_1.getMuxVOD)(muxStreamId);
        if (!vod) {
            return res.status(404).json({ error: 'VOD not available yet' });
        }
        return res.json(vod);
    }
    catch (err) {
        console.error('[streaming/vod]', err.message);
        return res.status(500).json({ error: 'Failed to retrieve VOD', detail: err.message });
    }
});
router.post('/webhook/mux', async (req, res) => {
    try {
        const signature = req.headers['mux-signature'] || '';
        const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
        if (!(0, mux_service_1.verifyMuxWebhook)(rawBody, signature)) {
            return res.status(401).json({ error: 'Invalid webhook signature' });
        }
        const event = Buffer.isBuffer(req.body) ? JSON.parse(rawBody) : req.body;
        console.log(`[mux-webhook] Event: ${event.type} | Stream: ${event.data?.id}`);
        switch (event.type) {
            case 'video.live_stream.active':
                break;
            case 'video.live_stream.idle':
                break;
            case 'video.asset.ready':
                console.log(`[mux-webhook] VOD ready: assetId=${event.data?.id}`);
                break;
            default:
                break;
        }
        return res.json({ received: true });
    }
    catch (err) {
        console.error('[streaming/webhook]', err.message);
        return res.status(500).json({ error: 'Webhook processing failed' });
    }
});
router.get('/active', async (req, res) => {
    try {
        if (!(0, mux_service_1.isMuxConfigured)()) {
            return res.json({
                success: true,
                data: {
                    streams: [],
                    total: 0,
                    source: 'demo',
                    message: 'Mux not configured — no live streams available',
                },
            });
        }
        const Mux = require('@mux/mux-node');
        const muxClient = new Mux(process.env.MUX_TOKEN_ID, process.env.MUX_TOKEN_SECRET);
        const { data: liveStreams } = await muxClient.video.liveStreams.list({
            status: 'active',
        });
        const streams = (liveStreams || []).map((s) => ({
            id: s.id,
            playbackId: s.playback_ids?.[0]?.id || null,
            thumbnailUrl: s.playback_ids?.[0]?.id
                ? `https://image.mux.com/${s.playback_ids[0].id}/thumbnail.jpg?time=0`
                : null,
            streamKey: undefined,
            status: s.status,
            createdAt: s.created_at,
            latencyMode: s.latency_mode || 'standard',
            reconnectWindow: s.reconnect_window || 60,
            maxContinuousDuration: s.max_continuous_duration || 43200,
            title: s.passthrough ? (() => {
                try {
                    return JSON.parse(s.passthrough).title;
                }
                catch {
                    return null;
                }
            })() : null,
            userId: s.passthrough ? (() => {
                try {
                    return JSON.parse(s.passthrough).userId;
                }
                catch {
                    return null;
                }
            })() : null,
            category: s.passthrough ? (() => {
                try {
                    return JSON.parse(s.passthrough).category;
                }
                catch {
                    return null;
                }
            })() : null,
        }));
        return res.json({
            success: true,
            data: {
                streams,
                total: streams.length,
                source: 'mux',
            },
        });
    }
    catch (err) {
        console.error('[streaming/active]', err.message);
        return res.status(500).json({
            success: false,
            error: 'Failed to fetch active streams',
            detail: process.env.NODE_ENV === 'development' ? err.message : undefined,
        });
    }
});
router.get('/status', (req, res) => {
    return res.json({
        muxConfigured: (0, mux_service_1.isMuxConfigured)(),
        environment: process.env.NODE_ENV || 'development',
        testMode: (process.env.MUX_TOKEN_ID || '').startsWith('test_'),
    });
});
exports.default = router;
//# sourceMappingURL=streaming.js.map