// src/pages/profile/ProfilePage.jsx
// SECTION-8 SPRINT-2 — May 2026
// NEW-P08: Real QR code via api.qrserver.com (free, no API key)
// NEW-P09: Pinned posts sorted to TOP of grid (reorder implemented)
// NEW-P10: Profile theme — premium background color applied to page
// NEW-P11: Private accounts — "Request to Follow" flow with followRequests collection
// NEW-P12: Private account lock icon shown on header

import React, { useState, useEffect, useRef, useCallback } from 'react';
import WireIcon from '@components/common/WireIcon';
import VerifiedBadge from '@components/common/VerifiedBadge';
import { useParams, useNavigate } from 'react-router-dom';
import {
  doc, getDoc, collection, query, where, orderBy, getDocs,
  setDoc, deleteDoc, updateDoc, arrayUnion, arrayRemove, increment, serverTimestamp
} from 'firebase/firestore';
import { db } from '@fb/config';
import { useAuth } from '@hooks/useAuth';
import { ProfileSkeleton, TabSkeleton } from '@components/common/SkeletonLoader';
import { useViewportPlatform } from '../../hooks/useScreenSizeMode';
import ProfileSoapboxTab from './ProfileSoapboxTab';
import ProfileDesktopSidebar from './ProfileDesktopSidebar';

// ─── helpers ────────────────────────────────────────────────────────────────
function formatCount(n) {
  if (!n && n !== 0) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

// ─── demo fallback grid ───────────────────────────────────────────────────
const DEMO_GRID = [];

const TABS = ['Posts', '📣 Soapbox', 'Reels', 'Clips', 'Tagged', 'Liked'];

// ─── Photo Viewer Overlay ────────────────────────────────────────────────────
function PhotoViewer({ src, onClose }) {
  const [scale, setScale] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const startRef = useRef(null);

  function handleWheel(e) {
    e.preventDefault();
    setScale(s => Math.min(4, Math.max(1, s - e.deltaY * 0.002)));
  }
  function handleMouseDown(e) { setDragging(true); startRef.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }; }
  function handleMouseMove(e) { if (!dragging) return; setPos({ x: e.clientX - startRef.current.x, y: e.clientY - startRef.current.y }); }
  function handleMouseUp() { setDragging(false); }
  function resetZoom() { setScale(1); setPos({ x: 0, y: 0 }); }

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', top: 16, right: 16, display: 'flex', gap: 10 }}>
        <button onClick={resetZoom} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 700 }}><WireIcon name="search" size={15} /> Reset</button>
        <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#fff', cursor: 'pointer', fontSize: 18 }}><WireIcon name="x" size={15} /></button>
      </div>
      <div style={{ position: 'absolute', bottom: 20, left: '50%', transform: 'translateX(-50%)', color: '#94a3b8', fontSize: 13 }}>Scroll to zoom · Drag to pan</div>
      <div onWheel={handleWheel} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
        style={{ cursor: dragging ? 'grabbing' : 'grab', userSelect: 'none' }}>
        <img src={src} alt="Profile" draggable={false}
          style={{ maxWidth: '90vw', maxHeight: '90vh', borderRadius: 16, objectFit: 'contain',
            transform: `scale(${scale}) translate(${pos.x / scale}px, ${pos.y / scale}px)`,
            transition: dragging ? 'none' : 'transform 0.1s' }} />
      </div>
    </div>
  );
}

