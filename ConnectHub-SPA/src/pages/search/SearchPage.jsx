// src/pages/search/SearchPage.jsx
// Rec #22/#4: Trending merged INTO Search/Explore as a tab (TikTok Discover style)

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  collection, query as fsQuery, orderBy, limit, getDocs,
  doc, setDoc, deleteDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@fb/config';
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';

const CATEGORIES = ['All', 'People', 'Posts', 'Groups', 'Events'];

const DISCOVER = [
  { emoji:'🎵', label:'Music',   color:'linear-gradient(135deg,#ec4899,#8b5cf6)', count:'Explore Music' },
  { emoji:'✈️', label:'Travel',  color:'linear-gradient(135deg,#6366f1,#3b82f6)', count:'Explore Travel' },
  { emoji:'🍕', label:'Food',    color:'linear-gradient(135deg,#f59e0b,#ef4444)', count:'Explore Food' },
  { emoji:'💪', label:'Fitness', color:'linear-gradient(135deg,#10b981,#6366f1)', count:'Explore Fitness' },
  { emoji:'🎮', label:'Gaming',  color:'linear-gradient(135deg,#3b82f6,#8b5cf6)', count:'Explore Gaming' },
  { emoji:'🎨', label:'Art',     color:'linear-gradient(135deg,#8b5cf6,#ec4899)', count:'Explore Art' },
  { emoji:'🐾', label:'Pets',    color:'linear-gradient(135deg,#f59e0b,#10b981)', count:'Explore Pets' },
  { emoji:'📸', label:'Photo',   color:'linear-gradient(135deg,#14b8a6,#6366f1)', count:'Explore Photo' },
];

const TOP_TABS = ['Search', 'Trending', 'Discover'];

