// src/pages/profile/ProfileDesktopSidebar.jsx — Sticky right sidebar for Desktop Web Profile (Option A)
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, getDocs, query, where, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { isStaffMember } from '../../config/staffRoles';
import { VISIBILITY_META } from '../soapbox/SoapboxCard';
import WireIcon from '@components/common/WireIcon';

const cardStyle = {
  background: 'rgba(255,255,255,0.035)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 18,
  padding: 16,
};

export default function ProfileDesktopSidebar({
  profile, targetUid, isOwn, joinedLabel, onOpenSoapboxTab, onSoapboxPosted,
}) {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const showToast = useAppStore((s) => s.showToast);

  const [quickText, setQuickText] = useState('');
  const [quickVis, setQuickVis] = useState('public');
  const [posting, setPosting] = useState(false);
  const [latestSoapbox, setLatestSoapbox] = useState(null);
  const [community, setCommunity] = useState([]);

  useEffect(() => {
    if (!db) return;
    getDocs(query(collection(db, 'users'), limit(12)))
      .then((snap) => {
        setCommunity(
          snap.docs
            .map((d) => ({ uid: d.id, ...d.data() }))
            .filter((u) => u.uid !== user?.uid && u.uid !== targetUid && (u.displayName || u.name || u.email))
            .slice(0, 5)
        );
      })
      .catch(() => {});

    if (!isOwn && targetUid) {
      getDocs(query(collection(db, 'soapboxes'), where('authorUid', '==', targetUid), where('visibility', '==', 'public'), limit(10)))
        .then((snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setLatestSoapbox(list[0] || null);
        })
        .catch(() => {});
    }
  }, [user?.uid, targetUid, isOwn]);

  const handleQuickPost = async (e) => {
    e.preventDefault();
    const clean = quickText.trim();
    if (!clean || !user?.uid || !db) return;
    setPosting(true);
    try {
      const authorName = userProfile?.displayName || user.displayName || user.email?.split('@')[0] || 'Lynk User';
      const authorHandle = (userProfile?.handle || authorName).toLowerCase().replace(/[^a-z0-9_]/g, '');
      const hashtags = Array.from(new Set((clean.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.toLowerCase())));
      await addDoc(collection(db, 'soapboxes'), {
        text: clean.slice(0, 280),
        authorUid: user.uid, authorName, authorHandle,
        authorPhoto: userProfile?.photoURL || user.photoURL || '',
        visibility: quickVis, hashtags,
        likes: 0, likedBy: [], lynks: 0, lynkedBy: [], replyCount: 0,
        createdAtIso: new Date().toISOString(), createdAt: serverTimestamp(),
      });
      setQuickText('');
      showToast?.('📣 Posted to Soapbox!', 'success');
      onSoapboxPosted?.();
    } catch (err) { showToast?.(err.message || 'Could not post', 'error'); }
    finally { setPosting(false); }
  };

  const isStaff = isOwn && isStaffMember(userProfile);
  return (
    <aside style={{ width: 360, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 18, position: 'sticky', top: 16, alignSelf: 'flex-start', paddingBottom: 40 }}>
      {isOwn ? (
        <form onSubmit={handleQuickPost} style={{ ...cardStyle, borderColor: 'rgba(99,102,241,0.28)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9' }}>📣 Quick Soapbox</span>
            <button type="button" onClick={() => navigate('/soapbox')} style={{ fontSize: 11, color: '#818cf8', fontWeight: 700, cursor: 'pointer' }}>Open Full →</button>
          </div>
          <textarea rows={3} maxLength={280} value={quickText} onChange={(e) => setQuickText(e.target.value)} placeholder="Drop a quick 280-char thought…"
            style={{ width: '100%', padding: '9px 11px', borderRadius: 12, background: 'rgba(0,0,0,0.32)', border: '1px solid rgba(255,255,255,0.09)', color: '#f1f5f9', fontSize: 13, lineHeight: 1.45, resize: 'none', outline: 'none' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 6 }}>
            <select value={quickVis} onChange={(e) => setQuickVis(e.target.value)} style={{ fontSize: 11, fontWeight: 700, padding: '5px 8px', borderRadius: 99, background: VISIBILITY_META[quickVis].bg, color: VISIBILITY_META[quickVis].color, border: '1px solid rgba(255,255,255,0.12)', cursor: 'pointer' }}>
              <option value="public" style={{ background: '#0a0a18', color: '#fff' }}>🌐 Public</option>
              <option value="followers" style={{ background: '#0a0a18', color: '#fff' }}>👥 Followers</option>
              <option value="private" style={{ background: '#0a0a18', color: '#fff' }}>🔒 Private</option>
            </select>
            <button type="submit" disabled={posting || !quickText.trim()} style={{ padding: '6px 14px', borderRadius: 99, background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: 12, fontWeight: 800, opacity: posting || !quickText.trim() ? 0.45 : 1 }}>{posting ? '…' : 'Post'}</button>
          </div>
        </form>
      ) : latestSoapbox && (
        <div style={{ ...cardStyle, borderColor: 'rgba(99,102,241,0.28)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9' }}>📣 Latest on Soapbox</span>
            <button onClick={onOpenSoapboxTab} style={{ fontSize: 11, color: '#818cf8', fontWeight: 700, cursor: 'pointer' }}>View All →</button>
          </div>
          <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>{latestSoapbox.text}</div>
        </div>
      )}
      <div style={cardStyle}>
        <div style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9', marginBottom: 10 }}>✨ About</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13, color: '#94a3b8' }}>
          {profile?.jobTitle && <div>💼 <strong style={{ color: '#e2e8f0' }}>{profile.jobTitle}</strong></div>}
          {profile?.location && <div>📍 {profile.location}</div>}
          {joinedLabel && <div>📅 {joinedLabel}</div>}
          {profile?.workEmail && isOwn && <div>📧 <span style={{ color: '#a5b4fc' }}>{profile.workEmail}</span></div>}
          {!profile?.jobTitle && !profile?.location && !joinedLabel && <div style={{ color: '#64748b', fontSize: 12 }}>{isOwn ? 'Add bio, location & links in Edit Profile.' : 'LynkApp community member'}</div>}
        </div>
        {profile?.interests?.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
            {profile.interests.map((int) => <span key={int} style={{ padding: '4px 10px', background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.25)', borderRadius: 99, fontSize: 11, color: '#a5b4fc', fontWeight: 600 }}>{int}</span>)}
          </div>
        )}
      </div>

      {isOwn && (
        <div style={cardStyle}>
          <div style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9', marginBottom: 10 }}>⚡ Quick Studio</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[
              { icon: '✍️', label: 'New Post', path: '/post/create' },
              { icon: '🎥', label: 'Go Live', path: '/live/setup' },
              { icon: '📹', label: 'Video Call', path: '/videocalls/new' },
              { icon: '💰', label: 'Wallet', path: '/wallet' },
              ...(isStaff ? [{ icon: '🛡️', label: 'Admin Hub', path: '/admin' }, { icon: '🧑‍🤝‍🧑', label: 'HR Portal', path: '/admin/hr' }] : []),
            ].map((q) => (
              <button key={q.path} onClick={() => navigate(q.path)} data-semantic={q.path === '/live/setup' ? 'live' : q.path === '/admin' ? 'gold' : undefined} style={{ padding: '10px 8px', borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#e2e8f0', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                <WireIcon emoji={q.icon} size={14} /><span>{q.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {community.length > 0 && (
        <div style={cardStyle}>
          <div style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9', marginBottom: 10 }}>👥 People on LynkApp</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {community.map((u) => {
              const nm = u.displayName || u.name || u.email?.split('@')[0] || 'Member';
              return (
                <button key={u.uid} onClick={() => navigate(`/profile/${u.uid}`)} style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', width: '100%', padding: '4px 0', cursor: 'pointer' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 13 }}>
                    {u.photoURL ? <img src={u.photoURL} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : nm[0].toUpperCase()}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nm}</div>
                    <div style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{u.handle || u.username || nm.toLowerCase().replace(/\s+/g, '')}</div>
                  </div>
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
