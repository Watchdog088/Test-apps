/**
 * streaming.ts — LynkApp Native Live Streaming Server (MediaMTX + S3 VOD)
 */

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import AWS from 'aws-sdk';
import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore, FieldValue, Firestore } from 'firebase-admin/firestore';
import path from 'path';
import fs from 'fs';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
const MEDIAMTX_API = process.env.MEDIAMTX_API_URL || 'http://127.0.0.1:9997';
const PUBLIC_HOST = process.env.STREAM_PUBLIC_HOST || 'api.lynkapp.net';
const S3_BUCKET = process.env.S3_BUCKET || 'connecthub-uploads-prod-1957818057';
const s3 = new AWS.S3({ region: process.env.AWS_REGION || 'us-east-1', signatureVersion: 'v4' });
const activeKeys = new Map<string, { streamKey: string; hostUid: string; active: boolean }>();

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

const isLocalhost = (req: Request) => {
  // Reject anything proxied from outside via Nginx (which always sets X-Forwarded-For / X-Real-IP)
  if (req.headers['x-forwarded-for'] || req.headers['x-real-ip']) return false;
  const ip = req.socket.remoteAddress || req.ip || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
};

router.post('/create', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { title, category = 'other', tags = [] } = req.body || {};
    if (!title?.trim()) return res.status(400).json({ error: 'title is required' });

    const hostUid = (req as any).user?.uid || (req as any).user?.id || 'unknown';
    const streamId = `lynk_${crypto.randomBytes(6).toString('hex')}`;
    const streamKey = `sk_live_${crypto.randomBytes(12).toString('hex')}`;
    const streamPath = `live/${streamId}`;
    activeKeys.set(streamId, { streamKey, hostUid, active: true });

    const db = getFirestore();
    if (db) {
      await db.collection('liveStreamKeys').doc(streamId).set({
        streamId, streamPath, streamKey, hostUid, title: title.trim(), category, tags, active: true,
        createdAt: FieldValue.serverTimestamp(),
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
      playbackUrl: `https://${PUBLIC_HOST}/hls/${streamPath}/index.m3u8`,
      status: 'idle',
    });
  } catch (err: any) {
    console.error('[streaming/create]', err.message);
    return res.status(500).json({ error: 'Failed to create stream', detail: err.message });
  }
});

router.post('/auth', async (req: Request, res: Response) => {
  if (!isLocalhost(req)) return res.status(403).json({ error: 'Forbidden' });
  try {
    const { action, path: streamPath = '', query: rawQuery = '', password = '' } = req.body || {};
    if (action === 'read' || action === 'playback') {
      return String(streamPath).startsWith('live/') ? res.sendStatus(200) : res.sendStatus(401);
    }
    if (action === 'publish') {
      if (!String(streamPath).startsWith('live/')) return res.sendStatus(401);
      const streamId = String(streamPath).slice('live/'.length).split('/')[0];
      const params = new URLSearchParams(String(rawQuery || '').replace(/^\?/, ''));
      const providedKey = params.get('key') || password || '';
      if (!streamId || !providedKey) return res.sendStatus(401);

      let rec = activeKeys.get(streamId);
      if (!rec) {
        const db = getFirestore();
        if (db) {
          const snap = await db.collection('liveStreamKeys').doc(streamId).get();
          if (snap.exists) {
            const d = snap.data() as any;
            rec = { streamKey: d.streamKey, hostUid: d.hostUid, active: Boolean(d.active) };
            activeKeys.set(streamId, rec);
          }
        }
      }
      return rec && rec.active && rec.streamKey === providedKey ? res.sendStatus(200) : res.sendStatus(401);
    }
    return res.sendStatus(200);
  } catch { return res.sendStatus(401); }
});

router.put('/:streamId/end', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { streamId } = req.params;
    const cached = activeKeys.get(streamId);
    if (cached) cached.active = false;
    const db = getFirestore();
    if (db) await db.collection('liveStreamKeys').doc(streamId).set({ active: false, endedAt: FieldValue.serverTimestamp() }, { merge: true });
    return res.json({ success: true, message: 'Stream ended' });
  } catch { return res.status(500).json({ error: 'Failed to end stream' }); }
});

router.delete('/:streamId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { streamId } = req.params;
    activeKeys.delete(streamId);
    const db = getFirestore();
    if (db) await db.collection('liveStreamKeys').doc(streamId).delete().catch(() => {});
    return res.json({ success: true });
  } catch { return res.status(500).json({ error: 'Failed to delete stream' }); }
});

