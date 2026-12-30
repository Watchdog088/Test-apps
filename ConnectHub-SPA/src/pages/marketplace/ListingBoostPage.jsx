// src/pages/marketplace/ListingBoostPage.jsx
// Real Stripe Elements Paid Listing Boosts (24h $1.99 / 7-Day $4.99 / 30-Day $12.99)
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getListingByIdFromFirestore, createPaymentIntent, confirmCardPayment, updateListing } from '../../services/marketplace-backend-service.js';
import { auth } from '@fb/config';

const TIERS = [
  { id: 'spotlight', name: '24h Spotlight',     priceUsd: 1.99,  cents: 199,  hours: 24,  icon: '⚡', desc: 'Top of Marketplace for 24h + Featured badge' },
  { id: 'featured',  name: '7-Day Featured',    priceUsd: 4.99,  cents: 499,  hours: 168, icon: '🚀', desc: 'Priority placement for 7 days — up to 4x views', popular: true },
  { id: 'premium',   name: '30-Day Top Seller', priceUsd: 12.99, cents: 1299, hours: 720, icon: '👑', desc: 'Maximum visibility all month across Browse & Search' },
];

export default function ListingBoostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tier, setTier] = useState(TIERS[1]);
  const [cardComplete, setCardComplete] = useState(false);
  const [cardError, setCardError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState(false);
  const cardRef = useRef(null);
  const stripeCardRef = useRef(null);

  useEffect(() => {
    let off = false;
    getListingByIdFromFirestore(id).then(d => { if (!off) setListing(d); }).finally(() => { if (!off) setLoading(false); });
    return () => { off = true; };
  }, [id]);

  useEffect(() => {
    if (loading || !listing || done) return;
    const pk = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    if (!pk || !window.Stripe || !cardRef.current || stripeCardRef.current) return;
    const stripe = window.Stripe(pk);
    const card = stripe.elements().create('card', {
      style: { base: { color: '#f1f5f9', fontSize: '15px', '::placeholder': { color: '#64748b' } }, invalid: { color: '#ef4444' } },
    });
    card.mount(cardRef.current);
    card.on('change', ev => { setCardComplete(ev.complete); setCardError(ev.error ? ev.error.message : ''); });
    stripeCardRef.current = card;
    return () => { stripeCardRef.current?.destroy(); stripeCardRef.current = null; };
  }, [loading, listing, done]);

  async function handleBoostPay() {
    if (!listing || !stripeCardRef.current || !cardComplete) { setCardError('Please enter complete card details.'); return; }
    setProcessing(true); setCardError('');
    try {
      const pi = await createPaymentIntent({
        amountCents: tier.cents, currency: 'usd',
        metadata: { type: 'listing_boost', listingId: listing.id, tier: tier.id, durationHours: String(tier.hours) },
      });
      const confirmed = await confirmCardPayment(pi.clientSecret, stripeCardRef.current, { name: auth?.currentUser?.displayName || 'LynkApp Seller' });
      if (confirmed.status !== 'succeeded') throw new Error(`Payment status: ${confirmed.status}`);
      const boostedUntil = new Date(Date.now() + tier.hours * 3600000).toISOString();
      await updateListing(listing.id, { boosted: true, boostTier: tier.id, boostedUntil, boostPaymentId: confirmed.paymentIntentId || pi.id });
      setDone(true);
    } catch (err) { setCardError(err?.message || 'Boost payment failed.'); }
    finally { setProcessing(false); }
  }

  return (
    <div style={{ minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', paddingBottom: 90 }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,10,24,0.95)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '6px 12px', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' }}>←</button>
        <span style={{ fontWeight: 800, fontSize: 17 }}>🚀 Boost Listing</span>
      </div>
      {loading ? <div style={{ textAlign: 'center', padding: 60, color: '#64748b' }}>⏳ Loading…</div>
      : !listing ? <div style={{ textAlign: 'center', padding: 60 }}>Listing not found</div>
      : done ? (
        <div style={{ textAlign: 'center', padding: '48px 24px', maxWidth: 420, margin: '0 auto' }}>
          <div style={{ fontSize: 64, marginBottom: 12 }}>⚡</div>
          <h2>Listing Boosted!</h2>
          <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 24 }}><strong>{listing.title}</strong> is now Featured ({tier.name}) at the top of Marketplace.</p>
          <button onClick={() => navigate('/marketplace')} style={{ width: '100%', padding: 14, borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 800, cursor: 'pointer', marginBottom: 10 }}>View Marketplace</button>
          <button onClick={() => navigate('/marketplace/seller/dashboard')} style={{ width: '100%', padding: 12, borderRadius: 14, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontWeight: 700, cursor: 'pointer' }}>Seller Dashboard</button>
        </div>
      ) : (
        <div style={{ maxWidth: 500, margin: '0 auto', padding: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 14, marginBottom: 18 }}>
            <div style={{ flex: 1 }}><div style={{ fontWeight: 700 }}>{listing.title}</div><div style={{ color: '#10b981', fontWeight: 800 }}>${Number(listing.price || 0).toFixed(2)}</div></div>
          </div>
          {TIERS.map(t => (
            <div key={t.id} onClick={() => setTier(t)} style={{ padding: 14, borderRadius: 14, marginBottom: 10, cursor: 'pointer', border: tier.id === t.id ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.1)', background: tier.id === t.id ? 'rgba(245,158,11,0.1)' : 'rgba(255,255,255,0.03)', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: 26 }}>{t.icon}</div>
              <div style={{ flex: 1 }}><div style={{ fontWeight: 800 }}>{t.name}</div><div style={{ fontSize: 12, color: '#94a3b8' }}>{t.desc}</div></div>
              <div style={{ fontWeight: 900, fontSize: 17, color: '#fbbf24' }}>${t.priceUsd.toFixed(2)}</div>
            </div>
          ))}
          <div style={{ marginTop: 18, background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#818cf8', marginBottom: 10 }}>🔒 STRIPE CARD PAYMENT</div>
            <div ref={cardRef} style={{ background: '#0f172a', border: `1px solid ${cardError ? '#ef4444' : '#334155'}`, borderRadius: 12, padding: 14, marginBottom: 8 }} />
            {cardError && <div style={{ color: '#ef4444', fontSize: 12, marginBottom: 8 }}>⚠️ {cardError}</div>}
            <button disabled={processing} onClick={handleBoostPay} style={{ width: '100%', padding: 15, borderRadius: 14, border: 'none', background: 'linear-gradient(135deg,#f59e0b,#ec4899)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: processing ? 'default' : 'pointer' }}>
              {processing ? '⏳ Processing…' : `⚡ Boost Now — $${tier.priceUsd.toFixed(2)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
