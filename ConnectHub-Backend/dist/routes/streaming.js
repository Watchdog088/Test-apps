"use strict";
/**
 * streaming.ts — LynkApp Native Live Streaming Server (MediaMTX + S3 VOD)
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const aws_sdk_1 = __importDefault(require("aws-sdk"));
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const router = (0, express_1.Router)();
const MEDIAMTX_API = process.env.MEDIAMTX_API_URL || 'http://127.0.0.1:9997';
const PUBLIC_HOST = process.env.STREAM_PUBLIC_HOST || 'api.lynkapp.net';
const getHlsHost = () => process.env.HLS_CDN_HOST || PUBLIC_HOST;
const S3_BUCKET = process.env.S3_BUCKET || 'connecthub-uploads-prod-1957818057';
const RECORDINGS_ROOT = '/tmp/lynkapp-recordings';
const s3 = new aws_sdk_1.default.S3({ region: process.env.AWS_REGION || 'us-east-1', signatureVersion: 'v4' });
const activeKeys = new Map();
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
const isLocalhost = (req) => {
    // Reject anything proxied from outside via Nginx (which always sets X-Forwarded-For / X-Real-IP)
    if (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])
        return false;
    const ip = req.socket.remoteAddress || req.ip || '';
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
};
router.post('/create', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { title, category = 'other', tags = [] } = req.body || {};
        if (!title?.trim())
            return res.status(400).json({ error: 'title is required' });
        const hostUid = req.user?.uid || req.user?.id || 'unknown';
        const streamId = `lynk_${crypto_1.default.randomBytes(6).toString('hex')}`;
        const streamKey = `sk_live_${crypto_1.default.randomBytes(12).toString('hex')}`;
        const streamPath = `live/${streamId}`;
        activeKeys.set(streamId, { streamKey, hostUid, active: true });
        const db = getFirestore();
        if (db) {
            await db.collection('liveStreamKeys').doc(streamId).set({
                streamId, streamPath, streamKey, hostUid, title: title.trim(), category, tags, active: true,
                createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
        return res.status(201).json({
            engine: 'lynkapp-mediamtx',
            streamId, muxStreamId: streamId, streamPath, streamKey,
            obsStreamKey: `${streamId}?key=${streamKey}`,
            rtmpUrl: `rtmp://${PUBLIC_HOST}:1935/live`,
            whipUrl: `https://${PUBLIC_HOST}/live-rtc/${streamPath}/whip?key=${streamKey}`,
            whepUrl: `https://${PUBLIC_HOST}/live-rtc/${streamPath}/whep`,
            playbackId: streamId,
            playbackUrl: `https://${getHlsHost()}/hls/${streamPath}/index.m3u8`,
            originPlaybackUrl: `https://${PUBLIC_HOST}/hls/${streamPath}/index.m3u8`,
            status: 'idle',
        });
    }
    catch (err) {
        console.error('[streaming/create]', err.message);
        return res.status(500).json({ error: 'Failed to create stream', detail: err.message });
    }
});
router.post('/auth', async (req, res) => {
    if (!isLocalhost(req))
        return res.status(403).json({ error: 'Forbidden' });
    try {
        const { action, path: streamPath = '', query: rawQuery = '', password = '' } = req.body || {};
        if (action === 'read' || action === 'playback') {
            return String(streamPath).startsWith('live/') ? res.sendStatus(200) : res.sendStatus(401);
        }
        if (action === 'publish') {
            if (!String(streamPath).startsWith('live/'))
                return res.sendStatus(401);
            const streamId = String(streamPath).slice('live/'.length).split('/')[0];
            const params = new URLSearchParams(String(rawQuery || '').replace(/^\?/, ''));
            const providedKey = params.get('key') || password || '';
            if (!streamId || !providedKey)
                return res.sendStatus(401);
            let rec = activeKeys.get(streamId);
            if (!rec) {
                const db = getFirestore();
                if (db) {
                    const snap = await db.collection('liveStreamKeys').doc(streamId).get();
                    if (snap.exists) {
                        const d = snap.data();
                        rec = { streamKey: d.streamKey, hostUid: d.hostUid, active: Boolean(d.active) };
                        activeKeys.set(streamId, rec);
                    }
                }
            }
            return rec && rec.active && rec.streamKey === providedKey ? res.sendStatus(200) : res.sendStatus(401);
        }
        return res.sendStatus(200);
    }
    catch {
        return res.sendStatus(401);
    }
});
router.put('/:streamId/end', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { streamId } = req.params;
        const cached = activeKeys.get(streamId);
        if (cached)
            cached.active = false;
        const db = getFirestore();
        if (db)
            await db.collection('liveStreamKeys').doc(streamId).set({ active: false, endedAt: firestore_1.FieldValue.serverTimestamp() }, { merge: true });
        return res.json({ success: true, message: 'Stream ended' });
    }
    catch {
        return res.status(500).json({ error: 'Failed to end stream' });
    }
});
router.delete('/:streamId', auth_middleware_1.authMiddleware, async (req, res) => {
    try {
        const { streamId } = req.params;
        activeKeys.delete(streamId);
        const db = getFirestore();
        if (db)
            await db.collection('liveStreamKeys').doc(streamId).delete().catch(() => { });
        return res.json({ success: true });
    }
    catch {
        return res.status(500).json({ error: 'Failed to delete stream' });
    }
});
router.post('/internal-event', async (req, res) => {
    if (!isLocalhost(req))
        return res.status(403).json({ error: 'Forbidden' });
    try {
        const { event, streamId } = req.body || {};
        const db = getFirestore();
        if (db && streamId) {
            const snap = await db.collection('streams').where('muxStreamId', '==', streamId).limit(3).get();
            if (!snap.empty) {
                const batch = db.batch();
                if (event === 'ready') {
                    snap.docs.forEach((d) => batch.update(d.ref, { status: 'live', isLive: true, mediaStatus: 'active', muxStatus: 'active', updatedAt: firestore_1.FieldValue.serverTimestamp() }));
                }
                else if (event === 'not_ready') {
                    snap.docs.forEach((d) => batch.update(d.ref, { mediaStatus: 'idle', muxStatus: 'idle', updatedAt: firestore_1.FieldValue.serverTimestamp() }));
                }
                await batch.commit();
            }
        }
        return res.json({ ok: true });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
router.post('/internal-vod', async (req, res) => {
    if (!isLocalhost(req))
        return res.status(403).json({ error: 'Forbidden' });
    try {
        const { streamId, fileName, s3Key } = req.body || {};
        const vodUrl = `https://${PUBLIC_HOST}/api/v1/streaming/vod/${encodeURIComponent(streamId)}/${encodeURIComponent(fileName)}`;
        const db = getFirestore();
        if (db && streamId) {
            const snap = await db.collection('streams').where('muxStreamId', '==', streamId).limit(3).get();
            if (!snap.empty) {
                const batch = db.batch();
                snap.docs.forEach((d) => batch.update(d.ref, { vodUrl, vodS3Key: s3Key, vodReady: true, updatedAt: firestore_1.FieldValue.serverTimestamp() }));
                await batch.commit();
            }
        }
        console.log(`[streaming/vod] Saved VOD for ${streamId} -> ${vodUrl}`);
        return res.json({ ok: true, vodUrl });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
router.get('/vod/:streamId/:fileName', async (req, res) => {
    try {
        const streamId = req.params.streamId.replace(/[^a-zA-Z0-9_-]/g, '');
        const fileName = req.params.fileName.replace(/[^a-zA-Z0-9._-]/g, '');
        const signedUrl = await s3.getSignedUrlPromise('getObject', { Bucket: S3_BUCKET, Key: `vods/${streamId}/${fileName}`, Expires: 3600 });
        return res.redirect(302, signedUrl);
    }
    catch {
        return res.status(404).json({ error: 'VOD not found' });
    }
});
// ── POST /api/v1/streaming/clip (FFmpeg 30s real MP4 clip cutter) ──
router.post('/clip', auth_middleware_1.authMiddleware, async (req, res) => {
    const { clipDocId, muxStreamId, durationSeconds = 30 } = req.body || {};
    const cleanId = String(muxStreamId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const cleanClipId = String(clipDocId || `clip_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const dur = Math.min(60, Math.max(5, Math.floor(Number(durationSeconds) || 30)));
    if (!cleanId)
        return res.status(400).json({ error: 'muxStreamId is required' });
    const db = getFirestore();
    let inputFile = '';
    let downloadedTemp = '';
    const outputFile = `/tmp/clip_${cleanClipId}.mp4`;
    try {
        // 1. Prefer live local MediaMTX fMP4 segment if recording is currently active
        const localDir = path_1.default.join(RECORDINGS_ROOT, 'live', cleanId);
        if (fs_1.default.existsSync(localDir)) {
            const files = fs_1.default.readdirSync(localDir)
                .filter((f) => f.endsWith('.mp4'))
                .map((f) => ({ full: path_1.default.join(localDir, f), mtime: fs_1.default.statSync(path_1.default.join(localDir, f)).mtimeMs }))
                .sort((a, b) => b.mtime - a.mtime);
            if (files.length)
                inputFile = files[0].full;
        }
        // 2. Otherwise fall back to latest S3 VOD object for this stream
        if (!inputFile) {
            const listed = await s3.listObjectsV2({ Bucket: S3_BUCKET, Prefix: `vods/${cleanId}/` }).promise();
            const latest = (listed.Contents || []).sort((a, b) => (b.LastModified?.getTime() || 0) - (a.LastModified?.getTime() || 0))[0];
            if (latest?.Key) {
                downloadedTemp = `/tmp/src_${cleanClipId}.mp4`;
                const obj = await s3.getObject({ Bucket: S3_BUCKET, Key: latest.Key }).promise();
                fs_1.default.writeFileSync(downloadedTemp, obj.Body);
                inputFile = downloadedTemp;
            }
        }
        if (!inputFile) {
            if (db && clipDocId) {
                await db.collection('clips').doc(clipDocId).set({ status: 'failed', error: 'No stream recording available yet' }, { merge: true }).catch(() => { });
            }
            return res.status(404).json({ error: 'No stream recording available to clip yet' });
        }
        // 3. Slice last N seconds with FFmpeg (fast stream-copy first, ultrafast re-encode fallback)
        const ffmpegBin = fs_1.default.existsSync('/usr/local/bin/ffmpeg') ? '/usr/local/bin/ffmpeg' : 'ffmpeg';
        try {
            await execFileAsync(ffmpegBin, ['-y', '-sseof', `-${dur}`, '-i', inputFile, '-t', String(dur), '-c', 'copy', '-movflags', '+faststart', outputFile], { timeout: 25000 });
        }
        catch {
            await execFileAsync(ffmpegBin, ['-y', '-sseof', `-${dur}`, '-i', inputFile, '-t', String(dur), '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-movflags', '+faststart', outputFile], { timeout: 45000 });
        }
        // 4. Upload clipped MP4 to private S3 & update Firestore clips/{clipDocId}
        const s3Key = `clips/${cleanClipId}.mp4`;
        await s3.putObject({ Bucket: S3_BUCKET, Key: s3Key, Body: fs_1.default.readFileSync(outputFile), ContentType: 'video/mp4' }).promise();
        const clipUrl = `https://${PUBLIC_HOST}/api/v1/streaming/clip-video/${cleanClipId}.mp4`;
        if (db && clipDocId) {
            await db.collection('clips').doc(clipDocId).set({
                status: 'ready', clipUrl, s3Key, duration: dur, processedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
        return res.json({ success: true, clipId: cleanClipId, clipUrl, duration: dur });
    }
    catch (err) {
        console.error('[streaming/clip]', err.message);
        if (db && clipDocId) {
            await db.collection('clips').doc(clipDocId).set({ status: 'failed', error: err.message }, { merge: true }).catch(() => { });
        }
        return res.status(500).json({ error: 'Clip extraction failed', detail: err.message });
    }
    finally {
        if (fs_1.default.existsSync(outputFile))
            fs_1.default.unlinkSync(outputFile);
        if (downloadedTemp && fs_1.default.existsSync(downloadedTemp))
            fs_1.default.unlinkSync(downloadedTemp);
    }
});
router.get('/clip-video/:fileName', async (req, res) => {
    try {
        const fileName = req.params.fileName.replace(/[^a-zA-Z0-9._-]/g, '');
        const signedUrl = await s3.getSignedUrlPromise('getObject', { Bucket: S3_BUCKET, Key: `clips/${fileName}`, Expires: 3600 });
        return res.redirect(302, signedUrl);
    }
    catch {
        return res.status(404).json({ error: 'Clip not found' });
    }
});
router.get('/active', async (_req, res) => {
    try {
        const r = await fetch(`${MEDIAMTX_API}/v3/paths/list`);
        if (!r.ok)
            return res.json({ success: true, data: { streams: [], total: 0, source: 'lynkapp-mediamtx' } });
        const json = await r.json();
        const items = (json.items || []).filter((p) => p.ready && String(p.name || '').startsWith('live/'));
        const streams = items.map((p) => {
            const id = String(p.name).slice('live/'.length);
            return {
                id, streamPath: p.name,
                whepUrl: `https://${PUBLIC_HOST}/live-rtc/${p.name}/whep`,
                playbackUrl: `https://${PUBLIC_HOST}/hls/${p.name}/index.m3u8`,
                readers: p.readers?.length || 0, status: 'active',
            };
        });
        return res.json({ success: true, data: { streams, total: streams.length, source: 'lynkapp-mediamtx' } });
    }
    catch {
        return res.json({ success: true, data: { streams: [], total: 0, source: 'lynkapp-mediamtx' } });
    }
});
router.get('/status', async (_req, res) => {
    let mediamtxOnline = false;
    try {
        mediamtxOnline = (await fetch(`${MEDIAMTX_API}/v3/paths/list`)).ok;
    }
    catch { /* offline */ }
    return res.json({
        engine: 'lynkapp-mediamtx', configured: true, mediamtxOnline, muxConfigured: mediamtxOnline,
        whipEnabled: mediamtxOnline, whepEnabled: mediamtxOnline, hlsEnabled: mediamtxOnline,
        rtmpEnabled: mediamtxOnline, vodEnabled: true, clipsEnabled: fs_1.default.existsSync('/usr/local/bin/ffmpeg'),
        hlsCdnHost: getHlsHost(), environment: process.env.NODE_ENV || 'production',
    });
});
exports.default = router;
