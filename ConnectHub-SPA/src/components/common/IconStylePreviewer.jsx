// src/components/common/IconStylePreviewer.jsx
// Staff-only live interactive preview switcher for Button Icon Styles (Options 1-5)
import React, { useState, useEffect } from 'react';
import useAppStore from '@store/useAppStore';
import { isStaffMember } from '@/config/staffRoles';

const ICON_MODES = [
  { id: 'default',   short: 'Default',         desc: 'Current LynkApp icon styling' },
  { id: 'wireframe', short: '1 · Pure Wire',   desc: '1.5px hollow see-through crisp silver/white' },
  { id: 'duotone',   short: '2 · Frosted 12%', desc: '1.5px wireframe + 12% translucent glass tint' },
  { id: 'neon',      short: '3 · Neon-Lit',    desc: 'Silver wireframe -> indigo/pink neon glow on hover' },
  { id: 'platinum',  short: '4 · Platinum',    desc: '1.25px ultra-thin luxury platinum hairline' },
  { id: 'adaptive',  short: '5 · Adaptive',    desc: 'Monochrome wireframe + semantic glow when active' },
];

const KEY = 'lynk_icon_preview';
const EMOJI_KEY = 'lynk_icon_mono_emoji';

function SampleSvg({ kind }) {
  const p = { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', className: 'lynk-sample-ico' };
  if (kind === 'plus') return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>;
  if (kind === 'live') return <svg {...p}><circle cx="12" cy="12" r="2.5" /><path d="M7.5 16.5a6.5 6.5 0 0 1 0-9M16.5 7.5a6.5 6.5 0 0 1 0 9M4.5 19.5a10.5 10.5 0 0 1 0-15M19.5 4.5a10.5 10.5 0 0 1 0 15" /></svg>;
  if (kind === 'map') return <svg {...p}><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6" /><line x1="9" y1="3" x2="9" y2="18" /><line x1="15" y1="6" x2="15" y2="21" /></svg>;
  if (kind === 'heart') return <svg {...p}><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>;
  if (kind === 'chat') return <svg {...p}><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>;
  return <svg {...p}><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>;
}

export default function IconStylePreviewer() {
  const userProfile = useAppStore((s) => s.userProfile);
  const isStaff = isStaffMember(userProfile);

  const [mode, setMode] = useState(() => {
    try { return localStorage.getItem(KEY) || 'default'; } catch { return 'default'; }
  });
  const [monoEmoji, setMonoEmoji] = useState(() => {
    try { return localStorage.getItem(EMOJI_KEY) === '1'; } catch { return false; }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isStaff) {
      delete document.documentElement.dataset.iconPreview;
      delete document.documentElement.dataset.iconMonoEmoji;
      return;
    }
    if (mode && mode !== 'default') document.documentElement.dataset.iconPreview = mode;
    else delete document.documentElement.dataset.iconPreview;
    try { localStorage.setItem(KEY, mode); } catch { /* ignore */ }
  }, [mode, isStaff]);

  useEffect(() => {
    if (!isStaff) return;
    if (monoEmoji) document.documentElement.dataset.iconMonoEmoji = '1';
    else delete document.documentElement.dataset.iconMonoEmoji;
    try { localStorage.setItem(EMOJI_KEY, monoEmoji ? '1' : '0'); } catch { /* ignore */ }
  }, [monoEmoji, isStaff]);

  if (!isStaff) return null;
  const current = ICON_MODES.find((m) => m.id === mode) || ICON_MODES[0];

  if (!open) {
    return (
      <button
        type="button" onClick={() => setOpen(true)} data-preview-ui="1"
        style={{
          position: 'fixed', bottom: 78, left: '50%', transform: 'translateX(-50%)',
          zIndex: 9990, padding: '8px 16px', borderRadius: 999,
          background: 'rgba(15,23,42,0.92)', backdropFilter: 'blur(14px)',
          border: '1px solid rgba(129,140,248,0.45)', color: '#f8fafc',
          fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
          boxShadow: '0 8px 28px rgba(0,0,0,0.45), 0 0 16px rgba(99,102,241,0.28)',
          display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
        }}
      >
        <span>✨ Icon Preview:</span>
        <span style={{ color: '#a5b4fc' }}>{current.short}</span>
      </button>
    );
  }

  return (
    <div
      data-preview-ui="1"
      style={{
        position: 'fixed', bottom: 76, left: '50%', transform: 'translateX(-50%)',
        zIndex: 9990, width: 'min(94vw, 700px)', padding: '14px 16px', borderRadius: 18,
        background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(18px)',
        border: '1px solid rgba(129,140,248,0.42)',
        boxShadow: '0 18px 50px rgba(0,0,0,0.65), 0 0 28px rgba(99,102,241,0.22)',
        color: '#f8fafc',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span>✨ Staff Live Button-Icon Switcher</span>
          <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>({current.desc})</span>
        </div>
        <button
          type="button" onClick={() => setOpen(false)} aria-label="Close icon previewer"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', color: '#cbd5e1', borderRadius: 8, padding: '3px 9px', fontSize: 12, cursor: 'pointer' }}
        >✕</button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {ICON_MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id} type="button" onClick={() => setMode(m.id)}
              style={{
                padding: '6px 11px', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                background: active ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(255,255,255,0.06)',
                color: active ? '#fff' : '#cbd5e1',
                border: active ? '1px solid rgba(255,255,255,0.28)' : '1px solid rgba(255,255,255,0.12)',
              }}
            >{m.short}</button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', alignItems: 'center' }}>
        <button type="button" className="btn-wf-primary" style={{ padding: '8px 14px', fontSize: 12.5, gap: 7 }}><SampleSvg kind="plus" /> Create Post</button>
        <button type="button" className="btn-wf-surface" data-semantic="live" style={{ padding: '8px 14px', fontSize: 12.5, gap: 7 }}><SampleSvg kind="live" /> Go Live</button>
        <button type="button" className="btn-wf-surface" style={{ padding: '8px 14px', fontSize: 12.5, gap: 7 }}><SampleSvg kind="map" /> Map View</button>
        <button type="button" className="btn-wf-surface" style={{ padding: '8px 14px', fontSize: 12.5, gap: 7 }}><SampleSvg kind="chat" /> Message</button>
        <button type="button" className="btn-wf-surface" data-semantic="active" style={{ padding: '8px 14px', fontSize: 12.5, gap: 7 }}><SampleSvg kind="heart" /> Liked</button>
        <button type="button" className="btn-wf-danger" data-semantic="danger" style={{ padding: '8px 14px', fontSize: 12.5, gap: 7 }}><SampleSvg kind="trash" /> Delete</button>
      </div>

      <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 11.5, color: '#94a3b8' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', color: '#e2e8f0', fontWeight: 600 }}>
          <input type="checkbox" checked={monoEmoji} onChange={(e) => setMonoEmoji(e.target.checked)} style={{ accentColor: '#818cf8', cursor: 'pointer' }} />
          Also desaturate existing button emojis across all pages
        </label>
        <span>Hover samples &amp; browse any page · Staff/CEO only</span>
      </div>
    </div>
  );
}
