import React, { useState, useEffect } from 'react';
import useAppStore from '@store/useAppStore';
import { isStaffMember } from '../../config/staffRoles';

const STORAGE_KEY = 'lynk_btn_style_preview';

const STYLES = [
  {
    id: 'default', short: 'Default', name: 'Current Default', refs: 'Existing LynkApp mix',
    primary: { background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', border: 'none', borderRadius: '12px', boxShadow: '0 4px 16px rgba(99,102,241,0.35)' },
    secondary: { background: 'rgba(30,41,59,0.75)', color: '#e2e8f0', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px' },
    live: { background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff', border: 'none', borderRadius: '12px' },
    danger: { background: 'rgba(239,68,68,0.14)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.35)', borderRadius: '12px' },
    chip: { background: 'rgba(15,23,42,0.78)', color: '#cbd5e1', border: '1px solid rgba(148,163,184,0.18)', borderRadius: '999px' },
  },
  {
    id: 'apple', short: '1 · Apple Glass', name: 'Option 1 — Apple / Linear Frosted Bevel', refs: 'iOS 18 · VisionOS · Linear · Vercel',
    primary: { background: 'linear-gradient(180deg,#7c7ff5 0%,#6366f1 45%,#db2777 100%)', color: '#fff', border: '1px solid rgba(255,255,255,0.22)', borderRadius: '12px', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 8px 22px rgba(99,102,241,0.38)' },
    secondary: { background: 'rgba(30,41,59,0.68)', color: '#f1f5f9', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '12px', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10)' },
    live: { background: 'linear-gradient(180deg,#f87171 0%,#ef4444 50%,#dc2626 100%)', color: '#fff', border: '1px solid rgba(255,255,255,0.24)', borderRadius: '12px', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 8px 20px rgba(239,68,68,0.38)' },
    danger: { background: 'rgba(239,68,68,0.14)', color: '#fda4af', border: '1px solid rgba(244,63,94,0.34)', borderRadius: '12px', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)' },
    chip: { background: 'rgba(30,41,59,0.62)', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '999px' },
  },
  {
    id: 'pill', short: '2 · X / IG Pill', name: 'Option 2 — X / Instagram High-Contrast Pill', refs: 'X · Instagram · Spotify · Threads',
    primary: { background: '#f8fafc', color: '#0b1120', border: '1px solid #f8fafc', borderRadius: '999px', boxShadow: '0 4px 16px rgba(248,250,252,0.18)' },
    secondary: { background: 'rgba(255,255,255,0.09)', color: '#f8fafc', border: '1px solid rgba(255,255,255,0.18)', borderRadius: '999px' },
    live: { background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff', border: 'none', borderRadius: '999px' },
    danger: { background: 'rgba(239,68,68,0.16)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.45)', borderRadius: '999px' },
    chip: { background: 'rgba(255,255,255,0.08)', color: '#f1f5f9', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '999px' },
  },
  {
    id: 'discord', short: '3 · Discord Pro', name: 'Option 3 — Discord / Twitch Soft-Square', refs: 'Discord · Twitch · Stripe · Kick',
    primary: { background: '#6366f1', color: '#fff', border: '1px solid rgba(129,140,248,0.4)', borderRadius: '10px', boxShadow: '0 2px 10px rgba(99,102,241,0.32)' },
    secondary: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155', borderRadius: '10px' },
    live: { background: '#e11d48', color: '#fff', border: '1px solid rgba(251,113,133,0.35)', borderRadius: '10px' },
    danger: { background: '#dc2626', color: '#fff', border: 'none', borderRadius: '10px' },
    chip: { background: '#1e293b', color: '#cbd5e1', border: '1px solid #334155', borderRadius: '8px' },
  },
  {
    id: 'neon', short: '4 · Arc Neon', name: 'Option 4 — Arc / Raycast Neon-Edge Glass', refs: 'Arc · Raycast · Cash App Dark',
    primary: { background: 'linear-gradient(#0f172a,#0f172a) padding-box, linear-gradient(135deg,#818cf8,#ec4899) border-box', color: '#f8fafc', border: '1.5px solid transparent', borderRadius: '14px', boxShadow: '0 0 20px rgba(99,102,241,0.32), inset 0 0 12px rgba(236,72,153,0.16)' },
    secondary: { background: 'rgba(15,23,42,0.55)', color: '#cbd5e1', border: '1px solid rgba(148,163,184,0.22)', borderRadius: '14px' },
    live: { background: 'linear-gradient(#0f172a,#0f172a) padding-box, linear-gradient(135deg,#f87171,#ec4899) border-box', color: '#fecdd3', border: '1.5px solid transparent', borderRadius: '14px', boxShadow: '0 0 18px rgba(239,68,68,0.32)' },
    danger: { background: 'rgba(15,23,42,0.7)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.55)', borderRadius: '14px' },
    chip: { background: 'rgba(15,23,42,0.5)', color: '#c7d2fe', border: '1px solid rgba(129,140,248,0.32)', borderRadius: '12px' },
  },
];

export default function ButtonStylePreviewer() {
  const userProfile = useAppStore((s) => s.userProfile);
  const showToast = useAppStore((s) => s.showToast);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) || 'default'; } catch { return 'default'; }
  });

  const isStaff = isStaffMember(userProfile);

  useEffect(() => {
    if (!isStaff) {
      delete document.documentElement.dataset.btnStyle;
      return;
    }
    if (activeId && activeId !== 'default') {
      document.documentElement.dataset.btnStyle = activeId;
    } else {
      delete document.documentElement.dataset.btnStyle;
    }
    try { localStorage.setItem(STORAGE_KEY, activeId); } catch {}
  }, [activeId, isStaff]);

  if (!isStaff) return null;
  const current = STYLES.find((s) => s.id === activeId) || STYLES[0];
  const baseSample = { height: '38px', padding: '0 15px', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', transition: 'all 0.16s ease' };

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

  return (
    <div data-btn-previewer="true" style={{ position: 'fixed', bottom: isMobile ? 'calc(76px + env(safe-area-inset-bottom, 0px))' : '16px', left: '50%', transform: 'translateX(-50%)', zIndex: 9500, width: open ? 'min(94vw, 760px)' : 'auto', pointerEvents: 'auto' }}>
      {!open ? (
        <button onClick={() => setOpen(true)} style={{
          height: '40px', padding: '0 16px', borderRadius: '999px', cursor: 'pointer',
          background: 'rgba(11,17,32,0.92)', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(129,140,248,0.5)', color: '#f8fafc', fontSize: '12.5px', fontWeight: 800,
          boxShadow: '0 10px 30px rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', gap: '8px',
        }}>
          <span>🎨</span>
          <span>Button Preview:</span>
          <span style={{ color: '#a5b4fc' }}>{current.short}</span>
        </button>
      ) : (
        <div style={{
          borderRadius: '22px', padding: '14px 16px',
          background: 'rgba(11, 17, 32, 0.96)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(129,140,248,0.42)', boxShadow: '0 20px 60px rgba(0,0,0,0.72)', color: '#f1f5f9',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '10px' }}>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#f8fafc' }}>
                🎨 Live Button Style Previewer <span style={{ fontSize: '10.5px', color: '#fcd34d', marginLeft: '6px' }}>Staff Only</span>
              </div>
              <div style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                {current.name} · <span style={{ color: '#818cf8' }}>{current.refs}</span>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Minimize preview bar" style={{
              width: '30px', height: '30px', borderRadius: '50%', border: '1px solid rgba(148,163,184,0.25)',
              background: 'rgba(30,41,59,0.8)', color: '#cbd5e1', cursor: 'pointer', fontSize: '14px',
            }}>✕</button>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {STYLES.map((st) => {
              const on = st.id === activeId;
              return (
                <button key={st.id} onClick={() => { setActiveId(st.id); showToast?.(`🎨 Previewing: ${st.short}`); }} style={{
                  padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: on ? 800 : 600, cursor: 'pointer',
                  background: on ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(30,41,59,0.75)',
                  border: on ? '1px solid transparent' : '1px solid rgba(148,163,184,0.2)', color: on ? '#fff' : '#cbd5e1',
                }}>{st.short}</button>
              );
            })}
          </div>

          <div style={{
            display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center',
            padding: '12px', borderRadius: '14px', background: 'rgba(2,6,23,0.6)', border: '1px solid rgba(148,163,184,0.12)',
          }}>
            <button onClick={() => showToast?.(`Tapped Primary (${current.short})`)} style={{ ...baseSample, ...current.primary }}>✨ Create Post</button>
            <button onClick={() => showToast?.(`Tapped Live (${current.short})`)} style={{ ...baseSample, ...current.live }}>🔴 Go Live</button>
            <button onClick={() => showToast?.(`Tapped Secondary (${current.short})`)} style={{ ...baseSample, ...current.secondary }}>🗺️ Map View</button>
            <button onClick={() => showToast?.(`Tapped Chip (${current.short})`)} style={{ ...baseSample, height: '32px', padding: '0 12px', fontSize: '11.5px', ...current.chip }}>🔥 Trending</button>
            <button onClick={() => showToast?.(`Tapped Danger (${current.short})`)} style={{ ...baseSample, ...current.danger }}>🚪 Sign Out</button>
          </div>
        </div>
      )}
    </div>
  );
}
