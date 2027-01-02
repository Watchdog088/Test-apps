import React, { useState } from 'react';
import WireIcon from '@components/common/WireIcon';

const clamp2 = { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' };

export default function MediaHeroLeadCard({ item, isSaved, onOpen, onToggleSave, onShareToSoapbox }) {
  const [hov, setHov] = useState(false);
  const [err, setErr] = useState(false);
  if (!item) return null;

  return (
    <div role="button" tabIndex={0} onClick={() => onOpen(item)} onKeyDown={(e) => e.key === 'Enter' && onOpen(item)}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        position: 'relative', borderRadius: '22px', overflow: 'hidden', cursor: 'pointer', minHeight: '320px',
        display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
        background: 'linear-gradient(135deg,#1e1b4b,#0f172a)',
        border: hov ? '1px solid rgba(129,140,248,0.6)' : '1px solid rgba(148,163,184,0.18)',
        boxShadow: '0 20px 44px rgba(0,0,0,0.42)',
      }}>
      {item.image && !err && (
        <img src={item.image} alt={item.title} onError={() => setErr(true)} style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
          transform: hov ? 'scale(1.04)' : 'scale(1)', transition: 'transform 0.35s ease',
        }} />
      )}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top,rgba(2,6,23,0.96) 15%,rgba(2,6,23,0.52) 55%,rgba(2,6,23,0.15) 100%)' }} />

      <div style={{ position: 'relative', zIndex: 2, padding: '22px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
          <span style={{ background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff', fontSize: '10.5px', fontWeight: 800, padding: '4px 10px', borderRadius: '999px' }}>
            🔴 FEATURED STORY
          </span>
          <span style={{ background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.16)', color: '#e2e8f0', fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px' }}>
            {item.deskLabel || 'Top Stories'}
          </span>
          <span style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: 700 }}>{item.source}</span>
        </div>

        <h2 style={{ margin: '0 0 8px', fontSize: '23px', fontWeight: 900, color: '#fff', lineHeight: 1.25, letterSpacing: '-0.02em', maxWidth: '760px' }}>
          {item.title}
        </h2>
        {item.summary && (
          <p style={{ ...clamp2, margin: '0 0 14px', fontSize: '13.5px', color: '#cbd5e1', maxWidth: '680px', lineHeight: 1.5 }}>
            {item.summary}
          </p>
        )}

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ padding: '8px 16px', borderRadius: '999px', background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: '12px', fontWeight: 800 }}>
            📖 Read Story
          </span>
          <button onClick={(e) => { e.stopPropagation(); onShareToSoapbox(item); }} style={{
            padding: '8px 14px', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.2)',
            background: 'rgba(15,23,42,0.7)', backdropFilter: 'blur(8px)', color: '#f8fafc', fontSize: '12px', fontWeight: 700, cursor: 'pointer',
          }}><WireIcon name="megaphone" size={15} /> Discuss on Soapbox</button>
          <button onClick={(e) => { e.stopPropagation(); onToggleSave(item); }} style={{
            padding: '8px 12px', borderRadius: '999px', cursor: 'pointer', fontSize: '12px', fontWeight: 700,
            border: isSaved ? '1px solid #ec4899' : '1px solid rgba(255,255,255,0.2)',
            background: isSaved ? 'rgba(236,72,153,0.28)' : 'rgba(15,23,42,0.7)', color: '#fff',
          }}>{isSaved ? '🔖 Saved' : '🔖 Save'}</button>
        </div>
      </div>
    </div>
  );
}
