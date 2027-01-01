// src/pages/premium/PremiumCheckoutPage.jsx — Live Stripe Elements Premium Checkout
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDoc, collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { isNativeIos } from '../../utils/platformBilling';

const S = {
  page: { minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', fontFamily: 'system-ui,sans-serif', paddingBottom: 80 },
  hdr: { display: 'flex', alignItems: 'center', gap: 12, padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.07)', position: 'sticky', top: 0, background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(20px)', zIndex: 10 },
  back: { background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' },
  title: { fontSize: 17, fontWeight: 700, color: '#f1f5f9' },
  card: { background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16, marginBottom: 16, border: '1px solid rgba(255,255,255,0.07)' },
  btn: { background: 'linear-gradient(135deg,#f59e0b,#ec4899)', border: 'none', borderRadius: 12, padding: '14px 20px', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 16, width: '100%' },
};

const PLANS = {
  monthly:  { label: 'Monthly',  price: '$9.99',  cents: 999,  days: 30,    save: '' },
  yearly:   { label: 'Yearly',   price: '$7.99',  cents: 9588, days: 365,   save: 'Save 20%' },
  lifetime: { label: 'Lifetime', price: '$99.99', cents: 9999, days: 36500, save: 'Best Value' },
};

const BENEFITS = ['No ads ever', 'Unlimited story views', '10x more matches in Dating', 'Exclusive profile badge', 'Advanced analytics', 'Priority customer support', 'Early access to new features', 'Larger media uploads (5GB)'];

export default function PremiumCheckoutPage() {
  const nav = useNavigate();
  const showToast = useAppStore((s) => s.showToast);
  const [plan, setPlan] = useState('monthly');
  const [paying, setPaying] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [cardError, setCardError] = useState('');
  const [success, setSuccess] = useState(false);
  const mountRef = useRef(null);
  const stripeRef = useRef(null);
  const cardRef = useRef(null);

  const iosNative = isNativeIos();

  useEffect(() => {
    if (iosNative) return;
    let alive = true;
    const pk = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    if (!pk || !mountRef.current) return;
    const init = () => {
      if (!alive || !window.Stripe || !mountRef.current || cardRef.current) return;
      const stripe = window.Stripe(pk);
      const card = stripe.elements().create('card', {
        style: { base: { color: '#f1f5f9', fontSize: '15px', '::placeholder': { color: '#64748b' } }, invalid: { color: '#f87171' } },
      });
      card.mount(mountRef.current);
      card.on('ready', () => alive && setCardReady(true));
      card.on('change', (ev) => alive && setCardError(ev.error ? ev.error.message : ''));
      stripeRef.current = stripe;
      cardRef.current = card;
    };
    if (window.Stripe) init();
    else {
      const t = setInterval(() => { if (window.Stripe) { clearInterval(t); init(); } }, 250);
      return () => { alive = false; clearInterval(t); };
    }
    return () => { alive = false; try { cardRef.current?.unmount(); } catch {} cardRef.current = null; };
  }, []);

  const handlePay = async () => {
    const uid = auth?.currentUser?.uid;
    if (!uid) { showToast('Please sign in to upgrade', 'error'); nav('/login'); return; }
    if (paying || !stripeRef.current || !cardRef.current) return;
    setPaying(true);
    setCardError('');
    try {
      const p = PLANS[plan];
      const api = (import.meta.env.VITE_API_BASE_URL || 'https://api.lynkapp.net/api/v1').replace(/\/$/, '');
      const tok = await auth.currentUser.getIdToken();
      const r = await fetch(`${api}/marketplace-payments/intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ amountCents: p.cents, currency: 'usd', metadata: { type: 'premium_subscription', uid, plan, durationDays: String(p.days), email: auth.currentUser.email || '' } }),
      });
      const d = await r.json();
      if (!r.ok || !d.client_secret) throw new Error(d.error || 'Could not start Stripe payment');
      const res = await stripeRef.current.confirmCardPayment(d.client_secret, {
        payment_method: { card: cardRef.current, billing_details: { email: auth.currentUser.email || undefined } },
      });
      if (res.error) throw new Error(res.error.message || 'Card payment failed');
      const expiresAt = new Date(Date.now() + p.days * 86400 * 1000).toISOString();
      if (db) {
        await setDoc(doc(db, 'users', uid), { isPremium: true, plan: `LynkApp Pro (${p.label})`, subscriptionTier: 'pro', subscriptionPlan: plan, subscriptionStatus: 'active', premiumExpiresAt: expiresAt, updatedAt: serverTimestamp() }, { merge: true });
        await addDoc(collection(db, 'premium_subscriptions'), { uid, plan, planName: `LynkApp Pro (${p.label})`, amountCents: p.cents, priceDisplay: p.cents === 9588 ? '$95.88' : p.price, currency: 'usd', status: 'paid', stripePaymentId: res.paymentIntent?.id || d.id, expiresAt, email: auth.currentUser.email || '', createdAt: serverTimestamp() });
      }
      setSuccess(true);
      showToast('🎉 Welcome to LynkApp Premium!', 'success');
      setTimeout(() => nav('/premium'), 1400);
    } catch (e) { setCardError(e?.message || 'Payment failed'); }
    finally { setPaying(false); }
  };

  if (iosNative) {
    return (
      <div style={S.page}>
        <div style={S.hdr}><button style={S.back} onClick={() => nav(-1)}>←</button><span style={S.title}>⭐ LynkApp Premium</span></div>
        <div style={{ padding: 20, maxWidth: 520, margin: '0 auto' }}>
          <div style={{ ...S.card, textAlign: 'center', padding: '28px 20px', background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(129,140,248,0.28)' }}>
            <div style={{ fontSize: 52, marginBottom: 10 }}>⭐</div>
            <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 800, color: '#f8fafc' }}>LynkApp Pro Membership</h2>
            <p style={{ color: '#94a3b8', fontSize: 14, lineHeight: 1.6, margin: '0 0 18px' }}>
              Your LynkApp Pro membership status syncs automatically with your account. In-app App Store subscriptions via Apple StoreKit are arriving in an upcoming release.
            </p>
            <button onClick={() => nav('/premium')} style={{ ...S.btn, background: 'linear-gradient(135deg,#6366f1,#ec4899)' }}>
              ← Back to Premium
            </button>
          </div>
          <div style={S.card}>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>✨ Included in LynkApp Pro</div>
            {BENEFITS.map(b => <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}><span style={{ color: '#10b981', fontWeight: 700 }}>✓</span><span style={{ fontSize: 14, color: '#cbd5e1' }}>{b}</span></div>)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <div style={S.hdr}><button style={S.back} onClick={() => nav(-1)}>←</button><span style={S.title}>⭐ Upgrade to Premium</span></div>
      <div style={{ padding: 16 }}>
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <div style={{ fontSize: 56, marginBottom: 8 }}>⭐</div>
          <h2 style={{ margin: '0 0 8px', background: 'linear-gradient(135deg,#f59e0b,#ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontSize: 26 }}>LynkApp Premium</h2>
          <p style={{ color: '#94a3b8', margin: 0 }}>Unlock all features and remove ads</p>
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {Object.entries(PLANS).map(([k, v]) => (
            <button key={k} onClick={() => setPlan(k)} style={{ flex: 1, background: plan === k ? 'rgba(245,158,11,0.15)' : 'rgba(255,255,255,0.04)', border: plan === k ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.1)', borderRadius: 14, padding: '12px 6px', cursor: 'pointer', textAlign: 'center' }}>
              <div style={{ fontWeight: 700, textTransform: 'capitalize', fontSize: 13, color: plan === k ? '#f59e0b' : '#f1f5f9' }}>{k}</div>
              <div style={{ fontWeight: 800, fontSize: 16, color: plan === k ? '#f59e0b' : '#f1f5f9' }}>{v.price}</div>
              {v.save && <div style={{ fontSize: 10, color: '#10b981', fontWeight: 700 }}>{v.save}</div>}
            </button>
          ))}
        </div>
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>✨ Premium Benefits</div>
          {BENEFITS.map(b => <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}><span style={{ color: '#10b981', fontWeight: 700 }}>✓</span><span style={{ fontSize: 14, color: '#cbd5e1' }}>{b}</span></div>)}
        </div>
        <div style={S.card}>
          <div style={{ fontWeight: 700, marginBottom: 10, fontSize: 14 }}>💳 Card Payment (Secured by Stripe)</div>
          <div ref={mountRef} style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', minHeight: 44 }} />
          {cardError && <div style={{ color: '#f87171', fontSize: 12, marginTop: 8 }}>{cardError}</div>}
          {success && <div style={{ color: '#10b981', fontSize: 13, fontWeight: 700, marginTop: 8 }}>✅ Premium activated! Redirecting…</div>}
        </div>
        <button disabled={paying || !cardReady} onClick={handlePay} style={{ ...S.btn, opacity: (paying || !cardReady) ? 0.65 : 1 }}>
          {paying ? 'Processing…' : `🚀 Start Premium — ${plan === 'yearly' ? '$95.88/year' : `${PLANS[plan].price}/${plan === 'lifetime' ? 'once' : 'month'}`}`}
        </button>
        <p style={{ color: '#475569', fontSize: 12, textAlign: 'center', marginTop: 10 }}>Cancel anytime · Encrypted Stripe checkout</p>
      </div>
    </div>
  );
}
