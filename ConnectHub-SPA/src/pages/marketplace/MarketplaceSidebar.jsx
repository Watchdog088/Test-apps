import React from 'react';
import WireIcon from '@components/common/WireIcon';

const GLASS = {
  background: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
  border: '1px solid rgba(148, 163, 184, 0.14)', borderRadius: '18px', padding: '14px',
};
const INP = {
  width: '100%', background: 'rgba(2,6,23,0.65)', border: '1px solid rgba(148,163,184,0.2)',
  borderRadius: '10px', padding: '7px 9px', color: '#f8fafc', fontSize: '12px', outline: 'none', boxSizing: 'border-box',
};
const chip = (on, accent = '#6366f1', bg = 'rgba(99,102,241,0.25)', col = '#fff') => ({
  padding: '4px 9px', borderRadius: '8px', fontSize: '11px', fontWeight: on ? 700 : 500, cursor: 'pointer',
  border: on ? `1px solid ${accent}` : '1px solid rgba(148,163,184,0.16)',
  background: on ? bg : 'rgba(15,23,42,0.5)', color: on ? col : '#94a3b8',
});
const NAV_ITEMS = [
  { id: 'browse', icon: '🛍️', label: 'Browse All' },
  { id: 'selling', icon: '📦', label: 'Selling' },
  { id: 'saved', icon: '❤️', label: 'Saved' },
  { id: 'messages', icon: '💬', label: 'Inbox' },
  { id: 'orders', icon: '📋', label: 'Orders' },
];

