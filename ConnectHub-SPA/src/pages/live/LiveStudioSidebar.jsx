import React from 'react';
import WireIcon from '@components/common/WireIcon';

const GLASS = {
  background: 'rgba(15,23,42,0.74)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(148,163,184,0.14)', borderRadius: '18px', padding: '14px',
};
const trunc = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const TOOLS = [
  ['📅', 'Schedule', '/live/schedule'], ['🗂️', 'Categories', '/live/categories'],
  ['📊', 'Analytics', '/live/analytics'], ['💰', 'Monetize', '/live/monetization'],
  ['🏆', 'Top Gifters', '/live/gifts-leaderboard'], ['🤝', 'Co-Host', '/live/cohost'],
];

export default function LiveStudioSidebar({
  activeTab, setActiveTab, feeds, followingIds, vodsCount, clipsCount, savedCount,
  categories, fmt, onGoLive, onWatch, onNavigate,
}) {
  const liveChannels = [...feeds].sort((a, b) => {
    const af = followingIds.has(a.userId) ? 1 : 0;
    const bf = followingIds.has(b.userId) ? 1 : 0;
    return af !== bf ? bf - af : (b.viewerCount || 0) - (a.viewerCount || 0);
  }).slice(0, 7);

  return (
    <aside aria-label="LynkApp Studios sidebar" style={{
      width: '264px', flexShrink: 0, position: 'sticky', top: '76px', alignSelf: 'flex-start',
      maxHeight: 'calc(100vh - 96px)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px',
    }}>
      <div style={GLASS}>
        <button onClick={onGoLive} data-semantic="live" style={{
          width: '100%', padding: '12px', borderRadius: '14px', border: 'none', cursor: 'pointer',
          fontWeight: 800, fontSize: '14px', color: '#fff', marginBottom: '12px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
          background: 'linear-gradient(135deg,#ef4444,#ec4899 60%,#6366f1)', boxShadow: '0 8px 24px rgba(239,68,68,0.35)',
        }}><WireIcon name="live" size={16} /> Go Live Studio</button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[['watch', 'tv', 'Browse Live', feeds.length], ['trending', 'flame', 'Trending', feeds.length], ['clips', 'scissors', 'Clips', clipsCount], ['vods', 'film', 'Replays', vodsCount], ['saved', 'bookmark', 'Watch Later', savedCount]].map(([id, ico, label, cnt]) => {
            const on = activeTab === id;
            return (
              <button key={id} onClick={() => setActiveTab(id)} data-semantic={on ? 'active' : undefined} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '9px 11px',
                borderRadius: '11px', cursor: 'pointer', fontSize: '13px',
                border: on ? '1px solid rgba(239,68,68,0.45)' : '1px solid transparent',
                background: on ? 'linear-gradient(135deg,rgba(239,68,68,0.2),rgba(99,102,241,0.14))' : 'transparent',
                color: on ? '#fff' : '#94a3b8', fontWeight: on ? 700 : 600,
              }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><WireIcon name={ico} size={15} /> {label}</span>
                {cnt > 0 && <span style={{ fontSize: '11px', fontWeight: 800, color: on ? '#fca5a5' : '#64748b' }}>{cnt}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div style={GLASS}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
          <span style={{ fontSize: '11px', fontWeight: 800, color: '#94a3b8' }}>LIVE CHANNELS</span>
          <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#f87171' }}>● {feeds.length}</span>
        </div>
        {liveChannels.length === 0 ? (
          <div style={{ padding: '8px', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
            No creators live right now. Be first on air!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {liveChannels.map((ch) => {
              const cat = categories.find((c) => c.id === ch.category);
              return (
                <button key={ch.id} onClick={() => onWatch(ch.id)} style={{
                  display: 'flex', alignItems: 'center', gap: '9px', width: '100%', padding: '7px 8px',
                  borderRadius: '11px', border: 'none', background: 'rgba(2,6,23,0.42)', cursor: 'pointer', textAlign: 'left',
                }}>
                  <div style={{
                    width: '30px', height: '30px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
                    background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: '2px solid #ef4444',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px',
                  }}>
                    {ch.userPhoto ? <img src={ch.userPhoto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (cat?.emoji || '🎥')}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ ...trunc, fontSize: '12.5px', fontWeight: 700, color: '#f1f5f9' }}>{ch.userName || 'Creator'}</div>
                    <div style={{ ...trunc, fontSize: '10.5px', color: '#64748b' }}>{cat?.label || 'Live'}</div>
                  </div>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#f87171' }}>● {fmt(ch.viewerCount)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div style={GLASS}>
        <div style={{ fontSize: '11px', fontWeight: 800, color: '#94a3b8', marginBottom: '10px' }}>CREATOR TOOLS</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
          {TOOLS.map(([icon, label, path]) => (
            <button key={path} onClick={() => onNavigate(path)} style={{
              padding: '9px 8px', borderRadius: '11px', cursor: 'pointer', textAlign: 'left',
              background: 'rgba(2,6,23,0.48)', border: '1px solid rgba(148,163,184,0.14)', color: '#e2e8f0',
            }}>
              <div style={{ marginBottom: '5px' }}><WireIcon emoji={icon} size={16} /></div>
              <div style={{ fontSize: '11.5px', fontWeight: 700 }}>{label}</div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
