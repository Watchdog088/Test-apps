// src/pages/dating/SpeedDatingPage.jsx — Live 3-Minute Speed Dating Lounge (Firestore + WebRTC)
import React, { useState, useEffect, useRef } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc,
  onSnapshot, query, where, orderBy, limit, serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { startP2PCall } from '@services/p2p-webrtc-service';

const ICEBREAKERS = [
  '✈️ What is the most spontaneous trip you have ever taken?',
  '🍕 What is your controversial food opinion?',
  '🎵 Which song instantly puts you in a great mood?',
  '🌟 What is one skill you would love to master this year?',
  '🎬 What movie or series could you rewatch forever?',
];
const DATE_DURATION_SEC = 180;

export default function SpeedDatingPage() {
  const navigate = useNavigate();
  const showToast = useAppStore((s) => s.showToast);
  const uid = auth?.currentUser?.uid || '';

  const [myProfile, setMyProfile] = useState(null);
  const [queueCount, setQueueCount] = useState(0);
  const [phase, setPhase] = useState('lobby'); // 'lobby' | 'queue' | 'date' | 'matched' | 'ended'
  const [sessionId, setSessionId] = useState('');
  const [session, setSession] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(DATE_DURATION_SEC);
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState('');
  const [myDecision, setMyDecision] = useState('');
  const [matchId, setMatchId] = useState('');
  const [videoActive, setVideoActive] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  const localVidRef = useRef(null);
  const remoteVidRef = useRef(null);
  const localStreamRef = useRef(null);
  const rtcRef = useRef(null);

  const stopVideo = () => {
    rtcRef.current?.cleanup(false);
    rtcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setVideoActive(false);
    setHasRemoteVideo(false);
  };

  // Load user's dating profile + live queue count
  useEffect(() => {
    if (!uid || !db) return;
    getDoc(doc(db, 'datingProfiles', uid)).then((snap) => {
      const d = snap.exists() ? snap.data() : {};
      setMyProfile({
        uid,
        name: d.name || d.displayName || auth.currentUser?.displayName || 'Lynk Member',
        age: d.age || '',
        city: d.city || '',
        bio: d.bio || '',
        photo: (Array.isArray(d.photos) && d.photos[0]) || d.photoURL || auth.currentUser?.photoURL || '',
        interests: Array.isArray(d.interests) ? d.interests.slice(0, 4) : [],
      });
    }).catch(() => {});

    const unsub = onSnapshot(
      query(collection(db, 'speed_dating_queue'), where('status', '==', 'waiting')),
      (snap) => setQueueCount(snap.size),
      () => {}
    );
    return () => { unsub(); stopVideo(); };
  }, [uid]);

  useEffect(() => {
    if (phase !== 'queue' || !uid || !db) return;
    return onSnapshot(doc(db, 'speed_dating_queue', uid), (snap) => {
      const d = snap.data();
      if (d?.matchedSessionId) { setSessionId(d.matchedSessionId); setPhase('date'); }
    });
  }, [phase, uid]);

  useEffect(() => {
    if (phase !== 'date' || !sessionId || !db) return;
    const unsubSession = onSnapshot(doc(db, 'speed_dating_sessions', sessionId), async (snap) => {
      if (!snap.exists()) return;
      const data = { id: snap.id, ...snap.data() };
      setSession(data);
      const decisions = data.decisions || {};
      const otherUid = (data.participants || []).find((p) => p !== uid);
      if (decisions[uid]) setMyDecision(decisions[uid]);
      if (otherUid && decisions[uid] === 'spark' && decisions[otherUid] === 'spark') {
        const sorted = [uid, otherUid].sort().join('_');
        const pMe = data.profiles?.[uid] || myProfile || {};
        const pOther = data.profiles?.[otherUid] || {};
        await setDoc(doc(db, 'matches', sorted), {
          users: [uid, otherUid],
          displayNames: { [uid]: pMe.name || 'Member', [otherUid]: pOther.name || 'Match' },
          photos: { [uid]: pMe.photo || '', [otherUid]: pOther.photo || '' },
          source: 'speed_dating', matchedAt: serverTimestamp(), lastMessage: '⚡ Matched in Live Speed Dating!', lastMessageAt: serverTimestamp(),
        }, { merge: true }).catch(() => {});
        stopVideo();
        setMatchId(sorted);
        setPhase('matched');
      } else if (otherUid && (decisions[uid] === 'pass' || decisions[otherUid] === 'pass' || data.status === 'ended')) {
        stopVideo();
        setPhase('ended');
      }
    });
    const unsubMsgs = onSnapshot(
      query(collection(db, 'speed_dating_sessions', sessionId, 'messages'), orderBy('createdAt', 'asc'), limit(60)),
      (snap) => setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => {}
    );
    const timer = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => { unsubSession(); unsubMsgs(); clearInterval(timer); };
  }, [phase, sessionId, uid]);

  const enterLounge = async () => {
    if (!uid || !db) { showToast('Please sign in first', 'error'); return; }
    setMyDecision(''); setSecondsLeft(DATE_DURATION_SEC); setMessages([]);
    const prof = myProfile || { uid, name: auth.currentUser?.displayName || 'Lynk Member', age: '', city: '', bio: '', photo: auth.currentUser?.photoURL || '', interests: [] };
    try {
      const qSnap = await getDocs(query(collection(db, 'speed_dating_queue'), where('status', '==', 'waiting'), limit(10)));
      const peerDoc = qSnap.docs.find((d) => d.id !== uid);
      if (peerDoc) {
        const sid = `sd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(doc(db, 'speed_dating_sessions', sid), {
          participants: [peerDoc.id, uid],
          profiles: { [peerDoc.id]: peerDoc.data().profile || { name: 'Lynk Member' }, [uid]: prof },
          icebreaker: ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)],
          decisions: {}, status: 'active', createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'speed_dating_queue', peerDoc.id), { status: 'matched', matchedSessionId: sid, updatedAt: serverTimestamp() });
        setSessionId(sid); setPhase('date');
      } else {
        await setDoc(doc(db, 'speed_dating_queue', uid), { uid, status: 'waiting', profile: prof, matchedSessionId: null, joinedAt: serverTimestamp() });
        setPhase('queue');
      }
    } catch (err) { showToast(err?.message || 'Could not enter lounge', 'error'); }
  };

  const leaveQueue = async () => {
    if (uid && db) await deleteDoc(doc(db, 'speed_dating_queue', uid)).catch(() => {});
    setPhase('lobby');
  };

  const toggleLiveVideo = async () => {
    if (!session || !sessionId) return;
    if (videoActive) { stopVideo(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream; setVideoActive(true);
      setTimeout(() => { if (localVidRef.current) localVidRef.current.srcObject = stream; }, 60);
      const role = session.participants?.[0] === uid ? 'caller' : 'callee';
      rtcRef.current = await startP2PCall({
        collectionName: 'speed_dating_sessions', roomId: sessionId, role, localStream: stream,
        onRemoteStream: (rs) => { setHasRemoteVideo(true); if (remoteVidRef.current) remoteVidRef.current.srcObject = rs; },
      });
    } catch { showToast('Camera/mic permission required for live video', 'error'); }
  };

  const sendChat = async (e) => {
    e.preventDefault();
    const text = msgText.trim();
    if (!text || !sessionId || !db) return;
    setMsgText('');
    await addDoc(collection(db, 'speed_dating_sessions', sessionId, 'messages'), { senderUid: uid, senderName: myProfile?.name || 'You', text, createdAt: serverTimestamp() }).catch(() => {});
  };

  const submitDecision = async (choice) => {
    if (!sessionId || !db) return;
    setMyDecision(choice);
    await updateDoc(doc(db, 'speed_dating_sessions', sessionId), { [`decisions.${uid}`]: choice, ...(choice === 'pass' ? { status: 'ended' } : {}) }).catch(() => {});
    if (choice === 'spark') showToast('💘 Spark sent! Waiting for your date…', 'success');
  };

  const otherUid = (session?.participants || []).find((p) => p !== uid) || '';
  const partner = session?.profiles?.[otherUid] || { name: 'Speed Date', age: '', city: '', photo: '' };
  const fmtTimer = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  if (phase === 'matched' || phase === 'ended') {
    const isMatch = phase === 'matched';
    return (
      <div style={{ minHeight: '100dvh', background: 'linear-gradient(180deg,#0a0818,#1e1136)', color: '#f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
        <div style={{ fontSize: 60, marginBottom: 12 }}>{isMatch ? '💘' : '⚡'}</div>
        <h2 style={{ fontSize: 24, fontWeight: 900, margin: '0 0 8px' }}>{isMatch ? "It's a Speed Match!" : 'Round Complete'}</h2>
        <p style={{ color: '#cbd5e1', fontSize: 14, margin: '0 0 24px' }}>{isMatch ? `You and ${partner.name} both tapped Spark!` : 'Ready for your next 3-minute connection?'}</p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          {isMatch && <button onClick={() => navigate(`/dating/chat/${matchId}`)} style={{ padding: '13px 24px', borderRadius: 14, background: 'linear-gradient(135deg,#ec4899,#6366f1)', border: 'none', color: '#fff', fontWeight: 800, cursor: 'pointer' }}><WireIcon name="chat" size={15} /> Message {partner.name}</button>}
          <button onClick={enterLounge} style={{ padding: '13px 22px', borderRadius: 14, background: isMatch ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg,#ec4899,#6366f1)', border: isMatch ? '1px solid rgba(255,255,255,0.14)' : 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}><WireIcon name="zap" size={15} /> Next Date</button>
          <button onClick={() => navigate('/dating')} style={{ padding: '13px 18px', borderRadius: 14, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#94a3b8', fontWeight: 600, cursor: 'pointer' }}>Back to Dating</button>
        </div>
      </div>
    );
  }

  if (phase === 'date') {
    return (
      <div style={{ minHeight: '100dvh', background: '#0a0818', color: '#f1f5f9', display: 'flex', flexDirection: 'column', paddingBottom: 80 }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(10,8,24,0.95)', position: 'sticky', top: 0, zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {partner.photo ? <img src={partner.photo} alt={partner.name} style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} /> : <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg,#ec4899,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>{(partner.name || 'S')[0]}</div>}
            <div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{partner.name}{partner.age ? `, ${partner.age}` : ''}</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{partner.city || 'Live Speed Date'}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={toggleLiveVideo} style={{ padding: '6px 12px', borderRadius: 18, background: videoActive ? '#ef4444' : 'rgba(99,102,241,0.25)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>{videoActive ? '🚫 Stop' : '📹 Video'}</button>
            <div style={{ padding: '6px 12px', borderRadius: 18, background: secondsLeft <= 30 ? 'rgba(239,68,68,0.25)' : 'rgba(236,72,153,0.2)', color: secondsLeft <= 30 ? '#fca5a5' : '#f472b6', fontWeight: 800, fontSize: 13 }}>⏱ {fmtTimer(secondsLeft)}</div>
          </div>
        </div>
        {videoActive && (
          <div style={{ position: 'relative', margin: '12px 16px 0', borderRadius: 18, overflow: 'hidden', background: '#111827', height: 220, border: '1px solid rgba(255,255,255,0.12)' }}>
            <video ref={remoteVidRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            {!hasRemoteVideo && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 13 }}>Waiting for {partner.name} to enable video…</div>}
            <video ref={localVidRef} autoPlay muted playsInline style={{ position: 'absolute', right: 10, bottom: 10, width: 84, height: 112, borderRadius: 10, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.3)', transform: 'scaleX(-1)' }} />
          </div>
        )}
        <div style={{ margin: '12px 16px 8px', padding: '10px 14px', borderRadius: 12, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.25)', fontSize: 13, color: '#c7d2fe' }}><strong>Icebreaker:</strong> {session?.icebreaker || ICEBREAKERS[0]}</div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {messages.length === 0 && <div style={{ textAlign: 'center', color: '#64748b', fontSize: 13, marginTop: 24 }}>Say hi to {partner.name}! 3 minutes to see if you spark ⚡</div>}
          {messages.map((m) => <div key={m.id} style={{ alignSelf: m.senderUid === uid ? 'flex-end' : 'flex-start', maxWidth: '78%', padding: '10px 14px', borderRadius: 16, background: m.senderUid === uid ? 'linear-gradient(135deg,#ec4899,#6366f1)' : 'rgba(255,255,255,0.08)', fontSize: 14, color: '#fff' }}>{m.text}</div>)}
        </div>
        <form onSubmit={sendChat} style={{ display: 'flex', gap: 8, padding: '8px 16px' }}>
          <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder={`Message ${partner.name}…`} style={{ flex: 1, padding: '11px 14px', borderRadius: 22, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontSize: 14, outline: 'none' }} />
          <button type="submit" style={{ padding: '11px 18px', borderRadius: 22, background: '#6366f1', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Send</button>
        </form>
        <div style={{ display: 'flex', gap: 10, padding: '8px 16px 14px' }}>
          <button onClick={() => submitDecision('pass')} style={{ flex: 1, padding: 13, borderRadius: 14, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#94a3b8', fontWeight: 700, cursor: 'pointer' }}>⏭️ Pass</button>
          <button disabled={myDecision === 'spark'} onClick={() => submitDecision('spark')} style={{ flex: 1, padding: 13, borderRadius: 14, background: myDecision === 'spark' ? '#10b981' : 'linear-gradient(135deg,#ec4899,#f59e0b)', border: 'none', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{myDecision === 'spark' ? '💘 Spark Sent!' : '💘 Spark & Match'}</button>
        </div>
      </div>
    );
  }
  return (
    <div style={{ minHeight: '100dvh', background: 'linear-gradient(180deg,#0a0818 0%,#150a28 100%)', color: '#f1f5f9', paddingBottom: 90 }}>
      <div style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <button onClick={() => { if (phase === 'queue') leaveQueue(); navigate(-1); }} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#f1f5f9', fontSize: 16, cursor: 'pointer' }}>←</button>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>⚡ Live Speed Dating</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>3-minute live chat &amp; video rounds · Mutual Spark reveal</div>
        </div>
      </div>

      <div style={{ maxWidth: 460, margin: '0 auto', padding: '28px 20px', textAlign: 'center' }}>
        <div style={{ fontSize: 64, marginBottom: 12 }}>⚡</div>
        <h2 style={{ fontSize: 24, fontWeight: 900, margin: '0 0 8px' }}>
          {phase === 'queue' ? 'Finding Your Next Date…' : '3-Minute Speed Dating'}
        </h2>
        <p style={{ color: '#94a3b8', fontSize: 14, lineHeight: 1.5, margin: '0 0 22px' }}>
          {phase === 'queue'
            ? 'You are live in the lounge! The moment another member joins, your 3-minute speed date starts automatically.'
            : 'Match instantly with live LynkApp members for 3-minute icebreaker chats & optional HD video. If you both tap Spark, you unlock a permanent Match!'}
        </p>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 24, background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.3)', color: '#6ee7b7', fontSize: 13, fontWeight: 700, marginBottom: 24 }}>
          ● {queueCount} {queueCount === 1 ? 'member' : 'members'} waiting in lounge
        </div>

        {phase === 'queue' ? (
          <button onClick={leaveQueue} style={{ width: '100%', padding: 14, borderRadius: 14, background: 'rgba(239,68,68,0.16)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
            Leave Waiting Lounge
          </button>
        ) : (
          <button onClick={enterLounge} style={{ width: '100%', padding: 15, borderRadius: 14, background: 'linear-gradient(135deg,#ec4899,#6366f1)', border: 'none', color: '#fff', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>
            <WireIcon name="zap" size={15} /> Enter Live Speed Dating Lounge
          </button>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 24 }}>
          {[['⏱️', '3 Min Rounds'], ['📹', 'Live Video'], ['💘', 'Mutual Match']].map(([ic, lb]) => (
            <div key={lb} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: '14px 8px' }}>
              <div style={{ fontSize: 22, marginBottom: 4 }}>{ic}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#cbd5e1' }}>{lb}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

