"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const mux_service_1 = require("../services/mux-service");
function getFirestore() {
    try {
        if (!(0, app_1.getApps)().length) {
            const saPath = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path_1.default.join(__dirname, '../../serviceAccountKey.json');
            if (fs_1.default.existsSync(saPath))
                (0, app_1.initializeApp)({ credential: (0, app_1.cert)(require(saPath)) });
            else
                (0, app_1.initializeApp)({ credential: (0, app_1.applicationDefault)() });
        }
        return (0, firestore_1.getFirestore)();
    }
    catch (err) {
        console.warn('[streaming] Firestore init failed:', err?.message);
        return null;
    }
}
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
        const db = getFirestore();
        const muxStreamId = event.data?.live_stream_id || event.data?.id;
        if (db && muxStreamId) {
            const snap = await db.collection('streams').where('muxStreamId', '==', muxStreamId).limit(3).get();
            if (!snap.empty) {
                const batch = db.batch();
                if (event.type === 'video.live_stream.active') {
                    const playbackId = event.data?.playback_ids?.[0]?.id;
                    snap.docs.forEach((docSnap) => {
                        batch.update(docSnap.ref, {
                            status: 'live',
                            isLive: true,
                            muxStatus: 'active',
                            ...(playbackId ? { playbackId, streamUrl: `https://stream.mux.com/${playbackId}.m3u8` } : {}),
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                    await batch.commit();
                }
                else if (event.type === 'video.live_stream.idle' || event.type === 'video.live_stream.disabled') {
                    snap.docs.forEach((docSnap) => {
                        batch.update(docSnap.ref, {
                            status: 'ended',
                            isLive: false,
                            muxStatus: 'idle',
                            endedAt: firestore_1.FieldValue.serverTimestamp(),
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                    await batch.commit();
                }
                else if (event.type === 'video.asset.ready') {
                    const vodPlaybackId = event.data?.playback_ids?.[0]?.id || '';
                    const vodUrl = vodPlaybackId ? `https://stream.mux.com/${vodPlaybackId}.m3u8` : '';
                    snap.docs.forEach((docSnap) => {
                        batch.update(docSnap.ref, {
                            vodAssetId: event.data?.id || null,
                            vodPlaybackId,
                            vodUrl,
                            durationSeconds: Math.round(event.data?.duration || 0),
                            updatedAt: firestore_1.FieldValue.serverTimestamp(),
                        });
                    });
                    await batch.commit();
                    console.log(`[mux-webhook] VOD saved for muxStreamId=${muxStreamId}: ${vodUrl}`);
                }
            }
        }
        return res.json({ received: true });
    }
    catch (err) {
        console.error('[streaming/webhook]', err.message);
        return res.status(500).json({ error: 'Webhook processing failed' });
    }
});
router.get('/active', async (_req, res) => {
    try {
        if (!(0, mux_service_1.isMuxConfigured)()) {
            return res.json({
                success: true,
                data: { streams: [], total: 0, source: 'unconfigured' },
            });
        }
        const liveStreams = await (0, mux_service_1.listActiveMuxStreams)();
        const streams = liveStreams.map((s) => ({
            id: s.id,
            playbackId: s.playback_ids?.[0]?.id || null,
            playbackUrl: s.playback_ids?.[0]?.id ? `https://stream.mux.com/${s.playback_ids[0].id}.m3u8` : null,
            thumbnailUrl: s.playback_ids?.[0]?.id ? `https://image.mux.com/${s.playback_ids[0].id}/thumbnail.jpg?time=0` : null,
            status: s.status,
            createdAt: s.created_at,
        }));
        return res.json({ success: true, data: { streams, total: streams.length, source: 'mux' } });
    }
    catch (err) {
        console.error('[streaming/active]', err.message);
        return res.status(500).json({ success: false, error: 'Failed to fetch active streams' });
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