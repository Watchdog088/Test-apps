// src/pages/creator/CreatorSubPages.jsx
// Creator analytics + monetization dashboards (Wired to live Firestore)
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '@hooks/useAuth';

function PageHeader({ title, emoji }) {
  const navigate = useNavigate();
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', padding: '4px 8px' }}>←</button>
      <span style={{ fontWeight: 700, fontSize: 17, color: '#f1f5f9' }}>{emoji} {title}</span>
    </div>
  );
}

const toMs = (ts) => !ts ? 0 : (typeof ts.toMillis === 'function' ? ts.toMillis() : (ts.seconds ? ts.seconds * 1000 : (new Date(ts).getTime() || 0)));

export function CreatorAnalyticsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [period, setPeriod] = useState('30d');
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [streams, setStreams] = useState([]);
  const [followers, setFollowers] = useState(0);

  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    let ok = true;
    (async () => {
      try {
        const [uSnap, pSnap, sSnap] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          getDocs(query(collection(db, 'posts'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'streams'), where('hostId', '==', user.uid))),
        ]);
        if (!ok) return;
        const u = uSnap.exists() ? uSnap.data() : {};
        setFollowers(Number(u.followersCount || (Array.isArray(u.followers) ? u.followers.length : 0)));
        setPosts(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setStreams(sSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (e) { console.warn('[CreatorAnalyticsPage]', e?.message); }
      finally { if (ok) setLoading(false); }
    })();
    return () => { ok = false; };
  }, [user?.uid]);

  const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 365;
  const cutoff = Date.now() - days * 86400000;
  const list = posts.filter((p) => { const ms = toMs(p.createdAt); return !ms || ms >= cutoff; });
  const likes = list.reduce((s, p) => s + Number(p.likesCount ?? 0), 0);
  const comments = list.reduce((s, p) => s + Number(p.commentsCount ?? 0), 0);
  const views = list.reduce((s, p) => s + Number(p.viewsCount ?? p.views ?? 0), 0) + streams.reduce((s, x) => s + Number(x.viewerCount ?? x.peakViewers ?? 0), 0);
  const stats = [
    { label: 'Total Views', val: views.toLocaleString(), icon: '👁️', sub: `${streams.length} live streams` },
    { label: 'Followers', val: followers.toLocaleString(), icon: '👥', sub: 'Total audience' },
    { label: 'Posts', val: list.length.toLocaleString(), icon: '📝', sub: `Last ${days}d` },
    { label: 'Interactions', val: (likes + comments).toLocaleString(), icon: '💬', sub: `${likes} likes · ${comments} comments` },
  ];
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const buckets = [0, 0, 0, 0, 0, 0, 0];
  list.forEach((p) => { const ms = toMs(p.createdAt); if (ms) buckets[new Date(ms).getDay()] += 1 + Number(p.likesCount ?? 0); });
  const maxB = Math.max(1, ...buckets);
  const topPosts = [...list].sort((a, b) => (Number(b.likesCount ?? 0) + Number(b.commentsCount ?? 0)) - (Number(a.likesCount ?? 0) + Number(a.commentsCount ?? 0))).slice(0, 5);

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      <PageHeader title="Creator Analytics" emoji="📊" />

      {/* Period Selector */}
      <div style={{ display: 'flex', gap: 8, padding: '12px 16px' }}>
        {['7d', '30d', '90d', '1y'].map(p => (
          <button key={p} onClick={() => setPeriod(p)} style={{ padding: '7px 16px', borderRadius: 22, fontSize: 13, fontWeight: 700, cursor: 'pointer', background: period === p ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(255,255,255,0.07)', border: 'none', color: period === p ? 'white' : '#64748b' }}>{p === '7d' ? '7 days' : p === '30d' ? '30 days' : p === '90d' ? '90 days' : '1 year'}</button>
        ))}
      </div>

      <div style={{ padding: '0 16px' }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>Loading live analytics...</div> : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 }}>
              {stats.map((s) => (
                <div key={s.label} style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 14, border: '1px solid rgba(255,255,255,0.07)' }}>
                  <div style={{ fontSize: 22, marginBottom: 4 }}>{s.icon}</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: '#f1f5f9' }}>{s.val}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{s.label}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{s.sub}</div>
                </div>
              ))}
            </div>
            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16, border: '1px solid rgba(255,255,255,0.07)', marginBottom: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 10 }}>Activity by Day of Week</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 80 }}>
                {buckets.map((c, i) => <div key={dayLabels[i]} style={{ flex: 1, borderRadius: '4px 4px 0 0', background: 'linear-gradient(to top,#6366f1,#ec4899)', height: `${Math.max(8, Math.round((c / maxB) * 100))}%`, opacity: c > 0 ? 0.9 : 0.25 }} />)}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>{dayLabels.map((d) => <span key={d} style={{ fontSize: 10, color: '#64748b' }}>{d}</span>)}</div>
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#94a3b8', marginBottom: 12 }}>🔥 Top Performing Posts</div>
            {topPosts.length === 0 ? (
              <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 24, textAlign: 'center', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div style={{ fontWeight: 700, color: '#f1f5f9', marginBottom: 6 }}>No posts in this period yet</div>
                <button onClick={() => navigate('/post/create')} style={{ padding: '9px 20px', borderRadius: 18, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', marginTop: 6 }}>+ Create Post</button>
              </div>
            ) : topPosts.map((p, i) => (
              <div key={p.id} onClick={() => navigate(`/post/${p.id}`)} style={{ display: 'flex', gap: 12, padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', alignItems: 'center', cursor: 'pointer' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 900, color: 'white', flexShrink: 0 }}>#{i + 1}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.text || p.content || 'Untitled Post'}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>❤️ {Number(p.likesCount ?? 0)} · 💬 {Number(p.commentsCount ?? 0)}</div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

// ─── CREATOR MONETIZATION (Wired to live Firestore + Stripe Wallet) ──
export function CreatorMonetizationPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [coins, setCoins] = useState(0);
  const [stripeConnected, setStripeConnected] = useState(false);
  const [t, setT] = useState({ total: 0, gifts: 0, sales: 0, tips: 0, payouts: 0 });

  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    let ok = true;
    (async () => {
      try {
        const [uSnap, txSnap, paySnap] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          getDocs(query(collection(db, 'transactions'), where('uid', '==', user.uid))),
          getDocs(query(collection(db, 'payouts'), where('uid', '==', user.uid))),
        ]);
        if (!ok) return;
        const u = uSnap.exists() ? uSnap.data() : {};
        setCoins(Number(u.coins || 0));
        setStripeConnected(Boolean(u.stripeAccountId));
        let gifts = 0, sales = 0, tips = 0;
        txSnap.docs.forEach((d) => {
          const x = d.data();
          const usd = x.amountUsd != null ? Number(x.amountUsd) : (x.amountCents ? Number(x.amountCents) / 100 : 0);
          if (x.type === 'gift' || x.type === 'live_gift') gifts += usd;
          else if (x.type === 'marketplace' || x.type === 'sale') sales += usd;
          else if (x.type === 'tip' || x.type === 'subscription') tips += usd;
        });
        const payouts = paySnap.docs.reduce((s, d) => s + Number(d.data().amountUsd || 0), 0);
        setT({ total: gifts + sales + tips, gifts, sales, tips, payouts });
      } catch (e) { console.warn('[CreatorMonetizationPage]', e?.message); }
      finally { if (ok) setLoading(false); }
    })();
    return () => { ok = false; };
  }, [user?.uid]);

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      <PageHeader title="Monetization" emoji="💰" />
      <div style={{ padding: 16 }}>
        <div style={{ background: 'linear-gradient(135deg,rgba(99,102,241,0.25),rgba(236,72,153,0.2))', borderRadius: 20, padding: 24, border: '1px solid rgba(99,102,241,0.4)', textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>Creator Earnings & Coin Balance</div>
          <div style={{ fontSize: 40, fontWeight: 900, color: '#f1f5f9', marginBottom: 4 }}>{loading ? '...' : `$${t.total.toFixed(2)}`}</div>
          <div style={{ fontSize: 13, color: '#fbbf24', fontWeight: 700, marginBottom: 16 }}>🪙 {coins.toLocaleString()} Coins in Wallet</div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/wallet')} style={{ padding: '10px 22px', borderRadius: 22, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{stripeConnected ? '💳 Manage Payouts' : '🏦 Connect Stripe Payouts'}</button>
            <button onClick={() => navigate('/creator/analytics')} style={{ padding: '10px 22px', borderRadius: 22, background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)', color: '#e2e8f0', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}><WireIcon name="chart" size={15} /> Analytics</button>
          </div>
        </div>
        <div style={{ fontWeight: 700, fontSize: 14, color: '#94a3b8', marginBottom: 12 }}>Revenue Sources</div>
        {[
          { source: 'Live Gifts', amount: `$${t.gifts.toFixed(2)}`, icon: '🎁' },
          { source: 'Tips & Subscriptions', amount: `$${t.tips.toFixed(2)}`, icon: '⭐' },
          { source: 'Marketplace Sales', amount: `$${t.sales.toFixed(2)}`, icon: '🛍️' },
          { source: 'Payouts Sent', amount: `$${t.payouts.toFixed(2)}`, icon: '🏦' },
        ].map((e) => (
          <div key={e.source} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{e.icon}</div>
            <div style={{ flex: 1, fontWeight: 700, fontSize: 14, color: '#f1f5f9' }}>{e.source}</div>
            <span style={{ fontWeight: 800, fontSize: 16, color: '#f1f5f9' }}>{e.amount}</span>
          </div>
        ))}
        <div style={{ fontWeight: 700, fontSize: 14, color: '#94a3b8', marginTop: 20, marginBottom: 12 }}>Monetization Tools</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[
            { icon: '🏦', label: 'Stripe Payouts', desc: stripeConnected ? 'Connected' : 'Set up payouts', path: '/wallet' },
            { icon: '🪙', label: 'Coins', desc: 'Buy or manage coins', path: '/wallet/buy-coins' },
            { icon: '📡', label: 'Go Live', desc: 'Receive live gifts', path: '/live/setup' },
            { icon: '🛍️', label: 'Marketplace', desc: 'Sell products', path: '/marketplace' },
          ].map((tool) => (
            <div key={tool.label} onClick={() => navigate(tool.path)} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 14, border: '1px solid rgba(99,102,241,0.25)', cursor: 'pointer' }}>
              <div style={{ fontSize: 24, marginBottom: 6 }}>{tool.icon}</div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#f1f5f9' }}>{tool.label}</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{tool.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
