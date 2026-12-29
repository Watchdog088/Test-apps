/**
 * streaming.ts — Sprint 1: Streaming routes
 * Endpoints for creating/ending Mux live streams and handling webhooks.
 * All routes prefixed with /api/v1/streaming (registered in server.ts)
 */

import { Router, Request, Response } from 'express';
import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore, FieldValue, Firestore } from 'firebase-admin/firestore';
import path from 'path';
import fs from 'fs';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  createMuxStream,
  endMuxStream,
  deleteMuxStream,
  getMuxVOD,
  listActiveMuxStreams,
  verifyMuxWebhook,
  isMuxConfigured,
} from '../services/mux-service';

function getFirestore(): Firestore | null {
  try {
    if (!getApps().length) {
      const saPath = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_PATH || path.join(__dirname, '../../serviceAccountKey.json');
      if (fs.existsSync(saPath)) initializeApp({ credential: cert(require(saPath)) });
      else initializeApp({ credential: applicationDefault() });
    }
    return getAdminFirestore();
  } catch (err: any) {
    console.warn('[streaming] Firestore init failed:', err?.message);
    return null;
  }
}

const router = Router();

// ── POST /api/v1/streaming/create ─────────────────────────────────
// Creates a new Mux live stream and returns the stream key + playback URL.
// Only the authenticated user who called this endpoint should see the streamKey.
router.post('/create', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isMuxConfigured()) {
      return res.status(503).json({
        error: 'Mux not configured',
        message: 'Set MUX_TOKEN_ID and MUX_TOKEN_SECRET in the backend .env file.',
      });
    }

    const { title, category, tags, privacy } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: 'title is required' });
    }

    const stream = await createMuxStream(title.trim());

    return res.status(201).json({
      muxStreamId:  stream.id,
      streamKey:    stream.streamKey,           // SENSITIVE — only sent to creator
      rtmpUrl:      stream.rtmpUrl,
      playbackId:   stream.playbackId,
      playbackUrl:  stream.playbackUrl,
      status:       stream.status,
    });
  } catch (err: any) {
    console.error('[streaming/create]', err.message);
    if (String(err.message || '').includes('unavailable on the free plan')) {
      return res.status(402).json({
        error: 'Mux live streaming requires a Pay-As-You-Go Mux billing plan',
        fallback: 'webrtc',
      });
    }
    return res.status(500).json({ error: 'Failed to create stream', detail: err.message });
  }
});

// ── PUT /api/v1/streaming/:muxStreamId/end ────────────────────────
// Signals Mux to complete/end the stream.
router.put('/:muxStreamId/end', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { muxStreamId } = req.params;
    await endMuxStream(muxStreamId);
    return res.json({ success: true, message: 'Stream ended' });
  } catch (err: any) {
    console.error('[streaming/end]', err.message);
    return res.status(500).json({ error: 'Failed to end stream', detail: err.message });
  }
});

// ── DELETE /api/v1/streaming/:muxStreamId ─────────────────────────
// Deletes a Mux stream resource (cleanup after stream ends).
router.delete('/:muxStreamId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { muxStreamId } = req.params;
    await deleteMuxStream(muxStreamId);
    return res.json({ success: true });
  } catch (err: any) {
    console.error('[streaming/delete]', err.message);
    return res.status(500).json({ error: 'Failed to delete stream', detail: err.message });
  }
});

// ── GET /api/v1/streaming/:muxStreamId/vod ───────────────────────
// Retrieves the VOD (replay) URL after a stream has ended.
router.get('/:muxStreamId/vod', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { muxStreamId } = req.params;
    const vod = await getMuxVOD(muxStreamId);
    if (!vod) {
      return res.status(404).json({ error: 'VOD not available yet' });
    }
    return res.json(vod);
  } catch (err: any) {
    console.error('[streaming/vod]', err.message);
    return res.status(500).json({ error: 'Failed to retrieve VOD', detail: err.message });
  }
});

// ── POST /api/v1/streaming/webhook/mux ───────────────────────────
// Receives Mux webhook events (stream.active, stream.idle, video.asset.ready, etc.)
// This endpoint must be publicly accessible (no authMiddleware).
router.post('/webhook/mux', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['mux-signature'] as string || '';
    const rawBody   = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);

    if (!verifyMuxWebhook(rawBody, signature)) {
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
              updatedAt: FieldValue.serverTimestamp(),
            });
          });
          await batch.commit();
        } else if (event.type === 'video.live_stream.idle' || event.type === 'video.live_stream.disabled') {
          snap.docs.forEach((docSnap) => {
            batch.update(docSnap.ref, {
              status: 'ended',
              isLive: false,
              muxStatus: 'idle',
              endedAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
            });
          });
          await batch.commit();
        } else if (event.type === 'video.asset.ready') {
          const vodPlaybackId = event.data?.playback_ids?.[0]?.id || '';
          const vodUrl = vodPlaybackId ? `https://stream.mux.com/${vodPlaybackId}.m3u8` : '';
          snap.docs.forEach((docSnap) => {
            batch.update(docSnap.ref, {
              vodAssetId: event.data?.id || null,
              vodPlaybackId,
              vodUrl,
              durationSeconds: Math.round(event.data?.duration || 0),
              updatedAt: FieldValue.serverTimestamp(),
            });
          });
          await batch.commit();
          console.log(`[mux-webhook] VOD saved for muxStreamId=${muxStreamId}: ${vodUrl}`);
        }
      }
    }

    return res.json({ received: true });
  } catch (err: any) {
    console.error('[streaming/webhook]', err.message);
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// ── GET /api/v1/streaming/active ─────────────────────────────────
router.get('/active', async (_req: Request, res: Response) => {
  try {
    if (!isMuxConfigured()) {
      return res.json({
        success: true,
        data: { streams: [], total: 0, source: 'unconfigured' },
      });
    }

    const liveStreams = await listActiveMuxStreams();
    const streams = liveStreams.map((s: any) => ({
      id: s.id,
      playbackId: s.playback_ids?.[0]?.id || null,
      playbackUrl: s.playback_ids?.[0]?.id ? `https://stream.mux.com/${s.playback_ids[0].id}.m3u8` : null,
      thumbnailUrl: s.playback_ids?.[0]?.id ? `https://image.mux.com/${s.playback_ids[0].id}/thumbnail.jpg?time=0` : null,
      status: s.status,
      createdAt: s.created_at,
    }));

    return res.json({ success: true, data: { streams, total: streams.length, source: 'mux' } });
  } catch (err: any) {
    console.error('[streaming/active]', err.message);
    return res.status(500).json({ success: false, error: 'Failed to fetch active streams' });
  }
});

// ── GET /api/v1/streaming/status ─────────────────────────────────
// Health check — confirms Mux is configured.
router.get('/status', (req: Request, res: Response) => {
  return res.json({
    muxConfigured: isMuxConfigured(),
    environment:   process.env.NODE_ENV || 'development',
    testMode:      (process.env.MUX_TOKEN_ID || '').startsWith('test_'),
  });
});

export default router;
