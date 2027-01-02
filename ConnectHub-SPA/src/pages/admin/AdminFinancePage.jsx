// src/pages/admin/AdminFinancePage.jsx — Finance Team Revenue & Ledger Dashboard (/admin/finance)
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, query, limit } from 'firebase/firestore';
import { db } from '@fb/config';

const S = {
  page: { minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', fontFamily: 'system-ui,sans-serif', paddingBottom: 90 },
  hdr: { position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,10,24,0.97)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 },
  back: { background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' },
  card: { background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 14, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 12 },
};

export default function AdminFinancePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [ledger, setLedger] = useState({ gmv: 0, mktFee: 0, orderCount: 0, adRev: 0, subRev: 0, subCount: 0, payoutsPending: 0, payoutsPaid: 0, recentOrders: [] });

  useEffect(() => {
    if (!db) { setLoading(false); return; }
    (async () => {
      try {
        const [ordSnap, adSnap, subSnap, paySnap] = await Promise.all([
          getDocs(query(collection(db, 'marketplace_orders'), limit(300))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'ad_campaigns'), limit(200))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'premium_subscriptions'), limit(200))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'payouts'), limit(200))).catch(() => ({ docs: [] })),
        ]);
        let gmv = 0, adRev = 0, subRev = 0, payoutsPending = 0, payoutsPaid = 0;
        const orders = ordSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        orders.forEach((o) => {
          if (!['Cancelled', 'Refunded', 'Payment Failed', 'PaymentFailed'].includes(o.status)) {
            gmv += Number(o.total || o.totalUsd || (o.paidAmountCents ? o.paidAmountCents / 100 : 0));
          }
        });
        adSnap.docs.forEach((d) => {
          const a = d.data() || {};
          if (a.paidAt || a.stripePaymentId || a.status === 'active') adRev += Number(a.budgetUsd || (a.amountCents ? a.amountCents / 100 : 0));
        });
        subSnap.docs.forEach((d) => { subRev += Number(d.data()?.amountCents ? d.data().amountCents / 100 : 0); });
        paySnap.docs.forEach((d) => {
          const p = d.data() || {}, amt = Number(p.amount || 0);
          if (p.status === 'paid') payoutsPaid += amt;
          else if (p.status === 'pending' || p.status === 'processing') payoutsPending += amt;
        });
        setLedger({
          gmv, mktFee: gmv * 0.10, orderCount: orders.length, adRev, subRev, subCount: subSnap.docs.length,
          payoutsPending, payoutsPaid,
          recentOrders: orders.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 12),
        });
      } finally { setLoading(false); }
    })();
  }, []);

  const totalRev = ledger.mktFee + ledger.adRev + ledger.subRev;
  const usd = (n) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div style={S.page}>
      <div style={S.hdr}>
        <button style={S.back} onClick={() => navigate('/admin')}>←</button>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17 }}>💰 Finance &amp; Revenue</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>Marketplace GMV, Ad Revenue, Premium &amp; Payouts</div>
        </div>
        <span style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 8, background: 'rgba(16,185,129,0.16)', color: '#10b981', fontSize: 11, fontWeight: 800 }}>💰 FINANCE</span>
      </div>
      <div style={{ padding: 16 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>Loading live financial ledger…</div> : (
          <>
            <div style={{ ...S.card, background: 'linear-gradient(135deg,rgba(16,185,129,0.16),rgba(99,102,241,0.16))', border: '1px solid rgba(16,185,129,0.35)', textAlign: 'center', padding: 20 }}>
              <div style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 700, letterSpacing: 1 }}>TOTAL PLATFORM REVENUE</div>
              <div style={{ fontSize: 32, fontWeight: 900, margin: '6px 0' }}>{usd(totalRev)}</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>10% Marketplace Fees + Sponsored Ads + Premium</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
              {[
                ['🛍 Marketplace GMV', usd(ledger.gmv), `${ledger.orderCount} orders · Fee ${usd(ledger.mktFee)}`, '#6366f1'],
                ['📣 Ad Revenue', usd(ledger.adRev), 'Sponsored campaigns', '#ec4899'],
                ['⭐ Premium Subs', usd(ledger.subRev), `${ledger.subCount} paid records`, '#f59e0b'],
                ['💸 Pending Payouts', usd(ledger.payoutsPending), `Paid: ${usd(ledger.payoutsPaid)}`, '#10b981'],
              ].map(([label, val, sub, col]) => (
                <div key={label} style={{ ...S.card, marginBottom: 0, border: `1px solid ${col}30` }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: col }}>{label}</div>
                  <div style={{ fontSize: 20, fontWeight: 900, margin: '4px 0 2px' }}>{val}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{sub}</div>
                </div>
              ))}
            </div>
            <button onClick={() => navigate('/admin/payouts')} style={{ width: '100%', padding: 13, borderRadius: 12, background: 'linear-gradient(135deg,#10b981,#6366f1)', border: 'none', color: '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer', marginBottom: 18 }}>
              <WireIcon name="wallet" size={15} /> Open Creator &amp; Seller Payouts Queue →
            </button>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#94a3b8', marginBottom: 10 }}>RECENT MARKETPLACE ORDERS</div>
            {ledger.recentOrders.length === 0 ? <div style={{ ...S.card, textAlign: 'center', color: '#64748b' }}>No orders yet</div> : ledger.recentOrders.map((o) => (
              <div key={o.id} style={{ ...S.card, display: 'flex', justifyContent: 'space-between', padding: '12px 14px' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>#{o.id.slice(0, 8)} · {o.buyerName || 'Buyer'}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{o.status || 'Confirmed'}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, color: '#10b981' }}>{usd(o.total || o.totalUsd || (o.paidAmountCents ? o.paidAmountCents / 100 : 0))}</div>
                  <div style={{ fontSize: 10, color: '#64748b' }}>Fee: {usd((o.total || o.totalUsd || 0) * 0.10)}</div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
