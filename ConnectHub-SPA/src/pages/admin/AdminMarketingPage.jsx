// src/pages/admin/AdminMarketingPage.jsx — Marketing Team Dashboard (/admin/marketing)
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, getDocs, doc, updateDoc, query, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';

const S = {
  page: { minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', fontFamily: 'system-ui,sans-serif', paddingBottom: 90 },
  hdr: { position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,10,24,0.97)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 },
  back: { background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' },
  card: { background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 14, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 12 },
};

export default function AdminMarketingPage() {
  const navigate = useNavigate();
  const showToast = useAppStore((s) => s.showToast);
  const [campaigns, setCampaigns] = useState([]);
  const [referrers, setReferrers] = useState([]);
  const [growth, setGrowth] = useState({ totalUsers: 0, weekUsers: 0, totalReferrals: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!db) { setLoading(false); return; }
    const unsubAds = onSnapshot(collection(db, 'ad_campaigns'), (snap) => {
      setCampaigns(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      setLoading(false);
    }, () => setLoading(false));

    getDocs(query(collection(db, 'users'), limit(500))).then((snap) => {
      const weekAgo = Date.now() - 7 * 86400 * 1000;
      let weekUsers = 0, totalReferrals = 0;
      const top = [];
      snap.docs.forEach((d) => {
        const u = d.data() || {};
        const ca = u.createdAt?.toMillis?.() || (u.createdAt ? new Date(u.createdAt).getTime() : 0);
        if (ca >= weekAgo) weekUsers++;
        const rc = Number(u.referralCount || 0);
        if (rc > 0) { totalReferrals += rc; top.push({ id: d.id, name: u.displayName || u.username || u.email || 'Member', count: rc, code: u.referralCode || '' }); }
      });
      setGrowth({ totalUsers: snap.size, weekUsers, totalReferrals });
      setReferrers(top.sort((a, b) => b.count - a.count).slice(0, 15));
    }).catch(() => {});
    return () => unsubAds();
  }, []);

  const toggleStatus = async (c) => {
    const next = c.status === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'ad_campaigns', c.id), { status: next, updatedAt: serverTimestamp() });
      showToast(`Campaign ${next === 'active' ? 'activated' : 'paused'}`, 'success');
    } catch { showToast('Could not update campaign', 'error'); }
  };

  const activeCount = campaigns.filter((c) => c.status === 'active').length;
  const totalImps = campaigns.reduce((s, c) => s + Number(c.impressions || 0), 0);
  const totalClicks = campaigns.reduce((s, c) => s + Number(c.clicks || 0), 0);
  const ctr = totalImps > 0 ? ((totalClicks / totalImps) * 100).toFixed(2) : '0.00';
  const totalSpend = campaigns.reduce((s, c) => s + Number(c.budgetUsd || (c.amountCents ? c.amountCents / 100 : 0)), 0);

  return (
    <div style={S.page}>
      <div style={S.hdr}>
        <button style={S.back} onClick={() => navigate('/admin')}>←</button>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17 }}>📣 Marketing Hub</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>Ad campaigns, referrals &amp; growth</div>
        </div>
        <span style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 8, background: 'rgba(236,72,153,0.16)', color: '#ec4899', fontSize: 11, fontWeight: 800 }}>📣 MARKETING</span>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
          {[
            ['📣 Active Ads', activeCount, `${campaigns.length} total`, '#ec4899'],
            ['💵 Ad Spend', `$${totalSpend.toFixed(2)}`, `${totalImps.toLocaleString()} imps · ${ctr}% CTR`, '#10b981'],
            ['👥 7-Day Growth', `+${growth.weekUsers}`, `${growth.totalUsers.toLocaleString()} users`, '#6366f1'],
            ['🎁 Referrals', growth.totalReferrals, `${referrers.length} ambassadors`, '#f59e0b'],
          ].map(([label, val, sub, col]) => (
            <div key={label} style={{ ...S.card, marginBottom: 0, border: `1px solid ${col}30` }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: col }}>{label}</div>
              <div style={{ fontSize: 22, fontWeight: 900, margin: '4px 0 2px' }}>{val}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{sub}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
          <button onClick={() => navigate('/admin/announcements')} style={{ flex: 1, padding: 12, borderRadius: 12, background: 'linear-gradient(135deg,#ec4899,#6366f1)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}><WireIcon name="megaphone" size={15} /> Announcements</button>
          <button onClick={() => navigate('/admin/analytics')} style={{ flex: 1, padding: 12, borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}><WireIcon name="chart" size={15} /> Analytics</button>
        </div>
        <div style={{ fontWeight: 800, fontSize: 13, color: '#94a3b8', marginBottom: 10 }}>SPONSORED AD CAMPAIGNS ({campaigns.length})</div>
        {loading ? <div style={{ color: '#64748b', fontSize: 13 }}>Loading…</div> : campaigns.length === 0 ? (
          <div style={{ ...S.card, textAlign: 'center', color: '#64748b' }}>No campaigns yet</div>
        ) : campaigns.map((c) => (
          <div key={c.id} style={S.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ fontSize: 14 }}>{c.headline || 'Untitled Campaign'}</strong>
              <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 700, background: c.status === 'active' ? 'rgba(16,185,129,0.2)' : 'rgba(148,163,184,0.18)', color: c.status === 'active' ? '#10b981' : '#94a3b8' }}>{c.status || 'draft'}</span>
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>👁 {(c.impressions || 0).toLocaleString()} · 🖱 {(c.clicks || 0).toLocaleString()} · 💵 ${Number(c.budgetUsd || (c.amountCents ? c.amountCents / 100 : 0)).toFixed(2)}</div>
            <button onClick={() => toggleStatus(c)} style={{ padding: '6px 14px', borderRadius: 10, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>{c.status === 'active' ? '⏸ Pause' : '▶ Activate'}</button>
          </div>
        ))}
        <div style={{ fontWeight: 800, fontSize: 13, color: '#94a3b8', margin: '18px 0 10px' }}>TOP REFERRAL AMBASSADORS</div>
        {referrers.length === 0 ? <div style={{ ...S.card, textAlign: 'center', color: '#64748b' }}>No referrals yet</div> : referrers.map((r, i) => (
          <div key={r.id} style={{ ...S.card, display: 'flex', justifyContent: 'space-between', padding: '10px 14px' }}>
            <span><strong style={{ color: '#f59e0b' }}>#{i + 1}</strong> {r.name}</span>
            <span style={{ fontWeight: 800, color: '#10b981' }}>{r.count} signups</span>
          </div>
        ))}
      </div>
    </div>
  );
}
