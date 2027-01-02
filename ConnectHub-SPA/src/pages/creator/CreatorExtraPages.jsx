// src/pages/creator/CreatorExtraPages.jsx
// NEW — /creator/earnings  &  /creator/content
// Creator Earnings dashboard + Content Management dashboard

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, deleteDoc, query, where } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';

const S = {
  page:  { minHeight:'100dvh', background:'#0a0a18', color:'#f1f5f9', fontFamily:'system-ui,sans-serif', paddingBottom:80 },
  hdr:   { display:'flex', alignItems:'center', gap:12, padding:'14px 16px', borderBottom:'1px solid rgba(255,255,255,0.07)', position:'sticky', top:0, background:'rgba(10,10,24,0.97)', backdropFilter:'blur(20px)', zIndex:10 },
  back:  { background:'rgba(255,255,255,0.08)', border:'none', borderRadius:10, padding:'8px 14px', color:'#f1f5f9', fontSize:18, cursor:'pointer' },
  title: { fontSize:17, fontWeight:700, color:'#f1f5f9' },
  card:  { background:'rgba(255,255,255,0.04)', borderRadius:16, padding:14, border:'1px solid rgba(255,255,255,0.07)' },
  btn:   { background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:12, padding:'10px 18px', color:'#fff', fontWeight:700, cursor:'pointer', fontSize:13 },
  btnO:  { background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.14)', borderRadius:12, padding:'9px 16px', color:'#f1f5f9', fontWeight:600, cursor:'pointer', fontSize:13 },
  btnR:  { background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.25)', borderRadius:12, padding:'9px 16px', color:'#ef4444', fontWeight:600, cursor:'pointer', fontSize:13 },
  row:   { display:'flex', alignItems:'center', gap:12, padding:'13px 16px', borderBottom:'1px solid rgba(255,255,255,0.05)' },
  tab:   (a) => ({ flex:1, padding:'10px', fontSize:13, fontWeight:700, background:'none', border:'none', borderBottom:`2px solid ${a?'#6366f1':'transparent'}`, color:a?'#818cf8':'#475569', cursor:'pointer' }),
};

