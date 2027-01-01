// BuyCoinsPage.jsx — Platform-gated coin purchases
// - Web: Stripe payment intent (existing flow)
// - Android/iOS native: Google Play Billing / StoreKit via @capacitor-community/in-app-purchases
// Section 2 requirement: App Store / Play Store policy compliance for IAP

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db, auth } from '@/firebase/config';
import apiClient from '@/services/api-client';

// These product IDs must EXACTLY match what you create in:
// - Google Play Console → Monetize → Products → In-app products
// - App Store Connect → In-App Purchases
const COIN_PACKAGES = [
  { id: 'coins_100',  productId: 'coins_100',  coins: 100,  bonus: 0,    priceUsd: 0.99,  label: '100 Coins',           emoji: '🪙' },
  { id: 'coins_500',  productId: 'coins_500',  coins: 500,  bonus: 50,   priceUsd: 3.99,  label: '500 + 50 Bonus',       emoji: '💫' },
  { id: 'coins_1000', productId: 'coins_1000', coins: 1000, bonus: 150,  priceUsd: 6.99,  label: '1,000 + 150 Bonus',    emoji: '⭐' },
  { id: 'coins_5000', productId: 'coins_5000', coins: 5000, bonus: 1000, priceUsd: 24.99, label: '5,000 + 1,000 Bonus',  emoji: '👑' },
];

// Detect if running inside Capacitor native shell (Android or iOS)
let _isNative = null;
async function isNativePlatform() {
  if (_isNative !== null) return _isNative;
  try {
    const { Capacitor } = await import('@capacitor/core');
    _isNative = Capacitor.isNativePlatform();
  } catch {
    _isNative = false;
  }
  return _isNative;
}

