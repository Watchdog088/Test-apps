// src/pages/dating/DatingMatchesPage.jsx
// Live Firestore mutual matches dashboard — real-time onSnapshot on dating_matches

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import VerifiedBadge from '../../components/common/VerifiedBadge';
import { useNavigate } from 'react-router-dom';
import { collection, doc, getDoc, onSnapshot, query, where, limit } from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';

export default function DatingMatchesPage() {
  const navigate = useNavigate();
  const userProfile = useAppStore(s => s.userProfile);
  const myUid = auth?.currentUser?.uid || userProfile?.uid;

  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('recent'); // recent | compat
  const [filter, setFilter] = useState('all'); // all | online | new

  useEffect(() => {
    if (!myUid || !db) { setLoading(false); return; }
    const q = query(collection(db, 'dating_matches'), where('users', 'array-contains', myUid), limit(50));
    const unsub = onSnapshot(q, async (snap) => {
      const myInterests = Array.isArray(userProfile?.interests) ? userProfile.interests : [];
      const activeDocs = snap.docs.filter(d => d.data()?.status !== 'unmatched');
      const list = await Promise.all(activeDocs.map(async (d) => {
        const m = d.data();
        const otherUid = (m.users || []).find(u => u !== myUid) || d.id;
        const [uSnap, dpSnap] = await Promise.all([
          getDoc(doc(db, 'users', otherUid)).catch(() => null),
          getDoc(doc(db, 'datingProfiles', otherUid)).catch(() => null),
        ]);
        const u = uSnap?.exists?.() ? uSnap.data() : {};
        const dp = dpSnap?.exists?.() ? dpSnap.data() : {};
        const interests = Array.isArray(dp.interests) ? dp.interests : (Array.isArray(u.interests) ? u.interests : []);
        const shared = interests.filter(i => myInterests.includes(i));
        const compat = Math.min(99, Math.max(60, 65 + shared.length * 9));
        const createdMs = m.createdAt?.toMillis ? m.createdAt.toMillis() : Date.now();
        const minsAgo = Math.max(1, Math.floor((Date.now() - createdMs) / 60000));
        const timeStr = minsAgo < 60 ? `${minsAgo}m ago` : minsAgo < 1440 ? `${Math.floor(minsAgo / 60)}h ago` : `${Math.floor(minsAgo / 1440)}d ago`;
        return {
          id: d.id,
          otherUid,
          name: dp.displayName || dp.name || u.displayName || 'LynkApp Match',
          age: Number(dp.age || u.age || 0),
          photoURL: dp.photos?.[0] || dp.photoURL || u.photoURL || null,
          city: dp.city || u.location || 'Nearby',
          online: Boolean(dp.online || u.online),
          verified: Boolean(dp.verified || u.isVerified),
          compat,
          createdMs,
          time: timeStr,
          starter: shared.length ? `You both love ${shared[0]}!` : 'Say hello and break the ice 👋',
        };
      }));
      setMatches(list);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [myUid, userProfile?.interests]);

  const sorted = [...matches]
    .filter(m => filter === 'all' ? true : filter === 'online' ? m.online : (Date.now() - m.createdMs) < 86400000)
    .sort((a, b) => sort === 'compat' ? b.compat - a.compat : b.createdMs - a.createdMs);
  const onlineCount = matches.filter(m => m.online).length;
  const newCount = matches.filter(m => (Date.now() - m.createdMs) < 86400000).length;

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      {/* Header */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100, background: 'rgba(10,10,24,0.95)',
        backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)',
        padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', padding: '4px 8px' }}>←</button>
        <span style={{ fontWeight: 700, fontSize: 17, color: '#f1f5f9' }}>💕 My Matches</span>
        <span style={{ marginLeft: 'auto', fontSize: 13, color: '#94a3b8', background: 'rgba(99,102,241,0.15)', borderRadius: 12, padding: '3px 10px' }}>{matches.length} matches</span>
      </div>

      {/* Stats Banner */}
      <div style={{ display: 'flex', gap: 10, padding: '14px 16px' }}>
        {[
          { label: 'Total Matches', val: matches.length, icon: '💕' },
          { label: 'Online Now', val: onlineCount, icon: '🟢' },
          { label: 'New (24h)', val: newCount, icon: '✨' },
        ].map(s => (
          <div key={s.label} style={{ flex: 1, background: 'rgba(255,255,255,0.05)', borderRadius: 14, padding: '12px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: 22 }}>{s.icon}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#f1f5f9' }}>{s.val}</div>
            <div style={{ fontSize: 10, color: '#64748b' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter + Sort */}
      <div style={{ padding: '0 16px 12px', display: 'flex', gap: 8, overflowX: 'auto' }}>
        {['all', 'online', 'new'].map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: '7px 16px', borderRadius: 22, fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
            background: filter === f ? 'linear-gradient(135deg,#ec4899,#8b5cf6)' : 'rgba(255,255,255,0.07)',
            border: 'none', color: filter === f ? 'white' : '#64748b', textTransform: 'capitalize',
          }}>{f === 'all' ? '✨ All' : f === 'online' ? '🟢 Online' : '🆕 New'}</button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          {['recent', 'compat'].map(s => (
            <button key={s} onClick={() => setSort(s)} style={{
              padding: '7px 12px', borderRadius: 12, fontSize: 11, fontWeight: 600, cursor: 'pointer',
              background: sort === s ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.07)',
              border: sort === s ? '1px solid rgba(99,102,241,0.5)' : '1px solid transparent',
              color: sort === s ? '#818cf8' : '#64748b', textTransform: 'capitalize',
            }}>{s === 'recent' ? '🕐' : '💯'} {s}</button>
          ))}
        </div>
      </div>

      {/* Match Cards */}
      <div style={{ padding: '0 16px', display: 'grid', gap: 12 }}>
        {loading && <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>⏳ Loading your matches…</div>}
        {!loading && sorted.map(m => (
          <div key={m.id} onClick={() => navigate(`/dating/profile/${m.otherUid}`)} style={{
            background: 'rgba(255,255,255,0.04)', borderRadius: 20, padding: '16px', cursor: 'pointer',
            border: '1px solid rgba(255,255,255,0.07)', display: 'flex', gap: 14, alignItems: 'center',
          }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              {m.photoURL ? (
                <img src={m.photoURL} alt={m.name} style={{ width: 60, height: 60, borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'linear-gradient(135deg,#ec4899,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, color: '#fff' }}>
                  {m.name.charAt(0).toUpperCase()}
                </div>
              )}
              {m.online && <div style={{ position: 'absolute', bottom: 2, right: 2, width: 14, height: 14, borderRadius: '50%', background: '#22c55e', border: '2px solid #0a0a18' }} />}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <span style={{ fontWeight: 700, fontSize: 16, color: '#f1f5f9' }}>{m.name}{m.age ? `, ${m.age}` : ''}</span>
                {m.verified && <VerifiedBadge variant="dating" size="sm" style={{ marginLeft: 2 }} />}
                <span style={{ marginLeft: 'auto', fontSize: 11, color: '#64748b' }}>{m.time}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: '#64748b' }}>📍 {m.city}</span>
                <span style={{ fontSize: 11, background: 'rgba(236,72,153,0.15)', color: '#ec4899', borderRadius: 8, padding: '1px 7px', fontWeight: 700 }}>💯 {m.compat}%</span>
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', background: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: '5px 10px' }}>
                💡 {m.starter}
              </div>
            </div>

            <button
              onClick={(e) => { e.stopPropagation(); navigate(`/dating/chat/${m.id}`); }}
              style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg,#ec4899,#8b5cf6)', border: 'none', fontSize: 18, cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <WireIcon name="chat" size={15} /> 
            </button>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {!loading && sorted.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 24px' }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>💔</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', marginBottom: 8 }}>No matches yet</div>
          <div style={{ fontSize: 14, color: '#64748b', marginBottom: 20 }}>Keep swiping to find your match!</div>
          <button onClick={() => navigate('/dating')} style={{ padding: '12px 28px', borderRadius: 22, background: 'linear-gradient(135deg,#ec4899,#8b5cf6)', border: 'none', color: 'white', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
            Go to Dating 💕
          </button>
        </div>
      )}
    </div>
  );
}
