import React, { useState } from 'react';
import WireIcon from '@components/common/WireIcon';

export default function LiveHeroStage({
  feeds, categories, isDesktop, fmt, streamDuration, isFollowing, onToggleFollow,
  onWatch, onGoLive, onSchedule, onBrowseCategories,
}) {
  const [heroIdx, setHeroIdx] = useState(0);
  const topStreams = [...feeds].sort((a, b) => (b.viewerCount || 0) - (a.viewerCount || 0)).slice(0, 5);

  if (topStreams.length === 0) {
    return (
      <div style={{
        position: 'relative', overflow: 'hidden', borderRadius: '22px',
        padding: isDesktop ? '30px 32px' : '22px 18px', marginBottom: '18px',
        background: 'radial-gradient(circle at 10% 0%,rgba(239,68,68,0.28),transparent 52%),radial-gradient(circle at 90% 100%,rgba(99,102,241,0.26),transparent 52%),rgba(15,23,42,0.84)',
        backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        border: '1px solid rgba(239,68,68,0.28)', boxShadow: '0 20px 48px rgba(0,0,0,0.4)',
      }}>
        <div style={{ maxWidth: '640px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <span style={{ background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff', fontSize: '10.5px', fontWeight: 800, padding: '4px 10px', borderRadius: '999px' }}>🔴 LYNKAPP STUDIOS</span>
            <span style={{ background: 'rgba(99,102,241,0.18)', border: '1px solid rgba(129,140,248,0.35)', color: '#c7d2fe', fontSize: '10.5px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px' }}>⚡ Ultra-Low Latency HD</span>
            <span style={{ background: 'rgba(16,185,129,0.16)', border: '1px solid rgba(16,185,129,0.35)', color: '#6ee7b7', fontSize: '10.5px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px' }}>💬 Chat · Gifts · Co-Host</span>
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: isDesktop ? '26px' : '21px', fontWeight: 900, color: '#f8fafc', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            Broadcast Live to Your Community in HD
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: '#94a3b8', lineHeight: 1.6 }}>
            Stream gaming, talk shows, music, IRL, or live events from browser or mobile with Theater & Full-Screen viewing, instant clips, and auto VOD replays.
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button onClick={onGoLive} style={{
              padding: '12px 22px', borderRadius: '14px', border: 'none', cursor: 'pointer', fontWeight: 800, fontSize: '14px', color: '#fff',
              background: 'linear-gradient(135deg,#ef4444,#ec4899,#6366f1)', boxShadow: '0 10px 26px rgba(239,68,68,0.38)',
            }} data-semantic="live"><WireIcon name="live" size={15} /> Launch Broadcast Studio</button>
            <button onClick={onSchedule} style={{
              padding: '12px 18px', borderRadius: '14px', cursor: 'pointer', fontWeight: 700, fontSize: '13.5px',
              border: '1px solid rgba(148,163,184,0.25)', background: 'rgba(15,23,42,0.72)', color: '#e2e8f0',
            }}><WireIcon name="calendar" size={15} /> Schedule Stream</button>
            <button onClick={onBrowseCategories} style={{
              padding: '12px 16px', borderRadius: '14px', cursor: 'pointer', fontWeight: 700, fontSize: '13.5px',
              border: '1px solid rgba(99,102,241,0.35)', background: 'rgba(99,102,241,0.14)', color: '#c7d2fe',
            }}><WireIcon name="folder" size={15} /> Categories</button>
          </div>
        </div>
      </div>
    );
  }

  const idx = heroIdx % topStreams.length;
  const featured = topStreams[idx];
  const cat = categories.find((c) => c.id === featured.category);
  const uptime = streamDuration(featured.startedAt);
  const navBtn = { width: '28px', height: '28px', borderRadius: '50%', border: '1px solid rgba(148,163,184,0.22)', background: 'rgba(30,41,59,0.8)', color: '#fff', cursor: 'pointer' };

  return (
    <div style={{
      position: 'relative', borderRadius: '22px', overflow: 'hidden', marginBottom: '18px',
      border: '1px solid rgba(239,68,68,0.35)', boxShadow: '0 22px 50px rgba(0,0,0,0.48)', background: 'rgba(15,23,42,0.9)',
      display: isDesktop ? 'grid' : 'block', gridTemplateColumns: isDesktop ? '1.65fr 1fr' : undefined,
    }}>
      <div onClick={() => onWatch(featured.id)} style={{
        position: 'relative', aspectRatio: '16 / 9', cursor: 'pointer', overflow: 'hidden',
        background: 'linear-gradient(135deg,#1e1b4b,#0b1120)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {featured.thumbnailUrl
          ? <img src={featured.thumbnailUrl} alt={featured.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <span style={{ fontSize: '64px' }}>{cat?.emoji || '🎥'}</span>}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top,rgba(2,6,23,0.8),transparent 55%)' }} />
        <div style={{ position: 'absolute', top: '12px', left: '12px', display: 'flex', gap: '6px' }}>
          <span style={{ background: '#ef4444', color: '#fff', borderRadius: '8px', padding: '4px 10px', fontSize: '11px', fontWeight: 800 }}>● LIVE</span>
          <span style={{ background: 'rgba(2,6,23,0.75)', color: '#fff', borderRadius: '8px', padding: '4px 10px', fontSize: '11px', fontWeight: 700 }}>👁 {fmt(featured.viewerCount)}</span>
          {uptime && <span style={{ background: 'rgba(2,6,23,0.75)', color: '#cbd5e1', borderRadius: '8px', padding: '4px 9px', fontSize: '11px', fontWeight: 600 }}>🕐 {uptime}</span>}
        </div>
        <div style={{
          position: 'absolute', width: '62px', height: '62px', borderRadius: '50%',
          background: 'linear-gradient(135deg,rgba(239,68,68,0.9),rgba(236,72,153,0.9))',
          border: '2px solid rgba(255,255,255,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '24px', color: '#fff', paddingLeft: '4px', boxShadow: '0 12px 30px rgba(0,0,0,0.55)',
        }}>▶</div>
      </div>

      <div style={{ padding: isDesktop ? '22px' : '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#fca5a5', letterSpacing: '0.06em' }}>
              ⭐ FEATURED {topStreams.length > 1 ? `(${idx + 1}/${topStreams.length})` : ''}
            </span>
            {topStreams.length > 1 && (
              <div style={{ display: 'flex', gap: '6px' }}>
                <button onClick={() => setHeroIdx((i) => (i - 1 + topStreams.length) % topStreams.length)} aria-label="Previous" style={navBtn}>‹</button>
                <button onClick={() => setHeroIdx((i) => (i + 1) % topStreams.length)} aria-label="Next" style={navBtn}>›</button>
              </div>
            )}
          </div>
          <h2 onClick={() => onWatch(featured.id)} style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: 900, color: '#f8fafc', lineHeight: 1.25, cursor: 'pointer' }}>
            {featured.title || 'Live Broadcast'}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <div style={{
              width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)',
              border: '2px solid #ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', overflow: 'hidden',
            }}>
              {featured.userPhoto ? <img src={featured.userPhoto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (cat?.emoji || '🎥')}
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#e2e8f0' }}>{featured.userName || 'Creator'}</div>
              <div style={{ fontSize: '11.5px', color: '#818cf8', fontWeight: 600 }}>{cat?.emoji} {cat?.label || 'Live'}</div>
            </div>
          </div>
          {featured.tags?.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {featured.tags.slice(0, 4).map((t) => (
                <span key={t} style={{ background: 'rgba(99,102,241,0.16)', border: '1px solid rgba(99,102,241,0.3)', color: '#c7d2fe', borderRadius: '999px', padding: '3px 9px', fontSize: '11px', fontWeight: 600 }}>#{t}</span>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={() => onWatch(featured.id)} style={{
            flex: 1, padding: '11px 16px', borderRadius: '12px', border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff', fontWeight: 800, fontSize: '13.5px',
          }}><WireIcon name="play" size={15} /> Watch Stream</button>
          <button onClick={(e) => onToggleFollow(e, featured.userId)} style={{
            padding: '11px 14px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, fontSize: '13px',
            border: '1px solid rgba(148,163,184,0.25)',
            background: isFollowing(featured.userId) ? 'rgba(30,41,59,0.9)' : 'rgba(99,102,241,0.22)',
            color: isFollowing(featured.userId) ? '#94a3b8' : '#e0e7ff',
          }}>{isFollowing(featured.userId) ? '✓ Following' : '+ Follow'}</button>
        </div>
      </div>
    </div>
  );
}
