// LIVE PAGE — /live  (ALL BETA FIXES APPLIED)
// BUG-01 FIXED: Removed duplicate empty-state blocks
// BUG-02 FIXED: navigate() instead of window.location.href in preview modal
// BUG-04 FIXED: /live/notifications route created in App.jsx
// BUG-05 FIXED: /clips/:id route created in App.jsx
// UX-06  FIXED: Card width 160→192px, 2-line clamped title
// UX-13  FIXED: "Hold to preview" 8px → "⏸ HOLD" 10px
// UX-14  FIXED: Refresh button triggers real Firestore re-subscription
// POLISH-01 FIXED: Right-edge fade on category pill row
// POLISH-02 FIXED: VOD duration shows "Xh Ym" not raw minutes
// DESIGN-04 FIXED: Long-press threshold 500→600ms
// MOB-03  FIXED: navigator.vibrate(50) on long press

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  collection, query, where, orderBy, onSnapshot,
  doc, updateDoc, arrayUnion, arrayRemove,
} from 'firebase/firestore';
import { db, auth } from '@/firebase/config';
import useAppStore from '@store/useAppStore';
import LiveStudioSidebar from './LiveStudioSidebar';
import LiveHeroStage from './LiveHeroStage';
import { LiveStreamCard, LiveReplayCard } from './LiveStreamCard';

const CATEGORIES = [
  { id:'all',       label:'All',       emoji:'🔴' },
  { id:'following', label:'Following', emoji:'👥' },
  { id:'gaming',    label:'Gaming',    emoji:'🎮' },
  { id:'music',     label:'Music',     emoji:'🎵' },
  { id:'fitness',   label:'Fitness',   emoji:'💪' },
  { id:'art',       label:'Art',       emoji:'🎨' },
  { id:'irl',       label:'IRL',       emoji:'📍' },
  { id:'cooking',   label:'Cooking',   emoji:'🍳' },
  { id:'education', label:'Education', emoji:'📚' },
  { id:'talkshow',  label:'Talk Show', emoji:'💬' },
];

const SkeletonCard = () => (
  <div style={{ borderRadius:'18px', overflow:'hidden', background:'rgba(15,23,42,0.75)', border:'1px solid rgba(148,163,184,0.12)' }}>
    <div className="skeleton" style={{ aspectRatio:'16/9' }} />
    <div style={{ padding:'12px' }}>
      <div className="skeleton" style={{ height:'14px', borderRadius:'6px', marginBottom:'8px', width:'85%' }} />
      <div className="skeleton" style={{ height:'11px', borderRadius:'6px', width:'55%' }} />
    </div>
  </div>
);

// BUG-02 FIX: navigate passed as prop — no window.location.href
function StreamPreviewModal({ stream, onClose, navigate }) {
  const videoRef = useRef(null);
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  const catEmoji = CATEGORIES.find(c => c.id === stream.category)?.emoji || '🎥';
  const fmt = n => n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n || 0);

  return (
    <div onClick={onClose} style={{
      position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:9999,
      display:'flex', alignItems:'center', justifyContent:'center', padding:'20px'
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        width:'100%', maxWidth:'360px', borderRadius:'20px', overflow:'hidden', background:'#0f172a'
      }}>
        <div style={{ position:'relative', aspectRatio:'16/9', background:'linear-gradient(135deg,#1e293b,#334155)' }}>
          {stream.previewUrl
            ? <video ref={videoRef} src={stream.previewUrl} autoPlay muted playsInline
                style={{ width:'100%', height:'100%', objectFit:'cover' }} />
            : <div style={{ width:'100%', height:'100%', display:'flex', flexDirection:'column',
                alignItems:'center', justifyContent:'center', gap:'8px' }}>
                <div style={{ fontSize:'40px' }}>{catEmoji}</div>
                <div style={{ color:'#94a3b8', fontSize:'12px' }}>Preview not available</div>
              </div>
          }
          <div style={{ position:'absolute', top:'8px', left:'8px', background:'#ef4444',
            borderRadius:'6px', padding:'2px 8px', color:'white', fontSize:'10px', fontWeight:800 }}>● LIVE</div>
          <div style={{ position:'absolute', top:'8px', right:'8px', background:'rgba(0,0,0,0.7)',
            borderRadius:'6px', padding:'2px 8px', color:'white', fontSize:'10px', fontWeight:600 }}>
            👁 {fmt(stream.viewerCount)}
          </div>
          <div style={{ position:'absolute', bottom:0, left:0, right:0, height:'3px', background:'rgba(255,255,255,0.15)' }}>
            <div style={{ height:'100%', background:'#ef4444', animation:'previewCountdown 3.5s linear forwards', width:'100%' }} />
          </div>
        </div>
        <div style={{ padding:'12px 16px 16px' }}>
          <div style={{ color:'#f1f5f9', fontWeight:700, fontSize:'15px', marginBottom:'2px' }}>{stream.title || 'Live Stream'}</div>
          <div style={{ color:'#94a3b8', fontSize:'12px', marginBottom:'12px' }}>by {stream.userName || 'Streamer'}</div>
          <div style={{ display:'flex', gap:'8px' }}>
            <button onClick={onClose} style={{
              flex:1, background:'#334155', border:'none', borderRadius:'10px',
              padding:'10px', color:'#94a3b8', fontWeight:600, fontSize:'13px', cursor:'pointer'
            }}>Dismiss</button>
            {/* BUG-02 FIX: React Router navigate, not window.location.href */}
            <button onClick={() => { onClose(); navigate(`/live/watch/${stream.id}`); }} style={{
              flex:2, background:'linear-gradient(135deg,#ef4444,#f59e0b)', border:'none',
              borderRadius:'10px', padding:'10px', color:'white', fontWeight:700, fontSize:'13px', cursor:'pointer'
            }}><WireIcon name="play" size={15} /> Watch Now</button>
          </div>
        </div>
      </div>
      <style>{`@keyframes previewCountdown { from { width:100% } to { width:0% } }`}</style>
    </div>
  );
}

