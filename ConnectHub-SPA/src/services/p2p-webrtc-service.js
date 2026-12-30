// src/services/p2p-webrtc-service.js
// Reusable 1-on-1 WebRTC peer-to-peer signaling over Firestore + Metered TURN
import {
  collection, doc, getDoc, setDoc, addDoc, updateDoc, onSnapshot, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@fb/config';

const TURN_USER = import.meta.env.VITE_TURN_USERNAME || '';
const TURN_PASS = import.meta.env.VITE_TURN_PASSWORD || '';
const FALLBACK_ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.relay.metered.ca:80' },
  ...(TURN_USER ? [
    { urls: 'turn:global.relay.metered.ca:80', username: TURN_USER, credential: TURN_PASS },
    { urls: 'turn:global.relay.metered.ca:443', username: TURN_USER, credential: TURN_PASS },
    { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: TURN_USER, credential: TURN_PASS },
  ] : []),
];

export async function getMeteredIceServers() {
  const key = import.meta.env.VITE_METERED_API_KEY;
  if (key) {
    try {
      const res = await fetch(`https://lynkapp.metered.live/api/v1/turn/credentials?apiKey=${key}`);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length) return list;
      }
    } catch { /* fallback */ }
  }
  return FALLBACK_ICE;
}

/**
 * Connect or create a 1-on-1 WebRTC room in Firestore (`collectionName/{roomId}`).
 * @param {object} opts { collectionName, roomId, role: 'caller'|'callee', localStream, meta, onRemoteStream, onStateChange }
 */
export async function startP2PCall({
  collectionName = 'video_calls',
  roomId,
  role,
  localStream,
  meta = {},
  onRemoteStream,
  onStateChange,
}) {
  const iceServers = await getMeteredIceServers();
  const pc = new RTCPeerConnection({ iceServers });
  const remoteStream = new MediaStream();
  const unsubs = [];
  let closed = false;

  if (localStream) {
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
  }

  pc.ontrack = (event) => {
    event.streams[0]?.getTracks().forEach((t) => remoteStream.addTrack(t));
    if (!event.streams[0] && event.track) remoteStream.addTrack(event.track);
    onRemoteStream?.(remoteStream);
  };

  pc.onconnectionstatechange = () => {
    onStateChange?.(pc.connectionState);
  };

  const roomRef = doc(db, collectionName, roomId);
  const offerCands = collection(roomRef, 'offerCandidates');
  const answerCands = collection(roomRef, 'answerCandidates');

  const cleanup = async (markEnded = false) => {
    if (closed) return;
    closed = true;
    unsubs.forEach((u) => { try { u(); } catch {} });
    try { pc.close(); } catch {}
    if (markEnded) {
      updateDoc(roomRef, { status: 'ended', endedAt: serverTimestamp() }).catch(() => {});
    }
  };

  if (role === 'caller') {
    pc.onicecandidate = (e) => { if (e.candidate) addDoc(offerCands, e.candidate.toJSON()).catch(() => {}); };
    const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
    await pc.setLocalDescription(offer);
    await setDoc(roomRef, {
      ...meta,
      status: 'waiting',
      offer: { type: offer.type, sdp: offer.sdp },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    let answered = false;
    unsubs.push(onSnapshot(roomRef, async (snap) => {
      const data = snap.data();
      if (!data) return;
      if (data.status === 'ended') { onStateChange?.('ended'); return; }
      if (data.answer && !answered && pc.signalingState === 'have-local-offer') {
        answered = true;
        try { await pc.setRemoteDescription(new RTCSessionDescription(data.answer)); } catch {}
      }
    }));

    unsubs.push(onSnapshot(answerCands, (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === 'added') pc.addIceCandidate(new RTCIceCandidate(ch.doc.data())).catch(() => {});
      });
    }));
  } else {
    pc.onicecandidate = (e) => { if (e.candidate) addDoc(answerCands, e.candidate.toJSON()).catch(() => {}); };
    const applyOffer = async (offerObj) => {
      if (!offerObj || pc.remoteDescription) return;
      await pc.setRemoteDescription(new RTCSessionDescription(offerObj));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateDoc(roomRef, {
        ...meta,
        status: 'connected',
        answer: { type: answer.type, sdp: answer.sdp },
        updatedAt: serverTimestamp(),
      });
    };

    const initial = await getDoc(roomRef);
    if (initial.exists() && initial.data()?.offer) {
      await applyOffer(initial.data().offer);
    }
    unsubs.push(onSnapshot(roomRef, async (snap) => {
      const data = snap.data();
      if (!data) return;
      if (data.status === 'ended') { onStateChange?.('ended'); return; }
      if (data.offer && !pc.remoteDescription) {
        try { await applyOffer(data.offer); } catch {}
      }
    }));
    unsubs.push(onSnapshot(offerCands, (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === 'added') pc.addIceCandidate(new RTCIceCandidate(ch.doc.data())).catch(() => {});
      });
    }));
  }

  return { pc, roomRef, cleanup };
}
