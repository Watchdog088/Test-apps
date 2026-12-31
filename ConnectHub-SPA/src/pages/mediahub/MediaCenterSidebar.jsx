import React from 'react';
import { NEWS_DESKS } from '../../services/media-news-service';

const GLASS = {
  background: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(148, 163, 184, 0.14)', borderRadius: '18px', padding: '14px',
};

const STUDIOS = [
  { icon: '🔴', label: 'Live Streams', sub: 'Watch live broadcasts or go live now', path: '/live' },
];

export default function MediaCenterSidebar({
  desk, setDesk, format, setFormat, savedCount, countsByDesk, onNavigate,
}) {
  return (
    <aside aria-label="Media Center desks" style={{
      width: '264px', flexShrink: 0, position: 'sticky', top: '76px', alignSelf: 'flex-start',
      maxHeight: 'calc(100vh - 96px)', overflowY: 'auto', scrollbarWidth: 'thin',
      display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '20px',
    }}>
      {/* News Desks */}
      <div style={GLASS}>
        <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.07em', color: '#94a3b8', marginBottom: '10px' }}>
          NEWS DESKS
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {NEWS_DESKS.map((d) => {
            const active = desk === d.id && format !== 'saved';
            const cnt = countsByDesk?.[d.id] || 0;
            return (
              <button key={d.id} onClick={() => { setDesk(d.id); if (format === 'saved') setFormat('all'); }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
                  padding: '9px 11px', borderRadius: '12px', cursor: 'pointer', textAlign: 'left',
                  border: active ? `1px solid ${d.color}66` : '1px solid transparent',
                  background: active ? `linear-gradient(135deg,${d.color}28,rgba(15,23,42,0.5))` : 'transparent',
                  color: active ? '#f8fafc' : '#94a3b8', fontWeight: active ? 700 : 600, fontSize: '13px',
                }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{
                    width: '28px', height: '28px', borderRadius: '9px', fontSize: '14px', flexShrink: 0,
                    background: active ? d.color : 'rgba(30,41,59,0.85)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>{d.icon}</span>
                  <span>{d.label}</span>
                </span>
                {cnt > 0 && (
                  <span style={{ fontSize: '11px', fontWeight: 700, color: active ? '#f8fafc' : '#64748b' }}>{cnt}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Format Switcher */}
      <div style={GLASS}>
        <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.07em', color: '#94a3b8', marginBottom: '10px' }}>
          BROWSE BY FORMAT
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[
            ['all',      '✨', 'All News & Videos'],
            ['articles', '📰', 'News Articles'],
            ['videos',   '🎬', 'News Videos'],
            ['saved',    '🔖', `Saved (${savedCount})`],
          ].map(([id, icon, label]) => {
            const on = format === id;
            return (
              <button key={id} onClick={() => setFormat(id)} style={{
                display: 'flex', alignItems: 'center', gap: '10px', width: '100%', padding: '9px 11px',
                borderRadius: '11px', cursor: 'pointer', textAlign: 'left', fontSize: '13px',
                border: on ? '1px solid rgba(99,102,241,0.5)' : '1px solid transparent',
                background: on ? 'rgba(99,102,241,0.2)' : 'transparent',
                color: on ? '#fff' : '#94a3b8', fontWeight: on ? 700 : 600,
              }}>
                <span>{icon}</span><span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* LynkApp Studios — Live Streams */}
      <div style={GLASS}>
        <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.07em', color: '#94a3b8', marginBottom: '10px' }}>
          LYNKAPP STUDIOS
        </div>
        {STUDIOS.map((s) => (
          <button key={s.path} onClick={() => onNavigate(s.path)} style={{
            width: '100%', padding: '12px', borderRadius: '14px', cursor: 'pointer', textAlign: 'left',
            display: 'flex', alignItems: 'center', gap: '11px',
            background: 'linear-gradient(135deg, rgba(239,68,68,0.18), rgba(236,72,153,0.14))',
            border: '1px solid rgba(239,68,68,0.38)', color: '#f8fafc',
          }}>
            <span style={{
              width: '36px', height: '36px', borderRadius: '11px', flexShrink: 0, fontSize: '18px',
              background: 'rgba(239,68,68,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>{s.icon}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 800 }}>{s.label}</div>
              <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>{s.sub}</div>
            </div>
            <span style={{ color: '#fca5a5', fontSize: '16px', fontWeight: 700 }}>→</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
