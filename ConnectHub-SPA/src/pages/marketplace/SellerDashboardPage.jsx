// src/pages/marketplace/SellerDashboardPage.jsx
// Live Firestore Seller Dashboard: listings, incoming orders, shipping tracking, earnings & KYC

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import {
  getMyListingsFromFirestore,
  loadSellerOrdersFromFirestore,
  updateListing,
  deleteListing,
  updateOrderStatusInFirestore,
  generateShippingLabel,
} from '../../services/marketplace-backend-service.js';

const TABS = ['Overview', 'Listings', 'Orders', 'Earnings'];

export default function SellerDashboardPage() {
  const navigate = useNavigate();
  const showToast = useAppStore(s => s.showToast);
  const [activeTab, setActiveTab] = useState('Overview');
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState({});
  const [loading, setLoading] = useState(true);
  const [trackingInputs, setTrackingInputs] = useState({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const uid = auth?.currentUser?.uid;
        const [myList, myOrders, userSnap] = await Promise.all([
          getMyListingsFromFirestore(),
          loadSellerOrdersFromFirestore(),
          uid && db ? getDoc(doc(db, 'users', uid)).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setListings(myList || []);
        setOrders(myOrders || []);
        if (userSnap?.exists?.()) setProfile(userSnap.data() || {});
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function toggleSold(listing) {
    const nextSold = !listing.sold;
    const res = await updateListing(listing.id, { sold: nextSold, status: nextSold ? 'sold' : 'active' });
    if (res.ok) {
      setListings(prev => prev.map(l => l.id === listing.id ? { ...l, sold: nextSold, status: nextSold ? 'sold' : 'active' } : l));
      showToast(nextSold ? '✅ Marked as Sold' : '🔄 Relisted as Active', 'success');
    }
  }

  async function handleDelete(listingId) {
    const res = await deleteListing(listingId);
    if (res.ok) {
      setListings(prev => prev.filter(l => l.id !== listingId));
      showToast('🗑️ Listing deleted', 'success');
    }
  }

  async function handleMarkShipped(order) {
    const code = (trackingInputs[order.id] || '').trim();
    const ok = await updateOrderStatusInFirestore(order.id, 'Shipped', {
      ...(code ? { trackingCode: code } : {}),
      shippedAt: new Date().toISOString(),
    });
    if (ok) {
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: 'Shipped', ...(code ? { trackingCode: code } : {}) } : o));
      showToast('🚚 Order marked as Shipped!', 'success');
    } else {
      showToast('Could not update order', 'error');
    }
  }

  async function handlePrintLabel(order) {
    try {
      const code = (trackingInputs[order.id] || '').trim();
      const res = await generateShippingLabel({ orderId: order.id, carrier: 'USPS', customTrackingCode: code });
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: 'Shipped', trackingCode: res.trackingCode, carrier: res.carrier } : o));
      showToast(`🏷️ Label ready! Tracking: ${res.trackingCode}`, 'success');
      if (res.labelHtml) {
        const w = window.open('', '_blank', 'width=520,height=720');
        if (w) { w.document.open(); w.document.write(res.labelHtml); w.document.close(); }
      }
    } catch (err) {
      showToast(err?.message || 'Could not generate shipping label', 'error');
    }
  }

  const activeCount = listings.filter(l => !l.sold).length;
  const grossSales = orders.filter(o => o.status !== 'Cancelled' && o.status !== 'Refunded').reduce((sum, o) => sum + Number(o.total || 0), 0);
  const availableUsd = Number(profile.availableEarningsUsd || 0);
  const totalEarningsUsd = Number(profile.totalEarnings || 0);

  const stats = [
    { label: 'Gross Sales', val: `$${grossSales.toFixed(2)}`, icon: '💰', trend: '90% seller share' },
    { label: 'Active Listings', val: activeCount, icon: '📦', trend: `${listings.length} total` },
    { label: 'Orders', val: orders.length, icon: '🛒', trend: `${orders.filter(o => o.status === 'Confirmed').length} to ship` },
    { label: 'Available Payout', val: `$${availableUsd.toFixed(2)}`, icon: '🏦', trend: profile.id_verified ? 'KYC Verified' : 'Verify KYC' },
  ];

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', padding: '4px 8px' }}>←</button>
        <span style={{ fontWeight: 700, fontSize: 17, color: '#f1f5f9' }}>🏪 Seller Dashboard</span>
        <button onClick={() => navigate('/marketplace/listing/create')} style={{ marginLeft: 'auto', padding: '8px 14px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>+ List Item</button>
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '14px 16px' }}>
        {stats.map(s => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: '14px', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: 24, marginBottom: 4 }}>{s.icon}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#f1f5f9' }}>{s.val}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{s.label}</div>
            {s.trend && <div style={{ fontSize: 11, color: '#22c55e', marginTop: 2 }}>↑ {s.trend}</div>}
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{ flex: 1, padding: '12px 8px', fontSize: 13, fontWeight: 700, background: 'none', border: 'none', borderBottom: activeTab === tab ? '2px solid #6366f1' : '2px solid transparent', color: activeTab === tab ? '#818cf8' : '#475569', cursor: 'pointer' }}>{tab}</button>
        ))}
      </div>

      <div style={{ padding: '16px' }}>
        {loading && <div style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>⏳ Loading seller data…</div>}

        {!loading && activeTab === 'Overview' && (
          <>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#94a3b8', marginBottom: 10 }}>Recent Incoming Orders</div>
            {orders.length === 0 ? (
              <div style={{ padding: 20, background: 'rgba(255,255,255,0.03)', borderRadius: 14, color: '#64748b', fontSize: 13, textAlign: 'center' }}>
                No sales yet. Publish listings to start selling on LynkApp Marketplace.
              </div>
            ) : orders.slice(0, 5).map(o => (
              <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#f1f5f9' }}>{o.buyerName || 'Buyer'}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{o.items?.[0]?.title || 'Order'} · {o.placedAt || ''}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: '#22c55e', fontSize: 14 }}>${Number(o.total || 0).toFixed(2)}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{o.status}</div>
                </div>
              </div>
            ))}
            <div style={{ marginTop: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#94a3b8', marginBottom: 10 }}>Quick Actions</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[['📦', 'New Listing', '/marketplace/listing/create'], ['💳', 'Payouts (Stripe)', '/wallet'], ['🔒', 'Seller KYC', '/marketplace/kyc'], ['🛍️', 'Browse Shop', '/marketplace']].map(([icon, label, path]) => (
                  <button key={label} onClick={() => navigate(path)} style={{ padding: '14px', borderRadius: 14, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.07)', cursor: 'pointer', textAlign: 'center' }}>
                    <div style={{ fontSize: 24, marginBottom: 4 }}>{icon}</div>
                    <div style={{ fontSize: 13, color: '#94a3b8', fontWeight: 600 }}>{label}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {!loading && activeTab === 'Listings' && (
          listings.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📦</div>
              <div style={{ marginBottom: 14 }}>You haven't listed any items yet.</div>
              <button onClick={() => navigate('/marketplace/listing/create')} style={{ padding: '10px 20px', borderRadius: 12, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>+ Create First Listing</button>
            </div>
          ) : listings.map(l => {
            const img = l.photoUrl || l.images?.[0] || '';
            return (
              <div key={l.id} style={{ display: 'flex', gap: 12, padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', alignItems: 'center' }}>
                {img ? (
                  <img src={img} alt={l.title} onClick={() => navigate(`/marketplace/product/${l.id}`)} style={{ width: 58, height: 58, borderRadius: 10, objectFit: 'cover', flexShrink: 0, cursor: 'pointer' }} />
                ) : (
                  <div onClick={() => navigate(`/marketplace/product/${l.id}`)} style={{ width: 58, height: 58, borderRadius: 10, background: 'rgba(99,102,241,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0, cursor: 'pointer' }}>🛍️</div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#f1f5f9', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.title}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{l.views || l.viewCount || 0} views · {l.condition || 'Good'}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <span style={{ fontWeight: 700, color: '#10b981', fontSize: 14 }}>${Number(l.price || 0).toFixed(2)}</span>
                    <span style={{ fontSize: 11, background: !l.sold ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)', color: !l.sold ? '#22c55e' : '#ef4444', borderRadius: 8, padding: '2px 8px' }}>{l.sold ? 'Sold' : 'Active'}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {!l.sold && (
                    <button onClick={() => navigate(`/marketplace/boost/${l.id}`)} style={{ padding: '5px 10px', borderRadius: 8, background: 'rgba(245,158,11,0.2)', border: 'none', color: '#fbbf24', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                      {l.boosted && (!l.boostedUntil || new Date(l.boostedUntil) > new Date()) ? '⚡ Featured' : '🚀 Boost'}
                    </button>
                  )}
                  <button onClick={() => toggleSold(l)} style={{ padding: '5px 10px', borderRadius: 8, background: 'rgba(99,102,241,0.2)', border: 'none', color: '#a5b4fc', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>{l.sold ? 'Relist' : 'Mark Sold'}</button>
                  <button onClick={() => handleDelete(l.id)} style={{ padding: '5px 10px', borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: 'none', color: '#f87171', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Delete</button>
                </div>
              </div>
            );
          })
        )}

        {!loading && activeTab === 'Orders' && (
          orders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>No incoming buyer orders yet.</div>
          ) : orders.map(o => (
            <div key={o.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: '14px', marginBottom: 12, border: '1px solid rgba(255,255,255,0.07)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: '#f1f5f9' }}>{o.buyerName || 'Buyer'}</span>
                <span style={{ fontWeight: 700, color: '#22c55e' }}>${Number(o.total || 0).toFixed(2)}</span>
              </div>
              <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 4 }}>{o.items?.map(i => `${i.title} ×${i.qty}`).join(', ')}</div>
              {o.shippingTo && <div style={{ fontSize: 11, color: '#64748b', marginBottom: 8 }}>📍 Ship to: {o.shippingTo} · {o.shippingOption || 'Standard'}</div>}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, background: 'rgba(59,130,246,0.15)', color: '#60a5fa', borderRadius: 8, padding: '4px 10px', fontWeight: 600 }}>{o.status}</span>
                {o.trackingCode && <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace' }}>🔍 {o.trackingCode}</span>}
              </div>
              {(o.status === 'Confirmed' || o.status === 'Processing' || o.status === 'Packed') && (
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <input placeholder="Tracking # (optional)" value={trackingInputs[o.id] || ''} onChange={e => setTrackingInputs(p => ({ ...p, [o.id]: e.target.value }))} style={{ flex: 1, background: '#0f172a', border: '1px solid #334155', borderRadius: 8, padding: '6px 10px', color: '#f1f5f9', fontSize: 12 }} />
                  <button onClick={() => handleMarkShipped(o)} style={{ fontSize: 12, background: 'rgba(99,102,241,0.25)', color: '#a5b4fc', border: 'none', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontWeight: 700 }}><WireIcon name="truck" size={15} /> Ship</button>
                  <button onClick={() => handlePrintLabel(o)} style={{ fontSize: 12, background: 'rgba(16,185,129,0.22)', color: '#34d399', border: 'none', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontWeight: 700 }}><WireIcon name="tag" size={15} /> Label</button>
                </div>
              )}
            </div>
          ))
        )}

        {!loading && activeTab === 'Earnings' && (
          <div>
            <div style={{ background: 'linear-gradient(135deg,rgba(99,102,241,0.2),rgba(236,72,153,0.15))', borderRadius: 20, padding: '24px', border: '1px solid rgba(99,102,241,0.3)', textAlign: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Available to Withdraw (90% seller share)</div>
              <div style={{ fontSize: 40, fontWeight: 900, color: '#f1f5f9' }}>${availableUsd.toFixed(2)}</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Lifetime Earnings: ${totalEarningsUsd.toFixed(2)}</div>
              <button onClick={() => navigate('/wallet')} style={{ marginTop: 14, padding: '12px 28px', borderRadius: 22, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}><WireIcon name="wallet" size={15} /> Withdraw via Stripe Connect</button>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 14, padding: 14, fontSize: 13, color: '#94a3b8', lineHeight: 1.6 }}>
              Seller payouts are credited automatically (90% of item subtotal, 10% platform fee) when a buyer's Stripe payment settles. Manage bank payouts in <span onClick={() => navigate('/wallet')} style={{ color: '#818cf8', cursor: 'pointer', fontWeight: 700 }}>Wallet → Stripe Connect</span>.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
