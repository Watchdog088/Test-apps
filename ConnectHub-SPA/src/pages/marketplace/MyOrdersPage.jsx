// src/pages/marketplace/MyOrdersPage.jsx
// Live Firestore buyer orders dashboard with tracking, mark received, reviews & returns

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import useAppStore from '@store/useAppStore';
import {
  loadOrdersFromFirestore,
  updateOrderStatusInFirestore,
  getTrackingLink,
} from '../../services/marketplace-backend-service.js';

const STATUS_META = {
  Confirmed:        { icon: '✅', color: '#10b981', group: 'Processing' },
  Processing:       { icon: '⏳', color: '#f59e0b', group: 'Processing' },
  'Pending Pickup': { icon: '📍', color: '#f59e0b', group: 'Processing' },
  Packed:           { icon: '📦', color: '#f59e0b', group: 'Processing' },
  Shipped:          { icon: '🚚', color: '#3b82f6', group: 'In Transit' },
  'In Transit':     { icon: '🚚', color: '#3b82f6', group: 'In Transit' },
  Delivered:        { icon: '🎉', color: '#22c55e', group: 'Delivered' },
  Cancelled:        { icon: '❌', color: '#ef4444', group: 'Cancelled' },
  Refunded:         { icon: '↩️', color: '#a855f7', group: 'Cancelled' },
};

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const showToast = useAppStore(s => s.showToast);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('All');

  useEffect(() => {
    let cancelled = false;
    let localCache = [];
    try { localCache = JSON.parse(localStorage.getItem('mkt_orders') || '[]'); } catch {}
    loadOrdersFromFirestore(localCache)
      .then((list) => { if (!cancelled) setOrders(Array.isArray(list) ? list : []); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function markDelivered(orderId) {
    const ok = await updateOrderStatusInFirestore(orderId, 'Delivered', { deliveredAt: new Date().toISOString() });
    if (ok) {
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'Delivered' } : o));
      showToast('🎉 Marked as delivered! You can now leave a review.', 'success');
    } else {
      showToast('Could not update order status', 'error');
    }
  }

  const filters = ['All', 'Processing', 'In Transit', 'Delivered', 'Cancelled'];
  const filtered = activeFilter === 'All'
    ? orders
    : orders.filter(o => (STATUS_META[o.status]?.group || 'Processing') === activeFilter);
  const inTransitCount = orders.filter(o => STATUS_META[o.status]?.group === 'In Transit').length;
  const deliveredCount = orders.filter(o => STATUS_META[o.status]?.group === 'Delivered').length;

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', padding: '4px 8px' }}>←</button>
        <span style={{ fontWeight: 700, fontSize: 17, color: '#f1f5f9' }}>📦 My Orders</span>
        <button onClick={() => navigate('/marketplace/returns')} style={{ marginLeft: 'auto', padding: '6px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}><WireIcon name="refresh" size={15} /> Returns</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, padding: '14px 16px' }}>
        {[{ label: 'Total Orders', val: orders.length, icon: '📦' }, { label: 'In Transit', val: inTransitCount, icon: '🚚' }, { label: 'Delivered', val: deliveredCount, icon: '✅' }].map(s => (
          <div key={s.label} style={{ flex: 1, background: 'rgba(255,255,255,0.05)', borderRadius: 14, padding: '12px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: 22 }}>{s.icon}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#f1f5f9' }}>{s.val}</div>
            <div style={{ fontSize: 10, color: '#64748b' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, padding: '0 16px 14px', overflowX: 'auto' }}>
        {filters.map(f => (
          <button key={f} onClick={() => setActiveFilter(f)} style={{
            padding: '7px 14px', borderRadius: 22, fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
            background: activeFilter === f ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(255,255,255,0.07)',
            border: 'none', color: activeFilter === f ? 'white' : '#64748b',
          }}>{f}</button>
        ))}
      </div>

      {/* Orders List */}
      <div style={{ padding: '0 16px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 20px', color: '#64748b' }}>⏳ Loading your orders…</div>
        ) : filtered.map(order => {
          const firstItem = order.items?.[0] || {};
          const title = firstItem.title || order.title || `Order #${order.id}`;
          const extraCount = (order.items?.length || 1) - 1;
          const seller = firstItem.seller || order.seller || 'LynkApp Seller';
          const price = Number(order.total ?? firstItem.price ?? 0);
          const meta = STATUS_META[order.status] || { icon: '⏳', color: '#f59e0b' };
          const trackLink = order.trackingCode ? getTrackingLink(order.trackingCode) : null;
          const img = firstItem.photoUrl || order.img || '';
          return (
            <div key={order.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 18, padding: '14px', marginBottom: 14, border: '1px solid rgba(255,255,255,0.07)' }}>
              <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                {img ? (
                  <img src={img} alt={title} style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
                ) : (
                  <div style={{ width: 64, height: 64, borderRadius: 12, background: 'rgba(99,102,241,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, flexShrink: 0 }}>📦</div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#f1f5f9', marginBottom: 4, lineHeight: 1.3 }}>{title}{extraCount > 0 ? ` + ${extraCount} more` : ''}</div>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Seller: {seller}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#10b981' }}>${price.toFixed(2)}</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 14 }}>{meta.icon}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: meta.color }}>{order.status || 'Confirmed'}</span>
                </div>
                <span style={{ fontSize: 11, color: '#475569' }}>{order.placedAt || `#${String(order.id).slice(-8)}`}</span>
              </div>
              {order.trackingCode && (
                <div style={{ fontSize: 11, color: '#94a3b8', background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '6px 10px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: 'monospace' }}>🔍 {order.trackingCode}</span>
                  {trackLink && <a href={trackLink.url} target="_blank" rel="noopener noreferrer" style={{ color: '#818cf8', fontWeight: 700, textDecoration: 'none' }}>Track ({trackLink.carrier}) ↗</a>}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => navigate(`/marketplace/orders/${order.id}`)} style={{ flex: 1, padding: '8px', borderRadius: 12, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#94a3b8', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>View Details</button>
                {(order.status === 'Shipped' || order.status === 'In Transit') && (
                  <button onClick={() => markDelivered(order.id)} style={{ flex: 1, padding: '8px', borderRadius: 12, background: 'rgba(16,185,129,0.2)', border: 'none', color: '#34d399', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}><WireIcon name="checkCircle" size={15} /> Confirm Received</button>
                )}
                {order.status === 'Delivered' && !order.reviewed && (
                  <button onClick={() => navigate(`/marketplace/review/${order.id}`)} style={{ flex: 1, padding: '8px', borderRadius: 12, background: 'rgba(99,102,241,0.2)', border: 'none', color: '#818cf8', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}><WireIcon name="star" size={15} /> Write Review</button>
                )}
                {order.status !== 'Cancelled' && order.status !== 'Refunded' && (
                  <button onClick={() => navigate(`/marketplace/returns/${order.id}`)} style={{ flex: 1, padding: '8px', borderRadius: 12, background: 'rgba(239,68,68,0.15)', border: 'none', color: '#ef4444', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}><WireIcon name="refresh" size={15} /> Return / Issue</button>
                )}
              </div>
            </div>
          );
        })}
        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📦</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>{orders.length === 0 ? 'No orders yet' : 'No orders in this category'}</div>
            <button onClick={() => navigate('/marketplace')} style={{ marginTop: 8, padding: '10px 20px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}><WireIcon name="bag" size={15} /> Browse Marketplace</button>
          </div>
        )}
      </div>
    </div>
  );
}