function fmtDate(ts) {
  if (!ts) return 'Recent';
  const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts.seconds ? ts.seconds * 1000 : ts);
  return Number.isNaN(d.getTime()) ? 'Recent' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function CreatorEarningsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState({ available: 0, pending: 0, lifetime: 0 });
  const [transactions, setTransactions] = useState([]);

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
        const txs = txSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const pays = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const lifetime = txs.reduce((s, t) => s + (t.amountUsd != null ? Number(t.amountUsd) : (t.amountCents ? Number(t.amountCents) / 100 : 0)), 0);
        const pending = pays.filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amountUsd || 0), 0);
        setBalance({ available: Number(u.availableEarningsUsd ?? Math.max(0, lifetime - pending)), pending, lifetime });
        setTransactions([
          ...txs.map((t) => ({ id: t.id, type: t.type || 'Transaction', amount: `+$${(t.amountUsd != null ? Number(t.amountUsd) : (t.amountCents ? Number(t.amountCents) / 100 : 0)).toFixed(2)}`, date: fmtDate(t.createdAt), icon: t.type === 'coin_purchase' ? '🪙' : '💰', color: '16,185,129' })),
          ...pays.map((p) => ({ id: p.id, type: `Payout (${p.status || 'requested'})`, amount: `-$${Number(p.amountUsd || 0).toFixed(2)}`, date: fmtDate(p.createdAt), icon: '🏦', color: '239,68,68' })),
        ]);
      } catch (e) { console.warn('[CreatorEarningsPage]', e?.message); }
      finally { if (ok) setLoading(false); }
    })();
    return () => { ok = false; };
  }, [user?.uid]);

  return (
    <div style={S.page}>
      <div style={S.hdr}>
        <button style={S.back} onClick={() => navigate('/creator')}>←</button>
        <span style={S.title}>💸 Creator Earnings</span>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, padding:'16px 16px 0' }}>
        <div style={{ ...S.card, gridColumn:'1/-1', background:'linear-gradient(135deg,rgba(99,102,241,0.15),rgba(236,72,153,0.15))', border:'1px solid rgba(99,102,241,0.3)', textAlign:'center' }}>
          <div style={{ fontSize:11, color:'#94a3b8', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:4 }}>Available to Withdraw</div>
          <div style={{ fontSize:40, fontWeight:900, color:'#10b981' }}>{loading ? '...' : `$${balance.available.toFixed(2)}`}</div>
          <button onClick={() => navigate('/wallet')} style={{ ...S.btn, marginTop:12, padding:'10px 28px' }}>🏦 Withdraw via Wallet</button>
        </div>
        <div style={{ ...S.card, textAlign:'center', border:'1px solid rgba(245,158,11,0.2)' }}>
          <div style={{ fontSize:11, color:'#64748b', marginBottom:4 }}>Pending</div>
          <div style={{ fontSize:22, fontWeight:800, color:'#f59e0b' }}>${balance.pending.toFixed(2)}</div>
        </div>
        <div style={{ ...S.card, textAlign:'center', border:'1px solid rgba(99,102,241,0.2)' }}>
          <div style={{ fontSize:11, color:'#64748b', marginBottom:4 }}>Lifetime</div>
          <div style={{ fontSize:22, fontWeight:800, color:'#a5b4fc' }}>${balance.lifetime.toFixed(2)}</div>
        </div>
      </div>

      <div style={{ padding:'18px 16px 8px', fontSize:12, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:1 }}>Recent Transactions</div>
      {loading ? <div style={{ textAlign:'center', padding:32, color:'#64748b' }}>Loading...</div> : transactions.length === 0 ? (
        <div style={{ textAlign:'center', padding:'40px 20px', color:'#64748b' }}>
          <div style={{ fontSize:36, marginBottom:10 }}>💸</div>
          <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:6 }}>No earnings transactions yet</div>
          <div style={{ fontSize:13 }}>Coins, gifts, and marketplace payouts will appear here automatically.</div>
        </div>
      ) : transactions.map((t) => (
        <div key={t.id} style={S.row}>
          <div style={{ width:38, height:38, borderRadius:12, background:`rgba(${t.color},0.15)`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0 }}>{t.icon}</div>
          <div style={{ flex:1 }}><div style={{ fontWeight:600, fontSize:14 }}>{t.type}</div><div style={{ fontSize:12, color:'#64748b' }}>{t.date}</div></div>
          <div style={{ fontWeight:800, fontSize:15, color: t.amount.startsWith('+') ? '#10b981' : '#ef4444' }}>{t.amount}</div>
        </div>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   CREATOR CONTENT PAGE — /creator/content
══════════════════════════════════════════════════════ */
export function CreatorContentPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);
  const [tab, setTab] = useState('posts');
  const [selected, setSel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);

  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    let ok = true;
    (async () => {
      try {
        const [pSnap, sSnap] = await Promise.all([
          getDocs(query(collection(db, 'posts'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'stories'), where('userId', '==', user.uid))),
        ]);
        if (!ok) return;
        setPosts(pSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setStories(sSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (e) { console.warn('[CreatorContentPage]', e?.message); }
      finally { if (ok) setLoading(false); }
    })();
    return () => { ok = false; };
  }, [user?.uid]);

  const videos = posts.filter((p) => p.mediaType === 'video' || Boolean(p.videoUrl));
  const totalLikes = posts.reduce((s, p) => s + Number(p.likesCount ?? 0), 0);
  const current = tab === 'posts' ? posts : tab === 'videos' ? videos : stories;

  const handleDelete = async (col, id) => {
    try {
      await deleteDoc(doc(db, col, id));
      if (col === 'posts') setPosts((prev) => prev.filter((x) => x.id !== id));
      else setStories((prev) => prev.filter((x) => x.id !== id));
      setSel(null);
      showToast('Content deleted', 'success');
    } catch { showToast('Could not delete item', 'error'); }
  };

  return (
    <div style={S.page}>
      <div style={S.hdr}>
        <button style={S.back} onClick={() => navigate('/creator')}>←</button>
        <span style={S.title}>🎬 Content Manager</span>
        <button onClick={() => navigate('/post/create')} style={{ ...S.btn, marginLeft:'auto', padding:'8px 14px', fontSize:12 }}>+ Create</button>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8, padding:'12px 16px 8px' }}>
        {[['📝','Posts',posts.length],['🎬','Videos',videos.length],['📖','Stories',stories.length],['❤️','Likes',totalLikes]].map(([icon,l,v]) => (
          <div key={l} style={{ ...S.card, textAlign:'center', padding:'10px 6px' }}>
            <div style={{ fontSize:18, marginBottom:2 }}>{icon}</div>
            <div style={{ fontSize:16, fontWeight:900, color:'#f1f5f9' }}>{v}</div>
            <div style={{ fontSize:9, color:'#64748b' }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ display:'flex', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
        {[['posts','📝 Posts'],['videos','🎬 Videos'],['stories','📖 Stories']].map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)} style={S.tab(tab===t)}>{l}</button>
        ))}
      </div>
      <div>
        {loading ? <div style={{ textAlign:'center', padding:40, color:'#64748b' }}>Loading...</div> : current.length === 0 ? (
          <div style={{ textAlign:'center', padding:'48px 20px', color:'#64748b' }}>
            <div style={{ fontSize:40, marginBottom:12 }}>✨</div>
            <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:6 }}>No {tab} yet</div>
            <button onClick={() => navigate(tab === 'stories' ? '/stories/create' : '/post/create')} style={{ ...S.btn, marginTop:8 }}>+ Create</button>
          </div>
        ) : current.map((item) => (
          <div key={item.id}>
            <div onClick={() => setSel(selected === item.id ? null : item.id)} style={{ ...S.row, cursor:'pointer', background: selected === item.id ? 'rgba(99,102,241,0.06)' : 'transparent' }}>
              <div style={{ width:44, height:44, borderRadius:10, background:'rgba(99,102,241,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>{tab === 'stories' ? '📖' : tab === 'videos' ? '🎬' : '📝'}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontWeight:700, fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{item.text || item.content || item.caption || 'Untitled'}</div>
                <div style={{ fontSize:11, color:'#64748b' }}>{fmtDate(item.createdAt)} · ❤️ {Number(item.likesCount ?? 0)}</div>
              </div>
              <span style={{ fontSize:11, fontWeight:700, color:'#10b981', flexShrink:0 }}>live</span>
            </div>
            {selected === item.id && (
              <div style={{ padding:'10px 16px 14px', background:'rgba(99,102,241,0.04)', borderBottom:'1px solid rgba(255,255,255,0.05)', display:'flex', flexWrap:'wrap', gap:8 }}>
                {tab !== 'stories' && <button onClick={() => navigate(`/post/${item.id}`)} style={{ ...S.btnO, padding:'6px 12px', fontSize:12 }}><WireIcon name="eye" size={15} /> View</button>}
                {tab !== 'stories' && <button onClick={() => navigate(`/post/${item.id}/edit`)} style={{ ...S.btnO, padding:'6px 12px', fontSize:12 }}><WireIcon name="edit" size={15} /> Edit</button>}
                <button onClick={() => navigate('/creator/analytics')} style={{ ...S.btnO, padding:'6px 12px', fontSize:12 }}><WireIcon name="chart" size={15} /> Insights</button>
                <button onClick={() => handleDelete(tab === 'stories' ? 'stories' : 'posts', item.id)} style={{ ...S.btnR, padding:'6px 12px', fontSize:12 }} data-semantic="danger"><WireIcon name="trash" size={15} /> Delete</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
