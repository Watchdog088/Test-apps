// src/pages/videocalls/VideoCallRoomPage.jsx — Real 1-on-1 WebRTC P2P Video Call Room
import React, { useState, useEffect, useRef, useCallback } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate, useParams } from 'react-router-dom';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { startP2PCall } from '@services/p2p-webrtc-service';
import useScreenSizeMode from '../../hooks/useScreenSizeMode';

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'LYNK-';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function VideoCallRoomPage() {
  const navigate = useNavigate();
  const params = useParams();
  const urlRoomId = params.roomId || params.id || '';
  const showToast = useAppStore((s) => s.showToast);

  const [phase, setPhase] = useState('lobby'); // 'lobby' | 'incall' | 'ended'
  const [roomId, setRoomId] = useState(urlRoomId);
  const [joinInput, setJoinInput] = useState(urlRoomId);
  const [connState, setConnState] = useState('waiting');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [facingMode, setFacingMode] = useState('user');
  const [sharingScreen, setSharingScreen] = useState(false);
  const [hasRemote, setHasRemote] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [mediaError, setMediaError] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const callBoxRef = useRef(null);
  const { mode: screenMode, toggleFull, exitToNormal } = useScreenSizeMode(callBoxRef);
  const localStreamRef = useRef(null);
  const callHandleRef = useRef(null);
  const startTimeRef = useRef(null);

  const stopTracks = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
  }, []);

  const ensureMedia = useCallback(async (facing = 'user') => {
    try {
      setMediaError('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch (err) {
      setMediaError(err?.message || 'Camera/microphone permission denied');
      return null;
    }
  }, []);

  useEffect(() => {
    ensureMedia('user');
    return () => {
      callHandleRef.current?.cleanup(true);
      stopTracks();
    };
  }, [ensureMedia, stopTracks]);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== 'incall') return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const startOrJoin = async (targetRoom, forceCreate = false) => {
    const code = (targetRoom || makeRoomCode()).trim().toUpperCase();
    if (!code) return;
    let stream = localStreamRef.current;
    if (!stream) stream = await ensureMedia(facingMode);
    if (!stream) return;

    let role = 'caller';
    if (!forceCreate && db) {
      const snap = await getDoc(doc(db, 'video_calls', code)).catch(() => null);
      if (snap && snap.exists() && snap.data()?.offer && snap.data()?.status !== 'ended') {
        role = 'callee';
      }
    }

    setRoomId(code);
    setPhase('incall');
    setConnState(role === 'caller' ? 'waiting' : 'connecting');
    startTimeRef.current = Date.now();

    try {
      const handle = await startP2PCall({
        collectionName: 'video_calls',
        roomId: code,
        role,
        localStream: stream,
        meta: role === 'caller'
          ? { callerId: auth?.currentUser?.uid || 'guest', callerName: auth?.currentUser?.displayName || 'Lynk User' }
          : { calleeId: auth?.currentUser?.uid || 'guest', calleeName: auth?.currentUser?.displayName || 'Lynk User' },
        onRemoteStream: (rs) => {
          setHasRemote(true);
          setConnState('connected');
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = rs;
        },
        onStateChange: (st) => {
          setConnState(st);
          if (st === 'ended' || st === 'closed') handleEndCall(false);
        },
      });
      callHandleRef.current = handle;
      if (role === 'caller') {
        const shareUrl = `${window.location.origin}/video-call/${code}`;
        navigator.clipboard?.writeText(shareUrl).then(() => showToast(`Invite link copied! Room: ${code}`, 'success')).catch(() => {});
      }
    } catch (err) {
      showToast(err?.message || 'Could not start video call', 'error');
      setPhase('lobby');
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    localStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = next; });
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOn;
    localStreamRef.current?.getVideoTracks().forEach((t) => { t.enabled = next; });
    setCamOn(next);
  };

  const flipCamera = async () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextMode }, audio: false });
      const newTrack = newStream.getVideoTracks()[0];
      const oldTrack = localStreamRef.current?.getVideoTracks()[0];
      if (oldTrack && localStreamRef.current) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
        localStreamRef.current.addTrack(newTrack);
      }
      const sender = callHandleRef.current?.pc?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && newTrack) await sender.replaceTrack(newTrack);
      if (localVideoRef.current && localStreamRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setFacingMode(nextMode);
    } catch { showToast('Could not switch camera on this device', 'info'); }
  };

  const toggleScreenShare = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) { showToast('Screen share is supported on desktop browsers', 'info'); return; }
    try {
      if (!sharingScreen) {
        const scr = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const scrTrack = scr.getVideoTracks()[0];
        const sender = callHandleRef.current?.pc?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && scrTrack) await sender.replaceTrack(scrTrack);
        if (localVideoRef.current) localVideoRef.current.srcObject = scr;
        setSharingScreen(true);
        scrTrack.onended = () => {
          const camTrack = localStreamRef.current?.getVideoTracks()[0];
          if (sender && camTrack) sender.replaceTrack(camTrack).catch(() => {});
          if (localVideoRef.current && localStreamRef.current) localVideoRef.current.srcObject = localStreamRef.current;
          setSharingScreen(false);
        };
      } else {
        const camTrack = localStreamRef.current?.getVideoTracks()[0];
        const sender = callHandleRef.current?.pc?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && camTrack) await sender.replaceTrack(camTrack);
        if (localVideoRef.current && localStreamRef.current) localVideoRef.current.srcObject = localStreamRef.current;
        setSharingScreen(false);
      }
    } catch {}
  };

  const handleEndCall = async (markRemote = true) => {
    const dur = startTimeRef.current ? Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)) : elapsed;
    await callHandleRef.current?.cleanup(markRemote);
    callHandleRef.current = null;
    if (db && auth?.currentUser?.uid && roomId) {
      addDoc(collection(db, 'callHistory'), {
        roomId, callerId: auth.currentUser.uid, participants: [auth.currentUser.uid],
        type: 'video', durationSec: dur, createdAt: serverTimestamp(),
      }).catch(() => {});
    }
    setPhase('ended');
  };

  const copyInvite = () => {
    const url = `${window.location.origin}/video-call/${roomId}`;
    navigator.clipboard?.writeText(url).then(() => showToast('Call invite link copied!', 'success')).catch(() => showToast(`Room code: ${roomId}`, 'info'));
  };

  if (phase === 'ended') {
    return (
      <div style={{ minHeight: '100dvh', background: '#0a0818', color: '#f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
        <div style={{ fontSize: 56, marginBottom: 12 }}>📞</div>
        <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800 }}>Call Ended</h2>
        <p style={{ color: '#94a3b8', margin: '0 0 24px', fontSize: 14 }}>Room {roomId} · Duration {fmtTime(elapsed)}</p>
        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={() => { setElapsed(0); setHasRemote(false); setPhase('lobby'); ensureMedia(facingMode); }} style={{ padding: '12px 22px', borderRadius: 12, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>New Call</button>
          <button onClick={() => navigate('/videocalls')} style={{ padding: '12px 22px', borderRadius: 12, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontWeight: 600, cursor: 'pointer' }}>Back to Calls</button>
        </div>
      </div>
    );
  }

  if (phase === 'incall') {
    const isFull = screenMode === 'full';
    return (
      <div ref={callBoxRef} style={isFull
        ? { position: 'fixed', inset: 0, zIndex: 2500, width: '100vw', height: '100dvh', background: '#050510', color: '#f1f5f9', overflow: 'hidden', display: 'flex', flexDirection: 'column' }
        : { position: 'relative', height: 'calc(100dvh - var(--top-nav-h, 56px))', background: '#050510', color: '#f1f5f9', overflow: 'hidden', display: 'flex', flexDirection: 'column' }
      }>
        <video ref={remoteVideoRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', background: '#0a0818' }} />
        {!hasRemote && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', padding: 24, textAlign: 'center' }}>
            <div style={{ width: 76, height: 76, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, marginBottom: 14 }}>📹</div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Waiting for partner to join…</div>
            <div style={{ color: '#94a3b8', fontSize: 13, marginTop: 6 }}>Room Code: <strong style={{ color: '#f1f5f9' }}>{roomId}</strong></div>
          </div>
        )}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '14px 16px', background: 'linear-gradient(180deg,rgba(0,0,0,0.75),transparent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>🔒 {roomId}</div>
            <div style={{ fontSize: 12, color: connState === 'connected' ? '#10b981' : '#f59e0b', fontWeight: 600 }}>● {connState === 'connected' ? 'Live' : connState} · {fmtTime(elapsed)}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={isFull ? exitToNormal : toggleFull} style={{ padding: '8px 12px', borderRadius: 20, background: isFull ? 'rgba(236,72,153,0.9)' : 'rgba(255,255,255,0.16)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
              {isFull ? '⤡ Normal' : '⛶ Full Size'}
            </button>
            <button onClick={copyInvite} style={{ padding: '8px 14px', borderRadius: 20, background: 'rgba(99,102,241,0.85)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="copy" size={15} /> Copy Invite</button>
          </div>
        </div>
        <video ref={localVideoRef} autoPlay muted playsInline style={{ position: 'absolute', right: 14, bottom: 108, width: 112, height: 156, borderRadius: 14, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.25)', background: '#111827', transform: facingMode === 'user' && !sharingScreen ? 'scaleX(-1)' : 'none' }} />
        <div style={{ position: 'absolute', bottom: 24, left: 16, right: 16, display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          {[
            { icon: micOn ? '🎤' : '🔇', label: 'Mic', bg: micOn ? 'rgba(255,255,255,0.14)' : '#ef4444', fn: toggleMic },
            { icon: camOn ? '📹' : '🚫', label: 'Cam', bg: camOn ? 'rgba(255,255,255,0.14)' : '#ef4444', fn: toggleCam },
            { icon: '🔄', label: 'Flip', bg: 'rgba(255,255,255,0.14)', fn: flipCamera },
            { icon: '🖥️', label: 'Share', bg: sharingScreen ? '#6366f1' : 'rgba(255,255,255,0.14)', fn: toggleScreenShare },
            { icon: '📵', label: 'End', bg: '#ef4444', fn: () => handleEndCall(true) },
          ].map((c) => (
            <button key={c.label} onClick={c.fn} style={{ width: 56, height: 56, borderRadius: '50%', background: c.bg, border: 'none', color: '#fff', fontSize: 22, cursor: 'pointer', backdropFilter: 'blur(10px)' }} title={c.label}>{c.icon}</button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'linear-gradient(180deg,#0a0818 0%,#0f0a28 100%)', color: '#f1f5f9', paddingBottom: 90 }}>
      <div style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <button onClick={() => navigate(-1)} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#f1f5f9', fontSize: 16, cursor: 'pointer' }}>←</button>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>📹 1-on-1 Video Call</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Encrypted WebRTC HD video &amp; audio</div>
        </div>
      </div>

      <div style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
        <div style={{ position: 'relative', borderRadius: 20, overflow: 'hidden', background: '#111827', aspectRatio: '4/3', marginBottom: 16, border: '1px solid rgba(255,255,255,0.1)' }}>
          <video ref={localVideoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
          {mediaError && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, textAlign: 'center', background: 'rgba(0,0,0,0.7)', color: '#fca5a5', fontSize: 13 }}>{mediaError}</div>}
          <div style={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 10 }}>
            <button onClick={toggleMic} style={{ padding: '8px 14px', borderRadius: 20, background: micOn ? 'rgba(15,23,42,0.8)' : '#ef4444', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{micOn ? '🎤 Mic On' : '🔇 Muted'}</button>
            <button onClick={toggleCam} style={{ padding: '8px 14px', borderRadius: 20, background: camOn ? 'rgba(15,23,42,0.8)' : '#ef4444', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{camOn ? '📹 Cam On' : '🚫 Cam Off'}</button>
          </div>
        </div>

        <button onClick={() => startOrJoin(urlRoomId || makeRoomCode(), !urlRoomId)} style={{ width: '100%', padding: 14, borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer', marginBottom: 14 }}>
          {urlRoomId ? `📹 Join Call (${urlRoomId})` : '🚀 Start Instant 1-on-1 Video Call'}
        </button>

        <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>OR JOIN BY ROOM CODE</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={joinInput} onChange={(e) => setJoinInput(e.target.value)} placeholder="e.g. LYNK-84K2P9" style={{ flex: 1, padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontSize: 14, outline: 'none' }} />
            <button onClick={() => joinInput.trim() && startOrJoin(joinInput.trim(), false)} style={{ padding: '10px 18px', borderRadius: 10, background: '#6366f1', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Join</button>
          </div>
        </div>
      </div>
    </div>
  );
}

