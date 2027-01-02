// src/pages/soapbox/SoapboxCard.jsx — Classic chronological micro-post row with 🔗 Lynk repost & inline replies
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import {
  collection, addDoc, onSnapshot, orderBy, query, limit,
  doc, updateDoc, increment, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@fb/config';

export const VISIBILITY_META = {
  public:    { icon: '🌐', label: 'Open Public', color: '#34d399', bg: 'rgba(16,185,129,0.14)' },
  followers: { icon: '👥', label: 'Followers',   color: '#818cf8', bg: 'rgba(99,102,241,0.16)' },
  private:   { icon: '🔒', label: 'Private',     color: '#fbbf24', bg: 'rgba(245,158,11,0.16)' },
};

export function shortAgo(ts) {
  if (!ts) return 'now';
  const ms = ts?.toMillis ? ts.toMillis() : new Date(ts).getTime();
  const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function renderFormattedText(text, onTagClick) {
  return String(text || '').split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_.-]+)/g).map((p, i) => {
    if (p.startsWith('#')) {
      return <span key={i} onClick={(e) => { e.stopPropagation(); onTagClick?.(p.toLowerCase()); }} style={{ color: '#818cf8', fontWeight: 600, cursor: 'pointer' }}>{p}</span>;
    }
    if (p.startsWith('@')) return <span key={i} style={{ color: '#f472b6', fontWeight: 600 }}>{p}</span>;
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

export default function SoapboxCard({
  item, currentUser, onLike, onLynk, onQuoteLynk, onShare, onDelete, onChangeVisibility, onTagClick, onAuthorClick,
}) {
  const [showReplies, setShowReplies] = useState(false);
  const [replies, setReplies] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [showLynkMenu, setShowLynkMenu] = useState(false);

  const uid = currentUser?.uid;
  const isOwner = Boolean(uid && item.authorUid === uid);
  const liked = Boolean(uid && Array.isArray(item.likedBy) && item.likedBy.includes(uid));
  const lynked = Boolean(uid && Array.isArray(item.lynkedBy) && item.lynkedBy.includes(uid));
  const vis = VISIBILITY_META[item.visibility] || VISIBILITY_META.public;

  useEffect(() => {
    if (!showReplies || !db || !item.id) return;
    const q = query(collection(db, 'soapboxes', item.id, 'replies'), orderBy('createdAt', 'asc'), limit(50));
    return onSnapshot(q, (snap) => setReplies(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {});
  }, [showReplies, item.id]);

  const submitReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !uid || !db) return;
    setSendingReply(true);
    try {
      await addDoc(collection(db, 'soapboxes', item.id, 'replies'), {
        text: replyText.trim().slice(0, 280),
        authorUid: uid,
        authorName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Lynk User',
        authorHandle: (currentUser.displayName || currentUser.email?.split('@')[0] || 'user').toLowerCase().replace(/[^a-z0-9_]/g, ''),
        authorPhoto: currentUser.photoURL || '',
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'soapboxes', item.id), { replyCount: increment(1) }).catch(() => {});
      setReplyText('');
    } finally { setSendingReply(false); }
  };

  return (
    <article style={{ borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 16px' }}>
      {item.isLynkRepost && (
        <div style={{ fontSize: 11, color: '#34d399', fontWeight: 700, marginBottom: 6, paddingLeft: 48 }}>
          🔗 Lynked by @{item.authorHandle || item.authorName}
        </div>
      )}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <button onClick={() => onAuthorClick?.(item.authorUid)} style={{
          width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
          background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 15, cursor: 'pointer',
        }}>
          {item.authorPhoto ? <img src={item.authorPhoto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (item.authorName || 'U')[0].toUpperCase()}
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
            <span onClick={() => onAuthorClick?.(item.authorUid)} style={{ fontWeight: 800, fontSize: 14, color: '#f1f5f9', cursor: 'pointer' }}>{item.authorName || 'Lynk User'}</span>
            <span style={{ fontSize: 12, color: '#64748b' }}>@{item.authorHandle || 'user'}</span>
            <span style={{ fontSize: 12, color: '#475569' }}>· {shortAgo(item.createdAt || item.createdAtIso)}</span>
            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 99, background: vis.bg, color: vis.color, marginLeft: 'auto' }}>{vis.icon} {vis.label}</span>
          </div>
          <div style={{ fontSize: 15, lineHeight: 1.48, color: '#e2e8f0', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {renderFormattedText(item.text, onTagClick)}
          </div>
          {item.quotedBox && (
            <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(99,102,241,0.28)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1', marginBottom: 4 }}>
                {item.quotedBox.authorName} <span style={{ color: '#64748b', fontWeight: 500 }}>@{item.quotedBox.authorHandle}</span>
              </div>
              <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.4 }}>{item.quotedBox.text}</div>
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: 440, marginTop: 10, position: 'relative' }}>
            <button onClick={() => setShowReplies((v) => !v)} style={{ display: 'flex', alignItems: 'center', gap: 5, color: showReplies ? '#818cf8' : '#64748b', fontSize: 13, fontWeight: 600, padding: '4px 6px' }}>
              <WireIcon name="chat" size={15} /> {item.replyCount || 0}
            </button>
            <div style={{ position: 'relative' }}>
              <button onClick={() => setShowLynkMenu((v) => !v)} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 700, padding: '4px 8px', borderRadius: 8, color: lynked ? '#34d399' : '#64748b', background: lynked ? 'rgba(16,185,129,0.12)' : 'transparent' }}>
                <WireIcon name="link" size={15} /> Lynk{item.lynks ? ` · ${item.lynks}` : ''}
              </button>
              {showLynkMenu && (
                <div style={{ position: 'absolute', bottom: '110%', left: 0, zIndex: 30, minWidth: 156, background: '#12132a', border: '1px solid rgba(99,102,241,0.35)', borderRadius: 12, padding: 6, boxShadow: '0 8px 24px rgba(0,0,0,0.55)' }}>
                  <button onClick={() => { setShowLynkMenu(false); onLynk?.(item); }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 8, color: '#34d399', fontSize: 12, fontWeight: 700 }}>
                    {lynked ? '↩️ Undo Lynk' : '🔗 Lynk'}
                  </button>
                  <button onClick={() => { setShowLynkMenu(false); onQuoteLynk?.(item); }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', borderRadius: 8, color: '#e2e8f0', fontSize: 12, fontWeight: 700 }}>
                    <WireIcon name="edit" size={15} /> Quote Lynk
                  </button>
                </div>
              )}
            </div>
            <button onClick={() => onLike?.(item)} style={{ display: 'flex', alignItems: 'center', gap: 5, color: liked ? '#f43f5e' : '#64748b', fontSize: 13, fontWeight: 600, padding: '4px 6px' }}>
              {liked ? '❤️' : '🤍'} {item.likes || 0}
            </button>
            <button onClick={() => onShare?.(item)} title="Copy link" style={{ color: '#64748b', fontSize: 13, padding: '4px 6px' }}><WireIcon name="share" size={15} /></button>
            {isOwner && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <select aria-label="Change visibility" value={item.visibility || 'public'} onChange={(e) => onChangeVisibility?.(item, e.target.value)}
                  style={{ fontSize: 11, background: '#12132a', color: '#94a3b8', border: '1px solid #334155', borderRadius: 8, padding: '2px 5px' }}>
                  <option value="public">🌐 Public</option>
                  <option value="followers">👥 Followers</option>
                  <option value="private">🔒 Private</option>
                </select>
                <button onClick={() => onDelete?.(item)} title="Delete" style={{ color: '#64748b', fontSize: 13, padding: 4 }} data-semantic="danger"><WireIcon name="trash" size={15} /></button>
              </div>
            )}
          </div>
          {showReplies && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              {uid && (
                <form onSubmit={submitReply} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <input value={replyText} onChange={(e) => setReplyText(e.target.value)} maxLength={280} placeholder="Write a quick reply…"
                    style={{ flex: 1, padding: '7px 12px', borderRadius: 99, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: 13 }} />
                  <button type="submit" disabled={sendingReply || !replyText.trim()} style={{ padding: '7px 14px', borderRadius: 99, background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 700, fontSize: 12 }}>Reply</button>
                </form>
              )}
              {replies.length === 0 ? <div style={{ fontSize: 12, color: '#64748b' }}>No replies yet.</div> : replies.map((r) => (
                <div key={r.id} style={{ padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', fontSize: 13, marginBottom: 6 }}>
                  <span style={{ fontWeight: 700, color: '#f1f5f9' }}>{r.authorName}</span> <span style={{ fontSize: 11, color: '#64748b' }}>@{r.authorHandle} · {shortAgo(r.createdAt)}</span>
                  <div style={{ color: '#cbd5e1', marginTop: 2 }}>{r.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