export default function MarketplaceSidebar(props) {
  const {
    tab, setTab, setViewingOrders, categories, catEmoji, category, setCategory, setVisibleCount,
    conditions, filterCond, setFilterCond, priceMin, setPriceMin, priceMax, setPriceMax,
    maxDistance, setMaxDistance, filterHasPhotos, setFilterHasPhotos, filterVerifiedOnly, setFilterVerifiedOnly,
    activeFilters, onClearFilters, onOpenWizard, onOpenMap, onOpenSellerDashboard, counts,
  } = props;

  const badgeFor = (id) => {
    if (id === 'selling' && counts.activeListings > 0) return [counts.activeListings, 'rgba(99,102,241,0.22)', '#a5b4fc'];
    if (id === 'saved' && counts.saved > 0) return [counts.saved, 'rgba(236,72,153,0.22)', '#f9a8d4'];
    if (id === 'messages' && counts.unreadChats > 0) return [counts.unreadChats, '#ef4444', '#fff'];
    if (id === 'orders' && counts.orders > 0) return [counts.orders, 'rgba(16,185,129,0.22)', '#6ee7b7'];
    return null;
  };

  return (
    <aside aria-label="Marketplace navigation and filters" style={{
      width: '280px', flexShrink: 0, position: 'sticky', top: '76px', alignSelf: 'flex-start',
      maxHeight: 'calc(100vh - 96px)', overflowY: 'auto', scrollbarWidth: 'thin',
      display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '20px',
    }}>
      {/* Primary CTA & Nav */}
      <div style={GLASS}>
        <button onClick={onOpenWizard} style={{
          width: '100%', padding: '12px 16px', borderRadius: '14px', border: 'none', cursor: 'pointer',
          fontWeight: 800, fontSize: '14px', color: '#fff', marginBottom: '12px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
          background: 'linear-gradient(135deg,#6366f1 0%,#ec4899 100%)', boxShadow: '0 8px 24px rgba(99,102,241,0.35)',
        }}><WireIcon name="sparkles" size={16} /> Create New Listing</button>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            const b = badgeFor(item.id);
            return (
              <button key={item.id} onClick={() => { setTab(item.id); if (item.id === 'orders') setViewingOrders(true); }}
                data-semantic={active ? 'active' : undefined}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
                  padding: '10px 12px', borderRadius: '12px', cursor: 'pointer', textAlign: 'left',
                  border: active ? '1px solid rgba(99,102,241,0.45)' : '1px solid transparent',
                  background: active ? 'linear-gradient(135deg,rgba(99,102,241,0.22),rgba(236,72,153,0.14))' : 'transparent',
                  color: active ? '#f8fafc' : '#94a3b8', fontWeight: active ? 700 : 600, fontSize: '13px',
                }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <WireIcon emoji={item.icon} size={15} /><span>{item.label}</span>
                </span>
                {b && <span style={{ background: b[1], color: b[2], fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>{b[0]}</span>}
              </button>
            );
          })}
        </div>
      </div>
      {/* Location & Map */}
      <div style={GLASS}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
          <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.06em', color: '#94a3b8' }}>LOCATION & MAP</span>
          <span style={{ fontSize: '11px', color: '#818cf8', fontWeight: 700 }}>{maxDistance ? `≤ ${maxDistance} mi` : 'Anywhere'}</span>
        </div>
        <button onClick={onOpenMap} style={{
          width: '100%', padding: '10px 12px', borderRadius: '12px', cursor: 'pointer', marginBottom: '10px',
          border: '1px solid rgba(99,102,241,0.35)', background: 'linear-gradient(135deg,rgba(99,102,241,0.16),rgba(16,185,129,0.12))',
          color: '#e2e8f0', fontWeight: 700, fontSize: '13px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
        }}><WireIcon name="map" size={15} /> Explore Nearby Map</button>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {['', '5', '10', '25', '50'].map((d) => (
            <button key={d || 'any'} onClick={() => setMaxDistance(d)} style={chip(maxDistance === d)}>
              {d ? `${d} mi` : 'Any'}
            </button>
          ))}
        </div>
      </div>

      {/* Live Quick Filters */}
      {tab === 'browse' && (
        <div style={GLASS}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.06em', color: '#94a3b8' }}>
              FILTERS {activeFilters > 0 ? `(${activeFilters})` : ''}
            </span>
            {activeFilters > 0 && (
              <button onClick={onClearFilters} style={{ background: 'none', border: 'none', color: '#f472b6', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Reset</button>
            )}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600, marginBottom: '6px' }}>Price Range</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <input type="number" placeholder="Min $" value={priceMin} onChange={(e) => setPriceMin(e.target.value)} style={INP} />
            <span style={{ color: '#64748b' }}>–</span>
            <input type="number" placeholder="Max $" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} style={INP} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '12px' }}>
            {[50, 100, 250, 500].map((cap) => (
              <button key={cap} onClick={() => setPriceMax(priceMax === String(cap) ? '' : String(cap))}
                style={chip(priceMax === String(cap), '#10b981', 'rgba(16,185,129,0.22)', '#6ee7b7')}>≤ ${cap}</button>
            ))}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600, marginBottom: '6px' }}>Condition</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '12px' }}>
            {conditions.map((c) => (
              <button key={c} onClick={() => setFilterCond(c)} style={chip(filterCond === c)}>{c}</button>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {[
              ['✓ Verified Sellers', filterVerifiedOnly, () => setFilterVerifiedOnly((v) => !v)],
              ['📷 With Photos', filterHasPhotos, () => setFilterHasPhotos((v) => !v)],
            ].map(([label, val, fn]) => (
              <button key={label} onClick={fn} style={{
                display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: '10px', cursor: 'pointer',
                border: val ? '1px solid #6366f1' : '1px solid rgba(148,163,184,0.15)',
                background: val ? 'rgba(99,102,241,0.2)' : 'rgba(2,6,23,0.4)', color: val ? '#e0e7ff' : '#94a3b8', fontSize: '12px', fontWeight: 600,
              }}>
                <span>{label}</span><span>{val ? 'ON' : 'OFF'}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {/* Categories & Protection */}
      <div style={GLASS}>
        <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.06em', color: '#94a3b8', marginBottom: '8px' }}>CATEGORIES</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {categories.map((c) => {
            const active = category === c && tab === 'browse';
            return (
              <button key={c} onClick={() => { setTab('browse'); setCategory(c); setVisibleCount(12); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 10px', borderRadius: '10px', border: 'none',
                  background: active ? 'rgba(99,102,241,0.22)' : 'transparent', color: active ? '#fff' : '#cbd5e1',
                  fontSize: '13px', fontWeight: active ? 700 : 500, cursor: 'pointer', textAlign: 'left',
                }}>
                <span style={{
                  width: '28px', height: '28px', borderRadius: '8px', flexShrink: 0, fontSize: '14px',
                  background: active ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(30,41,59,0.9)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>{catEmoji[c] || '🏷️'}</span>
                <span>{c}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ ...GLASS, background: 'linear-gradient(145deg,rgba(16,185,129,0.12),rgba(15,23,42,0.82))', border: '1px solid rgba(16,185,129,0.24)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
          <span>🛡️</span><span style={{ fontSize: '13px', fontWeight: 800, color: '#6ee7b7' }}>LynkApp Protection</span>
        </div>
        <p style={{ margin: '0 0 10px', fontSize: '11.5px', lineHeight: 1.5, color: '#94a3b8' }}>
          Verified checkout, live tracking, and dispute protection on every order.
        </p>
        <button onClick={onOpenSellerDashboard} style={{
          width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid rgba(148,163,184,0.22)',
          background: 'rgba(15,23,42,0.7)', color: '#e2e8f0', fontSize: '12px', fontWeight: 700, cursor: 'pointer',
        }}><WireIcon name="chart" size={15} /> Seller Studio →</button>
      </div>
    </aside>
  );
}
