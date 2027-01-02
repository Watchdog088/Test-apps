import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { db } from '@fb/config';
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';

const CATS = ['All', 'Posts', 'Videos', 'Articles', 'Food', 'Music'];

export default function SavedPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);
  const [filter, setFilter] = useState('All');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid || !db) { setLoading(false); return; }
    const q = query(collection(db, 'savedPosts'), where('userId', '==', user.uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          postId: data.postId || d.id,
          type: data.type || 'post',
          title: data.title || data.content || 'Saved Post',
          user: data.authorName || data.user || 'LynkApp User',
          time: data.savedAt?.toDate ? data.savedAt.toDate().toLocaleDateString() : 'Saved',
          emoji: data.emoji || '🔖',
          color: data.color || '#6366f1',
          category: data.category || 'Posts',
        };
      });
      setItems(list);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [user?.uid]);

  const filtered = filter === 'All' ? items : items.filter(s => {
    if (filter === 'Posts') return s.type === 'post';
    if (filter === 'Videos') return s.type === 'video';
    if (filter === 'Articles') return s.type === 'article';
    return s.category === filter;
  });

  const unsave = async (id) => {
    setItems(prev => prev.filter(item => item.id !== id));
    if (db) {
      try {
        await deleteDoc(doc(db, 'savedPosts', id));
        showToast('Removed from Saved', 'info');
      } catch (e) {
        console.warn('[SavedPage] unsave failed:', e.message);
      }
    }
  };

  return (
    <div style={{ background:'#0f172a', minHeight:'100vh', paddingBottom:'80px' }}>
      <div style={{ padding:'16px', borderBottom:'1px solid #1e293b' }}>
        <span style={{ fontSize:'20px', fontWeight:700, color:'#f1f5f9' }}>🔖 Saved</span>
      </div>

      <div style={{ display:'flex', gap:'8px', padding:'12px 16px', overflowX:'auto' }}>
        {CATS.map(c => (
          <span key={c} onClick={() => setFilter(c)} style={{ background:filter===c?'#6366f1':'#1e293b', color:filter===c?'white':'#94a3b8', padding:'6px 14px', borderRadius:'20px', fontSize:'13px', fontWeight:filter===c?700:500, cursor:'pointer', whiteSpace:'nowrap' }}>{c}</span>
        ))}
      </div>

      <div style={{ padding:'0 16px' }}>
        {loading ? (
          <div style={{ textAlign:'center', padding:'60px 0', color:'#64748b' }}>Loading saved items…</div>
        ) : filtered.map(s => (
          <div key={s.id} style={{ display:'flex', alignItems:'center', gap:'14px', padding:'14px', background:'#1e293b', borderRadius:'16px', marginBottom:'10px', cursor:'pointer' }} onClick={() => navigate(`/post/${s.postId}`)}>
            <div style={{ width:'56px', height:'56px', borderRadius:'12px', background:s.color, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'26px', flexShrink:0 }}>{s.emoji}</div>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700, color:'#f1f5f9', fontSize:'14px', lineHeight:'1.3' }}>{s.title}</div>
              <div style={{ color:'#64748b', fontSize:'12px', marginTop:'4px' }}>{s.user} · {s.time}</div>
              <span style={{ background:'#0f172a', color:'#6366f1', fontSize:'11px', padding:'2px 8px', borderRadius:'8px', marginTop:'4px', display:'inline-block' }}>{s.category}</span>
            </div>
            <button onClick={e => { e.stopPropagation(); unsave(s.id); }} style={{ background:'none', border:'none', fontSize:'20px', cursor:'pointer', color:'#6366f1', flexShrink:0 }} title="Remove from saved"><WireIcon name="bookmark" size={15} /></button>
          </div>
        ))}
        {!loading && filtered.length === 0 && (
          <div style={{ textAlign:'center', padding:'60px 0' }}>
            <div style={{ fontSize:'48px' }}>🔖</div>
            <div style={{ color:'#f1f5f9', fontWeight:700, marginTop:'12px' }}>Nothing saved here</div>
            <div style={{ color:'#64748b', fontSize:'14px', marginTop:'8px' }}>Save posts from your feed to view them later</div>
          </div>
        )}
      </div>
    </div>
  );
}
