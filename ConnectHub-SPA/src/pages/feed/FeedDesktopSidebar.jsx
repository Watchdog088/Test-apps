// src/pages/feed/FeedDesktopSidebar.jsx — Sticky desktop right rail for Home Feed (Twitter/Instagram Web layout)
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, getDocs, query, where, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import WireIcon from '@components/common/WireIcon';

const card = { background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 18, padding: 16 };

export default function FeedDesktopSidebar() {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const showToast = useAppStore((s) => s.showToast);

  const [soapText, setSoapText] = useState('');
  const [posting, setPosting] = useState(false);
  const [recentSoapboxes, setRecentSoapboxes] = useState([]);
  const [people, setPeople] = useState([]);

  useEffect(() => {
    if (!db) return;
    getDocs(query(collection(db, 'soapboxes'), where('visibility', '==', 'public'), limit(8)))
      .then((snap) => setRecentSoapboxes(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)).slice(0, 3)))
      .catch(() => {});
    getDocs(query(collection(db, 'users'), limit(10)))
      .then((snap) => setPeople(snap.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((u) => u.uid !== user?.uid && (u.displayName || u.name || u.email)).slice(0, 4)))
      .catch(() => {});
  }, [user?.uid]);

  const postQuick = async (e) => {
    e.preventDefault();
    const clean = soapText.trim();
    if (!clean || !user?.uid || !db) return;
    setPosting(true);
    try {
      const aName = userProfile?.displayName || user.displayName || user.email?.split('@')[0] || 'Lynk User';
      const aHandle = (userProfile?.handle || aName).toLowerCase().replace(/[^a-z0-9_]/g, '');
      const hashtags = Array.from(new Set((clean.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.toLowerCase())));
      const ref = await addDoc(collection(db, 'soapboxes'), {
        text: clean.slice(0, 280), authorUid: user.uid, authorName: aName, authorHandle: aHandle,
        authorPhoto: userProfile?.photoURL || user.photoURL || '', visibility: 'public', hashtags,
        likes: 0, likedBy: [], lynks: 0, lynkedBy: [], replyCount: 0,
        createdAtIso: new Date().toISOString(), createdAt: serverTimestamp(),
      });
      setRecentSoapboxes((prev) => [{ id: ref.id, text: clean, authorName: aName, authorHandle: aHandle }, ...prev].slice(0, 3));
      setSoapText('');
      showToast?.('📣 Posted to Soapbox!', 'success');
    } catch {}
    finally { setPosting(false); }
  };
  return (
    <aside style={{ width: 360, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 18, position: 'sticky', top: 14, alignSelf: 'flex-start', paddingBottom: 40 }}>
      <form onSubmit={postQuick} style={{ ...card, borderColor: 'rgba(99,102,241,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9' }}>📣 Soapbox Square</span>
          <button type="button" onClick={() => navigate('/soapbox')} style={{ fontSize: 11, color: '#818cf8', fontWeight: 700, cursor: 'pointer' }}>See All →</button>
        </div>
        <textarea rows={2} maxLength={280} value={soapText} onChange={(e) => setSoapText(e.target.value)} placeholder="Share a quick thought publicly…"
          style={{ width: '100%', padding: '8px 10px', borderRadius: 10, background: 'rgba(0,0,0,0.32)', border: '1px solid rgba(255,255,255,0.09)', color: '#f1f5f9', fontSize: 13, resize: 'none', outline: 'none' }} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
          <button type="submit" disabled={posting || !soapText.trim()} style={{ padding: '5px 14px', borderRadius: 99, background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5, opacity: posting || !soapText.trim() ? 0.45 : 1 }}>{posting ? '…' : <><WireIcon name="megaphone" size={13} /> Post</>}</button>
        </div>
        {recentSoapboxes.length > 0 && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: 7 }}>
            {recentSoapboxes.map((s) => (
              <div key={s.id} onClick={() => navigate('/soapbox')} style={{ fontSize: 12, color: '#cbd5e1', cursor: 'pointer', lineHeight: 1.4 }}>
                <strong style={{ color: '#a5b4fc' }}>@{s.authorHandle || s.authorName}:</strong> {String(s.text || '').slice(0, 85)}
              </div>
            ))}
          </div>
        )}
      </form>
      <div style={card}>
        <div style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9', marginBottom: 10 }}>⚡ Jump To</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[['chat','Connect Hub','/messages'],['live','Live Now','/live'],['heart','Dating','/dating'],['bag','Marketplace','/marketplace'],['users','Groups','/groups'],['calendar','Events','/events']].map(([ic, lb, pt]) => (
            <button key={pt} onClick={() => navigate(pt)} data-semantic={ic === 'live' ? 'live' : undefined} style={{ padding: '9px 8px', borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#e2e8f0', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}><WireIcon name={ic} size={14} /> {lb}</button>
          ))}
        </div>
      </div>
      {people.length > 0 && (
        <div style={card}>
          <div style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9', marginBottom: 10 }}>👥 People on LynkApp</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {people.map((u) => {
              const nm = u.displayName || u.name || u.email?.split('@')[0] || 'Member';
              return (
                <button key={u.uid} onClick={() => navigate(`/profile/${u.uid}`)} style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', width: '100%', cursor: 'pointer' }}>
                  <div style={{ width: 34, height: 34, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 13 }}>{u.photoURL ? <img src={u.photoURL} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : nm[0].toUpperCase()}</div>
                  <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nm}</div><div style={{ fontSize: 11, color: '#64748b' }}>@{u.handle || u.username || nm.toLowerCase().replace(/\s+/g, '')}</div></div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#818cf8' }}>View</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
