// src/pages/misc/MiscSubPages.jsx
// Business Analytics, Gaming Library, Gaming Leaderboard, Music Artist,
// Music Album, Media Video Player, Saved Collections — all in one file
// Fixed: Added onError image fallbacks to prevent blank areas on broken external images (Jun 2026)

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';
import ComingSoonGate from '@components/common/ComingSoonGate';

function PageHeader({ title, emoji, actions }) {
  const navigate = useNavigate();
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', padding: '4px 8px' }}>←</button>
      <span style={{ fontWeight: 700, fontSize: 17, color: '#f1f5f9' }}>{emoji} {title}</span>
      {actions}
    </div>
  );
}

// ─── BUSINESS ANALYTICS (Wired to live Firestore) ────────
export function BusinessAnalyticsPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('30d');
  const [loading, setLoading] = useState(true);
  const [m, setM] = useState({ followers: 0, posts: 0, likes: 0, stories: 0, listings: 0, chats: 0 });

  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    let mounted = true;
    (async () => {
      try {
        const [uSnap, pSnap, sSnap, lSnap, cSnap] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          getDocs(query(collection(db, 'posts'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'stories'), where('userId', '==', user.uid))),
          getDocs(query(collection(db, 'marketplace_listings'), where('sellerId', '==', user.uid))).catch(() => ({ size: 0 })),
          getDocs(query(collection(db, 'conversations'), where('participants', 'array-contains', user.uid))).catch(() => ({ size: 0 })),
        ]);
        if (!mounted) return;
        const u = uSnap.exists() ? uSnap.data() : {};
        const likes = pSnap.docs.reduce((sum, d) => sum + Number(d.data().likesCount ?? 0), 0);
        setM({
          followers: Number(u.followersCount || (Array.isArray(u.followers) ? u.followers.length : 0)),
          posts: pSnap.size, likes, stories: sSnap.size,
          listings: lSnap.size || 0, chats: cSnap.size || 0,
        });
      } catch (err) {
        console.warn('[BusinessAnalyticsPage]', err?.message);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [user?.uid, period]);

  const stats = [
    { label: 'Followers', val: m.followers.toLocaleString(), icon: '👥' },
    { label: 'Posts', val: m.posts.toLocaleString(), icon: '📝' },
    { label: 'Marketplace Listings', val: m.listings.toLocaleString(), icon: '🛍️' },
    { label: 'Conversations', val: m.chats.toLocaleString(), icon: '💬' },
  ];
  const maxBar = Math.max(1, m.posts, m.likes, m.stories, m.listings);

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      <PageHeader title="Business Analytics" emoji="📊" />
      <div style={{ display: 'flex', gap: 8, padding: '12px 16px' }}>
        {['7d', '30d', '90d'].map((p) => (
          <button key={p} onClick={() => setPeriod(p)} style={{ padding: '7px 16px', borderRadius: 22, fontSize: 12, fontWeight: 700, cursor: 'pointer', background: period === p ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(255,255,255,0.07)', border: 'none', color: period === p ? 'white' : '#64748b' }}>{p}</button>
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
                </div>
              ))}
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#94a3b8', marginBottom: 12 }}>📈 Activity Breakdown</div>
            {[['Post Likes', m.likes], ['Posts Published', m.posts], ['Stories Shared', m.stories], ['Listings Active', m.listings]].map(([label, val]) => (
              <div key={label} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: '#f1f5f9' }}>{label}</span>
                  <span style={{ fontSize: 13, color: '#94a3b8', fontWeight: 700 }}>{Number(val).toLocaleString()}</span>
                </div>
                <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)' }}>
                  <div style={{ width: `${val > 0 ? Math.max(8, Math.round((val / maxBar) * 100)) : 0}%`, height: '100%', borderRadius: 3, background: 'linear-gradient(135deg,#6366f1,#ec4899)' }} />
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

// ─── GAMING LIBRARY (gated) ──────────────────────────────
export function GamingLibraryPage() {
  return <ComingSoonGate featureName="Game Library" icon="🎮" description="Game library sync and achievements are coming in a future update." />;
}

// ─── GAMING LEADERBOARD (gated) ──────────────────────────
export function GamingLeaderboardPage() {
  return <ComingSoonGate featureName="Gaming Leaderboard" icon="🏆" description="Community leaderboards and tournament rankings are coming in a future update." />;
}

// ─── MUSIC ARTIST PAGE (gated) ───────────────────────────
export function MusicArtistPage() {
  return <ComingSoonGate featureName="Music Artist Profiles" icon="🎵" description="Licensed artist streaming profiles are coming in a future update. Podcasts are live now!" />;
}

// ─── SAVED COLLECTIONS ───────────────────────────────────
export function SavedCollectionsPage() {
  const navigate = useNavigate();
  const showToast = useAppStore(s => s.showToast);
  const [activeTab, setActiveTab] = useState('Posts');
  const TABS = ['Posts', 'Videos', 'Products', 'Events', 'Places'];

  const SAVED_POSTS = [
    { id: 1, author: 'Jordan Maxwell', emoji: '🌸', content: 'Photography tips for golden hour 🌅', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=200', time: '2h ago' },
    { id: 2, author: 'Alex Chen', emoji: '🔥', content: 'My travel diary from Tokyo 🇯🇵', img: 'https://images.unsplash.com/photo-1524236218286-f99f70e2c4c7?w=200', time: '1d ago' },
    { id: 3, author: 'Morgan Taylor', emoji: '🎨', content: 'Digital art tutorial — Procreate beginner guide', img: 'https://images.unsplash.com/photo-1493246507139-91e8fad9978e?w=200', time: '3d ago' },
  ];

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      <PageHeader title="Saved" emoji="🔖"
        actions={<button onClick={() => showToast('Collections coming soon!', 'info')} style={{ marginLeft: 'auto', fontSize: 22, background: 'none', border: 'none', cursor: 'pointer' }}><WireIcon name="folder" size={15} /></button>}
      />
      <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.07)', overflowX: 'auto' }}>
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{ flex: 1, padding: '12px 8px', fontSize: 13, fontWeight: 700, background: 'none', border: 'none', borderBottom: activeTab === tab ? '2px solid #6366f1' : '2px solid transparent', color: activeTab === tab ? '#818cf8' : '#475569', cursor: 'pointer', whiteSpace: 'nowrap', minWidth: 60 }}>{tab}</button>
        ))}
      </div>

      {activeTab === 'Posts' && (
        <div style={{ padding: '14px 16px' }}>
          {SAVED_POSTS.map(p => (
            <div key={p.id} onClick={() => navigate(`/post/${p.id}`)} style={{ display: 'flex', gap: 12, padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer' }}>
              <img
                src={p.img}
                alt=""
                style={{ width: 70, height: 70, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                onError={e => { e.target.onerror = null; e.target.src = 'data:image/svg+xml,%3Csvg xmlns%3D%22http%3A//www.w3.org/2000/svg%22 width%3D%2270%22 height%3D%2270%22%3E%3Crect width%3D%22100%25%22 height%3D%22100%25%22 fill%3D%22%23374151%22/%3E%3Ctext x%3D%2250%25%22 y%3D%2255%25%22 dominant-baseline%3D%22middle%22 text-anchor%3D%22middle%22 font-size%3D%2228%22%3E🖼%3C/text%3E%3C/svg%3E'; }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{p.emoji}</div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9' }}>{p.author}</span>
                </div>
                <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.4 }}>{p.content}</div>
                <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>{p.time}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab !== 'Posts' && (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔖</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9', marginBottom: 8 }}>No saved {activeTab.toLowerCase()} yet</div>
          <div style={{ fontSize: 14, color: '#64748b', marginBottom: 20 }}>Items you save will appear here</div>
          <button onClick={() => navigate('/')} style={{ padding: '12px 28px', borderRadius: 22, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Explore →</button>
        </div>
      )}
    </div>
  );
}

// ─── MEDIA VIDEO PLAYER ──────────────────────────────────
export function VideoPlayerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const showToast = useAppStore(s => s.showToast);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  const VIDEO = {
    title: 'Golden Hour Photography Walk — NYC Downtown',
    author: 'Jordan Maxwell', authorEmoji: '🌸', authorUid: 'u1',
    views: '124K', likes: 8420, duration: '12:34',
    description: 'Join me on a golden hour photography walk through downtown NYC. I\'ll share my settings, composition tips, and favourite spots.',
    thumbnail: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
    tags: ['Photography', 'NYC', 'Golden Hour', 'Tutorial'],
  };

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 80 }}>
      <PageHeader title="Video" emoji="▶️" />

      {/* Video player area */}
      <div style={{ position: 'relative', background: '#000', height: 220 }}>
        <img
          src={VIDEO.thumbnail}
          alt="video"
          style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.7 }}
          onError={e => { e.target.onerror = null; e.target.style.opacity = '0'; e.target.parentNode.style.background = '#1e293b'; }}
        />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <button onClick={() => showToast('▶ Playing video...', 'info')} style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', border: 'none', fontSize: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><WireIcon name="play" size={15} /></button>
        </div>
        <div style={{ position: 'absolute', bottom: 10, right: 12, background: 'rgba(0,0,0,0.7)', borderRadius: 6, padding: '2px 8px', fontSize: 12, color: 'white', fontWeight: 700 }}>{VIDEO.duration}</div>
        {/* Progress bar */}
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, background: 'rgba(255,255,255,0.2)' }}>
          <div style={{ width: '35%', height: '100%', background: 'linear-gradient(135deg,#6366f1,#ec4899)' }} />
        </div>
      </div>

      {/* Video Info */}
      <div style={{ padding: '14px 16px' }}>
        <div style={{ fontWeight: 800, fontSize: 17, color: '#f1f5f9', lineHeight: 1.3, marginBottom: 8 }}>{VIDEO.title}</div>
        <div style={{ fontSize: 13, color: '#64748b', marginBottom: 14 }}>👁️ {VIDEO.views} views · 🕐 Published 2 days ago</div>

        {/* Action Row */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button onClick={() => { setLiked(l => !l); showToast(liked ? 'Like removed' : '❤️ Liked!', 'success'); }} style={{ flex: 1, padding: '10px', borderRadius: 12, background: liked ? 'rgba(236,72,153,0.15)' : 'rgba(255,255,255,0.07)', border: liked ? '1px solid rgba(236,72,153,0.4)' : '1px solid transparent', color: liked ? '#ec4899' : '#64748b', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
            {liked ? '❤️' : '🤍'} {(VIDEO.likes + (liked ? 1 : 0)).toLocaleString()}
          </button>
          <button onClick={() => { setSaved(s => !s); showToast(saved ? 'Removed' : '🔖 Saved!', 'success'); }} style={{ flex: 1, padding: '10px', borderRadius: 12, background: saved ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.07)', border: 'none', color: saved ? '#818cf8' : '#64748b', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
            <WireIcon name="bookmark" size={15} /> Save
          </button>
          <button onClick={() => showToast('🔗 Link copied!', 'success')} style={{ flex: 1, padding: '10px', borderRadius: 12, background: 'rgba(255,255,255,0.07)', border: 'none', color: '#64748b', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="share" size={15} /> Share</button>
        </div>

        {/* Author */}
        <div onClick={() => navigate(`/profile/${VIDEO.authorUid}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 14, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.07)', marginBottom: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{VIDEO.authorEmoji}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#f1f5f9' }}>{VIDEO.author}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>124K followers</div>
          </div>
          <button style={{ padding: '7px 14px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Follow</button>
        </div>

        {/* Description */}
        <div style={{ fontSize: 14, color: '#cbd5e1', lineHeight: 1.7, marginBottom: 14 }}>{VIDEO.description}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {VIDEO.tags.map(tag => (
            <span key={tag} onClick={() => navigate(`/hashtag/${tag}`)} style={{ background: 'rgba(99,102,241,0.15)', color: '#818cf8', borderRadius: 10, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>#{tag}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
