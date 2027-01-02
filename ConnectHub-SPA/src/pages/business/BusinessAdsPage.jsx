// src/pages/business/BusinessAdsPage.jsx
// Self-Serve Sponsored Ad Manager (/business/ads) — Stripe Elements checkout + live Firestore impression/click/CTR tracking
import React, { useState, useEffect, useRef } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, doc, addDoc, updateDoc, query, where, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '@fb/config';
import { createPaymentIntent, confirmCardPayment } from '../../services/marketplace-backend-service.js';

const PACKAGES = [
  { id: 'starter', name: 'Starter', priceUsd: 10,  cents: 1000,  days: 3,  est: '~2,000 views',  icon: '🌱' },
  { id: 'growth',  name: 'Growth',  priceUsd: 25,  cents: 2500,  days: 7,  est: '~6,500 views',  icon: '🚀', popular: true },
  { id: 'pro',     name: 'Pro',     priceUsd: 50,  cents: 5000,  days: 14, est: '~15,000 views', icon: '⚡' },
  { id: 'scale',   name: 'Scale',   priceUsd: 100, cents: 10000, days: 30, est: '~35,000 views', icon: '👑' },
];

export default function BusinessAdsPage() {
  const navigate = useNavigate();
  const uid = auth?.currentUser?.uid;
  const [tab, setTab] = useState('campaigns');
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [ctaText, setCtaText] = useState('Learn More');
  const [ctaUrl, setCtaUrl] = useState('https://');
  const [placement, setPlacement] = useState('all');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [pkg, setPkg] = useState(PACKAGES[1]);
  const [cardComplete, setCardComplete] = useState(false);
  const [cardError, setCardError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const cardRef = useRef(null);
  const stripeCardRef = useRef(null);
  const fileRef = useRef(null);
  const showMsg = (m) => { setToast(m); setTimeout(() => setToast(''), 3000); };

  useEffect(() => {
    if (!uid || !db) { setLoading(false); return; }
    const unsub = onSnapshot(query(collection(db, 'ad_campaigns'), where('ownerId', '==', uid)), (snap) => {
      setCampaigns(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [uid]);

  useEffect(() => {
    if (tab !== 'create') return;
    const pk = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    if (!pk || !window.Stripe || !cardRef.current || stripeCardRef.current) return;
    const card = window.Stripe(pk).elements().create('card', {
      style: { base: { color: '#f1f5f9', fontSize: '15px', '::placeholder': { color: '#64748b' } }, invalid: { color: '#ef4444' } },
    });
    card.mount(cardRef.current);
    card.on('change', ev => { setCardComplete(ev.complete); setCardError(ev.error ? ev.error.message : ''); });
    stripeCardRef.current = card;
    return () => { stripeCardRef.current?.destroy(); stripeCardRef.current = null; };
  }, [tab]);

  async function handleImagePick(e) {
    const file = e.target.files?.[0];
    if (!file || !uid || !storage) return;
    setUploading(true);
    try {
      const safe = (file.name || 'ad.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
      const r = storageRef(storage, `users/${uid}/ads/${Date.now()}_${safe}`);
      await uploadBytes(r, file);
      setImageUrl(await getDownloadURL(r));
      showMsg('✅ Creative uploaded!');
    } catch { showMsg('❌ Upload failed'); }
    finally { setUploading(false); }
  }

  async function launchCampaign() {
    if (!uid || !db) return showMsg('Please sign in first');
    if (!headline.trim() || !body.trim()) return showMsg('Enter a headline and ad copy');
    if (!ctaUrl.startsWith('http://') && !ctaUrl.startsWith('https://') && !ctaUrl.startsWith('/')) return showMsg('URL must start with https:// or /');
    if (!stripeCardRef.current || !cardComplete) return setCardError('Enter complete card details');
    setSubmitting(true); setCardError('');
    try {
      const docRef = await addDoc(collection(db, 'ad_campaigns'), {
        ownerId: uid, ownerName: auth?.currentUser?.displayName || 'Advertiser',
        headline: headline.trim(), body: body.trim(), ctaText: ctaText.trim() || 'Learn More', ctaUrl: ctaUrl.trim(),
        placement, imageUrl, packageId: pkg.id, budgetUsd: pkg.priceUsd, durationDays: pkg.days,
        impressions: 0, clicks: 0, status: 'pending_payment', createdAt: serverTimestamp(),
      });
      const pi = await createPaymentIntent({ amountCents: pkg.cents, currency: 'usd', metadata: { type: 'ad_campaign', campaignId: docRef.id, durationDays: String(pkg.days) } });
      const conf = await confirmCardPayment(pi.clientSecret, stripeCardRef.current, { name: auth?.currentUser?.displayName || 'Advertiser' });
      if (conf.status !== 'succeeded') throw new Error(`Payment status: ${conf.status}`);
      await updateDoc(doc(db, 'ad_campaigns', docRef.id), {
        status: 'active', paidAt: new Date().toISOString(), stripePaymentId: conf.paymentIntentId || pi.id,
        endsAt: new Date(Date.now() + pkg.days * 86400000).toISOString(),
      });
      setHeadline(''); setBody(''); setImageUrl(''); setCtaUrl('https://');
      showMsg('🎉 Campaign LIVE across Web, iOS & Android!');
      setTab('campaigns');
    } catch (err) { setCardError(err?.message || 'Campaign payment failed'); }
    finally { setSubmitting(false); }
  }

  const togglePause = async (c) => {
    const next = c.status === 'active' ? 'paused' : 'active';
    await updateDoc(doc(db, 'ad_campaigns', c.id), { status: next }).catch(() => {});
    showMsg(next === 'active' ? '▶️ Campaign resumed' : '⏸️ Campaign paused');
  };

  const totalImpr = campaigns.reduce((s, c) => s + Number(c.impressions || 0), 0);
  const totalClicks = campaigns.reduce((s, c) => s + Number(c.clicks || 0), 0);
  const overallCtr = totalImpr ? ((totalClicks / totalImpr) * 100).toFixed(2) : '0.00';
  const inputStyle = { width: '100%', background: '#0f172a', border: '1px solid #334155', borderRadius: 12, padding: '11px 14px', color: '#f1f5f9', fontSize: 14, boxSizing: 'border-box', marginBottom: 10, outline: 'none' };

  return (
    <div style={{ minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', paddingBottom: 96 }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,10,24,0.95)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '6px 12px', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' }}>←</button>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17 }}>📣 LynkApp Ad Manager</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>Self-serve campaigns · Web, iOS &amp; Android</div>
        </div>
        <button onClick={() => setTab(tab === 'create' ? 'campaigns' : 'create')} style={{ marginLeft: 'auto', padding: '8px 14px', borderRadius: 12, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
          {tab === 'create' ? 'My Campaigns' : '+ New Ad'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, padding: '14px 16px' }}>
        {[['👁️', totalImpr.toLocaleString(), 'Impressions'], ['👆', totalClicks.toLocaleString(), 'Clicks'], ['📈', `${overallCtr}%`, 'Avg CTR']].map(([ic, v, l]) => (
          <div key={l} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 12, textAlign: 'center', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: 18 }}>{ic}</div>
            <div style={{ fontSize: 19, fontWeight: 900 }}>{v}</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>{l}</div>
          </div>
        ))}
      </div>

      {tab === 'campaigns' ? (
        <div style={{ padding: '0 16px', maxWidth: 560, margin: '0 auto' }}>
          {loading ? <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>⏳ Loading…</div>
          : campaigns.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 44, background: 'rgba(255,255,255,0.03)', borderRadius: 18 }}>
              <div style={{ fontSize: 48, marginBottom: 10 }}>📣</div>
              <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 6 }}>Reach Users on Web, iOS &amp; Android</div>
              <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>Launch sponsored banners in Feed &amp; Trending starting at $10.</div>
              <button onClick={() => setTab('create')} style={{ padding: '12px 24px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 800, cursor: 'pointer' }}><WireIcon name="rocket" size={15} /> Create First Campaign</button>
            </div>
          ) : campaigns.map(c => {
            const ctr = c.impressions ? ((Number(c.clicks || 0) / Number(c.impressions)) * 100).toFixed(2) : '0.00';
            return (
              <div key={c.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 14, marginBottom: 12, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, fontSize: 15 }}>{c.headline}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 10, background: c.status === 'active' ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)', color: c.status === 'active' ? '#34d399' : '#fbbf24' }}>{c.status}</span>
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10 }}>{c.body}</div>
                <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#cbd5e1', marginBottom: 10 }}>
                  <span>👁️ {c.impressions || 0}</span><span>👆 {c.clicks || 0}</span><span>📈 {ctr}% CTR</span><span>💵 ${c.budgetUsd || 0}</span>
                </div>
                {(c.status === 'active' || c.status === 'paused') && (
                  <button onClick={() => togglePause(c)} style={{ padding: '7px 14px', borderRadius: 10, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    {c.status === 'active' ? '⏸️ Pause' : '▶️ Resume'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ padding: '0 16px', maxWidth: 560, margin: '0 auto' }}>
          <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#818cf8', marginBottom: 10 }}>1. AD CREATIVE</div>
            <input style={inputStyle} placeholder="Headline * (e.g. 20% Off Summer Drop)" value={headline} onChange={e => setHeadline(e.target.value.slice(0, 60))} />
            <textarea style={{ ...inputStyle, minHeight: 72, resize: 'vertical' }} placeholder="Short ad description *" value={body} onChange={e => setBody(e.target.value.slice(0, 140))} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input style={inputStyle} placeholder="Button text (Learn More)" value={ctaText} onChange={e => setCtaText(e.target.value.slice(0, 20))} />
              <select style={inputStyle} value={placement} onChange={e => setPlacement(e.target.value)}>
                <option value="all">All Placements</option>
                <option value="feed">Feed Only</option>
                <option value="trending">Trending Only</option>
              </select>
            </div>
            <input style={inputStyle} placeholder="Destination URL * (https://... or /marketplace)" value={ctaUrl} onChange={e => setCtaUrl(e.target.value)} />
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImagePick} />
            <button onClick={() => fileRef.current?.click()} disabled={uploading} style={{ width: '100%', padding: 10, borderRadius: 10, background: 'rgba(99,102,241,0.15)', border: '1px dashed #6366f1', color: '#a5b4fc', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              {uploading ? '⏳ Uploading image…' : imageUrl ? '✅ Image Ready — Tap to Change' : '🖼️ Add Optional Square Image'}
            </button>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#818cf8', marginBottom: 10 }}>2. CAMPAIGN BUDGET</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {PACKAGES.map(p => (
                <div key={p.id} onClick={() => setPkg(p)} style={{ padding: 12, borderRadius: 12, cursor: 'pointer', border: pkg.id === p.id ? '2px solid #6366f1' : '1px solid rgba(255,255,255,0.1)', background: pkg.id === p.id ? 'rgba(99,102,241,0.15)' : '#0f172a' }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{p.icon} {p.name} · ${p.priceUsd}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{p.days} days · {p.est}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#818cf8', marginBottom: 10 }}>3. STRIPE PAYMENT</div>
            <div ref={cardRef} style={{ background: '#0f172a', border: `1px solid ${cardError ? '#ef4444' : '#334155'}`, borderRadius: 12, padding: 14, marginBottom: 8 }} />
            {cardError && <div style={{ color: '#ef4444', fontSize: 12, marginBottom: 8 }}>⚠️ {cardError}</div>}
            <button disabled={submitting} onClick={launchCampaign} style={{ width: '100%', padding: 15, borderRadius: 14, border: 'none', background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: submitting ? 'default' : 'pointer' }}>
              {submitting ? '⏳ Launching…' : `🚀 Launch Campaign — $${pkg.priceUsd}`}
            </button>
          </div>
        </div>
      )}

      {toast && <div style={{ position: 'fixed', bottom: 30, left: '50%', transform: 'translateX(-50%)', background: '#1e293b', border: '1px solid #6366f1', color: '#fff', padding: '10px 20px', borderRadius: 14, fontWeight: 700, fontSize: 13, zIndex: 200 }}>{toast}</div>}
    </div>
  );
}
