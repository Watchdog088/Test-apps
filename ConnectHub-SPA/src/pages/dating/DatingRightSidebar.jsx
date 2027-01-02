// src/pages/dating/DatingRightSidebar.jsx — Hinge/Bumble-style Live Bio, Match Score & Discovery Summary
import React from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';

const card = { background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 18 };

export default function DatingRightSidebar({ current, prefs, swipesLeft, supersLeft, isPremium, onOpenPrefs, onOpenDetail }) {
  const navigate = useNavigate();

  return (
    <aside style={{ width: 330, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 16, alignSelf: 'flex-start' }}>
      {current ? (
        <div style={{ ...card, borderColor: 'rgba(99,102,241,0.28)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontWeight: 900, fontSize: 16, color: '#f8fafc' }}>About {current.name}</span>
            <span style={{ background: 'rgba(34,197,94,0.18)', border: '1px solid rgba(34,197,94,0.4)', color: '#4ade80', fontSize: 12, fontWeight: 800, padding: '3px 10px', borderRadius: 99 }}>
              {current.compat?.score || 85}% Match
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 14, color: '#cbd5e1', lineHeight: 1.55 }}>{current.bio || 'No bio added yet.'}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#94a3b8', marginBottom: 12 }}>
            {current.job && <div>💼 <strong style={{ color: '#e2e8f0' }}>{current.job}</strong></div>}
            {current.city && <div>📍 {current.city} ({prefs.fuzzLocation ? `~${current.distance}` : current.distance} mi)</div>}
            {current.lookingFor && <div style={{ color: '#c084fc', fontWeight: 700 }}>{current.lookingFor}</div>}
          </div>
          {(current.interests || []).length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {current.interests.map((tag) => {
                const isShared = (current.compat?.shared || []).includes(tag);
                return (
                  <span key={tag} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, fontWeight: 700, background: isShared ? 'rgba(34,197,94,0.18)' : 'rgba(99,102,241,0.12)', border: isShared ? '1px solid rgba(34,197,94,0.4)' : '1px solid rgba(99,102,241,0.25)', color: isShared ? '#4ade80' : '#a5b4fc' }}>{isShared ? '✓ ' : ''}{tag}</span>
                );
              })}
            </div>
          )}
          <button onClick={onOpenDetail} style={{ width: '100%', padding: '9px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="search" size={15} /> Full Photo Gallery</button>
        </div>
      ) : (
        <div style={{ ...card, borderColor: 'rgba(99,102,241,0.25)' }}>
          <div style={{ fontWeight: 900, fontSize: 15, color: '#f8fafc', marginBottom: 8 }}>✨ Stand Out First</div>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#94a3b8', lineHeight: 1.55 }}>Add your best photos, interests, and relationship goal so beta members can discover and match with you right away.</p>
          <button onClick={() => navigate('/dating/profile/edit')} style={{ width: '100%', padding: '10px 14px', borderRadius: 12, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}><WireIcon name="edit" size={15} /> Complete Dating Profile</button>
        </div>
      )}

      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontWeight: 800, fontSize: 11, color: '#94a3b8', letterSpacing: '0.07em' }}>DISCOVERY FILTERS</span>
          <button onClick={onOpenPrefs} style={{ fontSize: 12, color: '#818cf8', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
          {[['Age Range', `${prefs.ageMin} – ${prefs.ageMax}`, '#f1f5f9'], ['Max Distance', `${prefs.distance} mi`, '#f1f5f9'], ['Daily Lynks', `${swipesLeft} left`, '#34d399'], ['Super Likes', `${supersLeft} left`, '#818cf8']].map(([lb, v, col]) => (
            <div key={lb} style={{ background: 'rgba(0,0,0,0.25)', padding: 10, borderRadius: 12 }}>
              <div style={{ color: '#64748b', fontSize: 11 }}>{lb}</div>
              <div style={{ fontWeight: 800, color: col, marginTop: 2 }}>{v}</div>
            </div>
          ))}
        </div>
        {!isPremium && (
          <button onClick={() => navigate('/premium')} style={{ width: '100%', marginTop: 12, padding: '9px 12px', borderRadius: 12, background: 'linear-gradient(135deg,#f59e0b,#ec4899)', border: 'none', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}><WireIcon name="star" size={15} /> Go Premium — Unlimited Swipes</button>
        )}
      </div>

      <div style={{ ...card, padding: '12px 14px', fontSize: 11, color: '#64748b', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <span><strong style={{ color: '#cbd5e1' }}>←</strong> Pass</span>
        <span><strong style={{ color: '#cbd5e1' }}>→</strong> Like</span>
        <span><strong style={{ color: '#cbd5e1' }}>↑</strong> Super</span>
        <span><strong style={{ color: '#cbd5e1' }}>Enter</strong> Profile</span>
      </div>
    </aside>
  );
}
