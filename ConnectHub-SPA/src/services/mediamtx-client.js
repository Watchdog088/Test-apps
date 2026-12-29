// mediamtx-client.js — LynkApp Native MediaMTX W3C WHIP (publish) & WHEP (low-latency watch)

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

function waitForIceGathering(pc, timeoutMs = 2500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

/**
 * Publish a browser MediaStream (webcam + mic) directly to LynkApp's MediaMTX server via WHIP.
 * Sends ONE single upstream feed to EC2, which fans out to all viewers via WHEP + HLS + records S3 VOD!
 */
export async function publishWhipStream(whipUrl, mediaStream, onState) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  let resourceUrl = null;

  pc.onconnectionstatechange = () => onState?.(pc.connectionState);
  mediaStream.getTracks().forEach((track) => pc.addTrack(track, mediaStream));

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceGathering(pc);

  const res = await fetch(whipUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: pc.localDescription.sdp,
  });

  if (!res.ok) {
    pc.close();
    throw new Error(`WHIP publish failed: HTTP ${res.status}`);
  }

  const loc = res.headers.get('location');
  if (loc) {
    resourceUrl = loc.startsWith('http') ? loc : new URL(loc, whipUrl).toString();
  }

  const answerSdp = await res.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

  return {
    getStats: () => pc.getStats(),
    stop: async () => {
      try { pc.close(); } catch { /* ignore */ }
      if (resourceUrl) {
        fetch(resourceUrl, { method: 'DELETE' }).catch(() => {});
      }
    },
  };
}

/**
 * Watch a live stream on LynkApp's MediaMTX server via WHEP (<1s sub-second WebRTC latency).
 */
export async function playWhepStream(whepUrl, onRemoteStream, onState) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  let resourceUrl = null;

  pc.addTransceiver('video', { direction: 'recvonly' });
  pc.addTransceiver('audio', { direction: 'recvonly' });

  const remoteStream = new MediaStream();
  pc.ontrack = (e) => {
    if (e.streams?.[0]) {
      onRemoteStream?.(e.streams[0]);
    } else if (e.track) {
      remoteStream.addTrack(e.track);
      onRemoteStream?.(remoteStream);
    }
  };
  pc.onconnectionstatechange = () => onState?.(pc.connectionState);

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceGathering(pc);

  const res = await fetch(whepUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: pc.localDescription.sdp,
  });

  if (!res.ok) {
    pc.close();
    throw new Error(`WHEP playback failed: HTTP ${res.status}`);
  }

  const loc = res.headers.get('location');
  if (loc) {
    resourceUrl = loc.startsWith('http') ? loc : new URL(loc, whepUrl).toString();
  }

  const answerSdp = await res.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

  return {
    stop: () => {
      try { pc.close(); } catch { /* ignore */ }
      if (resourceUrl) {
        fetch(resourceUrl, { method: 'DELETE' }).catch(() => {});
      }
    },
  };
}
