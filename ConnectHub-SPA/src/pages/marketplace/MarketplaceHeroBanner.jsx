import React from 'react';
import WireIcon from '@components/common/WireIcon';

export default function MarketplaceHeroBanner({
  isDesktop, totalCount, onOpenWizard, onOpenMap, onOpenSellerDashboard,
}) {
  return (
    <div style={{
      position: 'relative', overflow: 'hidden', borderRadius: '20px',
      padding: isDesktop ? '22px 26px' : '16px 18px', marginBottom: '16px',
      background:
        'radial-gradient(circle at 0% 0%, rgba(99,102,241,0.3), transparent 52%), radial-gradient(circle at 100% 100%, rgba(236,72,153,0.22), transparent 52%), rgba(15, 23, 42, 0.82)',
      backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
      border: '1px solid rgba(129, 140, 248, 0.24)',
      boxShadow: '0 14px 36px rgba(0, 0, 0, 0.3)',
      display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '14px',
    }}>
      <div style={{ maxWidth: '580px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
          <span style={{
            padding: '3px 10px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 800, letterSpacing: '0.04em',
            background: 'rgba(99,102,241,0.22)', border: '1px solid rgba(129,140,248,0.4)', color: '#c7d2fe',
          }}>✨ LYNKAPP MARKETPLACE</span>
          <span style={{
            padding: '3px 10px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 700,
            background: 'rgba(16,185,129,0.16)', border: '1px solid rgba(16,185,129,0.3)', color: '#6ee7b7',
          }}>🛡️ Buyer Protection</span>
          <span style={{
            padding: '3px 10px', borderRadius: '999px', fontSize: '10.5px', fontWeight: 700,
            background: 'rgba(236,72,153,0.16)', border: '1px solid rgba(236,72,153,0.3)', color: '#f9a8d4',
          }}>0% Beta Listing Fee</span>
        </div>
        <h2 style={{ margin: '0 0 4px', fontSize: isDesktop ? '22px' : '18px', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
          Discover Local Deals & Verified Shipped Goods
        </h2>
        <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8', lineHeight: 1.5 }}>
          {totalCount > 0
            ? `${totalCount} live listing${totalCount === 1 ? '' : 's'} ready to buy, make offers, or pick up locally.`
            : 'Shop verified sellers, negotiate directly in chat, or list your own gear in under 60 seconds.'}
        </p>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={onOpenWizard} style={{
          padding: '10px 18px', borderRadius: '12px', border: 'none', cursor: 'pointer',
          background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff',
          fontWeight: 800, fontSize: '13px', boxShadow: '0 8px 20px rgba(99,102,241,0.35)',
        }}><WireIcon name="sparkles" size={15} /> Sell an Item</button>
        <button onClick={onOpenMap} style={{
          padding: '10px 14px', borderRadius: '12px', cursor: 'pointer',
          border: '1px solid rgba(148,163,184,0.22)', background: 'rgba(15,23,42,0.7)',
          color: '#e2e8f0', fontWeight: 700, fontSize: '13px',
        }}><WireIcon name="map" size={15} /> Map View</button>
        {isDesktop && (
          <button onClick={onOpenSellerDashboard} style={{
            padding: '10px 14px', borderRadius: '12px', cursor: 'pointer',
            border: '1px solid rgba(148,163,184,0.18)', background: 'rgba(30,41,59,0.55)',
            color: '#cbd5e1', fontWeight: 600, fontSize: '13px',
          }}><WireIcon name="chart" size={15} /> Seller Studio</button>
        )}
      </div>
    </div>
  );
}