router.post('/internal-event', async (req: Request, res: Response) => {
  if (!isLocalhost(req)) return res.status(403).json({ error: 'Forbidden' });
  try {
    const { event, streamId } = req.body || {};
    const db = getFirestore();
    if (db && streamId) {
      const snap = await db.collection('streams').where('muxStreamId', '==', streamId).limit(3).get();
      if (!snap.empty) {
        const batch = db.batch();
        if (event === 'ready') {
          snap.docs.forEach((d) => batch.update(d.ref, { status: 'live', isLive: true, mediaStatus: 'active', muxStatus: 'active', updatedAt: FieldValue.serverTimestamp() }));
        } else if (event === 'not_ready') {
          snap.docs.forEach((d) => batch.update(d.ref, { mediaStatus: 'idle', muxStatus: 'idle', updatedAt: FieldValue.serverTimestamp() }));
        }
        await batch.commit();
      }
    }
    return res.json({ ok: true });
  } catch (err: any) { return res.status(500).json({ error: err.message }); }
});

router.post('/internal-vod', async (req: Request, res: Response) => {
  if (!isLocalhost(req)) return res.status(403).json({ error: 'Forbidden' });
  try {
    const { streamId, fileName, s3Key } = req.body || {};
    const vodUrl = `https://${PUBLIC_HOST}/api/v1/streaming/vod/${encodeURIComponent(streamId)}/${encodeURIComponent(fileName)}`;
    const db = getFirestore();
    if (db && streamId) {
      const snap = await db.collection('streams').where('muxStreamId', '==', streamId).limit(3).get();
      if (!snap.empty) {
        const batch = db.batch();
        snap.docs.forEach((d) => batch.update(d.ref, { vodUrl, vodS3Key: s3Key, vodReady: true, updatedAt: FieldValue.serverTimestamp() }));
        await batch.commit();
      }
    }
    console.log(`[streaming/vod] Saved VOD for ${streamId} -> ${vodUrl}`);
    return res.json({ ok: true, vodUrl });
  } catch (err: any) { return res.status(500).json({ error: err.message }); }
});

router.get('/vod/:streamId/:fileName', async (req: Request, res: Response) => {
  try {
    const streamId = req.params.streamId.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = req.params.fileName.replace(/[^a-zA-Z0-9._-]/g, '');
    const signedUrl = await s3.getSignedUrlPromise('getObject', { Bucket: S3_BUCKET, Key: `vods/${streamId}/${fileName}`, Expires: 3600 });
    return res.redirect(302, signedUrl);
  } catch { return res.status(404).json({ error: 'VOD not found' }); }
});

router.get('/active', async (_req: Request, res: Response) => {
  try {
    const r = await fetch(`${MEDIAMTX_API}/v3/paths/list`);
    if (!r.ok) return res.json({ success: true, data: { streams: [], total: 0, source: 'lynkapp-mediamtx' } });
    const json = await r.json() as any;
    const items = (json.items || []).filter((p: any) => p.ready && String(p.name || '').startsWith('live/'));
    const streams = items.map((p: any) => {
      const id = String(p.name).slice('live/'.length);
      return {
        id, streamPath: p.name,
        whepUrl: `https://${PUBLIC_HOST}/live-rtc/${p.name}/whep`,
        playbackUrl: `https://${PUBLIC_HOST}/hls/${p.name}/index.m3u8`,
        readers: p.readers?.length || 0, status: 'active',
      };
    });
    return res.json({ success: true, data: { streams, total: streams.length, source: 'lynkapp-mediamtx' } });
  } catch { return res.json({ success: true, data: { streams: [], total: 0, source: 'lynkapp-mediamtx' } }); }
});

router.get('/status', async (_req: Request, res: Response) => {
  let mediamtxOnline = false;
  try { mediamtxOnline = (await fetch(`${MEDIAMTX_API}/v3/paths/list`)).ok; } catch { /* offline */ }
  return res.json({
    engine: 'lynkapp-mediamtx', configured: true, mediamtxOnline, muxConfigured: mediamtxOnline,
    whipEnabled: mediamtxOnline, whepEnabled: mediamtxOnline, hlsEnabled: mediamtxOnline,
    rtmpEnabled: mediamtxOnline, vodEnabled: true, environment: process.env.NODE_ENV || 'production',
  });
});

export default router;
