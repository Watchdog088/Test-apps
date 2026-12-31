import React, { useState } from 'react';

export function resolveListingPhoto(item, fallbackPhotos) {
  if (!item) return null;
  if (Array.isArray(item.photos) && item.photos[0]) return item.photos[0];
  return item.photoUrl || item.imageUrl || item.image || fallbackPhotos?.[item.id]?.[0] || null;
}

const pill = (bg, border, color) => ({
  background: bg, border, color, backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
  borderRadius: '8px', padding: '3px 8px', fontSize: '10px', fontWeight: 700,
});
const trunc = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

export default function MarketplaceCard({
  item, photoUrl, isSaved, avgScore, reviewCount, listedAge, onOpen, onToggleSave, onAddToCart,
}) {
  const [hov, setHov] = useState(false);
  const [err, setErr] = useState(false);
  const boosted = Boolean(item.boosted && (!item.boostedUntil || new Date(item.boostedUntil) > new Date()));
  const showImg = Boolean(photoUrl && !err);

  return (
    <div role="button" tabIndex={0} aria-label={`View ${item.title}, $${item.price}`}
      onClick={() => onOpen(item)} onKeyDown={(e) => e.key === 'Enter' && onOpen(item)}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        background: 'rgba(15,23,42,0.78)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
        borderRadius: '18px', overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column',
        border: hov ? '1px solid rgba(129,140,248,0.55)' : boosted ? '1px solid rgba(245,158,11,0.45)' : '1px solid rgba(148,163,184,0.14)',
        boxShadow: hov ? '0 16px 34px rgba(0,0,0,0.42)' : '0 6px 18px rgba(0,0,0,0.24)',
        transform: hov ? 'translateY(-3px)' : 'none', transition: 'all 0.18s ease',
      }}>
      <div style={{
        position: 'relative', width: '100%', aspectRatio: '4 / 3', overflow: 'hidden',
        background: showImg ? '#0b1120' : `linear-gradient(135deg,${item.color || '#4f46e5'}cc,#0f172a)`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {showImg ? (
          <img src={photoUrl} alt={item.title} loading="lazy" onError={() => setErr(true)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block',
              transform: hov ? 'scale(1.05)' : 'scale(1)', transition: 'transform 0.28s ease' }} />
        ) : (
          <span style={{ fontSize: '50px', filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))',
            transform: hov ? 'scale(1.08)' : 'scale(1)', transition: 'transform 0.2s ease' }}>
            {item.emoji || item.avatar || '🛍️'}
          </span>
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top,rgba(2,6,23,0.72),transparent 48%)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', top: '9px', left: '9px', display: 'flex', gap: '5px' }}>
          {boosted && <span style={pill('linear-gradient(135deg,#f59e0b,#ec4899)', 'none', '#fff')}>⚡ Featured</span>}
          {item.verified && <span style={pill('rgba(99,102,241,0.9)', 'none', '#fff')}>✓ Verified</span>}
        </div>
        <button onClick={(e) => { e.stopPropagation(); onToggleSave(item.id); }}
          aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={isSaved}
          style={{
            position: 'absolute', top: '9px', right: '9px', width: '32px', height: '32px', borderRadius: '50%',
            background: isSaved ? 'rgba(236,72,153,0.3)' : 'rgba(15,23,42,0.68)', backdropFilter: 'blur(8px)',
            border: isSaved ? '1px solid rgba(244,114,182,0.6)' : '1px solid rgba(255,255,255,0.14)',
            cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{isSaved ? '❤️' : '🤍'}</button>
        <div style={{ position: 'absolute', bottom: '8px', left: '9px', right: '9px', display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
          {item.condition && <span style={pill('rgba(15,23,42,0.78)', '1px solid rgba(255,255,255,0.12)', '#f1f5f9')}>{item.condition}</span>}
          <span style={pill('rgba(16,185,129,0.2)', '1px solid rgba(16,185,129,0.35)', '#6ee7b7')}>
            {item.localPickup ? '📍 Local' : '🚚 Ships'}
          </span>
        </div>
      </div>
      <div style={{ padding: '12px 13px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '4px' }}>
          <span style={{ color: '#f8fafc', fontWeight: 800, fontSize: '19px', letterSpacing: '-0.02em' }}>
            ${Number(item.price || 0).toLocaleString()}
          </span>
          {avgScore ? <span style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 700 }}>★ {avgScore} ({reviewCount})</span>
            : item.likes > 0 ? <span style={{ fontSize: '11px', color: '#94a3b8' }}>❤️ {item.likes}</span> : null}
        </div>
        <div style={{
          fontWeight: 600, fontSize: '13.5px', color: '#e2e8f0', lineHeight: 1.35, minHeight: '36px', marginBottom: '8px',
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>{item.title}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '10px', marginTop: 'auto' }}>
          <span style={trunc}>📍 {item.location || item.category || 'Local'}</span>
          {listedAge && <span style={{ flexShrink: 0 }}>{listedAge}</span>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '9px', borderTop: '1px solid rgba(148,163,184,0.1)' }}>
          <span style={{ ...trunc, fontSize: '11.5px', color: '#94a3b8', fontWeight: 600 }}>{item.seller || 'LynkApp Seller'}</span>
          <button onClick={(e) => { e.stopPropagation(); onAddToCart(item); }} style={{
            padding: '5px 11px', borderRadius: '999px', border: '1px solid rgba(99,102,241,0.5)',
            background: hov ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(99,102,241,0.16)',
            color: '#fff', fontSize: '11px', fontWeight: 700, cursor: 'pointer', flexShrink: 0,
          }}>+ Cart</button>
        </div>
      </div>
    </div>
  );
}
