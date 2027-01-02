import React from 'react';
import WireIcon from '@components/common/WireIcon';

const STARTER_CATS = [
  { name: 'Electronics', icon: '📱', hint: 'Phones, laptops, audio' },
  { name: 'Gaming',      icon: '🎮', hint: 'Consoles, GPUs, gear' },
  { name: 'Home',        icon: '🏠', hint: 'Furniture & decor' },
  { name: 'Music',       icon: '🎵', hint: 'Instruments & vinyl' },
];

export default function MarketplaceEmptyState({
  hasFilters,
  search,
  onClearFilters,
  onOpenWizard,
  onOpenQuickCreate,
  onOpenMap,
  onPickCategory,
}) {
  return (
    <div
      style={{
        margin: '12px 0 28px',
        padding: '44px 24px',
        borderRadius: '24px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
        background:
          'radial-gradient(circle at 20% 0%, rgba(99,102,241,0.22), transparent 52%), radial-gradient(circle at 85% 100%, rgba(236,72,153,0.18), transparent 50%), rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        border: '1px solid rgba(148, 163, 184, 0.16)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
      }}
    >
      <div
        style={{
          width: '74px',
          height: '74px',
          margin: '0 auto 18px',
          borderRadius: '22px',
          background: 'linear-gradient(135deg, rgba(99,102,241,0.28), rgba(236,72,153,0.28))',
          border: '1px solid rgba(129,140,248,0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '36px',
          boxShadow: '0 10px 30px rgba(99,102,241,0.25)',
        }}
      >
        {hasFilters || search ? '🔍' : '🛍️'}
      </div>

      <h3 style={{ margin: '0 0 8px', fontSize: '22px', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
        {hasFilters || search
          ? 'No listings match your filters'
          : 'Welcome to LynkApp Marketplace'}
      </h3>

      <p style={{ margin: '0 auto 24px', maxWidth: '460px', fontSize: '14px', lineHeight: 1.6, color: '#94a3b8' }}>
        {hasFilters || search
          ? 'Try widening your distance, clearing price limits, or exploring all categories.'
          : 'Buy and sell locally or ship nationwide with 0% beta listing fees, instant seller chat, and LynkApp Buyer Protection. Post the first listing in 60 seconds!'}
      </p>

      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '28px' }}>
        {hasFilters || search ? (
          <button
            onClick={onClearFilters}
            style={{
              padding: '12px 22px',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(135deg, #6366f1, #ec4899)',
              color: '#fff',
              fontWeight: 800,
              fontSize: '14px',
              cursor: 'pointer',
              boxShadow: '0 10px 24px rgba(99,102,241,0.35)',
            }}
          >
            <WireIcon name="refresh" size={15} /> Reset All Filters
          </button>
        ) : (
          <>
            <button
              onClick={onOpenWizard}
              style={{
                padding: '12px 24px',
                borderRadius: '14px',
                border: 'none',
                background: 'linear-gradient(135deg, #6366f1, #ec4899)',
                color: '#fff',
                fontWeight: 800,
                fontSize: '14px',
                cursor: 'pointer',
                boxShadow: '0 10px 26px rgba(99,102,241,0.38)',
              }}
            >
              <WireIcon name="sparkles" size={15} /> List an Item in 60s
            </button>
            <button
              onClick={onOpenQuickCreate}
              style={{
                padding: '12px 20px',
                borderRadius: '14px',
                border: '1px solid rgba(148,163,184,0.25)',
                background: 'rgba(30, 41, 59, 0.72)',
                color: '#f1f5f9',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              <WireIcon name="zap" size={15} /> Quick Post
            </button>
            <button
              onClick={onOpenMap}
              style={{
                padding: '12px 20px',
                borderRadius: '14px',
                border: '1px solid rgba(99,102,241,0.35)',
                background: 'rgba(99, 102, 241, 0.14)',
                color: '#c7d2fe',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              <WireIcon name="map" size={15} /> Open Map View
            </button>
          </>
        )}
      </div>

      {/* Popular Category Starters */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
          maxWidth: '680px',
          margin: '0 auto',
        }}
      >
        {STARTER_CATS.map((cat) => (
          <button
            key={cat.name}
            onClick={() => onPickCategory(cat.name)}
            style={{
              padding: '12px',
              borderRadius: '14px',
              border: '1px solid rgba(148,163,184,0.14)',
              background: 'rgba(2, 6, 23, 0.45)',
              cursor: 'pointer',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <span style={{ fontSize: '22px' }}>{cat.icon}</span>
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#f1f5f9' }}>{cat.name}</div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>{cat.hint}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
