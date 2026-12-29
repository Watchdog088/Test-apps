"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMuxStream = createMuxStream;
exports.endMuxStream = endMuxStream;
exports.deleteMuxStream = deleteMuxStream;
exports.getMuxVOD = getMuxVOD;
exports.verifyMuxWebhook = verifyMuxWebhook;
exports.isMuxConfigured = isMuxConfigured;
const crypto_1 = __importDefault(require("crypto"));
const MUX_TOKEN_ID = process.env.MUX_TOKEN_ID || '';
const MUX_TOKEN_SECRET = process.env.MUX_TOKEN_SECRET || '';
const MUX_WEBHOOK_SECRET = process.env.MUX_WEBHOOK_SIGNING_SECRET || '';
function muxAuthHeader() {
    const encoded = Buffer.from(`${MUX_TOKEN_ID}:${MUX_TOKEN_SECRET}`).toString('base64');
    return `Basic ${encoded}`;
}
async function createMuxStream(title) {
    if (!MUX_TOKEN_ID || !MUX_TOKEN_SECRET) {
        throw new Error('Mux credentials not configured. Set MUX_TOKEN_ID and MUX_TOKEN_SECRET in .env');
    }
    const response = await fetch('https://api.mux.com/video/v1/live-streams', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': muxAuthHeader(),
        },
        body: JSON.stringify({
            playback_policy: ['public'],
            new_asset_settings: {
                playback_policy: ['public'],
            },
            reduced_latency: true,
            metadata: { title },
        }),
    });
    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Mux createStream failed: ${response.status} ${err}`);
    }
    const data = await response.json();
    const stream = data.data;
    const playbackId = stream.playback_ids?.[0]?.id || '';
    return {
        id: stream.id,
        streamKey: stream.stream_key,
        rtmpUrl: `rtmps://global-live.mux.com:443/app`,
        playbackId,
        playbackUrl: playbackId ? `https://stream.mux.com/${playbackId}.m3u8` : '',
        status: stream.status,
    };
}
async function endMuxStream(muxStreamId) {
    if (!MUX_TOKEN_ID)
        return;
    await fetch(`https://api.mux.com/video/v1/live-streams/${muxStreamId}/complete`, {
        method: 'PUT',
        headers: { 'Authorization': muxAuthHeader() },
    });
}
async function deleteMuxStream(muxStreamId) {
    if (!MUX_TOKEN_ID)
        return;
    await fetch(`https://api.mux.com/video/v1/live-streams/${muxStreamId}`, {
        method: 'DELETE',
        headers: { 'Authorization': muxAuthHeader() },
    });
}
async function getMuxVOD(muxStreamId) {
    if (!MUX_TOKEN_ID)
        return null;
    const response = await fetch(`https://api.mux.com/video/v1/live-streams/${muxStreamId}`, {
        headers: { 'Authorization': muxAuthHeader() },
    });
    if (!response.ok)
        return null;
    const data = await response.json();
    const recentAssetId = data.data?.recent_asset_ids?.[0];
    if (!recentAssetId)
        return null;
    const assetRes = await fetch(`https://api.mux.com/video/v1/assets/${recentAssetId}`, {
        headers: { 'Authorization': muxAuthHeader() },
    });
    if (!assetRes.ok)
        return null;
    const assetData = await assetRes.json();
    const asset = assetData.data;
    const playbackId = asset.playback_ids?.[0]?.id || '';
    return {
        assetId: asset.id,
        playbackId,
        vodPlaybackUrl: playbackId ? `https://stream.mux.com/${playbackId}.m3u8` : '',
        durationSeconds: asset.duration || 0,
        status: asset.status,
    };
}
function verifyMuxWebhook(rawBody, signatureHeader) {
    if (!MUX_WEBHOOK_SECRET)
        return true;
    try {
        const [timestampPart, signaturePart] = signatureHeader.split(',');
        const timestamp = timestampPart.split('=')[1];
        const signature = signaturePart.split('=')[1];
        const payload = `${timestamp}.${rawBody}`;
        const expected = crypto_1.default.createHmac('sha256', MUX_WEBHOOK_SECRET).update(payload).digest('hex');
        return crypto_1.default.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
    }
    catch {
        return false;
    }
}
function isMuxConfigured() {
    return Boolean(MUX_TOKEN_ID && MUX_TOKEN_SECRET);
}
//# sourceMappingURL=mux-service.js.map