// ─── QR Code Bottom Sheet — NEW-P08: Real QR via api.qrserver.com ────────────
function QRSheet({ handle, uid, onClose, navigate }) {
  const profileUrl = `${window.location.origin}/profile/${uid}`;
  // NEW-P08: Free QR API — no API key required
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(profileUrl)}&bgcolor=ffffff&color=1e293b&margin=10`;
  const [copied, setCopied] = useState(false);

  function copyLink() {
    navigator.clipboard?.writeText(profileUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function shareViaMessage() {
    navigate('/messages/new', { state: { prefillText: `Check out my profile: ${profileUrl}` } });
    onClose();
  }

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()}
      style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div style={{ background: '#1e293b', borderRadius: '24px 24px 0 0', padding: 28, width: '100%', maxWidth: 480, textAlign: 'center' }}>
        <div style={{ width: 48, height: 4, background: 'rgba(255,255,255,0.2)', borderRadius: 2, margin: '0 auto 20px' }} />
        <h3 style={{ color: '#f1f5f9', margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}>📱 Share Profile</h3>
        <p style={{ color: '#64748b', margin: '0 0 20px', fontSize: 13 }}>@{handle} · Scan to visit profile</p>

        {/* NEW-P08: Real QR code image from free API */}
        <div style={{ background: '#fff', borderRadius: 16, padding: 8, display: 'inline-block', marginBottom: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.3)' }}>
          <img
            src={qrImageUrl}
            alt="QR Code"
            width={160}
            height={160}
            style={{ display: 'block', borderRadius: 8 }}
            onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
          />
          <div style={{ display: 'none', width: 160, height: 160, background: '#f8fafc', borderRadius: 8, alignItems: 'center', justifyContent: 'center', fontSize: 13, color: '#64748b' }}>
            QR unavailable offline
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: '10px 14px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#64748b', fontSize: 12, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profileUrl}</span>
          <button onClick={copyLink} style={{ background: copied ? 'linear-gradient(135deg,#10b981,#059669)' : 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', borderRadius: 8, padding: '6px 14px', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', flexShrink: 0, transition: 'background 0.3s' }}>
            {copied ? '✓ Copied!' : 'Copy'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={shareViaMessage} style={{ flex: 1, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, padding: '10px 8px', color: '#f1f5f9', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
            <WireIcon name="chat" size={15} /> Share via Message
          </button>
          <a href={`mailto:?subject=Check out my profile&body=Visit: ${profileUrl}`}
            style={{ flex: 1, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, padding: '10px 8px', color: '#f1f5f9', fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'center', textDecoration: 'none', display: 'block' }}>
            📧 Share via Email
          </a>
        </div>

        <button onClick={onClose} style={{ marginTop: 16, width: '100%', background: 'rgba(255,255,255,0.06)', border: 'none', borderRadius: 12, padding: 12, color: '#94a3b8', fontSize: 14, cursor: 'pointer' }}>Close</button>
      </div>
    </div>
  );
}

// ─── Three-dot Menu ──────────────────────────────────────────────────────────
function ThreeDotMenu({ targetUid, targetName, onBlock, onReport }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button onClick={() => setOpen(o => !o)} style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>⋯</button>
      {open && (
        <div style={{ position: 'absolute', right: 0, top: 50, background: '#1e293b', borderRadius: 14, border: '1px solid rgba(255,255,255,0.1)', padding: '6px 0', zIndex: 100, minWidth: 180, boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
          {[
            { icon: '🚫', label: `Block ${targetName}`, action: () => { onBlock(); setOpen(false); }, color: '#ef4444' },
            { icon: '🚩', label: 'Report Profile', action: () => { onReport(); setOpen(false); }, color: '#f59e0b' },
            { icon: '🔗', label: 'Copy Profile Link', action: () => { navigator.clipboard?.writeText(`${window.location.origin}/profile/${targetUid}`); setOpen(false); }, color: '#94a3b8' },
          ].map(item => (
            <button key={item.label} onClick={item.action} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'none', border: 'none', padding: '12px 16px', color: item.color || '#f1f5f9', fontSize: 14, cursor: 'pointer', textAlign: 'left' }}>
              <span>{item.icon}</span><span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main ProfilePage ────────────────────────────────────────────────────────
export default function ProfilePage() {
  const { uid: paramUid } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isOwn = !paramUid || paramUid === user?.uid;
  const targetUid = paramUid || user?.uid;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Posts');
  const [tabLoading, setTabLoading] = useState(false);

  const [posts, setPosts] = useState([]);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [clips, setClips] = useState([]);
  const [clipsLoaded, setClipsLoaded] = useState(false);

  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [mutualCount, setMutualCount] = useState(0);

  // NEW-P11: Follow request state for private accounts
  const [followRequestSent, setFollowRequestSent] = useState(false);
  const [followRequestLoading, setFollowRequestLoading] = useState(false);

  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [qrSheetOpen, setQrSheetOpen] = useState(false);
  const [soapboxCount, setSoapboxCount] = useState(0);
  const platform = useViewportPlatform();

  // ── Load profile ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!targetUid) { setLoading(false); return; }
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', targetUid));
        if (snap.exists()) setProfile(snap.data());
        else setProfile(null);
      } catch { setProfile(null); }
      setLoading(false);
    })();
  }, [targetUid]);

  // ── Check follow status + follow request status ────────────────────────────
  useEffect(() => {
    if (!user?.uid || !targetUid || isOwn) return;
    (async () => {
      try {
        const [followDoc, requestDoc] = await Promise.all([
          getDoc(doc(db, 'follows', `${user.uid}_${targetUid}`)),
          getDoc(doc(db, 'followRequests', `${user.uid}_${targetUid}`)),
        ]);
        setIsFollowing(followDoc.exists());
        setFollowRequestSent(requestDoc.exists());
      } catch {}
    })();
  }, [user, targetUid, isOwn]);

  // ── Compute mutual friends ────────────────────────────────────────────────
  useEffect(() => {
    if (!user?.uid || !targetUid || isOwn) return;
    (async () => {
      try {
        const [mySnap, theirSnap] = await Promise.all([
          getDocs(query(collection(db, 'follows'), where('followerId', '==', user.uid))),
          getDocs(query(collection(db, 'follows'), where('followerId', '==', targetUid))),
        ]);
        const mySet = new Set(mySnap.docs.map(d => d.data().followeeId));
        setMutualCount(theirSnap.docs.filter(d => mySet.has(d.data().followeeId)).length);
      } catch {}
    })();
  }, [user, targetUid, isOwn]);

  // ── Load posts — NEW-P09: pinned posts sorted to front ────────────────────
  useEffect(() => {
    if (activeTab !== 'Posts' || postsLoaded || !targetUid) return;
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'posts'), where('userId', '==', targetUid), orderBy('createdAt', 'desc'))
        );
        const loaded = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (loaded.length > 0) {
          // NEW-P09: Sort pinned posts to front of grid
          const profileSnap = await getDoc(doc(db, 'users', targetUid));
          const pinned = profileSnap.data()?.pinnedPosts || [];
          const pinnedItems = loaded.filter(p => pinned.includes(p.id));
          const rest = loaded.filter(p => !pinned.includes(p.id));
          setPosts([...pinnedItems, ...rest]);
        } else {
          setPosts([]);
        }
      } catch { setPosts([]); }
      setPostsLoaded(true);
    })();
  }, [activeTab, postsLoaded, targetUid]);

  // ── Load initial Soapbox count for 4-column stats bar ─────────────────────
  useEffect(() => {
    if (!db || !targetUid) return;
    const q = isOwn
      ? query(collection(db, 'soapboxes'), where('authorUid', '==', targetUid))
      : query(collection(db, 'soapboxes'), where('authorUid', '==', targetUid), where('visibility', '==', 'public'));
    getDocs(q).then((s) => setSoapboxCount(s.size)).catch(() => {});
  }, [targetUid, isOwn]);

  // ── Load clips ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'Clips' || clipsLoaded || !targetUid) return;
    (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'clips'), where('userId', '==', targetUid), orderBy('createdAt', 'desc')));
        setClips(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch { setClips([]); }
      setClipsLoaded(true);
    })();
  }, [activeTab, clipsLoaded, targetUid]);

  function handleTabChange(tab) {
    if (tab === activeTab) return;
    setTabLoading(true);
    setActiveTab(tab);
    setTimeout(() => setTabLoading(false), 300);
  }

  // ── Follow / Unfollow ─────────────────────────────────────────────────────
  async function handleFollow() {
    if (!user?.uid || followLoading) return;

    // NEW-P11: If account is private and not following, send request
    if (profile?.isPrivate && !isFollowing) {
      await handleFollowRequest();
      return;
    }

    setFollowLoading(true);
    const followId = `${user.uid}_${targetUid}`;
    try {
      if (isFollowing) {
        await deleteDoc(doc(db, 'follows', followId));
        await Promise.all([
          updateDoc(doc(db, 'users', user.uid), { followingCount: increment(-1) }),
          updateDoc(doc(db, 'users', targetUid), { followersCount: increment(-1) }),
        ]);
        setIsFollowing(false);
        setProfile(p => p ? { ...p, followersCount: Math.max(0, (p.followersCount || 1) - 1) } : p);
      } else {
        await setDoc(doc(db, 'follows', followId), { followerId: user.uid, followeeId: targetUid, createdAt: serverTimestamp() });
        await Promise.all([
          updateDoc(doc(db, 'users', user.uid), { followingCount: increment(1) }),
          updateDoc(doc(db, 'users', targetUid), { followersCount: increment(1) }),
        ]);
        setIsFollowing(true);
        setProfile(p => p ? { ...p, followersCount: (p.followersCount || 0) + 1 } : p);
      }
    } catch (err) {
      console.error('[Follow]', err);
    }
    setFollowLoading(false);
  }

  // NEW-P11: Send / cancel follow request for private accounts
  async function handleFollowRequest() {
    if (!user?.uid || followRequestLoading) return;
    setFollowRequestLoading(true);
    const reqId = `${user.uid}_${targetUid}`;
    try {
      if (followRequestSent) {
        await deleteDoc(doc(db, 'followRequests', reqId));
        setFollowRequestSent(false);
      } else {
        await setDoc(doc(db, 'followRequests', reqId), {
          requestorId: user.uid,
          requestorName: user.displayName || 'User',
          requestorPhoto: user.photoURL || '',
          targetId: targetUid,
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        setFollowRequestSent(true);
      }
    } catch (err) {
      console.error('[FollowRequest]', err);
    }
    setFollowRequestLoading(false);
  }

  // ── Block user ────────────────────────────────────────────────────────────
  async function handleBlock() {
    if (!user?.uid) return;
    const confirmed = window.confirm(`Block ${displayName}? They won't be able to see your profile.`);
    if (!confirmed) return;
    try {
      await setDoc(doc(db, 'blocks', `${user.uid}_${targetUid}`), {
        blockerId: user.uid, blockedId: targetUid, createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid), { blockedUsers: arrayUnion(targetUid) });
      navigate(-1);
    } catch (err) { console.error('[Block]', err); }
  }

  // ── Report user ───────────────────────────────────────────────────────────
  async function handleReport() {
    if (!user?.uid) return;
    const reason = window.prompt('Reason for report:');
    if (!reason) return;
    try {
      await setDoc(doc(db, 'reports', `${user.uid}_${targetUid}_${Date.now()}`), {
        reporterId: user.uid, reportedId: targetUid, reason, type: 'profile', createdAt: serverTimestamp(), status: 'pending',
      });
      alert('Your report has been submitted for review.');
    } catch (err) { console.error('[Report]', err); }
  }

  // ── Derived values ────────────────────────────────────────────────────────
  const displayName = profile?.displayName || user?.displayName || 'User';
  const handle = profile?.username || displayName.toLowerCase().replace(/\s+/g, '');
  const bio = profile?.bio || (isOwn ? 'Tap Edit Profile to add a bio' : 'No bio yet');
  const postsCount = formatCount(profile?.postsCount || posts.length || 0);
  const followersCount = formatCount(profile?.followersCount || 0);
  const followingCount = formatCount(profile?.followingCount || 0);
  const photoURL = profile?.photoURL || user?.photoURL || null;
  const isPremium = profile?.isPremium || false;
  const isCreator = profile?.isCreator || false;
  const isVerified = profile?.isVerified || false;
  const isPrivate = profile?.isPrivate || false;

  // NEW-P10: Profile theme — premium custom background
  const pageBackground = (isPremium && profile?.theme) ? profile.theme : '#0a0a18';

  // Private account guard — if private, not own, and not following, hide content
  const isContentHidden = isPrivate && !isOwn && !isFollowing;

  const joinedLabel = (() => {
    const raw = profile?.createdAt;
    if (!raw) return '';
    try {
      const d = raw?.toDate ? raw.toDate() : new Date(raw);
      return isNaN(d.getTime()) ? '' : `Joined ${d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`;
    } catch { return ''; }
  })();

  if (loading) return <div style={{ background: '#0a0a18', minHeight: '100vh' }}><ProfileSkeleton /></div>;

  return (
    <div style={{ background: pageBackground, minHeight: '100vh', paddingBottom: 88, transition: 'background 0.3s' }}>
      {photoViewerOpen && photoURL && <PhotoViewer src={photoURL} onClose={() => setPhotoViewerOpen(false)} />}
      {qrSheetOpen && <QRSheet handle={handle} uid={targetUid} onClose={() => setQrSheetOpen(false)} navigate={navigate} />}

      <div style={{
        maxWidth: platform.isDesktop ? 1440 : 860,
        margin: '0 auto',
        display: platform.isDesktop ? 'flex' : 'block',
        gap: 26,
        padding: platform.isDesktop ? '16px 28px 0' : 0,
        alignItems: 'flex-start',
      }}>
      <div style={{
        flex: 1, minWidth: 0, minHeight: '100vh',
        border: platform.isDesktop ? '1px solid rgba(255,255,255,0.07)' : 'none',
        borderRadius: platform.isDesktop ? 20 : 0,
        overflow: 'hidden',
        background: 'rgba(10,10,24,0.45)',
      }}>
        {/* Cover Banner — zIndex: 1 so Avatar (zIndex: 6) sits cleanly on top with ZERO clipping */}
        <div style={{ height: platform.isMobile ? 168 : 240, background: 'linear-gradient(135deg,#1e1b4b 0%,#312e81 48%,#4c1d95 100%)', position: 'relative', zIndex: 1, overflow: 'hidden' }}>
          {profile?.coverUrl
            ? <img src={profile.coverUrl} alt="cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 20% 20%, rgba(99,102,241,0.45), transparent 55%), radial-gradient(circle at 82% 75%, rgba(236,72,153,0.38), transparent 50%)' }} />}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,10,24,0.08) 0%, rgba(10,10,24,0.65) 100%)' }} />
          <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', gap: 8, zIndex: 3 }}>
            <button onClick={() => setQrSheetOpen(true)} style={{ background: 'rgba(10,10,24,0.58)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 99, padding: '7px 14px', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="share" size={15} /> Share</button>
            {isOwn && <button onClick={() => navigate('/settings')} style={{ background: 'rgba(10,10,24,0.58)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 99, padding: '7px 12px', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="settings" size={15} /></button>}
          </div>
        </div>

      {/* Avatar + Desktop Actions (zIndex: 5 fixes cut-off L / avatar over LynkApp CEO!) */}
      <div style={{ padding: platform.isMobile ? '0 16px' : '0 26px', position: 'relative', zIndex: 5 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14, marginTop: platform.isMobile ? -48 : -62, marginBottom: 16, flexWrap: 'wrap' }}>
          <div onClick={() => isOwn ? (photoURL ? setPhotoViewerOpen(true) : navigate('/profile/edit')) : navigate(`/stories?uid=${targetUid}`)}
            style={{
              width: platform.isMobile ? 96 : 124, height: platform.isMobile ? 96 : 124, borderRadius: '50%',
              border: `4px solid ${pageBackground}`, overflow: 'hidden', background: 'linear-gradient(135deg,#6366f1,#ec4899)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: platform.isMobile ? 38 : 48, fontWeight: 900, color: '#fff', lineHeight: 1,
              flexShrink: 0, cursor: 'pointer', position: 'relative', zIndex: 6,
              boxShadow: !isOwn ? '0 0 0 3px rgba(99,102,241,0.55), 0 10px 28px rgba(0,0,0,0.55)' : '0 10px 28px rgba(0,0,0,0.55)',
            }}>
            {photoURL ? <img src={photoURL} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span>{displayName[0]?.toUpperCase()}</span>}
          </div>
          {!platform.isMobile && (
            <div style={{ display: 'flex', gap: 8, paddingBottom: 6, flexWrap: 'wrap' }}>
              {isOwn ? (
                <>
                  <button onClick={() => navigate('/profile/edit')} style={{ padding: '9px 18px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 99, color: '#f1f5f9', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="edit" size={15} /> Edit Profile</button>
                  <button onClick={() => navigate('/soapbox')} style={{ padding: '9px 18px', background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', borderRadius: 99, color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}><WireIcon name="megaphone" size={15} /> New Soapbox</button>
                  <button onClick={() => navigate('/profile/insights')} style={{ padding: '9px 15px', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 99, color: '#cbd5e1', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="chart" size={15} /> Insights</button>
                </>
              ) : (
                <>
                  <button onClick={handleFollow} disabled={followLoading || followRequestLoading} style={{ padding: '9px 22px', background: isFollowing ? 'rgba(255,255,255,0.08)' : (isPrivate && followRequestSent) ? 'rgba(245,158,11,0.15)' : 'linear-gradient(135deg,#6366f1,#ec4899)', border: (isFollowing || (isPrivate && followRequestSent)) ? '1px solid rgba(255,255,255,0.15)' : 'none', borderRadius: 99, color: isFollowing ? '#cbd5e1' : (isPrivate && followRequestSent) ? '#f59e0b' : '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
                    {followLoading || followRequestLoading ? '…' : isFollowing ? '✓ Following' : isPrivate && followRequestSent ? '⏳ Requested' : isPrivate ? '🔒 Request' : '➕ Follow'}
                  </button>
                  <button onClick={() => navigate('/messages', { state: { matchId: paramUid, matchName: displayName } })} style={{ padding: '9px 16px', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 99, color: '#f1f5f9', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="chat" size={15} /> Message</button>
                  <button onClick={() => navigate(`/videocalls/new?with=${targetUid}`)} style={{ padding: '9px 14px', background: 'rgba(99,102,241,0.16)', border: '1px solid rgba(99,102,241,0.35)', borderRadius: 99, color: '#c7d2fe', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="video" size={15} /> Call</button>
                  <ThreeDotMenu targetUid={targetUid} targetName={displayName} onBlock={handleBlock} onReport={handleReport} />
                </>
              )}
            </div>
          )}
        </div>

          {/* Name + badges */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <h1 style={{ margin: 0, fontWeight: 900, fontSize: platform.isMobile ? 21 : 24, color: '#f8fafc', letterSpacing: '-0.3px' }}>{displayName}</h1>
            {isVerified && <VerifiedBadge variant="user" size="md" />}
            {isPrivate && <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.08)', borderRadius: 99, padding: '2px 8px', color: '#94a3b8', fontWeight: 700 }}>🔒 Private</span>}
            {isPremium && <span style={{ background: 'linear-gradient(135deg,#f59e0b,#ef4444)', color: '#fff', borderRadius: 99, padding: '2px 9px', fontSize: 10, fontWeight: 800 }}>⭐ PREMIUM</span>}
            {isCreator && <span style={{ background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', borderRadius: 99, padding: '2px 9px', fontSize: 10, fontWeight: 800 }}>CREATOR</span>}
            {profile?.isHeadOfHR && <span style={{ background: 'rgba(168,85,247,0.2)', color: '#d8b4fe', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 99, padding: '2px 9px', fontSize: 10, fontWeight: 800 }}>👑 HEAD OF HR</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 13, color: '#94a3b8', marginBottom: 8 }}>
            <span style={{ color: '#818cf8', fontWeight: 700 }}>@{handle}</span>
            {profile?.location && <span>📍 {profile.location}</span>}
            {joinedLabel && <span>📅 {joinedLabel}</span>}
            {profile?.jobTitle && <span>💼 {profile.jobTitle}</span>}
          </div>
          <div style={{ fontSize: 14, color: '#cbd5e1', lineHeight: 1.6, marginBottom: 14, maxWidth: 620 }}>{bio}</div>

          {/* 4-Column Modern Glass Stats Card */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '12px 8px', marginBottom: 14 }}>
            {[
              { label: 'Posts', value: isContentHidden ? '—' : postsCount, onClick: () => handleTabChange('Posts') },
              { label: 'Soapbox', value: isContentHidden ? '—' : formatCount(soapboxCount), onClick: () => handleTabChange('📣 Soapbox'), highlight: true },
              { label: 'Followers', value: followersCount, onClick: () => navigate(`/profile/${targetUid}/followers`) },
              { label: 'Following', value: followingCount, onClick: () => navigate(`/profile/${targetUid}/following`) },
            ].map((s) => (
              <button key={s.label} onClick={s.onClick} style={{ textAlign: 'center', cursor: 'pointer', padding: '4px 2px', borderRadius: 10, background: 'transparent', border: 'none' }}>
                <div style={{ fontSize: platform.isMobile ? 17 : 20, fontWeight: 900, color: s.highlight ? '#a5b4fc' : '#f8fafc' }}>{s.value}</div>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, marginTop: 2 }}>{s.label}</div>
              </button>
            ))}
          </div>

        {/* Mutual friends */}
        {!isOwn && mutualCount > 0 && (
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
            👥 <strong style={{ color: '#94a3b8' }}>{mutualCount}</strong> mutual {mutualCount === 1 ? 'friend' : 'friends'}
          </div>
        )}

        {/* Social links */}
        {profile?.socialLinks && Object.values(profile.socialLinks).some(Boolean) && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            {profile.socialLinks.twitter && <a href={`https://twitter.com/${profile.socialLinks.twitter}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#1d9bf0', textDecoration: 'none' }}>🐦 Twitter</a>}
            {profile.socialLinks.instagram && <a href={`https://instagram.com/${profile.socialLinks.instagram}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#e1306c', textDecoration: 'none' }}>📷 Instagram</a>}
            {profile.socialLinks.website && <a href={profile.socialLinks.website} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#10b981', textDecoration: 'none' }}>🌐 Website</a>}
          </div>
        )}

        {/* Interests */}
        {profile?.interests?.length > 0 && !isContentHidden && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
            {profile.interests.map(int => (
              <span key={int} style={{ padding: '4px 10px', background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.25)', borderRadius: 20, fontSize: 11, color: '#818cf8' }}>{int}</span>
            ))}
          </div>
        )}

        {/* Mobile Action buttons (desktop buttons are cleanly docked beside avatar above) */}
        {platform.isMobile && (isOwn ? (
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button onClick={() => navigate('/profile/edit')} style={{ flex: 1, padding: '10px', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, color: '#f1f5f9', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="edit" size={15} /> Edit</button>
            <button onClick={() => navigate('/soapbox')} style={{ flex: 1, padding: '10px', background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', borderRadius: 12, color: '#fff', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}><WireIcon name="megaphone" size={15} /> Soapbox</button>
            <button onClick={() => navigate('/profile/insights')} style={{ padding: '10px 12px', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, color: '#f1f5f9', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="chart" size={15} /></button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button onClick={handleFollow} disabled={followLoading || followRequestLoading}
              style={{ flex: 1, padding: '10px',
                background: isFollowing ? 'rgba(255,255,255,0.07)' : (isPrivate && followRequestSent) ? 'rgba(245,158,11,0.15)' : 'linear-gradient(135deg,#6366f1,#ec4899)',
                border: (isFollowing || (isPrivate && followRequestSent)) ? '1px solid rgba(255,255,255,0.15)' : 'none',
                borderRadius: 12, color: isFollowing ? '#94a3b8' : (isPrivate && followRequestSent) ? '#f59e0b' : 'white',
                fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: (followLoading || followRequestLoading) ? 0.6 : 1 }}>
              {followLoading || followRequestLoading ? '...'
                : isFollowing ? '✓ Following'
                : isPrivate && followRequestSent ? '⏳ Requested'
                : isPrivate ? '🔒 Request'
                : '➕ Follow'}
            </button>
            <button onClick={() => navigate('/messages', { state: { matchId: paramUid, matchName: displayName } })}
              style={{ flex: 1, padding: '10px', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, color: '#f1f5f9', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              <WireIcon name="chat" size={15} /> Message
            </button>
            <button onClick={() => navigate(`/videocalls/new?with=${targetUid}`)} style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(99,102,241,0.18)', border: '1px solid rgba(99,102,241,0.35)', color: '#c7d2fe', fontSize: 16, cursor: 'pointer' }}><WireIcon name="video" size={15} /></button>
            <ThreeDotMenu targetUid={targetUid} targetName={displayName} onBlock={handleBlock} onReport={handleReport} />
          </div>
        ))}
      </div>

      {/* Private account content gate */}
      {isContentHidden ? (
        <div style={{ textAlign: 'center', padding: '48px 32px' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>🔒</div>
          <div style={{ fontWeight: 800, fontSize: 18, color: '#f1f5f9', marginBottom: 8 }}>This Account is Private</div>
          <div style={{ fontSize: 14, color: '#64748b', marginBottom: 24 }}>
            {followRequestSent ? 'Your follow request is pending approval.' : 'Follow this account to see their photos and videos.'}
          </div>
          {!followRequestSent && (
            <button onClick={handleFollow} style={{ background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', borderRadius: 14, padding: '12px 28px', color: '#fff', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
              <WireIcon name="lock" size={15} /> Request to Follow
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Tabs — evenly spaced modern bar */}
          <div style={{ display: 'flex', borderTop: '1px solid rgba(255,255,255,0.08)', borderBottom: '1px solid rgba(255,255,255,0.08)', overflowX: 'auto', position: 'sticky', top: 0, zIndex: 15, background: 'rgba(10,10,24,0.94)', backdropFilter: 'blur(16px)' }}>
            {TABS.map(tab => (
              <button key={tab} onClick={() => handleTabChange(tab)}
                style={{ flex: 1, minWidth: 82, padding: '13px 12px', background: 'none', border: 'none', color: activeTab === tab ? '#f8fafc' : '#64748b', fontSize: 13, fontWeight: activeTab === tab ? 800 : 600, cursor: 'pointer', borderBottom: activeTab === tab ? '2.5px solid #6366f1' : '2.5px solid transparent', transition: 'all 0.2s', whiteSpace: 'nowrap' }}>
                {tab}
              </button>
            ))}
          </div>

          {/* Tab content */}
          {tabLoading ? (
            <TabSkeleton rows={4} />
          ) : activeTab === '📣 Soapbox' ? (
            <ProfileSoapboxTab targetUid={targetUid} isOwn={isOwn} onCountChange={setSoapboxCount} />
          ) : activeTab === 'Posts' ? (
            !postsLoaded ? <TabSkeleton rows={3} /> : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 2 }}>
                {posts.map(item => (
                  <div key={item.id} onClick={() => navigate(`/post/${item.id}`)}
                    style={{ aspectRatio: '1', background: item.imageUrl ? 'none' : (item.color || '#1e293b'), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, cursor: 'pointer', overflow: 'hidden', position: 'relative' }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
                    {item.imageUrl
                      ? <img src={item.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                      : item.emoji || '📸'}
                    {/* NEW-P09: Pinned badge */}
                    {(profile?.pinnedPosts || []).includes(item.id) && (
                      <div style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(99,102,241,0.9)', borderRadius: 6, padding: '2px 6px', fontSize: 10, color: '#fff', fontWeight: 700 }}>📌</div>
                    )}
                  </div>
                ))}
                {posts.length === 0 && (
                  <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px 24px', color: '#475569' }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>📷</div>
                    <div style={{ color: '#64748b', fontWeight: 600 }}>No posts yet</div>
                    {isOwn && <button onClick={() => navigate('/post/create')} style={{ marginTop: 16, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', borderRadius: 12, padding: '10px 20px', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Create First Post</button>}
                  </div>
                )}
              </div>
            )
          ) : activeTab === 'Reels' ? (
            <div style={{ textAlign: 'center', padding: '48px 24px', color: '#475569' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🎬</div>
              <div style={{ color: '#64748b', fontWeight: 600 }}>No reels yet</div>
            </div>
          ) : activeTab === 'Tagged' ? (
            <div style={{ textAlign: 'center', padding: '48px 24px', color: '#475569' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🏷️</div>
              <div style={{ color: '#64748b', fontWeight: 600 }}>No tagged posts</div>
            </div>
          ) : activeTab === 'Liked' ? (
            <div style={{ textAlign: 'center', padding: '48px 24px', color: '#475569' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>❤️</div>
              <div style={{ color: '#64748b', fontWeight: 600 }}>No liked posts</div>
            </div>
          ) : activeTab === 'Clips' ? (
            !clipsLoaded ? <TabSkeleton rows={3} /> :
            clips.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px' }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>✂️</div>
                <div style={{ color: '#64748b', fontWeight: 600 }}>No clips yet</div>
                {isOwn && <button onClick={() => navigate('/live/setup')} style={{ marginTop: 16, background: 'linear-gradient(135deg,#ef4444,#f59e0b)', border: 'none', borderRadius: 12, padding: '10px 20px', color: 'white', fontWeight: 700, cursor: 'pointer' }} data-semantic="live"><WireIcon name="live" size={15} /> Start a Live Stream</button>}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 2, padding: '2px' }}>
                {clips.map(clip => (
                  <div key={clip.id} onClick={() => navigate(`/live/watch/${clip.streamId}?t=${clip.startTime}`)}
                    style={{ position: 'relative', aspectRatio: '16/9', background: '#1e293b', overflow: 'hidden', cursor: 'pointer' }}>
                    {clip.thumbnailUrl
                      ? <img src={clip.thumbnailUrl} alt={clip.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg,#1e293b,#334155)', fontSize: '28px' }}>✂️</div>}
                    {clip.durationSeconds && (
                      <div style={{ position: 'absolute', bottom: '4px', right: '4px', background: 'rgba(0,0,0,0.8)', borderRadius: '4px', padding: '1px 5px', color: 'white', fontSize: '10px', fontWeight: 600 }}>
                        {Math.floor(clip.durationSeconds / 60)}:{String(clip.durationSeconds % 60).padStart(2, '0')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : null}
        </>
      )}
      </div>
      {platform.isDesktop && (
        <ProfileDesktopSidebar
          profile={profile}
          targetUid={targetUid}
          isOwn={isOwn}
          joinedLabel={joinedLabel}
          onOpenSoapboxTab={() => handleTabChange('📣 Soapbox')}
          onSoapboxPosted={() => setSoapboxCount((c) => c + 1)}
        />
      )}
      </div>
    </div>
  );
}