export default function BuyCoinsPage() {
  const navigate = useNavigate();
  const [balance, setBalance]       = useState(0);
  const [selected, setSelected]     = useState(null);
  const [loading, setLoading]       = useState(false);
  const [toast, setToast]           = useState('');
  const [platform, setPlatform]     = useState('web'); // 'web' | 'android' | 'ios'
  const [iapProducts, setIapProducts] = useState([]); // native products with real prices
  const [cardComplete, setCardComplete] = useState(false);
  const [cardError, setCardError]   = useState('');
  const cardRef = useRef(null);
  const stripeCardRef = useRef(null);

  const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

  // Mount Stripe Elements card field on web when Stripe.js is available
  useEffect(() => {
    if (platform !== 'web' || !stripeKey || !cardRef.current || typeof window === 'undefined' || !window.Stripe) return;
    if (stripeCardRef.current) return;
    const stripe = window.Stripe(stripeKey);
    const elements = stripe.elements();
    const card = elements.create('card', {
      style: {
        base: { color: '#f1f5f9', fontSize: '15px', fontFamily: 'system-ui, sans-serif', '::placeholder': { color: '#64748b' } },
        invalid: { color: '#ef4444' },
      },
    });
    card.mount(cardRef.current);
    card.on('change', (ev) => {
      setCardComplete(ev.complete);
      setCardError(ev.error ? ev.error.message : '');
    });
    stripeCardRef.current = card;
    return () => {
      if (stripeCardRef.current) {
        stripeCardRef.current.destroy();
        stripeCardRef.current = null;
      }
    };
  }, [platform, stripeKey]);

  // ─── Init ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      // Load coin balance
      const uid = auth.currentUser?.uid;
      if (uid) {
        const snap = await getDoc(doc(db, 'users', uid));
        setBalance(snap.data()?.coinBalance || 0);
      }

      // Detect platform
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (Capacitor.isNativePlatform()) {
          const p = Capacitor.getPlatform(); // 'android' or 'ios'
          setPlatform(p);
          await loadNativeProducts();
        }
      } catch {
        setPlatform('web');
      }
    };
    init();
  }, []);

  // ─── Load native IAP products (gets real localized prices from store) ───────
  const loadNativeProducts = async () => {
    try {
      const { initBilling, loadProducts } = await import('@/services/google-play-billing-service');
      await initBilling();
      const products = await loadProducts();
      setIapProducts(products);
      console.log('[IAP] Loaded', products.length, 'products from store');
    } catch (err) {
      console.warn('[IAP] Could not load native products (plugin not installed yet?):', err.message);
      // Falls back to showing USD prices from COIN_PACKAGES
    }
  };

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const getNativePrice = (pkg) => {
    const native = iapProducts.find(p => p.id === pkg.productId || p.productId === pkg.productId);
    return native?.localizedPrice || native?.formattedPrice || `$${pkg.priceUsd.toFixed(2)}`;
  };

  // ─── Purchase handlers ─────────────────────────────────────────────────────

  // Native purchase via Google Play Billing / StoreKit
  const handleNativePurchase = async () => {
    if (!selected) return showToast('Please select a coin package');
    setLoading(true);
    try {
      const { initBilling, purchaseCoins } = await import('@/services/google-play-billing-service');
      await initBilling();
      const uid = auth.currentUser?.uid;
      const result = await purchaseCoins(selected.productId, uid);
      if (result.success) {
        if (uid) {
          const snap = await getDoc(doc(db, 'users', uid));
          setBalance(snap.data()?.coinBalance || result.newBalance || 0);
        }
        showToast(`✅ ${selected.label} added to your balance!`);
        setSelected(null);
      } else {
        showToast(result.error || result.message || 'Purchase cancelled');
      }
    } catch (err) {
      console.error('[IAP] Purchase error:', err);
      showToast(err.message || 'Purchase failed — please try again');
    } finally {
      setLoading(false);
    }
  };

  // Web purchase via Stripe Elements
  const handleStripePurchase = async () => {
    if (!selected) return showToast('Please select a coin package');
    if (!stripeKey) return showToast('Payments not configured yet — check back soon!');
    if (!window.Stripe || !stripeCardRef.current || !cardComplete) {
      return showToast('Please enter your card details below first.');
    }
    setLoading(true);
    setCardError('');
    try {
      const { clientSecret } = await apiClient.post('/wallet/buy-coins', { packageId: selected.id });
      if (!clientSecret) throw new Error('Payment intent failed to initialize.');
      const stripe = window.Stripe(stripeKey);
      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: stripeCardRef.current,
          billing_details: {
            name: auth.currentUser?.displayName || undefined,
            email: auth.currentUser?.email || undefined,
          },
        },
      });
      if (error) {
        setCardError(error.message);
        throw new Error(error.message);
      }
      if (paymentIntent?.status === 'succeeded') {
        const uid = auth.currentUser?.uid;
        if (uid) {
          const snap = await getDoc(doc(db, 'users', uid));
          setBalance(snap.data()?.coinBalance ?? (balance + selected.coins + selected.bonus));
        }
        stripeCardRef.current.clear();
        setSelected(null);
        showToast(`✅ Payment succeeded! ${selected.label} credited.`);
      }
    } catch (err) {
      showToast(err.message || 'Payment failed — please try again');
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = () => {
    if (platform === 'android' || platform === 'ios') {
      return handleNativePurchase();
    }
    return handleStripePurchase();
  };

  // ─── Styles ────────────────────────────────────────────────────────────────
  const s = {
    page:    { minHeight: '100vh', background: '#0f0f0f', color: '#f1f5f9', padding: '20px', paddingBottom: '100px' },
    header:  { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' },
    back:    { background: 'none', border: 'none', color: '#94a3b8', fontSize: '24px', cursor: 'pointer' },
    title:   { fontSize: '22px', fontWeight: 800, color: '#f1f5f9', margin: 0 },
    badge:   { fontSize: '11px', background: '#1d4ed8', color: '#93c5fd', padding: '3px 8px',
               borderRadius: '99px', marginLeft: '8px', fontWeight: 600 },
    balance: { background: '#1e293b', borderRadius: '16px', padding: '20px', marginBottom: '24px', textAlign: 'center' },
    balNum:  { fontSize: '40px', fontWeight: 900, color: '#f59e0b' },
    balLbl:  { fontSize: '13px', color: '#94a3b8', marginTop: '4px' },
    grid:    { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '24px' },
    card:    (isSelected) => ({
      background: isSelected ? '#1e3a5f' : '#1e293b',
      border: `2px solid ${isSelected ? '#3b82f6' : '#334155'}`,
      borderRadius: '16px', padding: '20px', cursor: 'pointer', textAlign: 'center',
      transition: 'all 0.2s',
    }),
    emoji:   { fontSize: '32px', marginBottom: '8px' },
    pkg:     { fontSize: '14px', fontWeight: 700, color: '#f1f5f9', marginBottom: '4px' },
    price:   { fontSize: '13px', color: '#94a3b8' },
    btn:     { width: '100%', padding: '16px', background: loading ? '#334155' : '#3b82f6',
               border: 'none', borderRadius: '12px', color: '#fff', fontWeight: 700, fontSize: '16px', cursor: 'pointer' },
    note:    { textAlign: 'center', color: '#64748b', fontSize: '12px', marginTop: '16px', lineHeight: '1.5' },
    toast:   { position: 'fixed', bottom: '100px', left: '50%', transform: 'translateX(-50%)',
               background: '#1e293b', color: '#f1f5f9', padding: '12px 24px', borderRadius: '12px',
               fontSize: '14px', zIndex: 9999, whiteSpace: 'nowrap', boxShadow: '0 4px 20px rgba(0,0,0,0.4)' },
  };

  const isNative = platform === 'android' || platform === 'ios';
  const iosStoreKitPending = platform === 'ios' && iapProducts.length === 0;

  return (
    <div style={s.page}>
      {toast && <div style={s.toast}>{toast}</div>}

      <div style={s.header}>
        <button style={s.back} onClick={() => navigate(-1)}>←</button>
        <h1 style={s.title}>
          🪙 {iosStoreKitPending ? 'Coin Balance' : 'Buy Coins'}
          {isNative && (
            <span style={s.badge}>
              {platform === 'android' ? '🤖 Google Play' : '🍎 App Store'}
            </span>
          )}
        </h1>
      </div>

      <div style={s.balance}>
        <div style={s.balNum}>{balance.toLocaleString()}</div>
        <div style={s.balLbl}>Current Coin Balance</div>
      </div>

      {iosStoreKitPending ? (
        <div style={{ background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(129,140,248,0.28)', borderRadius: '18px', padding: '24px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: '40px', marginBottom: '10px' }}>🪙</div>
          <div style={{ fontSize: '17px', fontWeight: 800, color: '#f8fafc', marginBottom: '8px' }}>Account Coins Sync Automatically</div>
          <p style={{ margin: '0 0 18px', fontSize: '13.5px', lineHeight: 1.6, color: '#94a3b8' }}>
            Your coin balance syncs automatically with your LynkApp account. App Store coin packages will appear here once StoreKit in-app purchases are activated.
          </p>
          <button onClick={() => navigate(-1)} style={{ ...s.btn, background: 'linear-gradient(135deg,#6366f1,#ec4899)' }}>
            ← Back to Wallet
          </button>
        </div>
      ) : (
      <>
      <div style={s.grid}>
        {COIN_PACKAGES.map(pkg => (
          <div key={pkg.id} style={s.card(selected?.id === pkg.id)} onClick={() => setSelected(pkg)}>
            <div style={s.emoji}>{pkg.emoji}</div>
            <div style={s.pkg}>{pkg.label}</div>
            <div style={s.price}>
              {isNative ? getNativePrice(pkg) : `$${pkg.priceUsd.toFixed(2)}`}
            </div>
          </div>
        ))}
      </div>

      {!isNative && stripeKey && (
        <div style={{ background: '#1e293b', borderRadius: '14px', padding: '16px', marginBottom: '16px', border: `1px solid ${cardError ? '#ef4444' : '#334155'}` }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            🔒 Card Payment (Stripe)
          </div>
          <div ref={cardRef} style={{ padding: '10px 12px', background: '#0f172a', borderRadius: '10px', border: '1px solid #334155' }} />
          {cardError && <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '8px' }}>{cardError}</div>}
        </div>
      )}

      <button style={s.btn} onClick={handleBuy} disabled={loading}>
        {loading
          ? 'Processing...'
          : selected
            ? `Buy ${selected.label} — ${isNative ? getNativePrice(selected) : `$${selected.priceUsd.toFixed(2)}`}`
            : 'Select a Package'
        }
      </button>

      <p style={s.note}>
        {isNative
          ? `Purchases processed securely by ${platform === 'android' ? 'Google Play' : 'Apple App Store'}.\nNo payment info shared with LynkApp.`
          : !stripeKey
            ? 'ℹ️ Payments in test mode — no real charges will occur'
            : 'Payments processed securely by Stripe.'
        }
      </p>
      </>
      )}
    </div>
  );
}
