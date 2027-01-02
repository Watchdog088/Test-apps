// src/pages/soapbox/SoapboxPage.jsx — Classic-Twitter "Soapbox" micro-blogging with 🔗 Lynk reposts & Public/Followers/Private visibility
import React, { useState, useEffect, useMemo } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  collection, addDoc, getDoc, getDocs, onSnapshot, query, where, limit,
  doc, updateDoc, deleteDoc, arrayUnion, arrayRemove, increment, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { useViewportPlatform } from '../../hooks/useScreenSizeMode';
import SoapboxCard, { VISIBILITY_META } from './SoapboxCard';

const MAX_LEN = 280;

export default function SoapboxPage({ publicView = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: focusId } = useParams();
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const followingIds = useAppStore((s) => s.followingIds || []);
  const showToast = useAppStore((s) => s.showToast);
  const platform = useViewportPlatform();

  const [tab, setTab] = useState('public'); // 'public' | 'following' | 'private'
  const [text, setText] = useState(() => String(location.state?.prefill || '').slice(0, MAX_LEN));
  const [visibility, setVisibility] = useState('public'); // 'public' | 'followers' | 'private'
  const [alsoShareFeed, setAlsoShareFeed] = useState(false);
  const [quotedBox, setQuotedBox] = useState(null);
  const [posting, setPosting] = useState(false);
  const [tagFilter, setTagFilter] = useState('');
  const [publicItems, setPublicItems] = useState([]);
  const [followerItems, setFollowerItems] = useState([]);
  const [privateItems, setPrivateItems] = useState([]);
  const [focusedItem, setFocusedItem] = useState(null);
  const [blockedUids, setBlockedUids] = useState(new Set());
  const [loading, setLoading] = useState(true);

  const uid = user?.uid || '';

  // Load blocked users
  useEffect(() => {
    if (!uid || !db) return;
    getDocs(query(collection(db, 'blocks'), where('blockerId', '==', uid), limit(200)))
      .then((s) => setBlockedUids(new Set(s.docs.map((d) => d.data().blockedId || d.data().targetId).filter(Boolean))))
      .catch(() => {});
  }, [uid]);

  // Single shared public Soapbox view (/soapbox/:id)
  useEffect(() => {
    if (!focusId || !db) { setFocusedItem(null); return; }
    getDoc(doc(db, 'soapboxes', focusId))
      .then((s) => setFocusedItem(s.exists() ? { id: s.id, ...s.data() } : null))
      .catch(() => setFocusedItem(null));
  }, [focusId]);

  // Live listeners scoped to visibility rules
  useEffect(() => {
    if (!db) { setLoading(false); return; }
    const unsubs = [];
    unsubs.push(onSnapshot(query(collection(db, 'soapboxes'), where('visibility', '==', 'public'), limit(120)), (snap) => {
      setPublicItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false)));

    if (uid) {
      unsubs.push(onSnapshot(query(collection(db, 'soapboxes'), where('visibility', '==', 'followers'), limit(120)), (snap) => {
        setFollowerItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, () => {}));
      unsubs.push(onSnapshot(query(collection(db, 'soapboxes'), where('authorUid', '==', uid), where('visibility', '==', 'private'), limit(120)), (snap) => {
        setPrivateItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, () => {}));
    }
    return () => unsubs.forEach((u) => { try { u(); } catch {} });
  }, [uid]);

  const authorName = userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Lynk User';
  const authorHandle = (userProfile?.handle || authorName).toLowerCase().replace(/[^a-z0-9_]/g, '');

  const handlePost = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!uid) { navigate('/login'); return; }
    if (!clean || clean.length > MAX_LEN) return;
    setPosting(true);
    try {
      const hashtags = Array.from(new Set((clean.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.toLowerCase())));
      await addDoc(collection(db, 'soapboxes'), {
        text: clean,
        authorUid: uid,
        authorName,
        authorHandle,
        authorPhoto: userProfile?.photoURL || user?.photoURL || '',
        visibility,
        hashtags,
        likes: 0, likedBy: [],
        lynks: 0, lynkedBy: [],
        replyCount: 0,
        quotedBox: quotedBox ? { id: quotedBox.id, authorName: quotedBox.authorName, authorHandle: quotedBox.authorHandle, text: quotedBox.text } : null,
        createdAtIso: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
      if (alsoShareFeed && visibility !== 'private') {
        await addDoc(collection(db, 'posts'), {
          content: clean,
          authorUid: uid, userId: uid,
          authorName, authorAvatar: userProfile?.photoURL || user?.photoURL || '',
          source: 'soapbox', likes: 0, comments: 0, shares: 0,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      setText('');
      setQuotedBox(null);
      showToast?.(visibility === 'private' ? '🔒 Saved to Private Soapbox' : '📣 Posted to Soapbox!', 'success');
      if (visibility === 'private') setTab('private');
    } catch (err) {
      showToast?.(err.message || 'Could not post', 'error');
    } finally { setPosting(false); }
  };

  const handleLike = async (item) => {
    if (!uid) { navigate('/login'); return; }
    const already = Array.isArray(item.likedBy) && item.likedBy.includes(uid);
    try {
      await updateDoc(doc(db, 'soapboxes', item.id), {
        likedBy: already ? arrayRemove(uid) : arrayUnion(uid),
        likes: increment(already ? -1 : 1),
      });
    } catch {}
  };

  const handleLynk = async (item) => {
    if (!uid) { navigate('/login'); return; }
    const already = Array.isArray(item.lynkedBy) && item.lynkedBy.includes(uid);
    try {
      await updateDoc(doc(db, 'soapboxes', item.id), {
        lynkedBy: already ? arrayRemove(uid) : arrayUnion(uid),
        lynks: increment(already ? -1 : 1),
      });
      if (!already && item.visibility !== 'private') {
        await addDoc(collection(db, 'soapboxes'), {
          text: item.text,
          isLynkRepost: true,
          originalBoxId: item.id,
          originalAuthorName: item.authorName,
          originalAuthorHandle: item.authorHandle,
          authorUid: uid, authorName, authorHandle,
          authorPhoto: userProfile?.photoURL || user?.photoURL || '',
          visibility: item.visibility || 'public',
          hashtags: item.hashtags || [],
          likes: 0, likedBy: [], lynks: 0, lynkedBy: [], replyCount: 0,
          createdAtIso: new Date().toISOString(),
          createdAt: serverTimestamp(),
        });
        showToast?.('🔗 Lynked to your Soapbox!', 'success');
      } else if (already) {
        showToast?.('Removed Lynk', 'info');
      }
    } catch {}
  };

  const handleShare = (item) => {
    const shareUrl = `${window.location.origin}/soapbox/public/${item.id}`;
    navigator.clipboard?.writeText(shareUrl);
    showToast?.(item.visibility === 'public' ? '🔗 Public Soapbox link copied!' : '🔗 Soapbox link copied (viewers must have access)', 'success');
  };

  const handleChangeVisibility = async (item, nextVis) => {
    try {
      await updateDoc(doc(db, 'soapboxes', item.id), { visibility: nextVis });
      showToast?.(`Visibility updated to ${VISIBILITY_META[nextVis]?.label || nextVis}`, 'success');
    } catch (err) { showToast?.(err.message, 'error'); }
  };

  const handleDelete = async (item) => {
    try {
      await deleteDoc(doc(db, 'soapboxes', item.id));
      showToast?.('Deleted from Soapbox', 'info');
    } catch (err) { showToast?.(err.message, 'error'); }
  };

  const timeline = useMemo(() => {
    const followSet = new Set([...(followingIds || []), uid]);
    let list = [];
    if (tab === 'public') list = publicItems;
    else if (tab === 'following') list = [...publicItems, ...followerItems].filter((x) => followSet.has(x.authorUid));
    else list = privateItems;

    const seen = new Set();
    return list
      .filter((x) => {
        if (!x?.id || seen.has(x.id)) return false;
        seen.add(x.id);
        if (blockedUids.has(x.authorUid)) return false;
        if (tagFilter && !String(x.text || '').toLowerCase().includes(tagFilter)) return false;
        return true;
      })
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || new Date(a.createdAtIso || 0).getTime();
        const tb = b.createdAt?.toMillis?.() || new Date(b.createdAtIso || 0).getTime();
        return tb - ta;
      });
  }, [tab, publicItems, followerItems, privateItems, followingIds, uid, blockedUids, tagFilter]);

  const trendingTags = useMemo(() => {
    const counts = {};
    publicItems.forEach((x) => (x.hashtags || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [publicItems]);

  const remaining = MAX_LEN - text.length;
  return (
    <div style={{ minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', paddingBottom: 88 }}>
      {publicView && !uid && (
        <div style={{ background: 'linear-gradient(135deg,#6366f1,#ec4899)', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontWeight: 800, fontSize: 13 }}>📣 LynkApp Soapbox — Open Public Square</span>
          <button onClick={() => navigate('/login')} style={{ background: '#0a0a18', color: '#fff', padding: '6px 14px', borderRadius: 99, fontWeight: 700, fontSize: 12 }}>Join LynkApp to Reply &amp; Lynk →</button>
        </div>
      )}
      <div style={{ maxWidth: 1340, margin: '0 auto', display: 'flex', gap: 28, padding: platform.isMobile ? '0' : '16px 28px 0' }}>
        <div style={{ flex: 1, minWidth: 0, maxWidth: 900, borderLeft: platform.isMobile ? 'none' : '1px solid rgba(255,255,255,0.07)', borderRight: platform.isMobile ? 'none' : '1px solid rgba(255,255,255,0.07)', minHeight: 'calc(100dvh - 80px)' }}>
          <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,10,24,0.94)', backdropFilter: 'blur(18px)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ padding: '12px 16px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 19, fontWeight: 900 }}>📣 Soapbox</h1>
                <div style={{ fontSize: 11, color: '#64748b' }}>Chronological · 280 chars · 🔗 Lynk what matters</div>
              </div>
              {tagFilter && <button onClick={() => setTagFilter('')} style={{ fontSize: 12, padding: '5px 10px', borderRadius: 99, background: 'rgba(99,102,241,0.2)', color: '#a5b4fc', fontWeight: 700 }}>{tagFilter} ✕</button>}
            </div>
            <div style={{ display: 'flex' }}>
              {[
                { id: 'public', label: '🌐 Open Square' },
                ...(uid ? [{ id: 'following', label: '👥 Following' }, { id: 'private', label: '🔒 My Private' }] : []),
              ].map((t) => (
                <button key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, padding: '10px 8px', fontSize: 13, fontWeight: 700, color: tab === t.id ? '#fff' : '#64748b', borderBottom: tab === t.id ? '2.5px solid #6366f1' : '2.5px solid transparent' }}>{t.label}</button>
              ))}
            </div>
          </div>
          {focusedItem && (
            <div style={{ background: 'rgba(99,102,241,0.07)', borderBottom: '2px solid rgba(99,102,241,0.35)' }}>
              <div style={{ padding: '8px 16px 0', fontSize: 11, fontWeight: 800, color: '#a5b4fc' }}>📌 SHARED SOAPBOX POST</div>
              <SoapboxCard item={focusedItem} currentUser={user} onLike={handleLike} onLynk={handleLynk} onQuoteLynk={setQuotedBox} onShare={handleShare} onDelete={handleDelete} onChangeVisibility={handleChangeVisibility} onTagClick={setTagFilter} onAuthorClick={(id) => navigate(`/profile/${id}`)} />
            </div>
          )}
          {uid && (
            <form onSubmit={handlePost} style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.09)' }}>
              <textarea rows={3} maxLength={MAX_LEN + 20} value={text} onChange={(e) => setText(e.target.value)}
                placeholder="What's on your mind? Use #topics or @mentions…"
                style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: '#f1f5f9', fontSize: 16, lineHeight: 1.45, resize: 'none' }} />
              {quotedBox && (
                <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                  <span>✍️ Quote Lynking <strong>@{quotedBox.authorHandle}</strong>: &ldquo;{quotedBox.text.slice(0, 60)}…&rdquo;</span>
                  <button type="button" onClick={() => setQuotedBox(null)} style={{ color: '#94a3b8' }}><WireIcon name="x" size={15} /></button>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <select value={visibility} onChange={(e) => setVisibility(e.target.value)} style={{ fontSize: 12, fontWeight: 700, padding: '6px 10px', borderRadius: 99, background: VISIBILITY_META[visibility].bg, color: VISIBILITY_META[visibility].color, border: '1px solid rgba(255,255,255,0.12)', cursor: 'pointer' }}>
                    <option value="public" style={{ background: '#0a0a18', color: '#fff' }}>🌐 Open to Public</option>
                    <option value="followers" style={{ background: '#0a0a18', color: '#fff' }}>👥 Followers Only</option>
                    <option value="private" style={{ background: '#0a0a18', color: '#fff' }}>🔒 Private (Only Me)</option>
                  </select>
                  {visibility !== 'private' && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#94a3b8', cursor: 'pointer' }}>
                      <input type="checkbox" checked={alsoShareFeed} onChange={(e) => setAlsoShareFeed(e.target.checked)} /> Also share to Feed
                    </label>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: remaining < 0 ? '#ef4444' : remaining < 40 ? '#fbbf24' : '#64748b' }}>{remaining}</span>
                  <button type="submit" disabled={posting || !text.trim() || remaining < 0} style={{ padding: '8px 18px', borderRadius: 99, background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 800, fontSize: 13, opacity: posting || !text.trim() || remaining < 0 ? 0.45 : 1 }}>
                    {posting ? 'Posting…' : '📣 Post'}
                  </button>
                </div>
              </div>
            </form>
          )}
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#64748b', fontSize: 13 }}>Loading Soapbox…</div>
          ) : timeline.length === 0 ? (
            <div style={{ padding: '56px 24px', textAlign: 'center', color: '#64748b' }}>
              <div style={{ fontSize: 42, marginBottom: 10 }}>📣</div>
              <div style={{ fontWeight: 800, color: '#e2e8f0', fontSize: 16, marginBottom: 6 }}>{tab === 'private' ? 'Your Private Soapbox is empty' : 'Step up to the Soapbox'}</div>
              <div style={{ fontSize: 13 }}>Share a 280-character thought {tab === 'private' ? 'privately' : 'with the square'}.</div>
            </div>
          ) : (
            timeline.map((item) => (
              <SoapboxCard key={item.id} item={item} currentUser={user} onLike={handleLike} onLynk={handleLynk} onQuoteLynk={setQuotedBox} onShare={handleShare} onDelete={handleDelete} onChangeVisibility={handleChangeVisibility} onTagClick={setTagFilter} onAuthorClick={(id) => navigate(`/profile/${id}`)} />
            ))
          )}
        </div>
        {platform.isDesktop && (
          <aside style={{ width: 340, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 16 }}>
              <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 10 }}>🔥 Trending on Soapbox</div>
              {trendingTags.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>Use #hashtags in your Soapbox posts to start trending topics.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {trendingTags.map(([tag, cnt]) => (
                    <button key={tag} onClick={() => setTagFilter(tag)} style={{ textAlign: 'left', padding: '6px 8px', borderRadius: 8, background: tagFilter === tag ? 'rgba(99,102,241,0.2)' : 'transparent' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#818cf8' }}>{tag}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{cnt} Soapbox {cnt === 1 ? 'post' : 'posts'}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 16, fontSize: 12, color: '#94a3b8', lineHeight: 1.55 }}>
              <div style={{ fontWeight: 800, fontSize: 13, color: '#e2e8f0', marginBottom: 6 }}>🔒 Privacy Modes</div>
              <div><strong style={{ color: '#34d399' }}>🌐 Open Public:</strong> Shareable link anyone can view</div>
              <div><strong style={{ color: '#818cf8' }}>👥 Followers:</strong> Signed-in LynkApp community</div>
              <div><strong style={{ color: '#fbbf24' }}>🔒 Private:</strong> Visible only to you</div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
