// src/pages/profile/ProfileSoapboxTab.jsx — Live Soapbox tab on User Profiles
import React, { useState, useEffect, useMemo } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import {
  collection, addDoc, onSnapshot, query, where, limit,
  doc, updateDoc, deleteDoc, arrayUnion, arrayRemove, increment, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import SoapboxCard, { VISIBILITY_META } from '../soapbox/SoapboxCard';

export default function ProfileSoapboxTab({ targetUid, isOwn, onCountChange }) {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const showToast = useAppStore((s) => s.showToast);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visFilter, setVisFilter] = useState('all');

  useEffect(() => {
    if (!db || !targetUid) { setLoading(false); return; }
    const uid = user?.uid;
    const unsubs = [];

    if (isOwn) {
      unsubs.push(onSnapshot(
        query(collection(db, 'soapboxes'), where('authorUid', '==', targetUid), limit(100)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setItems(list);
          onCountChange?.(list.length);
          setLoading(false);
        },
        () => setLoading(false)
      ));
    } else {
      let pubList = [];
      let folList = [];
      const sync = () => {
        const map = new Map();
        [...pubList, ...folList].forEach((x) => map.set(x.id, x));
        const merged = Array.from(map.values());
        setItems(merged);
        onCountChange?.(merged.length);
        setLoading(false);
      };
      unsubs.push(onSnapshot(
        query(collection(db, 'soapboxes'), where('authorUid', '==', targetUid), where('visibility', '==', 'public'), limit(80)),
        (snap) => { pubList = snap.docs.map((d) => ({ id: d.id, ...d.data() })); sync(); },
        () => setLoading(false)
      ));
      if (uid) {
        unsubs.push(onSnapshot(
          query(collection(db, 'soapboxes'), where('authorUid', '==', targetUid), where('visibility', '==', 'followers'), limit(80)),
          (snap) => { folList = snap.docs.map((d) => ({ id: d.id, ...d.data() })); sync(); },
          () => {}
        ));
      }
    }
    return () => unsubs.forEach((u) => { try { u(); } catch {} });
  }, [targetUid, isOwn, user?.uid, onCountChange]);

  const sorted = useMemo(() => (
    items
      .filter((x) => visFilter === 'all' || (x.visibility || 'public') === visFilter)
      .sort((a, b) => (b.createdAt?.toMillis?.() || new Date(b.createdAtIso || 0).getTime()) - (a.createdAt?.toMillis?.() || new Date(a.createdAtIso || 0).getTime()))
  ), [items, visFilter]);

  const handleLike = async (item) => {
    if (!user?.uid) { navigate('/login'); return; }
    const already = Array.isArray(item.likedBy) && item.likedBy.includes(user.uid);
    await updateDoc(doc(db, 'soapboxes', item.id), { likedBy: already ? arrayRemove(user.uid) : arrayUnion(user.uid), likes: increment(already ? -1 : 1) }).catch(() => {});
  };

  const handleLynk = async (item) => {
    if (!user?.uid) { navigate('/login'); return; }
    const already = Array.isArray(item.lynkedBy) && item.lynkedBy.includes(user.uid);
    try {
      await updateDoc(doc(db, 'soapboxes', item.id), { lynkedBy: already ? arrayRemove(user.uid) : arrayUnion(user.uid), lynks: increment(already ? -1 : 1) });
      if (!already && item.visibility !== 'private') {
        const aName = userProfile?.displayName || user.displayName || user.email?.split('@')[0] || 'Lynk User';
        const aHandle = (userProfile?.handle || aName).toLowerCase().replace(/[^a-z0-9_]/g, '');
        await addDoc(collection(db, 'soapboxes'), {
          text: item.text, isLynkRepost: true, originalBoxId: item.id,
          authorUid: user.uid, authorName: aName, authorHandle: aHandle, authorPhoto: userProfile?.photoURL || user.photoURL || '',
          visibility: item.visibility || 'public', hashtags: item.hashtags || [],
          likes: 0, likedBy: [], lynks: 0, lynkedBy: [], replyCount: 0,
          createdAtIso: new Date().toISOString(), createdAt: serverTimestamp(),
        });
        showToast?.('🔗 Lynked to your Soapbox!', 'success');
      }
    } catch {}
  };

  const handleShare = (item) => {
    navigator.clipboard?.writeText(`${window.location.origin}/soapbox/public/${item.id}`);
    showToast?.('🔗 Soapbox link copied!', 'success');
  };
  const handleChangeVisibility = async (item, nextVis) => {
    await updateDoc(doc(db, 'soapboxes', item.id), { visibility: nextVis }).catch(() => {});
    showToast?.(`Visibility changed to ${VISIBILITY_META[nextVis]?.label || nextVis}`, 'success');
  };
  const handleDelete = async (item) => {
    await deleteDoc(doc(db, 'soapboxes', item.id)).catch(() => {});
    showToast?.('Deleted from Soapbox', 'info');
  };
  return (
    <div>
      {isOwn && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: `All (${items.length})` },
              { id: 'public', label: '🌐 Public' },
              { id: 'followers', label: '👥 Followers' },
              { id: 'private', label: '🔒 Private' },
            ].map((f) => (
              <button key={f.id} onClick={() => setVisFilter(f.id)} style={{
                padding: '5px 11px', borderRadius: 99, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                background: visFilter === f.id ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.05)',
                border: visFilter === f.id ? '1px solid rgba(99,102,241,0.55)' : '1px solid rgba(255,255,255,0.08)',
                color: visFilter === f.id ? '#c7d2fe' : '#94a3b8',
              }}>{f.label}</button>
            ))}
          </div>
          <button onClick={() => navigate('/soapbox')} style={{ padding: '7px 14px', borderRadius: 99, background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}>
            <WireIcon name="megaphone" size={15} /> New Soapbox
          </button>
        </div>
      )}
      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading Soapbox posts…</div>
      ) : sorted.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '52px 24px' }}>
          <div style={{ fontSize: 44, marginBottom: 10 }}>📣</div>
          <div style={{ color: '#e2e8f0', fontWeight: 800, fontSize: 16, marginBottom: 6 }}>No Soapbox posts yet</div>
          <div style={{ color: '#64748b', fontSize: 13, marginBottom: 18 }}>
            {isOwn ? 'Share quick 280-character thoughts publicly, with followers, or privately.' : 'Nothing shared on Soapbox yet.'}
          </div>
          {isOwn && (
            <button onClick={() => navigate('/soapbox')} style={{ background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', borderRadius: 99, padding: '10px 22px', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
              <WireIcon name="megaphone" size={15} /> Open Soapbox
            </button>
          )}
        </div>
      ) : (
        sorted.map((item) => (
          <SoapboxCard
            key={item.id} item={item} currentUser={user}
            onLike={handleLike} onLynk={handleLynk} onQuoteLynk={() => navigate('/soapbox')}
            onShare={handleShare} onDelete={handleDelete} onChangeVisibility={handleChangeVisibility}
            onTagClick={() => navigate('/soapbox')} onAuthorClick={(id) => navigate(`/profile/${id}`)}
          />
        ))
      )}
    </div>
  );
}
