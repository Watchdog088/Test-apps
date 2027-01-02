// src/pages/dating/DatingLeftSidebar.jsx — Tinder/Bumble-style Desktop Matches, Likes & Speed Dating Rail
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WireIcon from '@components/common/WireIcon';

const card = { background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 16 };
const toolBtn = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 10px', marginBottom: 6, borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', color: '#e2e8f0', fontSize: 13, fontWeight: 700, cursor: 'pointer', textAlign: 'left' };

export default function DatingLeftSidebar({ matches, incomingLikes, isPremium, onOpenPrefs, boostSecsLeft, fmtTime, onBoost }) {
  const navigate = useNavigate();
  const [railTab, setRailTab] = useState('matches');

  return (
    <aside style={{ width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 16, alignSelf: 'flex-start' }}>
      <div style={card}>
        <div style={{ display: 'flex', gap: 6, background: 'rgba(0,0,0,0.28)', padding: 4, borderRadius: 12, marginBottom: 14 }}>
          {[['matches', 'heart', `Lynks (${matches.length})`], ['likes', 'star', `Likes (${incomingLikes.length})`]].map(([id, ico, lb]) => (
            <button key={id} onClick={() => setRailTab(id)} data-semantic={railTab === id ? 'active' : undefined} style={{ flex: 1, padding: '8px 6px', borderRadius: 9, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: railTab === id ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'transparent', color: railTab === id ? '#fff' : '#94a3b8' }}><WireIcon name={ico} size={14} />{lb}</button>
          ))}
        </div>
        {railTab === 'matches' ? (
          matches.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '18px 8px' }}>
              <div style={{ fontSize: 32, marginBottom: 6 }}>💚</div>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#e2e8f0' }}>No Lynks yet</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Mutual likes appear here for instant chat.</div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {matches.slice(0, 9).map((m) => (
                <button key={m.id} onClick={() => navigate(`/dating/chat/${m.id}`)} style={{ textAlign: 'center', cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}>
                  {m.photoURL
                    ? <img src={m.photoURL} alt={m.name} style={{ width: '100%', aspectRatio: '1', borderRadius: 14, objectFit: 'cover', border: '2px solid #22c55e', marginBottom: 4 }} />
                    : <div style={{ width: '100%', aspectRatio: '1', borderRadius: 14, background: `linear-gradient(135deg,${m.color || '#6366f1'},#ec4899)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800, color: '#fff', border: '2px solid #22c55e', marginBottom: 4 }}>{(m.name || 'M')[0].toUpperCase()}</div>}
                  <div style={{ fontSize: 11, color: '#cbd5e1', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</div>
                </button>
              ))}
            </div>
          )
        ) : (
          incomingLikes.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '18px 8px' }}>
              <div style={{ fontSize: 32, marginBottom: 6 }}>💛</div>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#e2e8f0' }}>Likes You</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>People who like you appear here.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {incomingLikes.slice(0, 5).map((l, i) => (
                <div key={l.id || i} onClick={() => !isPremium && navigate('/premium')} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, background: 'rgba(255,255,255,0.04)', cursor: 'pointer' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,#ec4899,#6366f1)', filter: isPremium ? 'none' : 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800 }}>{(l.name || '♥')[0]}</div>
                  <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', filter: isPremium ? 'none' : 'blur(4px)' }}>{l.name || 'Someone'}</div><div style={{ fontSize: 11, color: '#fbbf24' }}>{isPremium ? 'Liked you' : 'Upgrade to reveal'}</div></div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
      <button onClick={() => navigate('/dating/speed')} style={{ ...card, textAlign: 'left', cursor: 'pointer', width: '100%', background: 'linear-gradient(135deg, rgba(236,72,153,0.18), rgba(99,102,241,0.18))', border: '1px solid rgba(236,72,153,0.38)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <WireIcon name="zap" size={20} />
          <div><div style={{ fontWeight: 900, fontSize: 14, color: '#fff' }}>Live Speed Dating</div><div style={{ fontSize: 11, color: '#f9a8d4', fontWeight: 600 }}>3-min live video sparks</div></div>
        </div>
        <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>Meet real people live for 3 minutes and spark instantly.</div>
      </button>

      <div style={card}>
        <div style={{ fontWeight: 800, fontSize: 11, color: '#94a3b8', letterSpacing: '0.07em', marginBottom: 8 }}>DATING STUDIO</div>
        {[['edit', 'Edit Dating Profile', () => navigate('/dating/profile/edit')], ['settings', 'Discovery Preferences', onOpenPrefs], ['rocket', boostSecsLeft > 0 ? `Boost (${fmtTime(boostSecsLeft)})` : 'Boost My Profile', onBoost], ['shield', 'Safety Center', () => navigate('/dating/safety')]].map(([ic, lb, fn]) => (
          <button key={lb} onClick={fn} style={toolBtn}><WireIcon name={ic} size={15} /><span style={{ flex: 1 }}>{lb}</span><span style={{ color: '#64748b' }}>›</span></button>
        ))}
      </div>
    </aside>
  );
}
