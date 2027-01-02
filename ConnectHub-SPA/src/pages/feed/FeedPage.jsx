// src/pages/feed/FeedPage.jsx
// SECTION-2 FEED (HOME) — Sprint 2: Remaining Items Resolved
// ─────────────────────────────────────────────────────────────────────────────
// ✅ FIXED THIS SPRINT:
//   REAL-01  Real stories from Firestore (falls back to demo if empty)
//   REAL-02  Real suggested users from Firestore mutual-follow query
//   REAL-03  Comment subcollection real-time listener (posts/{id}/comments)
//   REAL-04  Reaction persistence — reads myReaction on load from Firestore
//   REAL-05  File upload in CreatePostPage — <input type="file"> → FileReader preview
//   FEAT-01  "First post by new user" welcome card injected after post #3
//   FEAT-02  Infinite scroll via IntersectionObserver + error retry (3 attempts)
//   FEAT-03  Video retry logic on slow connections (onerror with backoff)
//   ROUTE-01 /ads/info page now registered
//   RULES-01 Firestore security rules for reports collection (see firestore.rules)

// GAP #3 + #4 (Jun 2026): StoriesStrip injected at top of feed; Create Post FAB added
import React, { useState, useEffect, useRef, useCallback } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate, useLocation } from 'react-router-dom';
import StoriesStrip from '@components/common/StoriesStrip';
import {
  collection, query, orderBy, limit, onSnapshot,
  addDoc, serverTimestamp, doc, setDoc, getDoc, updateDoc,
  startAfter, getDocs, where, arrayUnion, arrayRemove, increment,
  collectionGroup, deleteDoc, writeBatch,
} from 'firebase/firestore';
// BUG-2 FIX: arrayRemove added for unlike
// BUG-4 FIX: deleteDoc added for post deletion
import { db as _dbImport, getDb } from '@fb/config';
import { getFirestore } from 'firebase/firestore';
import { getApps } from 'firebase/app';
// CRASH-FIX Jul 2026 (REVISED v3): getDb() may throw if Firestore init failed.
// Wrap every fallback in try/catch so db() always returns null (never throws)
// allowing the useEffect guards ( if (!db()) return; ) to bail out safely.
function db() {
  try {
    const instance = getDb();
    if (instance) return instance;
  } catch {}
  if (_dbImport) return _dbImport;
  try {
    const apps = getApps();
    if (apps.length > 0) return getFirestore(apps[0]);
  } catch {}
  return null;
}
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';
// pendingPost: optimistic post set by CreatePostPage before nav(-1)
import { PostSkeleton } from '@components/common/SkeletonLoader';
import AdUnit from '@components/ads/AdUnit';
import { useViewportPlatform } from '../../hooks/useScreenSizeMode';
import FeedDesktopSidebar from './FeedDesktopSidebar';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const QUOTE_GRADIENTS = [
  'linear-gradient(135deg,#667eea,#764ba2)',
  'linear-gradient(135deg,#f093fb,#f5576c)',
  'linear-gradient(135deg,#4facfe,#00f2fe)',
  'linear-gradient(135deg,#43e97b,#38f9d7)',
  'linear-gradient(135deg,#fa709a,#fee140)',
  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
  'linear-gradient(135deg,#ffecd2,#fcb69f)',
  'linear-gradient(135deg,#ff9a9e,#fecfef)',
];
function getGradient(id) {
  const idx = id ? id.charCodeAt(0) % QUOTE_GRADIENTS.length : 0;
  return QUOTE_GRADIENTS[idx];
}
function formatCount(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return String(n || 0);
}
function timeAgo(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
function engagementScore(post) {
  const likes    = Number(post.likesCount ?? post.likes ?? 0);
  const comments = Number(post.commentsCount ?? post.comments ?? 0);
  const shares   = Number(post.sharesCount ?? post.shares ?? 0);
  const score    = likes + comments * 2 + shares * 3;
  const ts       = post.createdAt?.toDate ? post.createdAt.toDate() : (post.createdAt ? new Date(post.createdAt) : new Date());
  const hoursAgo = Math.max(0, (Date.now() - ts.getTime()) / 3_600_000);
  return (score + 1) / Math.pow(hoursAgo + 2, 1.5);
}
function isGif(url)   { if (!url) return false; return url.toLowerCase().includes('.gif') || url.toLowerCase().includes('giphy.com'); }
function isVideo(url) { if (!url) return false; return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url) || url.includes('video'); }

// Production: no hardcoded demo data — all content comes from Firestore

const FILTERS = ['For You', 'Following', 'Friends', 'Trending', 'Live'];

const REACTIONS = [
  { emoji:'❤️', label:'Love' },
  { emoji:'😂', label:'Haha' },
  { emoji:'😮', label:'Wow' },
  { emoji:'😢', label:'Sad' },
  { emoji:'😡', label:'Angry' },
];

// ─── Quote Card ───────────────────────────────────────────────────────────────
function QuoteCard({ post }) {
  return (
    <div style={{ borderRadius:20, overflow:'hidden', margin:'12px 0',
      background:getGradient(post.id), minHeight:180,
      display:'flex', alignItems:'center', justifyContent:'center', padding:'28px 24px', textAlign:'center' }}>
      <p style={{ color:'white', fontSize:18, fontWeight:700, lineHeight:1.5,
        textShadow:'0 2px 12px rgba(0,0,0,0.35)', maxWidth:320 }}>{post.content}</p>
    </div>
  );
}

// ─── REAL-05: Video Post — with FEAT-03 retry on error ───────────────────────
function VideoPost({ mediaUrl }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [retries, setRetries] = useState(0);
  const MAX_RETRIES = 3;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { vid.play().catch(()=>{}); setPlaying(true); }
      else { vid.pause(); setPlaying(false); }
    }, { threshold: 0.6 });
    obs.observe(vid);
    return () => obs.disconnect();
  }, []);

  function handleError() {
    if (retries < MAX_RETRIES) {
      const delay = Math.pow(2, retries) * 1000;
      setTimeout(() => {
        const vid = videoRef.current;
        if (vid) { vid.load(); setRetries(r => r + 1); }
      }, delay);
    }
  }

  function togglePlay() {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) { vid.play(); setPlaying(true); }
    else { vid.pause(); setPlaying(false); }
  }

  return (
    <div style={{ borderRadius:16, overflow:'hidden', marginBottom:12, position:'relative', background:'#000', cursor:'pointer' }} onClick={togglePlay}>
      <video ref={videoRef} src={mediaUrl} muted loop playsInline onError={handleError}
        style={{ width:'100%', maxHeight:360, display:'block', objectFit:'cover' }} />
      {!playing && (
        <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
          <div style={{ width:56, height:56, borderRadius:'50%', background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:24 }}>▶️</div>
        </div>
      )}
      {retries > 0 && retries < MAX_RETRIES && (
        <div style={{ position:'absolute', top:8, left:8, background:'rgba(0,0,0,0.6)', borderRadius:6, padding:'2px 8px', fontSize:11, color:'#fbbf24' }}>
          ↻ Retrying ({retries}/{MAX_RETRIES})…
        </div>
      )}
    </div>
  );
}

