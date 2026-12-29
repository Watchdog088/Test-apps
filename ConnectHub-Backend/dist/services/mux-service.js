"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMuxStream = createMuxStream;
exports.endMuxStream = endMuxStream;
exports.deleteMuxStream = deleteMuxStream;
exports.getMuxVOD = getMuxVOD;
exports.listActiveMuxStreams = listActiveMuxStreams;
exports.verifyMuxWebhook = verifyMuxWebhook;
exports.isMuxConfigured = isMuxConfigured;
const crypto_1 = __importDefault(require("crypto"));
const getMuxTokenId = () => process.env.MUX_TOKEN_ID || '';
const getMuxTokenSecret = () => process.env.MUX_TOKEN_SECRET || '';
const getMuxWebhookSecret = () => process.env.MUX_WEBHOOK_SIGNING_SECRET || '';
function muxAuthHeader() {
    const encoded = Buffer.from(`${getMuxTokenId()}:${getMuxTokenSecret()}`).toString('base64');
    return `Basic ${encoded}`;
}
async function createMuxStream(title) {
    if (!getMuxTokenId() || !getMuxTokenSecret()) {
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
            latency_mode: 'low',
            passthrough: JSON.stringify({ title: title.slice(0, 120) }),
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
    if (!getMuxTokenId())
        return;
    await fetch(`https://api.mux.com/video/v1/live-streams/${muxStreamId}/complete`, {
        method: 'PUT',
        headers: { 'Authorization': muxAuthHeader() },
    });
}
async function deleteMuxStream(muxStreamId) {
    if (!getMuxTokenId())
        return;
    await fetch(`https://api.mux.com/video/v1/live-streams/${muxStreamId}`, {
        method: 'DELETE',
        headers: { 'Authorization': muxAuthHeader() },
    });
}
async function getMuxVOD(muxStreamId) {
    if (!getMuxTokenId())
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
async function listActiveMuxStreams() {
    if (!getMuxTokenId() || !getMuxTokenSecret())
        return [];
    const res = await fetch('https://api.mux.com/video/v1/live-streams?limit=50', {
        headers: { 'Authorization': muxAuthHeader() },
    });
    if (!res.ok)
        return [];
    const json = await res.json();
    return (json.data || []).filter((s) => s.status === 'active');
}
function verifyMuxWebhook(rawBody, signatureHeader) {
    const secret = getMuxWebhookSecret();
    if (!secret)
        return true;
    try {
        const parts = signatureHeader.split(',');
        const timestamp = parts.find(p => p.startsWith('t='))?.split('=')[1];
        const signature = parts.find(p => p.startsWith('v1='))?.split('=')[1];
        if (!timestamp || !signature)
            return false;
        const payload = `${timestamp}.${rawBody}`;
        const expected = crypto_1.default.createHmac('sha256', secret).update(payload).digest('hex');
        return crypto_1.default.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
    }
    catch {
        return false;
    }
}
function isMuxConfigured() {
    return Boolean(getMuxTokenId() && getMuxTokenSecret());
}
//# sourceMappingURL=mux-service.js.map