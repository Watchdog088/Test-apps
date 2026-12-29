// live-webrtc-signaling.js — 1-to-many WebRTC broadcast signaling over Firestore
import {
  collection, doc, setDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';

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

async function getIceServers() {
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

export async function startHostWebRTCBroadcast(streamId, mediaStream, onViewerCount) {
  const iceServers = await getIceServers();
  const peers = new Map();
  const signalsCol = collection(db, 'streams', streamId, 'webrtcSignals');

  const notify = () => {
    let active = 0;
    peers.forEach(({ pc }) => {
      if (['new', 'connecting', 'connected'].includes(pc.connectionState)) active += 1;
    });
    onViewerCount?.(active);
  };

  const cleanup = (viewerUid) => {
    const e = peers.get(viewerUid);
    if (!e) return;
    e.unsubDoc?.();
    e.unsubIce?.();
    try { e.pc.close(); } catch { /* ignore */ }
    peers.delete(viewerUid);
    notify();
  };

  const unsubAll = onSnapshot(signalsCol, (snap) => {
    snap.docChanges().forEach(async (change) => {
      const viewerUid = change.doc.id;
      const data = change.doc.data();
      if (change.type === 'removed') { cleanup(viewerUid); return; }
      if (data?.status !== 'requesting' || peers.has(viewerUid)) return;

      const pc = new RTCPeerConnection({ iceServers });
      const entry = { pc, unsubDoc: null, unsubIce: null, answered: false };
      peers.set(viewerUid, entry);
      mediaStream.getTracks().forEach((track) => pc.addTrack(track, mediaStream));

      const sigRef = doc(db, 'streams', streamId, 'webrtcSignals', viewerUid);
      const hostCands = collection(sigRef, 'hostCandidates');
      const viewerCands = collection(sigRef, 'viewerCandidates');

      pc.onicecandidate = (e) => { if (e.candidate) addDoc(hostCands, e.candidate.toJSON()).catch(() => {}); };
      pc.onconnectionstatechange = () => {
        notify();
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) cleanup(viewerUid);
      };

      try {
        const offer = await pc.createOffer({ offerToReceiveAudio: false, offerToReceiveVideo: false });
        await pc.setLocalDescription(offer);
        await updateDoc(sigRef, { offer: { type: offer.type, sdp: offer.sdp }, status: 'offered', updatedAt: serverTimestamp() });

        entry.unsubDoc = onSnapshot(sigRef, async (ds) => {
          const d = ds.data();
          if (d?.answer && !entry.answered && pc.signalingState === 'have-local-offer') {
            entry.answered = true;
            try { await pc.setRemoteDescription(new RTCSessionDescription(d.answer)); } catch { /* ignore */ }
          }
        });
        entry.unsubIce = onSnapshot(viewerCands, (is) => {
          is.docChanges().forEach((ic) => {
            if (ic.type === 'added') pc.addIceCandidate(new RTCIceCandidate(ic.doc.data())).catch(() => {});
          });
        });
      } catch { cleanup(viewerUid); }
    });
  });

  return {
    getStats: async () => {
      const first = peers.values().next().value;
      return first?.pc ? first.pc.getStats() : null;
    },
    stop: () => {
      unsubAll();
      Array.from(peers.keys()).forEach(cleanup);
    },
  };
}

export async function joinViewerWebRTCBroadcast(streamId, viewerUid, onRemoteStream, onState) {
  const iceServers = await getIceServers();
  const pc = new RTCPeerConnection({ iceServers });
  const sigRef = doc(db, 'streams', streamId, 'webrtcSignals', viewerUid);
  const hostCands = collection(sigRef, 'hostCandidates');
  const viewerCands = collection(sigRef, 'viewerCandidates');
  let handled = false;

  pc.ontrack = (e) => { if (e.streams?.[0]) onRemoteStream?.(e.streams[0]); };
  pc.onconnectionstatechange = () => onState?.(pc.connectionState);
  pc.onicecandidate = (e) => { if (e.candidate) addDoc(viewerCands, e.candidate.toJSON()).catch(() => {}); };

  await setDoc(sigRef, { viewerUid, status: 'requesting', createdAt: serverTimestamp() });

  const unsubDoc = onSnapshot(sigRef, async (snap) => {
    const d = snap.data();
    if (d?.offer && !handled) {
      handled = true;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await updateDoc(sigRef, { answer: { type: answer.type, sdp: answer.sdp }, status: 'answered', updatedAt: serverTimestamp() });
      } catch { /* ignore */ }
    }
  });
  const unsubIce = onSnapshot(hostCands, (snap) => {
    snap.docChanges().forEach((ic) => {
      if (ic.type === 'added') pc.addIceCandidate(new RTCIceCandidate(ic.doc.data())).catch(() => {});
    });
  });

  return {
    stop: () => {
      unsubDoc();
      unsubIce();
      try { pc.close(); } catch { /* ignore */ }
      deleteDoc(sigRef).catch(() => {});
    },
  };
}