export default function LivePage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const showToast = useAppStore(s => s.showToast);

  const [winW, setWinW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  useEffect(() => {
    const onR = () => setWinW(window.innerWidth);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);
  const isDesktop = winW >= 1080;

  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get('category') || 'all';
  const [category, setCategory] = useState(urlCategory);

  // GAP-07: Category scroll memory — restore pill row scroll on mount, save on change
  useEffect(() => {
    const saved = sessionStorage.getItem('live_pills_scroll');
    if (saved && pillsRef.current) pillsRef.current.scrollLeft = Number(saved);
  }, []);

  const handleCategoryChange = useCallback((id) => {
    setCategory(id);
    if (id === 'all') setSearchParams({}, { replace: true });
    else setSearchParams({ category: id }, { replace: true });
    // GAP-07: persist pill scroll position
    if (pillsRef.current) sessionStorage.setItem('live_pills_scroll', pillsRef.current.scrollLeft);
  }, [setSearchParams]);

  useEffect(() => { setCategory(urlCategory); }, [urlCategory]);

  const [feeds,        setFeeds]        = useState([]);
  const [vods,         setVods]         = useState([]);
  const [clips,        setClips]        = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [followingIds, setFollowingIds] = useState(new Set());
  const [followStates, setFollowStates] = useState({});
  const [showSearch,   setShowSearch]   = useState(false);
  const [searchQuery,  setSearchQuery]  = useState('');
  const [pressedCard,  setPressedCard]  = useState(null);
  const [now,          setNow]          = useState(Date.now());
  const [previewStream,setPreviewStream]= useState(null);
  // UX-14: incrementing this key forces Firestore subscriptions to re-run
  const [refreshKey,   setRefreshKey]   = useState(0);
  // Rec 10: Trending tab state
  const [activeTab,    setActiveTab]    = useState('watch'); // 'watch' | 'trending'
  // GAP-08: viewer count trends { [streamId]: 'up'|'down'|'same' }
  const [viewerTrends, setViewerTrends] = useState({});
  // GAP-14: saved VOD IDs (localStorage-persisted)
  const [savedVodIds,  setSavedVodIds]  = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('savedVods') || '[]')); }
    catch { return new Set(); }
  });
  const longPressTimer  = useRef(null);
  const pillsRef        = useRef(null); // GAP-07: category pill scroll ref
  const prevViewersRef  = useRef({});   // GAP-08: previous viewer counts for trend arrows
  const isSetup = location.pathname.startsWith('/live/setup');

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // UX-14 FIX: real refresh handler
  const handleRefresh = useCallback(() => {
    setLoading(true);
    setRefreshKey(k => k + 1);
    showToast('✓ Updated');
  }, [showToast]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const unsub = onSnapshot(doc(db, 'users', auth.currentUser.uid), snap => {
      if (snap.exists()) setFollowingIds(new Set(snap.data().following || []));
    });
    return () => unsub();
  }, []);

  // UX-14 + GAP-08: refreshKey re-triggers subscription; track viewer count trends
  useEffect(() => {
    const q = query(collection(db, 'streams'), where('status','==','live'), orderBy('viewerCount','desc'));
    const unsub = onSnapshot(q, snap => {
      const newFeeds = snap.docs.map(d => ({ id:d.id, ...d.data() }));
      // GAP-08: compute trends vs previous snapshot
      const trends = {};
      newFeeds.forEach(f => {
        const prev = prevViewersRef.current[f.id];
        if (prev === undefined) { trends[f.id] = 'same'; }
        else if (f.viewerCount > prev) { trends[f.id] = 'up'; }
        else if (f.viewerCount < prev) { trends[f.id] = 'down'; }
        else { trends[f.id] = 'same'; }
        prevViewersRef.current[f.id] = f.viewerCount;
      });
      setViewerTrends(trends);
      setFeeds(newFeeds);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const q = query(collection(db,'streams'), where('status','==','ended'), orderBy('endedAt','desc'));
    const unsub = onSnapshot(q, snap => {
      setVods(snap.docs.map(d => ({ id:d.id, ...d.data() })));
    }, () => {});
    return () => unsub();
  }, []);

  useEffect(() => {
    import('firebase/firestore').then(({ getDocs:gd, query:q2, collection:col2, where:wh, orderBy:ob, limit:lim }) => {
      gd(q2(col2(db,'clips'), wh('status','==','ready'), ob('viewCount','desc'), lim(10)))
        .then(snap => setClips(snap.docs.map(d => ({ id:d.id, ...d.data() }))))
        .catch(() => {});
    }).catch(() => {});
  }, []);

  const toggleFollow = async (e, userId) => {
    e.stopPropagation();
    if (!auth.currentUser) { showToast('Sign in to follow'); return; }
    const isF = followingIds.has(userId);
    try {
      await updateDoc(doc(db,'users',auth.currentUser.uid), {
        following: isF ? arrayRemove(userId) : arrayUnion(userId),
      });
      setFollowStates(prev => ({ ...prev, [userId]: !isF }));
      showToast(isF ? 'Unfollowed' : '✓ Following');
    } catch { showToast('Failed to update follow'); }
  };

  // GAP-14: Save / unsave VOD to Watch Later (localStorage-persisted)
  const toggleSaveVod = useCallback((e, vodId) => {
    e.stopPropagation();
    setSavedVodIds(prev => {
      const next = new Set(prev);
      if (next.has(vodId)) { next.delete(vodId); showToast('Removed from Watch Later'); }
      else { next.add(vodId); showToast('💾 Saved to Watch Later'); }
      localStorage.setItem('savedVods', JSON.stringify([...next]));
      return next;
    });
  }, [showToast]);

  const isFollowing = uid => followingIds.has(uid) || followStates[uid] === true;
  const fmt = n => n >= 1000 ? `${(n/1000).toFixed(1)}K` : String(n || 0);

  const filteredFeeds = useMemo(() => {
    let r = feeds;
    if (category === 'following') r = feeds.filter(f => followingIds.has(f.userId));
    else if (category !== 'all')  r = feeds.filter(f => f.category === category);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      r = r.filter(f => f.title?.toLowerCase().includes(q) || f.userName?.toLowerCase().includes(q));
    }
    return r;
  }, [feeds, category, followingIds, searchQuery]);

  const streamDuration = startedAt => {
    if (!startedAt) return null;
    const ms = now - (startedAt.toMillis ? startedAt.toMillis() : startedAt);
    if (ms < 0) return null;
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m`;
    return 'just started';
  };

  const timeAgo = ts => {
    if (!ts) return '';
    const s = Math.floor((Date.now() - (ts.toMillis ? ts.toMillis() : ts)) / 1000);
    if (s < 3600)  return `${Math.floor(s/60)}m ago`;
    if (s < 86400) return `${Math.floor(s/3600)}h ago`;
    return `${Math.floor(s/86400)}d ago`;
  };

  // DESIGN-04: 600ms threshold; MOB-03: haptic feedback
  const startLongPress = useCallback(feed => {
    longPressTimer.current = setTimeout(() => {
      navigator.vibrate && navigator.vibrate(50);
      setPreviewStream(feed);
    }, 600);
  }, []);

  const cancelLongPress = useCallback(() => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
  }, []);

  // POLISH-02: h/m VOD duration
  const vodDuration = secs => {
    if (!secs) return null;
    if (secs >= 3600) return `${Math.floor(secs/3600)}h ${Math.floor((secs%3600)/60)}m`;
    return `${Math.floor(secs/60)}m`;
  };

  const savedVods = useMemo(() => vods.filter(v => savedVodIds.has(v.id)), [vods, savedVodIds]);
  const iconBtn = { height:'38px', padding:'0 11px', borderRadius:'11px', border:'1px solid rgba(148,163,184,0.18)', background:'rgba(30,41,59,0.75)', color:'#e2e8f0', fontSize:'14px', cursor:'pointer' };

  return (
    <>
    <div style={{ background:'var(--bg, #0b1120)', minHeight:'100%', paddingBottom:'calc(96px + env(safe-area-inset-bottom, 0px))', color:'#f1f5f9' }}>
      {previewStream && <StreamPreviewModal stream={previewStream} onClose={() => setPreviewStream(null)} navigate={navigate} />}

      {/* Sticky Frosted Studio Command Bar */}
      <div style={{
        position:'sticky', top:0, zIndex:20, padding:'12px 18px',
        background:'rgba(11,17,32,0.86)', backdropFilter:'blur(18px)', WebkitBackdropFilter:'blur(18px)',
        borderBottom:'1px solid rgba(148,163,184,0.14)',
      }}>
        <div style={{ maxWidth:'1480px', margin:'0 auto', display:'flex', alignItems:'center', justifyContent:'space-between', gap:'12px' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'10px', flexShrink:0 }}>
            <span style={{
              fontSize:'20px', fontWeight:900, letterSpacing:'-0.02em',
              background:'linear-gradient(135deg,#f87171,#ec4899,#818cf8)',
              WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text',
            }}>🔴 LynkApp Studios</span>
            <span style={{
              fontSize:'10.5px', fontWeight:800, color: feeds.length > 0 ? '#fca5a5' : '#94a3b8', padding:'3px 9px', borderRadius:'999px',
              background: feeds.length > 0 ? 'rgba(239,68,68,0.18)' : 'rgba(30,41,59,0.8)',
              border: feeds.length > 0 ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(148,163,184,0.18)',
            }}>● {feeds.length} LIVE</span>
          </div>

          {isDesktop && (
            <div style={{
              flex:'1 1 280px', maxWidth:'460px', display:'flex', alignItems:'center', gap:'8px',
              background:'rgba(15,23,42,0.82)', border:'1px solid rgba(148,163,184,0.2)', borderRadius:'999px', padding:'7px 14px',
            }}>
              <span style={{ fontSize:'14px', color:'#64748b' }}>🔍</span>
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search live streams, creators, #tags…" aria-label="Search streams"
                style={{ flex:1, background:'none', border:'none', color:'#f8fafc', fontSize:'13.5px', outline:'none' }} />
              {searchQuery && <button onClick={() => setSearchQuery('')} style={{ background:'none', border:'none', color:'#94a3b8', cursor:'pointer' }}><WireIcon name="x" size={15} /></button>}
            </div>
          )}

          <div style={{ display:'flex', alignItems:'center', gap:'8px', flexShrink:0 }}>
            {!isDesktop && <button onClick={() => { setShowSearch(v => !v); setSearchQuery(''); }} aria-label="Search" style={iconBtn}>{showSearch ? '✕' : '🔍'}</button>}
            <button onClick={handleRefresh} aria-label="Refresh" style={iconBtn}><WireIcon name="refresh" size={15} /></button>
            <button onClick={() => navigate('/live/notifications')} aria-label="Notifications" style={iconBtn}><WireIcon name="bell" size={15} /></button>
            <button onClick={() => navigate('/live/setup')} style={{
              height:'38px', padding:'0 14px', borderRadius:'11px', border:'none', cursor:'pointer',
              background:'linear-gradient(135deg,#ef4444,#ec4899)', color:'#fff', fontWeight:800, fontSize:'12.5px',
            }} data-semantic="live"><WireIcon name="live" size={15} /> Go Live</button>
          </div>
        </div>
      </div>

      {!isDesktop && showSearch && (
        <div style={{ padding:'10px 14px', borderBottom:'1px solid rgba(148,163,184,0.14)' }}>
          <input autoFocus value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search streams, creators, #tags…" aria-label="Search streams"
            style={{ width:'100%', background:'rgba(15,23,42,0.85)', border:'1px solid rgba(148,163,184,0.22)', borderRadius:'999px', padding:'9px 16px', color:'#f1f5f9', fontSize:'14px', outline:'none', boxSizing:'border-box' }} />
        </div>
      )}

      {!isDesktop && (
        <div style={{ display:'flex', overflowX:'auto', scrollbarWidth:'none', borderBottom:'1px solid rgba(148,163,184,0.12)', background:'rgba(11,17,32,0.65)' }} role="tablist">
          {[['watch','📺 Live'], ['trending','🔥 Top'], ['clips','✂️ Clips'], ['vods','📼 Replays'], ['saved','🔖 Saved']].map(([id, lbl]) => {
            const on = activeTab === id && !isSetup;
            return (
              <button key={id} role="tab" aria-selected={on} onClick={() => setActiveTab(id)} style={{
                flex:'1 0 auto', padding:'11px 12px', border:'none', background:'none', fontWeight:700, fontSize:'12.5px', cursor:'pointer',
                color: on ? '#fff' : '#64748b', borderBottom: on ? '2px solid #ef4444' : '2px solid transparent',
              }}>{lbl}</button>
            );
          })}
        </div>
      )}

      <div style={{
        maxWidth:'1480px', margin:'0 auto', padding: isDesktop ? '20px 24px 0' : '14px 14px 0',
        display: isDesktop ? 'flex' : 'block', gap: isDesktop ? '24px' : '0', alignItems:'flex-start',
      }}>
        {isDesktop && (
          <LiveStudioSidebar
            activeTab={activeTab} setActiveTab={setActiveTab} feeds={feeds} followingIds={followingIds}
            vodsCount={vods.length} clipsCount={clips.length} savedCount={savedVods.length}
            categories={CATEGORIES} fmt={fmt}
            onGoLive={() => navigate('/live/setup')} onWatch={(id) => navigate(`/live/watch/${id}`)} onNavigate={(p) => navigate(p)}
          />
        )}
        <div style={{ flex:1, minWidth:0 }}>

          {activeTab === 'watch' && !loading && (
            <LiveHeroStage
              feeds={feeds} categories={CATEGORIES} isDesktop={isDesktop} fmt={fmt}
              streamDuration={streamDuration} isFollowing={isFollowing} onToggleFollow={toggleFollow}
              onWatch={(id) => navigate(`/live/watch/${id}`)} onGoLive={() => navigate('/live/setup')}
              onSchedule={() => navigate('/live/schedule')} onBrowseCategories={() => navigate('/live/categories')}
            />
          )}

          {/* Trending Leaderboard */}
          {activeTab === 'trending' && !isSetup && (
            <div style={{ marginBottom:'24px', background:'rgba(15,23,42,0.75)', border:'1px solid rgba(148,163,184,0.14)', borderRadius:'20px', padding:'18px' }}>
              <div style={{ fontSize:'14px', fontWeight:800, color:'#f8fafc', marginBottom:'14px' }}>🔥 Top Live Channels Right Now</div>
              {[...feeds].sort((a,b) => (b.viewerCount||0) - (a.viewerCount||0)).slice(0,10).map((feed, i) => (
                <div key={feed.id} onClick={() => navigate(`/live/watch/${feed.id}`)}
                  style={{ display:'flex', alignItems:'center', gap:'12px', padding:'10px 8px', borderBottom:'1px solid rgba(148,163,184,0.1)', cursor:'pointer' }}>
                  <div style={{ width:'30px', height:'30px', borderRadius:'9px', flexShrink:0,
                    background: i === 0 ? 'linear-gradient(135deg,#f59e0b,#ef4444)' : i === 1 ? 'linear-gradient(135deg,#94a3b8,#64748b)' : 'rgba(30,41,59,0.9)',
                    display:'flex', alignItems:'center', justifyContent:'center', color:'white', fontWeight:800, fontSize:'13px' }}>
                    {i < 3 ? ['🥇','🥈','🥉'][i] : `#${i+1}`}
                  </div>
                  {feed.thumbnailUrl
                    ? <img src={feed.thumbnailUrl} alt="" loading="lazy" style={{ width:'64px', height:'36px', objectFit:'cover', borderRadius:'8px', flexShrink:0 }} />
                    : <div style={{ width:'64px', height:'36px', borderRadius:'8px', background:'#1e293b', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'18px', flexShrink:0 }}>
                        {CATEGORIES.find(c=>c.id===feed.category)?.emoji||'🎥'}
                      </div>}
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ color:'#f8fafc', fontWeight:700, fontSize:'13.5px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{feed.title}</div>
                    <div style={{ color:'#94a3b8', fontSize:'11.5px' }}>{feed.userName}</div>
                  </div>
                  <div style={{ color:'#f87171', fontWeight:800, fontSize:'12.5px', flexShrink:0 }}>👁 {fmt(feed.viewerCount)}</div>
                </div>
              ))}
              {feeds.length === 0 && <div style={{ textAlign:'center', color:'#64748b', padding:'32px', fontSize:'13px' }}>No live streams right now — be the first to go live!</div>}
            </div>
          )}

      {/* Category Pills with count badges */}
      {(activeTab === 'watch' || activeTab === 'trending') && (
        <div style={{ position:'relative', marginBottom:'14px' }}>
          <div ref={pillsRef} style={{ display:'flex', gap:'8px', padding:'4px 0 8px', overflowX:'auto', scrollbarWidth:'none' }}
            role="group" aria-label="Filter by category">
            {CATEGORIES.map(cat => {
              const count = cat.id === 'all' ? feeds.length
                : cat.id === 'following' ? feeds.filter(f => followingIds.has(f.userId)).length
                : feeds.filter(f => f.category === cat.id).length;
              const on = category === cat.id;
              return (
                <button key={cat.id} onClick={() => { setActiveTab('watch'); handleCategoryChange(cat.id); }}
                  aria-pressed={on} style={{
                    padding:'7px 14px', borderRadius:'999px', fontSize:'12px', fontWeight: on ? 800 : 600,
                    cursor:'pointer', flexShrink:0, position:'relative',
                    background: on ? 'linear-gradient(135deg,#ef4444,#ec4899)' : 'rgba(15,23,42,0.78)',
                    border: on ? '1px solid transparent' : '1px solid rgba(148,163,184,0.18)',
                    color: on ? '#fff' : '#cbd5e1',
                  }}>
                  {cat.emoji} {cat.label}
                  {cat.id !== 'all' && count > 0 && (
                    <span style={{ marginLeft:'6px', background:'rgba(2,6,23,0.45)', borderRadius:'999px', padding:'1px 6px', fontSize:'10px', fontWeight:800 }}>
                      {count >= 100 ? '99+' : count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div style={{ position:'absolute', top:0, right:0, bottom:0, width:'36px', pointerEvents:'none',
            background:'linear-gradient(to right, transparent, var(--bg, #0b1120))' }} />
        </div>
      )}

      <div>
        {/* Live Now Responsive Grid */}
        {activeTab === 'watch' && (
          <div style={{ marginBottom:'26px' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'12px' }}>
              <span style={{ fontSize:'15px', fontWeight:800, color:'#f8fafc' }}>
                🔴 Live Now {!loading && <span style={{ color:'#94a3b8', fontWeight:600, fontSize:'13px' }}>({filteredFeeds.length})</span>}
              </span>
              {category !== 'all' && (
                <button onClick={() => handleCategoryChange('all')} style={{ background:'none', border:'none', color:'#f472b6', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>Show All</button>
              )}
            </div>

            {loading && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))', gap:'16px' }}>
                {[1,2,3,4].map(i => <SkeletonCard key={i} />)}
              </div>
            )}

            {!loading && filteredFeeds.length === 0 && (category !== 'all' || searchQuery.trim()) && (
              <div style={{ textAlign:'center', padding:'34px 18px', background:'rgba(15,23,42,0.75)', border:'1px solid rgba(148,163,184,0.14)', borderRadius:'18px' }}>
                <div style={{ fontSize:'36px', marginBottom:'8px' }}>{category === 'following' ? '👥' : searchQuery.trim() ? '🔍' : '📡'}</div>
                <div style={{ color:'#f8fafc', fontWeight:800, fontSize:'15px', marginBottom:'6px' }}>
                  {category === 'following' ? 'No followed creators live right now' : searchQuery.trim() ? `No streams match “${searchQuery}”` : `No ${CATEGORIES.find(c=>c.id===category)?.label || ''} streams live`}
                </div>
                <button onClick={() => { setSearchQuery(''); handleCategoryChange('all'); }} style={{
                  marginTop:'10px', padding:'9px 18px', borderRadius:'10px', border:'1px solid rgba(148,163,184,0.22)',
                  background:'rgba(30,41,59,0.8)', color:'#f1f5f9', fontWeight:700, fontSize:'12.5px', cursor:'pointer',
                }}>Reset Filter</button>
              </div>
            )}

            {!loading && filteredFeeds.length > 0 && (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(270px, 1fr))', gap:'16px' }} role="list">
                {filteredFeeds.map(feed => (
                  <LiveStreamCard
                    key={feed.id} feed={feed}
                    categoryMeta={CATEGORIES.find(c => c.id === feed.category)}
                    viewerTrend={viewerTrends[feed.id]}
                    uptime={streamDuration(feed.startedAt)}
                    fmt={fmt} isFollowing={isFollowing(feed.userId)}
                    pressed={pressedCard === feed.id}
                    onClick={() => { cancelLongPress(); navigate(`/live/watch/${feed.id}`); }}
                    onPointerDown={() => { setPressedCard(feed.id); startLongPress(feed); }}
                    onPointerUp={() => { setPressedCard(null); cancelLongPress(); }}
                    onContextMenu={e => { e.preventDefault(); setPreviewStream(feed); }}
                    onTagClick={(tag) => { setSearchQuery(tag); setShowSearch(true); }}
                    onToggleFollow={toggleFollow}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Trending Clips */}
        {(activeTab === 'watch' || activeTab === 'clips') && (clips.length > 0 || activeTab === 'clips') && (
          <div style={{ marginBottom:'24px' }}>
            <div style={{ fontSize:'15px', fontWeight:800, color:'#f8fafc', marginBottom:'12px' }}>✂️ Trending Clips ({clips.length})</div>
            {clips.length === 0 ? (
              <div style={{ textAlign:'center', padding:'34px 18px', background:'rgba(15,23,42,0.72)', border:'1px solid rgba(148,163,184,0.14)', borderRadius:'18px', color:'#94a3b8', fontSize:'13px' }}>
                No clips created yet — clip standout moments right from any live stream!
              </div>
            ) : (
            <div style={{ display:'flex', gap:'12px', overflowX:'auto', paddingBottom:'8px' }} role="list">
              {clips.map(clip => (
                <div key={clip.id} role="listitem"
                  onClick={() => navigate(`/clips/${clip.id}`)}
                  aria-label={`Watch clip: ${clip.streamTitle}`}
                  style={{ borderRadius:'16px', overflow:'hidden', background:'rgba(15,23,42,0.8)', border:'1px solid rgba(148,163,184,0.14)',
                    flexShrink:0, width:'156px', cursor:'pointer' }}>
                  <div style={{ position:'relative', aspectRatio:'9/16', background:'linear-gradient(135deg,#1e1b4b,#0b1120)', overflow:'hidden' }}>
                    {clip.thumbnailUrl
                      ? <img src={clip.thumbnailUrl} alt={clip.streamTitle} loading="lazy"
                          style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
                      : <div style={{ width:'100%', height:'100%', display:'flex', alignItems:'center',
                            justifyContent:'center', fontSize:'30px' }}>✂️</div>
                    }
                    <div style={{ position:'absolute', bottom:'6px', left:'6px', background:'rgba(2,6,23,0.82)',
                      borderRadius:'6px', padding:'2px 7px', color:'white', fontSize:'9.5px', fontWeight:700 }}>✂️ CLIP</div>
                    {clip.viewCount > 0 && (
                      <div style={{ position:'absolute', top:'6px', right:'6px', background:'rgba(2,6,23,0.75)',
                        borderRadius:'6px', padding:'2px 6px', color:'white', fontSize:'9.5px', fontWeight:700 }}>
                        👁 {clip.viewCount >= 1000 ? `${(clip.viewCount/1000).toFixed(1)}K` : clip.viewCount}
                      </div>
                    )}
                  </div>
                  <div style={{ padding:'8px 10px' }}>
                    <div style={{ color:'#f8fafc', fontWeight:700, fontSize:'12.5px',
                      overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {clip.streamTitle || 'Stream Clip'}
                    </div>
                    <div style={{ color:'#94a3b8', fontSize:'10.5px', marginTop:'2px' }}>{clip.streamerName || 'Creator'}</div>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* Portrait cards for IRL / Talk Show */}
        {(() => {
          const portraitFeeds = filteredFeeds.filter(f => f.category === 'irl' || f.category === 'talkshow');
          if (portraitFeeds.length === 0) return null;
          return (
            <div style={{ marginBottom:'24px' }}>
              <div style={{ fontSize:'12px', fontWeight:700, color:'#64748b', textTransform:'uppercase',
                letterSpacing:'0.06em', marginBottom:'10px' }}>📍 IRL &amp; Talk Shows</div>
              <div style={{ display:'flex', gap:'10px', overflowX:'auto', paddingBottom:'8px' }} role="list">
                {portraitFeeds.map(feed => (
                  <div key={feed.id + '-portrait'} role="listitem"
                    onClick={() => { cancelLongPress(); navigate(`/live/watch/${feed.id}`); }}
                    aria-label={`Watch ${feed.title} — ${fmt(feed.viewerCount)} viewers`}
                    style={{ borderRadius:'14px', overflow:'hidden', background:'#1e293b', flexShrink:0, width:'100px', cursor:'pointer' }}>
                    <div style={{ position:'relative', aspectRatio:'9/16', background:'linear-gradient(135deg,#1e293b,#334155)', overflow:'hidden' }}>
                      {feed.thumbnailUrl
                        ? <img src={feed.thumbnailUrl} alt={feed.title} loading="lazy"
                            style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }} />
                        : <div style={{ width:'100%', height:'100%', display:'flex', alignItems:'center',
                              justifyContent:'center', fontSize:'22px' }}>
                            {feed.category === 'irl' ? '📍' : '💬'}
                          </div>
                      }
                      <div style={{ position:'absolute', top:'5px', left:'5px', background:'#ef4444',
                        borderRadius:'4px', padding:'1px 5px', color:'white', fontSize:'8px', fontWeight:800 }}>● LIVE</div>
                      <div style={{ position:'absolute', bottom:'4px', left:0, right:0, padding:'0 5px',
                        background:'linear-gradient(to top,rgba(0,0,0,0.7),transparent)' }}>
                        <div style={{ color:'white', fontSize:'9px', fontWeight:700,
                          overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{feed.title}</div>
                        <div style={{ color:'rgba(255,255,255,0.7)', fontSize:'8px' }}>👁 {fmt(feed.viewerCount)}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* VOD Replays / Watch Later Responsive Grid */}
        {(activeTab === 'watch' || activeTab === 'vods' || activeTab === 'saved') && (() => {
          const list = activeTab === 'saved' ? savedVods : vods.slice(0, activeTab === 'vods' ? 24 : 8);
          if (activeTab === 'watch' && list.length === 0) return null;
          return (
            <div style={{ marginBottom:'24px' }}>
              <div style={{ fontSize:'15px', fontWeight:800, color:'#f8fafc', marginBottom:'12px' }}>
                {activeTab === 'saved' ? `🔖 Watch Later (${list.length})` : `📼 Recent Replays (${vods.length})`}
              </div>
              {list.length === 0 ? (
                <div style={{ textAlign:'center', padding:'34px 18px', background:'rgba(15,23,42,0.72)', border:'1px solid rgba(148,163,184,0.14)', borderRadius:'18px', color:'#94a3b8', fontSize:'13px' }}>
                  {activeTab === 'saved' ? 'Bookmark any replay to save it to Watch Later.' : 'Past broadcasts automatically appear here as HD VOD replays.'}
                </div>
              ) : (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(250px, 1fr))', gap:'16px' }} role="list">
                  {list.map(vod => (
                    <LiveReplayCard
                      key={vod.id} vod={vod} duration={vodDuration(vod.durationSeconds)}
                      age={timeAgo(vod.endedAt)} saved={savedVodIds.has(vod.id)}
                      onWatch={() => { cancelLongPress(); navigate(`/live/watch/${vod.id}`); }}
                      onToggleSave={(e) => toggleSaveVod(e, vod.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Mobile Creator Studio Tools */}
        {!isDesktop && (
          <div style={{ marginTop:'8px', padding:'14px', borderRadius:'18px', background:'rgba(15,23,42,0.78)', border:'1px solid rgba(148,163,184,0.14)' }}>
            <div style={{ fontSize:'11px', fontWeight:800, color:'#94a3b8', letterSpacing:'0.06em', marginBottom:'10px' }}>CREATOR STUDIO TOOLS</div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'8px' }}>
              {[['📅','Schedule','/live/schedule'],['🗂️','Categories','/live/categories'],['📊','Analytics','/live/analytics'],['💰','Monetize','/live/monetization'],['🏆','Gifters','/live/gifts-leaderboard'],['🤝','Co-Host','/live/cohost']].map(([icon,lbl,p]) => (
                <button key={p} onClick={() => navigate(p)} style={{
                  padding:'10px 6px', borderRadius:'12px', cursor:'pointer', textAlign:'center',
                  background:'rgba(2,6,23,0.52)', border:'1px solid rgba(148,163,184,0.16)', color:'#f1f5f9',
                }}>
                  <div style={{ fontSize:'18px', marginBottom:'3px' }}>{icon}</div>
                  <div style={{ fontSize:'11px', fontWeight:700 }}>{lbl}</div>
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
      </div>
      </div>
    </div>

    {/* Go Live FAB (mobile only; desktop has sidebar + header CTA) */}
    {!isDesktop && (
    <button
      onClick={() => navigate('/live/setup')}
      aria-label="Go Live"
      style={{
        position: 'fixed',
        bottom: '76px',
        right: '16px',
        width: '56px',
        height: '56px',
        borderRadius: '50%',
        background: 'linear-gradient(135deg,#ef4444,#ec4899)',
        border: 'none',
        boxShadow: '0 4px 20px rgba(239,68,68,0.5)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 900,
        animation: 'fabPulse 2s infinite',
      }}
    >
      <span style={{ fontSize: '22px', lineHeight: 1 }}>🔴</span>
    </button>
    )}

    <style>{`
      @keyframes pulseDot { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.5; transform:scale(1.4); } }
      @keyframes liveRingPulse {
        0%   { box-shadow: 0 0 0 0 rgba(239,68,68,0.7), 0 0 0 0 rgba(239,68,68,0.4); }
        70%  { box-shadow: 0 0 0 8px rgba(239,68,68,0), 0 0 0 14px rgba(239,68,68,0); }
        100% { box-shadow: 0 0 0 0 rgba(239,68,68,0), 0 0 0 0 rgba(239,68,68,0); }
      }
      @keyframes fabPulse {
        0%,100% { box-shadow: 0 4px 20px rgba(239,68,68,0.5); }
        50%     { box-shadow: 0 4px 28px rgba(239,68,68,0.8), 0 0 0 6px rgba(239,68,68,0.15); }
      }
      .live-ring { animation: liveRingPulse 1.5s infinite; }
    `}</style>
    </>
  );
}
