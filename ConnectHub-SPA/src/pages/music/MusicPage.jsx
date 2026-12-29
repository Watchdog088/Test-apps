import React from 'react';
import { useNavigate } from 'react-router-dom';
import ComingSoonGate from '@components/common/ComingSoonGate';

export default function MusicPage() {
  const navigate = useNavigate();
  return (
    <div style={{ background: '#0f172a', minHeight: '100vh', paddingBottom: '80px' }}>
      <div style={{ padding: '16px', borderBottom: '1px solid #1e293b', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '20px', fontWeight: 700, color: '#f1f5f9' }}>🎵 Music & Podcasts</span>
        <span style={{ fontSize: '20px', cursor: 'pointer' }} onClick={() => navigate('/search')} title="Search">🔍</span>
      </div>

      {/* ── Live Podcasts banner (real public iTunes / RSS directory) ── */}
      <div
        onClick={() => navigate('/music/podcasts')}
        style={{
          margin: '16px 16px 12px', borderRadius: 16,
          background: 'linear-gradient(135deg,#6366f1 0%,#ec4899 100%)',
          padding: '16px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer',
          boxShadow: '0 4px 24px rgba(99,102,241,0.35)',
        }}
      >
        <div style={{ fontSize: 34, lineHeight: 1, flexShrink: 0 }}>🎙️</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 16, color: 'white' }}>Podcasts (Live Now)</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
            Stream millions of real shows · Free · Tap to listen
          </div>
        </div>
        <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: 22 }}>›</div>
      </div>

      <ComingSoonGate
        featureName="Music Streaming & Playlists"
        icon="🎵"
        description="Licensed music streaming and collaborative playlists are coming in a future update. Tap Podcasts above to listen live today."
      />
    </div>
  );
}