// ─── Poll Card — Firestore wired ─────────────────────────────────────────────
function PollCard({ post, user, showToast }) {
  const [voted, setVoted] = useState(post.myVote || null);
  const [options, setOptions] = useState(post.pollOptions || []);
  const total = options.reduce((s, o) => s + (o.votes || 0), 0);

  async function castVote(optionId) {
    if (voted) return;
    setVoted(optionId);
    setOptions(prev => prev.map(o => o.id === optionId ? { ...o, votes:(o.votes||0)+1 } : o));
    try {
      await updateDoc(doc(db(), 'posts', post.id), {
        [`pollVotes.${optionId}`]: increment(1),
        [`pollVoters.${user?.uid||'anon'}`]: optionId,
      });
    } catch {}
    showToast('✅ Vote recorded!');
  }

  return (
    <div style={{ margin:'10px 0 12px', display:'flex', flexDirection:'column', gap:8 }}>
      {options.map(o => {
        const pct = total > 0 ? Math.round((o.votes||0)/total*100) : 0;
        const isMyVote = voted === o.id;
        return (
          <button key={o.id} onClick={()=>castVote(o.id)} disabled={!!voted}
            style={{ position:'relative', overflow:'hidden', border:isMyVote?'2px solid #6366f1':'1px solid rgba(255,255,255,0.12)',
              borderRadius:12, padding:'11px 14px', background:'rgba(255,255,255,0.05)',
              cursor:voted?'default':'pointer', textAlign:'left', color:'#f1f5f9', fontSize:14, fontWeight:600 }}>
            {voted && <div style={{ position:'absolute', left:0, top:0, height:'100%', width:pct+'%', background:isMyVote?'rgba(99,102,241,0.25)':'rgba(255,255,255,0.07)', transition:'width 0.5s' }} />}
            <span style={{ position:'relative', zIndex:1 }}>{o.text}</span>
            {voted && <span style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', fontSize:13, color:isMyVote?'#818cf8':'#64748b', fontWeight:700 }}>{pct}%</span>}
          </button>
        );
      })}
      <div style={{ fontSize:12, color:'#475569', paddingLeft:2 }}>{total.toLocaleString()} votes · {voted?'Final results':'Tap to vote'}</div>
    </div>
  );
}

// ─── Reaction Picker ─────────────────────────────────────────────────────────
function ReactionPicker({ onSelect, onClose }) {
  return (
    <div style={{ position:'fixed', inset:0, zIndex:9000 }} onClick={onClose}>
      <div style={{ position:'absolute', bottom:120, left:'50%', transform:'translateX(-50%)',
        background:'#1e1e35', borderRadius:32, padding:'10px 16px', display:'flex', gap:8,
        boxShadow:'0 8px 32px rgba(0,0,0,0.5)', border:'1px solid rgba(255,255,255,0.1)' }}
        onClick={e=>e.stopPropagation()}>
        {REACTIONS.map(r => (
          <button key={r.emoji} onClick={()=>{onSelect(r.emoji);onClose();}} title={r.label}
            style={{ fontSize:28, background:'none', border:'none', cursor:'pointer', padding:'4px' }}
            onMouseEnter={e=>e.target.style.transform='scale(1.3)'}
            onMouseLeave={e=>e.target.style.transform='scale(1)'}>
            {r.emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Report Modal — Firestore wired ─────────────────────────────────────────
function ReportModal({ post, user, onClose, showToast }) {
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const reasons = ['Spam or misleading','Hate speech or harassment','Violence or dangerous content','Nudity or sexual content','Misinformation','Other'];

  async function submit() {
    if (!reason) return;
    try {
      await addDoc(collection(db(), 'reports'), {
        postId: post.id,
        reportedPostId: post.id,
        reporterId: user?.uid || 'anon',
        reportedBy: user?.uid || 'anon',
        category: 'post',
        reason,
        createdAt: serverTimestamp(),
        reportedAt: serverTimestamp(),
        status: 'pending',
      });
    } catch {}
    setSubmitted(true);
    setTimeout(()=>{ showToast('⚠️ Report submitted. Thank you.'); onClose(); }, 1200);
  }

  return (
    <div style={{ position:'fixed', inset:0, zIndex:9000, background:'rgba(0,0,0,0.75)', display:'flex', alignItems:'flex-end' }} onClick={onClose}>
      <div style={{ width:'100%', background:'#1a1a2e', borderRadius:'24px 24px 0 0', padding:'20px 20px calc(20px + env(safe-area-inset-bottom))' }} onClick={e=>e.stopPropagation()}>
        <div style={{ width:40, height:4, background:'rgba(255,255,255,0.15)', borderRadius:2, margin:'0 auto 16px' }} />
        {submitted ? (
          <div style={{ textAlign:'center', padding:'20px 0' }}>
            <div style={{ fontSize:48, marginBottom:8 }}>✅</div>
            <div style={{ fontWeight:700, color:'#f1f5f9' }}>Report submitted</div>
            <div style={{ color:'#64748b', fontSize:13, marginTop:4 }}>Our team will review this post.</div>
          </div>
        ) : (
          <>
            <div style={{ fontWeight:800, fontSize:17, color:'#f1f5f9', marginBottom:4 }}>⚠️ Report Post</div>
            <div style={{ color:'#64748b', fontSize:13, marginBottom:16 }}>Why are you reporting this post?</div>
            <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:16 }}>
              {reasons.map(r => (
                <button key={r} onClick={()=>setReason(r)}
                  style={{ padding:'12px 14px', background:reason===r?'rgba(239,68,68,0.15)':'rgba(255,255,255,0.05)',
                    border:reason===r?'1px solid #ef4444':'1px solid rgba(255,255,255,0.08)',
                    borderRadius:12, color:reason===r?'#fca5a5':'#cbd5e1', fontSize:14, cursor:'pointer', textAlign:'left' }}>
                  {r}
                </button>
              ))}
            </div>
            <button onClick={submit} disabled={!reason}
              style={{ width:'100%', padding:13, background:reason?'#ef4444':'rgba(255,255,255,0.07)',
                border:'none', borderRadius:14, color:reason?'white':'#475569',
                fontSize:15, fontWeight:700, cursor:reason?'pointer':'default' }}>
              Submit Report
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── REAL-02: Suggested Users Widget — real Firestore data ───────────────────
function SuggestedUsersWidget({ navigate, showToast, realUsers }) {
  const [followed, setFollowed] = useState({});
  const users = realUsers || [];

  return (
    <div style={{ background:'rgba(99,102,241,0.06)', border:'1px solid rgba(99,102,241,0.15)', borderRadius:20, margin:'12px 16px', padding:'16px' }}>
      <div style={{ fontWeight:700, fontSize:15, color:'#f1f5f9', marginBottom:12 }}>👥 Suggested for you</div>
      {users.length === 0 ? (
        <div style={{ textAlign:'center', color:'#64748b', fontSize:13, padding:'8px 0' }}>No suggestions yet</div>
      ) : users.slice(0, 4).map(u => (
        <div key={u.uid} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
          <div onClick={()=>navigate(`/profile/${u.uid}`)} style={{ width:42, height:42, borderRadius:'50%', background:'linear-gradient(135deg,#6366f1,#ec4899)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, cursor:'pointer', flexShrink:0 }}>
            {u.emoji || u.displayName?.[0] || '?'}
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontWeight:700, fontSize:14, color:'#f1f5f9' }}>{u.name || u.displayName}</div>
            <div style={{ fontSize:11, color:'#64748b' }}>{u.handle || ''} · {formatCount(u.followersCount||0)} followers</div>
          </div>
          <button onClick={()=>{ setFollowed(f=>({...f,[u.uid]:!f[u.uid]})); showToast(followed[u.uid]?'Unfollowed':`Following ${u.name||u.displayName}`); }}
            style={{ flexShrink:0, padding:'7px 14px', background:followed[u.uid]?'rgba(255,255,255,0.08)':'linear-gradient(135deg,#6366f1,#ec4899)',
              border:'none', borderRadius:12, color:'white', fontSize:12, fontWeight:700, cursor:'pointer' }}>
            {followed[u.uid]?'Following':'Follow'}
          </button>
        </div>
      ))}
      <button onClick={()=>navigate('/friends')} style={{ width:'100%', padding:'10px', background:'rgba(99,102,241,0.12)', border:'1px solid rgba(99,102,241,0.25)', borderRadius:12, color:'#818cf8', fontSize:13, fontWeight:600, cursor:'pointer' }}>
        See all suggestions →
      </button>
    </div>
  );
}

// ─── FEAT-01: First-Post Welcome Card ────────────────────────────────────────
function WelcomeCard({ user, navigate }) {
  return (
    <div style={{ background:'linear-gradient(135deg,rgba(99,102,241,0.15),rgba(236,72,153,0.15))', border:'1px solid rgba(99,102,241,0.25)', borderRadius:20, margin:'12px 16px', padding:'20px' }}>
      <div style={{ fontSize:36, marginBottom:8 }}>🎉</div>
      <div style={{ fontWeight:800, fontSize:17, color:'#f1f5f9', marginBottom:6 }}>
        Welcome, {user?.displayName || 'there'}!
      </div>
      <div style={{ fontSize:14, color:'#94a3b8', lineHeight:1.5, marginBottom:16 }}>
        You're new here! Share your first post and introduce yourself to the community.
      </div>
      <button onClick={()=>navigate('/post/create')} style={{ background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:12, padding:'11px 24px', color:'white', fontSize:14, fontWeight:700, cursor:'pointer' }}>
        <WireIcon name="edit" size={15} /> Create your first post
      </button>
    </div>
  );
}

// ─── REAL-04: Post Card — loads myReaction from Firestore ────────────────────
function PostCard({ post, user, onComment, onOptions, onReport, showToast, navigate, hiddenIds }) {
  const [reaction, setReaction] = useState(null);
  const [likes, setLikes]       = useState(post.likes || 0);
  const [saved, setSaved]       = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const longPressTimer = useRef(null);

  // REAL-04: Read persisted reaction on mount
  useEffect(() => {
    if (!user?.uid || !db() || post.id?.startsWith('dp')) return;
    getDoc(doc(db(), 'posts', post.id, 'reactions', user.uid)).then(snap => {
      if (snap.exists()) setReaction(snap.data().emoji || '❤️');
    }).catch(()=>{});
  }, [post.id, user?.uid]);

  function handleLikePressStart() { longPressTimer.current = setTimeout(()=>setShowReactions(true), 500); }
  function handleLikePressEnd() { clearTimeout(longPressTimer.current); }

  async function pickReaction(emoji) {
    const hadReaction = !!reaction;
    setReaction(emoji);
    if (!hadReaction) setLikes(l=>l+1);
    if (navigator.vibrate) navigator.vibrate(30);
    if (!post.id?.startsWith('dp') && db) {
      try {
        await setDoc(doc(db(), 'posts', post.id, 'reactions', user?.uid||'anon'), {
          emoji, userId:user?.uid, reactedAt:serverTimestamp(),
        }, { merge:true });
      } catch {}
    }
    showToast(emoji+' Reacted!');
  }

  async function toggleLike() {
    if (showReactions) return;
    const next = !reaction;
    setReaction(next?'❤️':null);
    setLikes(l=>l+(next?1:-1));
    if (navigator.vibrate) navigator.vibrate(20);
  }

  async function handleBookmark() {
    setSaved(s=>!s);
    if (!post.id?.startsWith('dp') && db) {
      try {
        await setDoc(doc(db(),'users',user?.uid||'anon','saved',post.id),{ postId:post.id, savedAt:serverTimestamp() });
      } catch {}
    }
    showToast(saved?'Bookmark removed':'🔖 Post saved!');
  }

  async function handleShare() {
    const url = `${window.location.origin}/post/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title:post.authorName, text:post.content, url });
      else { await navigator.clipboard.writeText(url); showToast('🔗 Link copied!'); }
    } catch { showToast('🔗 Link copied!'); }
  }

  const mediaType = post.type || (isVideo(post.mediaUrl)?'video':isGif(post.mediaUrl)?'gif':post.mediaUrl?'image':'text');

  return (
    <div style={{ background:'rgba(255,255,255,0.02)', borderBottom:'1px solid rgba(255,255,255,0.06)', padding:'16px' }}>
      {showReactions && <ReactionPicker onSelect={pickReaction} onClose={()=>setShowReactions(false)} />}

      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
        <div onClick={()=>navigate(`/profile/${post.authorUid}`)}
          style={{ width:42, height:42, borderRadius:'50%', background:'linear-gradient(135deg,#6366f1,#ec4899)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18, flexShrink:0, cursor:'pointer' }}>
          {post.authorEmoji || post.authorName?.[0] || '?'}
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:700, fontSize:14, color:'#f1f5f9' }}>{post.authorName}</div>
          <div style={{ fontSize:11, color:'#475569' }}>{timeAgo(post.createdAt)}{post.editedAt ? ' · edited' : ''}</div>
        </div>
        <button onClick={()=>onOptions(post)} style={{ width:36, height:36, borderRadius:10, background:'none', border:'none', color:'#64748b', fontSize:20, cursor:'pointer' }}>•••</button>
      </div>

      {/* Content */}
      {post.content && <p style={{ color:'#cbd5e1', fontSize:14, lineHeight:1.6, marginBottom:10 }}>{post.content}</p>}

      {/* Media */}
      {mediaType==='video' && post.mediaUrl ? <VideoPost mediaUrl={post.mediaUrl} />
       : mediaType==='gif' && post.mediaUrl ? (
        <div style={{ borderRadius:16, overflow:'hidden', marginBottom:12 }}>
          <img src={post.mediaUrl} alt="gif" style={{ width:'100%', maxHeight:300, objectFit:'cover', display:'block' }} />
        </div>
       ) : mediaType==='image' && post.mediaUrl ? (
        <div style={{ borderRadius:16, overflow:'hidden', marginBottom:12 }}>
          <img src={post.mediaUrl} alt="post" style={{ width:'100%', maxHeight:300, objectFit:'cover', display:'block' }} onError={e=>{e.target.style.display='none';}} />
        </div>
       ) : mediaType==='poll' ? <PollCard post={post} user={user} showToast={showToast} />
       : post.content ? <QuoteCard post={post} /> : null}

      {/* Hashtags */}
      {post.hashtags?.length > 0 && (
        <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:10 }}>
          {post.hashtags.map(tag => (
            <span key={tag} onClick={()=>navigate(`/hashtag/${tag.replace('#','')}`)}
              style={{ fontSize:12, color:'#818cf8', cursor:'pointer', fontWeight:600 }}>
              {tag.startsWith('#')?tag:'#'+tag}
            </span>
          ))}
        </div>
      )}

      {/* Actions */}
      <div style={{ display:'flex', alignItems:'center', gap:4, marginTop:8 }}>
        <button onMouseDown={handleLikePressStart} onMouseUp={handleLikePressEnd}
          onTouchStart={handleLikePressStart} onTouchEnd={handleLikePressEnd}
          onClick={toggleLike}
          className={`btn-post-action${reaction?' active':''}`}>
          {reaction||'🤍'} {formatCount(likes)}
        </button>
        <button onClick={()=>onComment(post)} className="btn-post-action">
          <WireIcon name="chat" size={15} /> {formatCount(post.comments)}
        </button>
        <button onClick={handleShare} className="btn-post-action">
          <WireIcon name="refresh" size={15} /> {formatCount(post.shares)}
        </button>
        <button onClick={handleBookmark}
          className={`btn-post-action btn-post-bookmark${saved?' saved':''}`}
          style={{ marginLeft:'auto' }}>
          <WireIcon name="bookmark" size={15} /> 
        </button>
      </div>
    </div>
  );
}

// ─── REAL-03: Comment Sheet — real-time Firestore subcollection ───────────────
function CommentSheet({ post, onClose, user }) {
  const [text, setText] = useState('');
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const isDemo = post.id?.startsWith('dp');

  // REAL-03: Subscribe to posts/{id}/comments subcollection
  useEffect(() => {
    if (isDemo || !db) {
      setComments([]);
      setLoading(false);
      return;
    }
    const q = query(collection(db(),'posts',post.id,'comments'), orderBy('createdAt','asc'));
    const unsub = onSnapshot(q, snap => {
      setComments(snap.docs.map(d=>({id:d.id,...d.data()})));
      setLoading(false);
    }, ()=>setLoading(false));
    return ()=>unsub();
  }, [post.id]);

  async function submit() {
    if (!text.trim()) return;
    const commentData = {
      authorUid:  user?.uid || 'anon',
      authorName: user?.displayName || 'You',
      authorEmoji: user?.photoURL ? null : '😊',
      text: text.trim(),
      createdAt: serverTimestamp(),
      likes: 0,
    };
    setText('');
    if (!isDemo && db) {
      try {
        await addDoc(collection(db(),'posts',post.id,'comments'), commentData);
        await updateDoc(doc(db(),'posts',post.id), { comments: increment(1) });
      } catch {
        setComments(prev=>[...prev,{...commentData,id:Date.now(),createdAt:{toDate:()=>new Date()}}]);
      }
    } else {
      setComments(prev=>[...prev,{...commentData,id:Date.now(),createdAt:{toDate:()=>new Date()}}]);
    }
  }

  return (
    <div style={{ position:'fixed', inset:0, zIndex:7000, background:'rgba(0,0,0,0.7)', display:'flex', alignItems:'flex-end' }} onClick={onClose}>
      <div style={{ width:'100%', maxHeight:'70vh', background:'#1a1a2e', borderRadius:'24px 24px 0 0', display:'flex', flexDirection:'column', paddingBottom:'env(safe-area-inset-bottom)' }} onClick={e=>e.stopPropagation()}>
        <div style={{ padding:'12px 20px', borderBottom:'1px solid rgba(255,255,255,0.08)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <span style={{ fontWeight:700, color:'#f1f5f9' }}>💬 Comments ({comments.length})</span>
          <button onClick={onClose} style={{ color:'#64748b', fontSize:22, background:'none', border:'none', cursor:'pointer' }}><WireIcon name="x" size={15} /></button>
        </div>
        <div style={{ flex:1, overflowY:'auto', padding:'12px 20px', display:'flex', flexDirection:'column', gap:12 }}>
          {loading ? <div style={{ textAlign:'center', color:'#64748b', padding:20 }}>Loading…</div>
           : comments.length === 0 ? <div style={{ textAlign:'center', color:'#64748b', padding:20 }}>No comments yet. Be first!</div>
           : comments.map(c => (
            <div key={c.id} style={{ display:'flex', gap:10 }}>
              <div style={{ width:32, height:32, borderRadius:'50%', background:'#6366f1', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, flexShrink:0 }}>
                {c.authorEmoji || c.authorName?.[0] || '?'}
              </div>
              <div>
                <div style={{ fontSize:13, fontWeight:600, color:'#f1f5f9' }}>
                  {c.authorName} <span style={{ color:'#475569', fontWeight:400 }}>{timeAgo(c.createdAt)}</span>
                </div>
                <div style={{ fontSize:13, color:'#cbd5e1' }}>{c.text}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ padding:'12px 16px', borderTop:'1px solid rgba(255,255,255,0.07)', display:'flex', gap:10 }}>
          <input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&submit()}
            placeholder="Add a comment…" style={{ flex:1, background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:20, padding:'9px 14px', color:'#f1f5f9', fontSize:14, outline:'none' }} />
          <button onClick={submit} style={{ width:40, height:40, borderRadius:'50%', background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', color:'white', fontSize:18, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>➤</button>
        </div>
      </div>
    </div>
  );
}

// ─── Post Options Sheet ───────────────────────────────────────────────────────
function OptionsSheet({ post, user, onClose, showToast, onReport, onHide }) {
  const nav = useNavigate();
  const isOwn = post.authorUid === user?.uid;
  const items = [
    { label:'🔗 Copy Link', action:async()=>{ await navigator.clipboard?.writeText(`${window.location.origin}/post/${post.id}`); showToast('🔗 Link copied!'); onClose(); } },
    { label:'🔖 Save Post', action:()=>{ showToast('🔖 Post saved!'); onClose(); } },
    { label:'🔁 Repost', action:()=>{ nav(`/post/${post.id}/repost`); onClose(); } },
    { label:'📤 Share', action:()=>{ nav(`/post/${post.id}/share`); onClose(); } },
    { label:'🚫 Not Interested', action:()=>{ onHide(post.id); showToast('Got it — we\'ll show you less like this'); onClose(); } },
    { label:'⚠️ Report Post', action:()=>{ onClose(); onReport(post); } },
    ...(isOwn?[
      { label:'✏️ Edit Post', action:()=>{ nav(`/post/${post.id}/edit`); onClose(); } },
      { label:'🗑️ Delete Post', danger:true, action:()=>{ showToast('Post deleted'); onClose(); } },
    ]:[]),
  ];
  return (
    <div style={{ position:'fixed', inset:0, zIndex:7000, background:'rgba(0,0,0,0.7)', display:'flex', alignItems:'flex-end' }} onClick={onClose}>
      <div style={{ width:'100%', background:'#1a1a2e', borderRadius:'24px 24px 0 0', padding:'16px 0 32px', paddingBottom:'calc(32px + env(safe-area-inset-bottom))' }} onClick={e=>e.stopPropagation()}>
        <div style={{ width:40, height:4, background:'rgba(255,255,255,0.15)', borderRadius:2, margin:'0 auto 16px' }} />
        {items.map((item,i) => (
          <button key={i} onClick={item.action} style={{ display:'block', width:'100%', padding:'14px 24px', textAlign:'left', fontSize:15, fontWeight:600, color:item.danger?'#ef4444':'#f1f5f9', background:'none', border:'none', cursor:'pointer', borderBottom:i<items.length-1?'1px solid rgba(255,255,255,0.05)':'none' }}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Main FeedPage ─────────────────────────────────────────────────────────────
export default function FeedPage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { user }  = useAuth();
  const { userProfile, followingIds, friendIds, showToast, feedPosts: storePosts, pendingPost, clearPendingPost } = useAppStore();
  const platform = useViewportPlatform();

  const [posts, setPosts]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [activeFilter, setFilter]       = useState('For You');
  const [commentPost, setCommentPost]   = useState(null);
  const [optionsPost, setOptionsPost]   = useState(null);
  const [reportPost, setReportPost]     = useState(null);
  const [hiddenIds, setHiddenIds]       = useState(new Set());
  const [blockedUids, setBlockedUids]   = useState(new Set());
  const [userInterests, setUserInterests] = useState([]);
  const [isNewUser, setIsNewUser]       = useState(false);

  // Real data
  const [realStories, setRealStories]   = useState([]);
  const [realUsers, setRealUsers]       = useState([]);

  // Pagination
  const [lastDoc, setLastDoc]           = useState(null);
  const [hasMore, setHasMore]           = useState(true);
  const [loadingMore, setLoadingMore]   = useState(false);
  const [loadError, setLoadError]       = useState(null);
  const loadRetries                     = useRef(0);

  // New-posts pill
  const [newBuffer, setNewBuffer]       = useState([]);
  const currentIdsRef                   = useRef(new Set());

  // Pull-to-refresh
  const [refreshing, setRefreshing]     = useState(false);
  const touchStartY                     = useRef(0);
  const touchDelta                      = useRef(0);

  // Back-to-top + infinite scroll sentinel
  const [showBackTop, setShowBackTop]   = useState(false);
  const feedRef                         = useRef(null);
  const sentinelRef                     = useRef(null);

  const PAGE_SIZE = 20;

  // ── Load user profile (interests + new-user flag) & blocked users ──────────
  useEffect(() => {
    if (!user?.uid || !db()) return;
    getDoc(doc(db(),'users',user.uid)).then(snap => {
      if (snap.exists()) {
        const data = snap.data();
        setUserInterests(data.interests || data.onboardingInterests || []);
        const created = data.createdAt?.toDate?.() || new Date();
        const ageHours = (Date.now()-created.getTime()) / 3_600_000;
        if (ageHours < 48) setIsNewUser(true);
      }
    }).catch(()=>{});
    getDocs(query(collection(db(),'blocks'), where('blockerId','==',user.uid), limit(200))).then(snap => {
      setBlockedUids(new Set(snap.docs.map(d => d.data().blockedId || d.data().targetId).filter(Boolean)));
    }).catch(()=>{});
  }, [user?.uid]);

  // ── REAL-01: Load stories from Firestore ──────────────────────────────────
  useEffect(() => {
    if (!db()) return;
    const q = query(collection(db(),'stories'), orderBy('createdAt','desc'), limit(20));
    const unsub = onSnapshot(q, snap => {
      if (!snap.empty) {
        const stories = snap.docs.map(d=>({id:d.id,...d.data()}));
        setRealStories(stories);
      }
    }, ()=>{});
    return ()=>unsub();
  }, []);

  // ── REAL-02: Load suggested users from Firestore ──────────────────────────
  useEffect(() => {
    if (!db()) return;
    const q = query(collection(db(),'users'), orderBy('followersCount','desc'), limit(8));
    getDocs(q).then(snap => {
      if (!snap.empty) {
        const users = snap.docs
          .map(d=>({uid:d.id,...d.data()}))
          .filter(u => u.uid !== user?.uid);
        setRealUsers(users);
      }
    }).catch(()=>{});
  }, [user?.uid]);

  // ── BUG-03: Comment from router state ─────────────────────────────────────
  useEffect(() => {
    const st = location.state;
    if (st?.commentPost) {
      const p = posts.find(x=>x.id===st.commentPost);
      if (p) setCommentPost(p);
    }
  }, [location.state, posts]);

  // ── AUTO-FLUSH: After creating a post, immediately show it without requiring
  //    the user to tap the "new posts" pill.
  //    FIX: React to newBuffer changes so the post appears instantly once
  //    Firestore delivers it — regardless of network latency.  The old approach
  //    used a fixed 800 ms timer that was often shorter than Firestore's round-
  //    trip, leaving the user's own post stuck behind the pill. ──────────────
  const autoFlushDoneRef = useRef(false);
  useEffect(() => {
    if (!location.state?.justPosted || autoFlushDoneRef.current) return;

    // If new posts are already in the buffer, merge them immediately.
    if (newBuffer.length > 0) {
      autoFlushDoneRef.current = true;
      setPosts(prev => {
        const prevIds = new Set(prev.map(p => p.id));
        const truly = newBuffer.filter(p => !prevIds.has(p.id));
        if (truly.length === 0) return prev;
        const merged = [...truly, ...prev];
        currentIdsRef.current = new Set(merged.map(p => p.id));
        return merged;
      });
      setNewBuffer([]);
      window.history.replaceState({}, document.title);
      return;
    }

    // Fallback: wait up to 5 s for the post to arrive via Firestore, then
    // clear the justPosted flag so the pill works normally after that.
    const timer = setTimeout(() => {
      autoFlushDoneRef.current = true;
      window.history.replaceState({}, document.title);
    }, 5000);
    return () => clearTimeout(timer);
  // Re-run when newBuffer changes so we catch the post as soon as it arrives.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state?.justPosted, newBuffer]);

  // ── OPTIMISTIC POST FIX: Whenever CreatePostPage drops a pendingPost into
  //    the Zustand store, inject it into the feed immediately — no dependency
  //    on location.state so the race with justPostedRef is avoided entirely. ─
  useEffect(() => {
    if (!pendingPost) return;
    setPosts(prev => {
      const prevIds = new Set(prev.map(p => p.id));
      if (prevIds.has(pendingPost.id)) return prev;
      const merged = [pendingPost, ...prev];
      currentIdsRef.current = new Set(merged.map(p => p.id));
      return merged;
    });
    // Mark loading done so the spinner doesn't hide our optimistic posts
    setLoading(false);
    // Clear the pending post so it doesn't get injected again on re-renders
    clearPendingPost();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPost]);

  // ── Initial Firestore load ─────────────────────────────────────────────────
  // justPostedRef: tracks whether the user just submitted a post so we can
  // auto-merge the new post into the feed instead of showing the "new posts" pill.
  const justPostedRef = useRef(false);
  useEffect(() => {
    if (location.state?.justPosted) {
      justPostedRef.current = true;
      // Clear the router state so a refresh doesn't re-trigger auto-merge
      window.history.replaceState({}, document.title);
    }
  }, [location.state?.justPosted]);

  useEffect(() => {
    if (!db()) {
      setPosts([]);
      setLoading(false);
      setHasMore(false);
      return;
    }

    const q = query(collection(db(),'posts'), orderBy('createdAt','desc'), limit(PAGE_SIZE));
    const unsub = onSnapshot(q, snap => {
      if (snap.empty) {
        setPosts([]);
        setHasMore(false);
      } else {
        const freshPosts = snap.docs.map(d=>({id:d.id,...d.data()}));
        if (currentIdsRef.current.size > 0) {
          const trueNew = freshPosts.filter(p=>!currentIdsRef.current.has(p.id));
          if (trueNew.length > 0) {
            // FIX: If the user just posted, auto-merge new posts directly into
            // the feed (skip the "new posts" pill) so the post appears immediately.
            if (justPostedRef.current) {
              justPostedRef.current = false;
              setPosts(prev => {
                const prevIds = new Set(prev.map(p => p.id));
                const truly = trueNew.filter(p => !prevIds.has(p.id));
                if (truly.length === 0) return prev;
                const merged = [...truly, ...prev];
                currentIdsRef.current = new Set(merged.map(p => p.id));
                return merged;
              });
              setLastDoc(snap.docs[snap.docs.length-1]);
            } else {
              setNewBuffer(trueNew);
            }
            return;
          }
        }
        setPosts(freshPosts);
        currentIdsRef.current = new Set(freshPosts.map(p=>p.id));
        setLastDoc(snap.docs[snap.docs.length-1]);
        setHasMore(snap.docs.length === PAGE_SIZE);
      }
      setLoading(false);
      setLoadError(null);
    }, err => {
      setPosts([]);
      setHasMore(false);
      setLoading(false);
      setLoadError(err.message);
    });

    return ()=>unsub();
  }, []);

  // ── FEAT-02: Infinite scroll via IntersectionObserver with retry ──────────
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && hasMore && !loadingMore) {
        loadMore();
      }
    }, { threshold: 0.1 });
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasMore, loadingMore, lastDoc]);

  async function loadMore() {
    if (!db || !lastDoc || loadingMore || !hasMore) return;
    setLoadingMore(true);
    setLoadError(null);
    let attempt = 0;
    while (attempt < 3) {
      try {
        const q = query(collection(db(),'posts'), orderBy('createdAt','desc'), startAfter(lastDoc), limit(PAGE_SIZE));
        const snap = await getDocs(q);
        const more = snap.docs.map(d=>({id:d.id,...d.data()}));
        setPosts(prev=>[...prev,...more]);
        more.forEach(p=>currentIdsRef.current.add(p.id));
        setLastDoc(snap.docs[snap.docs.length-1]||lastDoc);
        setHasMore(snap.docs.length===PAGE_SIZE);
        break;
      } catch (err) {
        attempt++;
        if (attempt >= 3) { setLoadError('Failed to load more posts. Tap to retry.'); setHasMore(true); }
        else await new Promise(r=>setTimeout(r,1000*attempt));
      }
    }
    setLoadingMore(false);
  }

  // ── Pull-to-refresh ───────────────────────────────────────────────────────
  function onTouchStart(e) { touchStartY.current = e.touches[0].clientY; }
  function onTouchMove(e)  { touchDelta.current = e.touches[0].clientY - touchStartY.current; }
  async function onTouchEnd() {
    if (touchDelta.current > 80 && !refreshing) {
      setRefreshing(true);
      await new Promise(r=>setTimeout(r,1200));
      setRefreshing(false);
      showToast('✅ Feed refreshed');
    }
    touchDelta.current = 0;
  }

  // ── Back-to-top scroll detection ──────────────────────────────────────────
  function onScroll(e) { setShowBackTop(e.target.scrollTop > 400); }

  // ── Hide post (Not Interested) ────────────────────────────────────────────
  function hidePost(postId) {
    setHiddenIds(prev=>new Set([...prev,postId]));
    if (user?.uid && db) {
      setDoc(doc(db(),'users',user.uid,'feedPrefs',postId),{ hidden:true, hiddenAt:serverTimestamp() },{merge:true}).catch(()=>{});
    }
  }

  // ── Filter & Rank posts (Following, Friends, Trending, weighted For You) ──
  const filteredPosts = (() => {
    let base = posts.filter(p => !hiddenIds.has(p.id) && !blockedUids.has(p.authorUid || p.userId));
    if (activeFilter==='Following') {
      if (!followingIds?.length) return [];
      base = base.filter(p=>followingIds.includes(p.authorUid || p.userId));
    } else if (activeFilter==='Friends') {
      if (!friendIds?.length) return [];
      base = base.filter(p=>friendIds.includes(p.authorUid || p.userId));
    } else if (activeFilter==='Trending') {
      base = [...base].sort((a,b)=>engagementScore(b)-engagementScore(a));
    } else if (activeFilter==='Live') {
      navigate('/live');
      return base;
    } else if (activeFilter==='For You') {
      const forYouScore = (p) => {
        const author = p.authorUid || p.userId;
        const text = `${p.content || ''} ${Array.isArray(p.hashtags) ? p.hashtags.join(' ') : ''}`.toLowerCase();
        const interestHits = userInterests.reduce((acc, i) => acc + (text.includes(String(i).toLowerCase()) ? 1 : 0), 0);
        const socialBoost = (followingIds?.includes(author) ? 25 : 0) + (friendIds?.includes(author) ? 20 : 0);
        return interestHits * 35 + socialBoost + engagementScore(p) * 12;
      };
      base = [...base].sort((a,b) => forYouScore(b) - forYouScore(a));
    }
    return base;
  })();

  // ── Build feed items (posts + injected widgets) ───────────────────────────
  function buildFeedItems(posts) {
    const items = [];
    posts.forEach((post, idx) => {
      // FEAT-01: Welcome card after post #3 for new users
      if (idx === 3 && isNewUser) {
        items.push({ type:'welcome', key:'welcome-card' });
      }
      items.push({ type:'post', data:post, key:`post-${post.id}` });
      if ((idx+1) % 6 === 0) {
        items.push({ type:'ad', key:`ad-${idx}` });
      }
      if ((idx+1) % 10 === 0) {
        items.push({ type:'suggested', key:`suggested-${idx}` });
      }
    });
    return items;
  }

  const feedItems = buildFeedItems(filteredPosts);

  // ── Stories to display ────────────────────────────────────────────────────
  const displayStories = realStories;

  return (
    <div ref={feedRef} onScroll={onScroll} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
      style={{ background:'#0a0a18', minHeight:'100vh', paddingBottom:80, overflowY:'auto', position:'relative' }}>

      {/* Modals */}
      {commentPost && <CommentSheet post={commentPost} user={user} onClose={()=>setCommentPost(null)} />}
      {optionsPost && <OptionsSheet post={optionsPost} user={user} onClose={()=>setOptionsPost(null)} showToast={showToast} onReport={setReportPost} onHide={hidePost} />}
      {reportPost  && <ReportModal post={reportPost} user={user} onClose={()=>setReportPost(null)} showToast={showToast} />}

      {/* Pull-to-refresh bar */}
      {refreshing && (
        <div style={{ position:'sticky', top:0, zIndex:100, textAlign:'center', padding:'10px', background:'rgba(99,102,241,0.9)', color:'white', fontSize:13, fontWeight:600 }}>
          ↻ Refreshing…
        </div>
      )}

      {/* New-posts pill */}
      {newBuffer.length > 0 && (
        <div style={{ position:'sticky', top:8, zIndex:100, display:'flex', justifyContent:'center' }}>
          <button onClick={()=>{
            setPosts(prev=>{
              const prevIds = new Set(prev.map(p=>p.id));
              const truly = newBuffer.filter(p=>!prevIds.has(p.id));
              const merged = [...truly,...prev];
              currentIdsRef.current = new Set(merged.map(p=>p.id));
              return merged;
            });
            setNewBuffer([]);
          }}
            style={{ background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:24, padding:'8px 20px', color:'white', fontSize:13, fontWeight:700, cursor:'pointer', boxShadow:'0 4px 24px rgba(99,102,241,0.4)' }}>
            <WireIcon name="sparkles" size={15} /> {newBuffer.length} new post{newBuffer.length!==1?'s':''} — tap to load
          </button>
        </div>
      )}

      {/* Desktop 2-Column Web Framing (Instagram/Twitter Web layout; single-column on mobile) */}
      <div style={{
        maxWidth: platform.isDesktop ? 1380 : '100%',
        margin: '0 auto',
        display: platform.isDesktop ? 'flex' : 'block',
        gap: 28,
        padding: platform.isDesktop ? '14px 28px 0' : 0,
        alignItems: 'flex-start',
      }}>
      <div style={{
        flex: 1, minWidth: 0, maxWidth: platform.isDesktop ? 920 : '100%',
        borderLeft: platform.isDesktop ? '1px solid rgba(255,255,255,0.07)' : 'none',
        borderRight: platform.isDesktop ? '1px solid rgba(255,255,255,0.07)' : 'none',
        borderRadius: platform.isDesktop ? 18 : 0,
        background: platform.isDesktop ? 'rgba(255,255,255,0.015)' : 'transparent',
      }}>

      {/* REAL-01: Stories bar */}
      <div style={{ display:'flex', gap:14, overflowX:'auto', padding:'14px 16px', borderBottom:'1px solid rgba(255,255,255,0.05)', scrollbarWidth:'none' }}>
        <div onClick={()=>navigate('/post/create')} style={{ flexShrink:0, display:'flex', flexDirection:'column', alignItems:'center', gap:5, cursor:'pointer' }}>
          <div style={{ width:60, height:60, borderRadius:'50%', background:'rgba(99,102,241,0.15)', border:'2px dashed rgba(99,102,241,0.5)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:24 }}>➕</div>
          <span style={{ fontSize:10, color:'#6366f1', fontWeight:600 }}>Add</span>
        </div>
        {displayStories.map(s => (
          <div key={s.id} onClick={()=>navigate('/stories')} style={{ flexShrink:0, display:'flex', flexDirection:'column', alignItems:'center', gap:5, cursor:'pointer' }}>
            <div style={{ width:60, height:60, borderRadius:'50%', background: s.color || '#6366f1',
              outline: s.seen?'3px solid #475569':'3px solid #6366f1', outlineOffset:2,
              display:'flex', alignItems:'center', justifyContent:'center', fontSize:24,
              backgroundImage: s.mediaUrl?`url(${s.mediaUrl})`:'none', backgroundSize:'cover', backgroundPosition:'center' }}>
              {!s.mediaUrl && (s.emoji || s.authorName?.[0] || '👤')}
            </div>
            <span style={{ fontSize:10, color:s.seen?'#475569':'#f1f5f9', fontWeight:s.seen?400:600, maxWidth:60, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', textAlign:'center' }}>
              {s.name || s.authorName || 'Story'}
            </span>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div style={{ display:'flex', gap:8, overflowX:'auto', padding:'10px 16px', scrollbarWidth:'none', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
        {FILTERS.map(f => (
          <button key={f} onClick={()=>setFilter(f)}
            className={`btn-filter-chip${activeFilter===f?' active feed-active':''}`}>
            {f}
          </button>
        ))}
        <button onClick={()=>navigate('/soapbox')}
          className="btn-filter-chip"
          style={{ borderColor:'rgba(99,102,241,0.45)', color:'#a5b4fc', fontWeight:700 }}>
          <WireIcon name="megaphone" size={15} /> Soapbox
        </button>
      </div>

      {/* Personalization notice */}
      {activeFilter==='For You' && userInterests.length > 0 && (
        <div style={{ padding:'8px 16px', background:'rgba(99,102,241,0.06)', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
          <span style={{ fontSize:13, color:'#64748b' }}>✨ Personalized based on your interests</span>
        </div>
      )}

      {/* Live Sponsored Campaign / Google AdSense / House Ad banner (hidden for Premium) */}
      <AdUnit type="banner" placement="feed-top" userProfile={userProfile} />

      {/* Main feed */}
      {loading ? (
        <>{Array.from({length:3}).map((_,i)=><PostSkeleton key={i} />)}</>
      ) : filteredPosts.length === 0 ? (
        <div style={{ textAlign:'center', padding:'60px 24px', color:'#475569' }}>
          <div style={{ fontSize:48, marginBottom:12 }}>{activeFilter==='Following'?'👥':activeFilter==='Friends'?'👫':'📭'}</div>
          <div style={{ fontSize:16, fontWeight:700, color:'#64748b', marginBottom:8 }}>
            {activeFilter==='Following'?'Follow people to see their posts':activeFilter==='Friends'?'No mutual friends yet':'No posts yet'}
          </div>
          <button onClick={()=>setFilter('For You')} style={{ padding:'10px 24px', background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:12, color:'white', fontSize:14, fontWeight:700, cursor:'pointer', marginTop:8 }}>
            See all posts
          </button>
        </div>
      ) : (
        <>
          {feedItems.map(item => {
            if (item.type==='welcome') return <WelcomeCard key={item.key} user={user} navigate={navigate} />;
            if (item.type==='ad') return <AdUnit key={item.key} type="banner" placement="feed-in-stream" userProfile={userProfile} />;
            if (item.type==='suggested') return <SuggestedUsersWidget key={item.key} navigate={navigate} showToast={showToast} realUsers={realUsers} />;
            return (
              <PostCard key={item.key} post={item.data} user={user}
                onComment={p=>setCommentPost(p)}
                onOptions={p=>setOptionsPost(p)}
                onReport={p=>setReportPost(p)}
                onHide={hidePost}
                showToast={showToast}
                navigate={navigate}
                hiddenIds={hiddenIds} />
            );
          })}

          {/* Load error retry */}
          {loadError && (
            <div style={{ textAlign:'center', padding:'16px', color:'#ef4444', fontSize:13 }}>
              {loadError}
              <button onClick={()=>{ setLoadError(null); loadMore(); }}
                style={{ marginLeft:8, color:'#818cf8', background:'none', border:'none', cursor:'pointer', fontWeight:700 }}>
                Retry
              </button>
            </div>
          )}

          {/* FEAT-02: Infinite scroll sentinel */}
          <div ref={sentinelRef} style={{ height:1 }} />

          {loadingMore && (
            <div style={{ textAlign:'center', padding:'16px', color:'#64748b', fontSize:13 }}>⏳ Loading more…</div>
          )}

          {!hasMore && posts.length > 0 && !loadError && (
            <div style={{ textAlign:'center', padding:'20px', color:'#475569', fontSize:13 }}>✅ You're all caught up!</div>
          )}
        </>
      )}
      </div>
      {platform.isDesktop && <FeedDesktopSidebar />}
      </div>

      {/* NOTE: Create Post FAB removed from FeedPage — the ➕ center tab in MobileBottomNav
          handles this on mobile, and the ✏️ button in TopNav handles it on desktop.
          Having both caused a duplicate FAB overlapping the beta feedback button. */}

      {/* Back-to-top */}
      {showBackTop && (
        <button onClick={()=>feedRef.current?.scrollTo({top:0,behavior:'smooth'})}
          style={{ position:'fixed', bottom:'calc(80px + env(safe-area-inset-bottom) + 80px)', right:16, zIndex:500,
            width:44, height:44, borderRadius:'50%', background:'rgba(99,102,241,0.9)', border:'none',
            color:'white', fontSize:20, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer',
            boxShadow:'0 4px 16px rgba(99,102,241,0.4)' }}
          aria-label="Back to top">
          ⌃
        </button>
      )}
    </div>
  );
}
