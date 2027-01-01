import React, { useState } from 'react';

export function LiveStreamCard({
  feed, categoryMeta, viewerTrend, uptime, fmt, isFollowing, pressed,
  onClick, onPointerDown, onPointerUp, onContextMenu, onTagClick, onToggleFollow,
}) {
  const [hov, setHov] = useState(false);

  return (
    <div role="listitem" onClick={onClick} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerLeave={onPointerUp}
      onContextMenu={onContextMenu} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      aria-label={`Watch ${feed.title} by ${feed.userName}, ${fmt(feed.viewerCount)} viewers`}
      style={{
        background: 'rgba(15,23,42,0.8)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
        borderRadius: '18px', overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column',
        border: hov ? '1px solid rgba(239,68,68,0.6)' : '1px solid rgba(148,163,184,0.14)',
        boxShadow: hov ? '0 16px 34px rgba(0,0,0,0.44)' : '0 6px 18px rgba(0,0,0,0.24)',
        transform: pressed ? 'scale(0.96)' : hov ? 'translateY(-3px)' : 'none', transition: 'all 0.18s ease',
      }}>
      <div style={{
        position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden',
        background: 'linear-gradient(135deg,#1e1b4b,#0b1120)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {feed.thumbnailUrl ? (
          <img src={feed.thumbnailUrl} alt={feed.title} loading="lazy" style={{
            width: '100%', height: '100%', objectFit: 'cover', display: 'block',
            transform: hov ? 'scale(1.05)' : 'scale(1)', transition: 'transform 0.28s ease',
          }} />
        ) : <span style={{ fontSize: '42px' }}>{categoryMeta?.emoji || '🎥'}</span>}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top,rgba(2,6,23,0.75),transparent 52%)', pointerEvents: 'none' }} />
        <span style={{ position: 'absolute', top: '9px', left: '9px', background: '#ef4444', color: '#fff', borderRadius: '7px', padding: '3px 8px', fontSize: '10px', fontWeight: 800 }}>● LIVE</span>
        <span style={{
          position: 'absolute', top: '9px', right: '9px', background: 'rgba(2,6,23,0.76)', backdropFilter: 'blur(8px)',
          borderRadius: '7px', padding: '3px 8px', color: '#fff', fontSize: '10.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px',
        }}>
          {viewerTrend === 'up' && <span style={{ color: '#4ade80' }}>▲</span>}
          {viewerTrend === 'down' && <span style={{ color: '#f87171' }}>▼</span>}
          👁 {fmt(feed.viewerCount)}
        </span>
        <div style={{ position: 'absolute', bottom: '8px', left: '9px', right: '9px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ background: 'rgba(15,23,42,0.78)', border: '1px solid rgba(255,255,255,0.12)', color: '#e2e8f0', borderRadius: '7px', padding: '2px 7px', fontSize: '10px', fontWeight: 700 }}>
            {categoryMeta?.emoji || '🎥'} {categoryMeta?.label || 'Live'}
          </span>
          {uptime && <span style={{ background: 'rgba(2,6,23,0.78)', color: '#cbd5e1', borderRadius: '7px', padding: '2px 7px', fontSize: '10px', fontWeight: 600 }}>{uptime}</span>}
        </div>
      </div>

      <div style={{ padding: '12px 13px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '8px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
            background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: '2px solid #ef4444',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px',
          }}>
            {feed.userPhoto ? <img src={feed.userPhoto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (categoryMeta?.emoji || '🎥')}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '14px', color: '#f8fafc', lineHeight: 1.3, marginBottom: '2px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
              {feed.title || 'Live Stream'}
            </div>
            <div style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {feed.userName || 'Creator'}
            </div>
          </div>
        </div>
        {feed.tags?.length > 0 && (
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '10px' }}>
            {feed.tags.slice(0, 3).map((tag) => (
              <span key={tag} onClick={(e) => { e.stopPropagation(); onTagClick(tag); }} style={{
                background: 'rgba(99,102,241,0.16)', border: '1px solid rgba(99,102,241,0.28)',
                borderRadius: '999px', padding: '2px 8px', color: '#a5b4fc', fontSize: '10.5px', fontWeight: 600,
              }}>#{tag}</span>
            ))}
          </div>
        )}
        <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid rgba(148,163,184,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: '#64748b' }}>Hold for preview</span>
          <button onClick={(e) => onToggleFollow(e, feed.userId)} style={{
            padding: '5px 12px', borderRadius: '999px', border: 'none', cursor: 'pointer', fontSize: '11px', fontWeight: 700,
            background: isFollowing ? 'rgba(51,65,85,0.8)' : 'linear-gradient(135deg,#ef4444,#ec4899)',
            color: isFollowing ? '#cbd5e1' : '#fff',
          }}>{isFollowing ? '✓ Following' : '+ Follow'}</button>
        </div>
      </div>
    </div>
  );
}

export function LiveReplayCard({ vod, duration, age, saved, onWatch, onToggleSave }) {
  return (
    <div role="listitem" onClick={onWatch} style={{
      background: 'rgba(15,23,42,0.78)', borderRadius: '16px', overflow: 'hidden', cursor: 'pointer',
      border: '1px solid rgba(148,163,184,0.14)', display: 'flex', flexDirection: 'column',
    }}>
      <div style={{ position: 'relative', aspectRatio: '16 / 9', background: 'linear-gradient(135deg,#1e293b,#0b1120)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {vod.thumbnailUrl
          ? <img src={vod.thumbnailUrl} alt={vod.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <span style={{ fontSize: '36px' }}>📼</span>}
        <span style={{ position: 'absolute', top: '8px', left: '8px', background: 'rgba(2,6,23,0.8)', borderRadius: '7px', padding: '2px 7px', color: '#cbd5e1', fontSize: '10px', fontWeight: 700 }}>
          {age || 'Replay'}
        </span>
        <button onClick={onToggleSave} aria-label={saved ? 'Remove from Watch Later' : 'Save to Watch Later'} style={{
          position: 'absolute', top: '8px', right: '8px', width: '30px', height: '30px', borderRadius: '50%',
          background: saved ? 'rgba(245,158,11,0.3)' : 'rgba(2,6,23,0.72)', border: '1px solid rgba(255,255,255,0.14)',
          color: saved ? '#fbbf24' : '#e2e8f0', fontSize: '13px', cursor: 'pointer',
        }}>{saved ? '🔖' : '☆'}</button>
        {duration && (
          <span style={{ position: 'absolute', bottom: '8px', right: '8px', background: 'rgba(2,6,23,0.85)', borderRadius: '6px', padding: '2px 7px', color: '#fff', fontSize: '10px', fontWeight: 700 }}>
            {duration}
          </span>
        )}
      </div>
      <div style={{ padding: '11px 12px' }}>
        <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '3px' }}>
          {vod.title || 'Stream Replay'}
        </div>
        <div style={{ fontSize: '12px', color: '#94a3b8' }}>{vod.userName || 'Creator'}</div>
      </div>
    </div>
  );
}
