import React, { useState } from 'react';
import WireIcon from '@components/common/WireIcon';
import { formatNewsTime } from '../../services/media-news-service';

const clamp2 = { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' };
const clamp3 = { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' };

export default function MediaNewsCard({ item, isSaved, accentColor = '#6366f1', onOpen, onToggleSave, onShareToSoapbox }) {
  const [hov, setHov] = useState(false);
  const [err, setErr] = useState(false);
  const isVideo = item.kind === 'video';

  return (
    <div role="button" tabIndex={0} onClick={() => onOpen(item)} onKeyDown={(e) => e.key === 'Enter' && onOpen(item)}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: 'rgba(15,23,42,0.78)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
        borderRadius: '18px', overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column',
        border: hov ? `1px solid ${isVideo ? 'rgba(239,68,68,0.6)' : 'rgba(129,140,248,0.55)'}` : '1px solid rgba(148,163,184,0.14)',
        boxShadow: hov ? '0 16px 32px rgba(0,0,0,0.42)' : '0 6px 18px rgba(0,0,0,0.22)',
        transform: hov ? 'translateY(-3px)' : 'none', transition: 'all 0.18s ease',
      }}>
      <div style={{
        position: 'relative', width: '100%', aspectRatio: isVideo ? '16 / 9' : '16 / 10', overflow: 'hidden',
        background: `linear-gradient(135deg,${accentColor}44,#0b1120)`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {item.image && !err ? (
          <img src={item.image} alt={item.title} loading="lazy" onError={() => setErr(true)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              transform: hov ? 'scale(1.05)' : 'scale(1)', transition: 'transform 0.28s ease' }} />
        ) : (
          <span style={{ fontSize: '42px', opacity: 0.85 }}>{isVideo ? '🎬' : '📰'}</span>
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top,rgba(2,6,23,0.75),transparent 52%)', pointerEvents: 'none' }} />

        {isVideo && (
          <div style={{
            position: 'absolute', width: '48px', height: '48px', borderRadius: '50%',
            background: hov ? 'linear-gradient(135deg,#ef4444,#ec4899)' : 'rgba(15,23,42,0.76)',
            border: '2px solid rgba(255,255,255,0.85)', color: '#fff', fontSize: '18px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: '3px',
            boxShadow: '0 8px 22px rgba(0,0,0,0.5)',
          }}>▶</div>
        )}

        <span style={{
          position: 'absolute', top: '9px', left: '9px', borderRadius: '8px', padding: '3px 8px',
          fontSize: '10px', fontWeight: 800, color: '#fff',
          background: isVideo ? 'rgba(239,68,68,0.9)' : 'rgba(15,23,42,0.78)',
          border: '1px solid rgba(255,255,255,0.14)', backdropFilter: 'blur(8px)',
        }}>{isVideo ? '▶ VIDEO' : (item.deskLabel || 'News')}</span>

        <button onClick={(e) => { e.stopPropagation(); onToggleSave(item); }} aria-label="Save story" style={{
          position: 'absolute', top: '9px', right: '9px', width: '30px', height: '30px', borderRadius: '50%',
          background: isSaved ? 'rgba(236,72,153,0.35)' : 'rgba(15,23,42,0.68)', backdropFilter: 'blur(8px)',
          border: isSaved ? '1px solid #f472b6' : '1px solid rgba(255,255,255,0.14)', cursor: 'pointer', fontSize: '13px',
        }}>{isSaved ? '🔖' : '☆'}</button>
      </div>

      <div style={{ padding: '12px 14px 13px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px', fontSize: '11px', color: '#94a3b8' }}>
          {item.sourceIcon && <img src={item.sourceIcon} alt="" style={{ width: '14px', height: '14px', borderRadius: '3px', background: '#fff' }} />}
          <span style={{ fontWeight: 700, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.source}</span>
          <span style={{ marginLeft: 'auto', flexShrink: 0, color: '#64748b' }}>{formatNewsTime(item.publishedAt)}</span>
        </div>

        <div style={{ ...clamp3, fontWeight: 700, fontSize: '14px', color: '#f8fafc', lineHeight: 1.38, marginBottom: item.summary ? '6px' : '10px' }}>
          {item.title}
        </div>
        {item.summary && (
          <div style={{ ...clamp2, fontSize: '12px', color: '#94a3b8', lineHeight: 1.45, marginBottom: '10px' }}>
            {item.summary}
          </div>
        )}

        <div style={{ marginTop: 'auto', paddingTop: '9px', borderTop: '1px solid rgba(148,163,184,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11.5px', fontWeight: 700, color: isVideo ? '#f87171' : '#818cf8' }}>
            {isVideo ? '▶ Watch Now' : 'Read Article →'}
          </span>
          <button onClick={(e) => { e.stopPropagation(); onShareToSoapbox(item); }} style={{
            padding: '4px 10px', borderRadius: '999px', border: '1px solid rgba(99,102,241,0.4)',
            background: 'rgba(99,102,241,0.15)', color: '#c7d2fe', fontSize: '11px', fontWeight: 700, cursor: 'pointer',
          }}><WireIcon name="megaphone" size={15} /> Soapbox</button>
        </div>
      </div>
    </div>
  );
}