export default function SearchPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const followingIds = useAppStore((s) => s.followingIds || []);
  const showToast = useAppStore((s) => s.showToast);

  const defaultTab = location.state?.tab === 'trending' ? 'Trending' : 'Search';

  const [topTab,    setTopTab]    = useState(defaultTab);
  const [query,     setQuery]     = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [following, setFollowing] = useState({});
  const [loading,   setLoading]   = useState(true);
  const [data,      setData]      = useState({ people: [], posts: [], groups: [], events: [], hashtags: [] });

  useEffect(() => {
    if (!db) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const [uSnap, pSnap, gSnap, eSnap] = await Promise.all([
          getDocs(fsQuery(collection(db, 'users'), limit(60))).catch(() => ({ docs: [] })),
          getDocs(fsQuery(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(60))).catch(() => ({ docs: [] })),
          getDocs(fsQuery(collection(db, 'groups'), limit(40))).catch(() => ({ docs: [] })),
          getDocs(fsQuery(collection(db, 'events'), limit(40))).catch(() => ({ docs: [] })),
        ]);
        if (cancelled) return;
        const people = uSnap.docs.filter((d) => d.id !== user?.uid).map((d) => {
          const u = d.data();
          const name = u.displayName || u.username || 'LynkApp User';
          return { id: d.id, name, handle: u.handle ? `@${u.handle}` : `@${d.id.slice(0, 8)}`, bio: u.bio || '', followers: u.followersCount || 0, photoURL: u.photoURL || null, emoji: name[0]?.toUpperCase() || 'U', color: '#6366f1' };
        });
        const posts = pSnap.docs.map((d) => {
          const p = d.data();
          const author = p.authorName || p.displayName || 'User';
          return { id: d.id, text: p.content || p.caption || p.text || '', user: author, time: p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString() : '', likes: p.likes || 0, emoji: author[0]?.toUpperCase() || 'U', color: '#ec4899' };
        });
        const groups = gSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const events = eSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const tagCounts = {};
        posts.forEach((p) => {
          ((p.text || '').match(/#[a-zA-Z0-9_]+/g) || []).forEach((t) => {
            const k = t.toLowerCase();
            tagCounts[k] = (tagCounts[k] || 0) + 1;
          });
        });
        const hashtags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([tag, cnt], idx) => ({
          tag, posts: String(cnt), color: ['#6366f1', '#ec4899', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6'][idx % 6],
        }));
        setData({ people, posts, groups, events, hashtags });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.uid]);

  useEffect(() => {
    const map = {};
    followingIds.forEach((id) => { map[id] = true; });
    setFollowing(map);
  }, [followingIds]);

  const qLower = query.trim().toLowerCase();
  const hasQuery = qLower.length > 0;
  const matchedPeople = data.people.filter((p) => p.name.toLowerCase().includes(qLower) || p.handle.toLowerCase().includes(qLower) || p.bio.toLowerCase().includes(qLower));
  const matchedPosts  = data.posts.filter((p) => p.text.toLowerCase().includes(qLower) || p.user.toLowerCase().includes(qLower));
  const matchedGroups = data.groups.filter((g) => (g.name || '').toLowerCase().includes(qLower) || (g.category || '').toLowerCase().includes(qLower));
  const matchedEvents = data.events.filter((ev) => (ev.title || '').toLowerCase().includes(qLower) || (ev.location || '').toLowerCase().includes(qLower));

  const toggleFollow = async (targetUid) => {
    const next = !following[targetUid];
    setFollowing((prev) => ({ ...prev, [targetUid]: next }));
    if (!user?.uid || !db) return;
    try {
      const fid = `${user.uid}_${targetUid}`;
      if (next) {
        await Promise.all([
          setDoc(doc(db, 'users', user.uid, 'following', targetUid), { followedAt: serverTimestamp() }),
          setDoc(doc(db, 'follows', fid), { followerId: user.uid, followeeId: targetUid, createdAt: serverTimestamp() }),
        ]);
        showToast('Following!', 'success');
      } else {
        await Promise.all([
          deleteDoc(doc(db, 'users', user.uid, 'following', targetUid)),
          deleteDoc(doc(db, 'follows', fid)),
        ]);
        showToast('Unfollowed', 'info');
      }
    } catch (e) { console.warn('[SearchPage] follow:', e.message); }
  };

  return (
    <div style={{ background:'#0a0a18', minHeight:'100vh', paddingBottom:80 }}>

      {/* ── Top tab bar: Search | Trending | Discover ── */}
      <div style={{ display:'flex', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
        {TOP_TABS.map(t => (
          <button key={t} onClick={() => setTopTab(t)} style={{
            flex:1, padding:'13px 4px', fontSize:14, fontWeight: topTab===t ? 700 : 500,
            color: topTab===t ? '#818cf8' : '#64748b',
            borderBottom: topTab===t ? '2.5px solid #6366f1' : '2.5px solid transparent',
            background:'none', border:'none',
            cursor:'pointer', transition:'all 0.15s',
          }}>{t}</button>
        ))}
      </div>

      {/* ══════════ SEARCH tab ══════════ */}
      {topTab === 'Search' && (
        <>
          {/* Search Bar */}
          <div style={{ padding:'14px 16px', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, background:'rgba(255,255,255,0.07)', borderRadius:14, padding:'10px 14px', border:'1px solid rgba(255,255,255,0.10)' }}>
              <span style={{ fontSize:18 }}>🔍</span>
              <input value={query} onChange={e => setQuery(e.target.value)}
                placeholder="Search people, posts, groups…"
                style={{ flex:1, background:'none', border:'none', outline:'none', color:'#f1f5f9', fontSize:15 }}
                autoFocus />
              {hasQuery && <span style={{ color:'#64748b', cursor:'pointer', fontSize:18 }} onClick={() => setQuery('')}>✕</span>}
            </div>
          </div>

          {/* Filter Tabs (only when typing) */}
          {hasQuery && (
            <div style={{ display:'flex', borderBottom:'1px solid rgba(255,255,255,0.06)', overflowX:'auto' }}>
              {CATEGORIES.map(c => (
                <div key={c} onClick={() => setActiveTab(c)} style={{ padding:'10px 16px', fontSize:13, fontWeight: activeTab===c?700:500, color: activeTab===c?'#6366f1':'#64748b', borderBottom: activeTab===c?'2px solid #6366f1':'2px solid transparent', cursor:'pointer', whiteSpace:'nowrap' }}>{c}</div>
              ))}
            </div>
          )}

          {!hasQuery ? (
            <div style={{ padding:'16px' }}>
              {data.hashtags.length > 0 && (
                <>
                  <div style={{ fontSize:13, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:10 }}>Quick trending</div>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:20 }}>
                    {data.hashtags.slice(0,6).map(t => (
                      <span key={t.tag} onClick={() => setQuery(t.tag)} style={{ background:`${t.color}22`, color:t.color, border:`1px solid ${t.color}44`, padding:'6px 14px', borderRadius:20, fontSize:13, fontWeight:600, cursor:'pointer' }}>{t.tag}</span>
                    ))}
                  </div>
                </>
              )}
              <div style={{ fontSize:13, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:10 }}>Discover</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                {DISCOVER.map(d => (
                  <div key={d.label} onClick={() => setQuery(d.label)} style={{ borderRadius:16, background:d.color, padding:'18px 14px', cursor:'pointer' }}>
                    <div style={{ fontSize:26 }}>{d.emoji}</div>
                    <div style={{ color:'white', fontWeight:700, fontSize:15, marginTop:4 }}>{d.label}</div>
                    <div style={{ color:'rgba(255,255,255,0.6)', fontSize:11, marginTop:2 }}>{d.count}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ padding:'16px' }}>
              {loading && <div style={{ color:'#64748b', textAlign:'center', padding:24 }}>Searching…</div>}
              {!loading && (activeTab==='All'||activeTab==='People') && matchedPeople.length > 0 && (
                <>
                  <div style={{ fontSize:12, fontWeight:700, color:'#475569', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:10 }}>People ({matchedPeople.length})</div>
                  {matchedPeople.slice(0,15).map(p => (
                    <div key={p.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
                      <div onClick={() => navigate(`/profile/${p.id}`)} style={{ width:44, height:44, borderRadius:'50%', background:p.color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, fontWeight:700, color:'#fff', cursor:'pointer', overflow:'hidden' }}>
                        {p.photoURL ? <img src={p.photoURL} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : p.emoji}
                      </div>
                      <div style={{ flex:1, cursor:'pointer' }} onClick={() => navigate(`/profile/${p.id}`)}>
                        <div style={{ fontWeight:700, color:'#f1f5f9', fontSize:14 }}>{p.name}</div>
                        <div style={{ color:'#64748b', fontSize:12 }}>{p.handle} · {p.followers} followers</div>
                      </div>
                      <button onClick={() => toggleFollow(p.id)} style={{ background: following[p.id]?'rgba(255,255,255,0.07)':'linear-gradient(135deg,#6366f1,#ec4899)', color: following[p.id]?'#94a3b8':'white', border: following[p.id]?'1px solid rgba(255,255,255,0.12)':'none', borderRadius:20, padding:'6px 14px', fontSize:12, fontWeight:600, cursor:'pointer' }}>
                        {following[p.id]?'Following':'Follow'}
                      </button>
                    </div>
                  ))}
                </>
              )}
              {!loading && (activeTab==='All'||activeTab==='Posts') && matchedPosts.length > 0 && (
                <>
                  <div style={{ fontSize:12, fontWeight:700, color:'#475569', textTransform:'uppercase', letterSpacing:'0.06em', margin:'16px 0 10px' }}>Posts ({matchedPosts.length})</div>
                  {matchedPosts.slice(0,15).map(p => (
                    <div key={p.id} onClick={() => navigate(`/post/${p.id}`)} style={{ background:'rgba(255,255,255,0.05)', borderRadius:14, padding:14, marginBottom:10, cursor:'pointer', border:'1px solid rgba(255,255,255,0.08)' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                        <div style={{ width:32, height:32, borderRadius:'50%', background:p.color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, color:'#fff', fontWeight:700 }}>{p.emoji}</div>
                        <span style={{ fontWeight:700, color:'#e2e8f0', fontSize:13 }}>{p.user}</span>
                        <span style={{ color:'#64748b', fontSize:12, marginLeft:'auto' }}>{p.time}</span>
                      </div>
                      <div style={{ color:'#cbd5e1', fontSize:14, lineHeight:1.4 }}>{p.text}</div>
                      <div style={{ color:'#64748b', fontSize:12, marginTop:8 }}>❤️ {p.likes} likes</div>
                    </div>
                  ))}
                </>
              )}
              {!loading && (activeTab==='All'||activeTab==='Groups') && matchedGroups.length > 0 && (
                <>
                  <div style={{ fontSize:12, fontWeight:700, color:'#475569', textTransform:'uppercase', letterSpacing:'0.06em', margin:'16px 0 10px' }}>Groups ({matchedGroups.length})</div>
                  {matchedGroups.slice(0,10).map(g => (
                    <div key={g.id} onClick={() => navigate(`/groups/${g.id}`)} style={{ background:'rgba(255,255,255,0.05)', borderRadius:14, padding:12, marginBottom:8, cursor:'pointer', display:'flex', alignItems:'center', gap:12 }}>
                      <div style={{ fontSize:24 }}>{g.emoji || '👥'}</div>
                      <div><div style={{ fontWeight:700, color:'#f1f5f9', fontSize:14 }}>{g.name}</div><div style={{ fontSize:12, color:'#64748b' }}>{g.category || 'Group'}</div></div>
                    </div>
                  ))}
                </>
              )}
              {!loading && (activeTab==='All'||activeTab==='Events') && matchedEvents.length > 0 && (
                <>
                  <div style={{ fontSize:12, fontWeight:700, color:'#475569', textTransform:'uppercase', letterSpacing:'0.06em', margin:'16px 0 10px' }}>Events ({matchedEvents.length})</div>
                  {matchedEvents.slice(0,10).map(ev => (
                    <div key={ev.id} onClick={() => navigate(`/events/${ev.id}`)} style={{ background:'rgba(255,255,255,0.05)', borderRadius:14, padding:12, marginBottom:8, cursor:'pointer', display:'flex', alignItems:'center', gap:12 }}>
                      <div style={{ fontSize:24 }}>📅</div>
                      <div><div style={{ fontWeight:700, color:'#f1f5f9', fontSize:14 }}>{ev.title}</div><div style={{ fontSize:12, color:'#64748b' }}>{ev.location || ev.date || 'Event'}</div></div>
                    </div>
                  ))}
                </>
              )}
              {!loading && matchedPeople.length===0 && matchedPosts.length===0 && matchedGroups.length===0 && matchedEvents.length===0 && (
                <div style={{ textAlign:'center', padding:'48px 16px', color:'#64748b' }}>
                  <div style={{ fontSize:40, marginBottom:10 }}>🔍</div>
                  <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:4 }}>No results for "{query}"</div>
                  <div style={{ fontSize:13 }}>Try a different name, keyword, or hashtag</div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ══════════ TRENDING tab (real Firestore hashtags + top posts) ══════════ */}
      {topTab === 'Trending' && (
        <div style={{ padding:'16px' }}>
          <div style={{ fontSize:13, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:12 }}>Trending Hashtags</div>
          {data.hashtags.length === 0 ? (
            <div style={{ color:'#64748b', fontSize:13, marginBottom:20 }}>No trending hashtags yet — post with #hashtags!</div>
          ) : data.hashtags.map((t, i) => (
            <div key={t.tag} onClick={() => { setTopTab('Search'); setQuery(t.tag); }} style={{ display:'flex', alignItems:'center', gap:14, padding:'12px 0', borderBottom:'1px solid rgba(255,255,255,0.05)', cursor:'pointer' }}>
              <div style={{ width:38, height:38, borderRadius:10, background:`${t.color}22`, border:`1px solid ${t.color}44`, display:'flex', alignItems:'center', justifyContent:'center', color:t.color, fontWeight:800, fontSize:13 }}>#{i+1}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700, fontSize:14, color:'#f1f5f9' }}>{t.tag}</div>
                <div style={{ fontSize:12, color:'#64748b' }}>{t.posts} posts</div>
              </div>
              <span style={{ color:'#334155', fontSize:18 }}>›</span>
            </div>
          ))}

          <div style={{ fontSize:13, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginTop:24, marginBottom:12 }}>Top Posts</div>
          {data.posts.length === 0 ? (
            <div style={{ color:'#64748b', fontSize:13 }}>No posts yet</div>
          ) : [...data.posts].sort((a, b) => (b.likes || 0) - (a.likes || 0)).slice(0, 8).map(p => (
            <div key={p.id} onClick={() => navigate(`/post/${p.id}`)} style={{ background:'rgba(255,255,255,0.05)', borderRadius:14, padding:14, marginBottom:10, cursor:'pointer', border:'1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                <div style={{ width:36, height:36, borderRadius:'50%', background:p.color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, color:'#fff', fontWeight:700 }}>{p.emoji}</div>
                <span style={{ fontWeight:700, color:'#e2e8f0', fontSize:13 }}>{p.user}</span>
                <span style={{ color:'#64748b', fontSize:11, marginLeft:'auto' }}>{p.time}</span>
              </div>
              <div style={{ color:'#cbd5e1', fontSize:14, lineHeight:1.4 }}>{p.text}</div>
              <div style={{ color:'#64748b', fontSize:12, marginTop:8 }}>❤️ {p.likes} likes</div>
            </div>
          ))}
        </div>
      )}

      {/* ══════════ DISCOVER tab ══════════ */}
      {topTab === 'Discover' && (
        <div style={{ padding:'16px' }}>
          <div style={{ fontSize:13, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:12 }}>Browse by Category</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            {DISCOVER.map(d => (
              <div key={d.label} onClick={() => { setTopTab('Search'); setQuery(d.label); }} style={{ borderRadius:18, background:d.color, padding:'22px 16px', cursor:'pointer' }}>
                <div style={{ fontSize:30 }}>{d.emoji}</div>
                <div style={{ color:'white', fontWeight:700, fontSize:16, marginTop:6 }}>{d.label}</div>
                <div style={{ color:'rgba(255,255,255,0.65)', fontSize:12, marginTop:3 }}>{d.count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
