import React, { useState, useMemo } from 'react';
import useAppStore from '@store/useAppStore';
import { isStaffMember } from '../../config/staffRoles';
import { FEATURED_BENTO, MORE_SECTIONS, LABS_ITEMS } from './moreMenuData';
import WireIcon from '@components/common/WireIcon';

const trunc = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

function BentoTile({ item, badge, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <button onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)} style={{
      display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 13px', borderRadius: '16px',
      cursor: 'pointer', textAlign: 'left', width: '100%', transition: 'all 0.16s ease',
      transform: hov ? 'translateY(-1px)' : 'none',
      background: item.highlight ? 'linear-gradient(135deg,rgba(234,179,8,0.18),rgba(236,72,153,0.14))' : hov ? 'rgba(99,102,241,0.14)' : 'rgba(15,23,42,0.72)',
      border: item.highlight ? '1px solid rgba(234,179,8,0.42)' : hov ? '1px solid rgba(129,140,248,0.45)' : '1px solid rgba(148,163,184,0.13)',
    }}>
      <div style={{
        width: '40px', height: '40px', borderRadius: '12px', flexShrink: 0,
        background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(148,163,184,0.18)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}><WireIcon emoji={item.icon} size={19} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...trunc, fontSize: '13.5px', fontWeight: 700, color: '#f8fafc' }}>{item.label}</div>
        {item.desc && <div style={{ ...trunc, fontSize: '11.5px', color: '#94a3b8', marginTop: '2px' }}>{item.desc}</div>}
      </div>
      {badge > 0
        ? <span style={{ background: '#ef4444', color: '#fff', fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>{badge > 99 ? '99+' : badge}</span>
        : <span style={{ color: '#475569', fontSize: '16px' }}>›</span>}
    </button>
  );
}

export default function MoreHubContent({ onNavigate, onSignOut }) {
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const unreadNotifications = useAppStore((s) => s.unreadNotifications ?? 0);
  const [query, setQuery] = useState('');
  const [showLabs, setShowLabs] = useState(false);

  const isStaff = isStaffMember(userProfile);
  const displayName = userProfile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'LynkApp Member';
  const handle = userProfile?.username || userProfile?.handle || user?.email || '';
  const photo = userProfile?.photoURL || user?.photoURL || '';
  const initial = (displayName[0] || 'L').toUpperCase();
  const badges = { unreadNotifications };

  const q = query.trim().toLowerCase();
  const filteredSections = useMemo(() => (
    !q ? MORE_SECTIONS : MORE_SECTIONS.map((sec) => ({
      ...sec,
      items: sec.items.filter((i) => i.label.toLowerCase().includes(q) || (i.desc || '').toLowerCase().includes(q)),
    })).filter((sec) => sec.items.length > 0)
  ), [q]);

  const filteredFeatured = useMemo(() => (
    !q ? FEATURED_BENTO : FEATURED_BENTO.filter((i) => i.label.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q))
  ), [q]);

  const filteredLabs = useMemo(() => (
    !q ? LABS_ITEMS : LABS_ITEMS.filter((i) => i.label.toLowerCase().includes(q) || i.desc.toLowerCase().includes(q))
  ), [q]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Profile Hero Card */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', borderRadius: '20px',
        background: 'radial-gradient(circle at 0% 0%,rgba(99,102,241,0.24),transparent 55%),radial-gradient(circle at 100% 100%,rgba(236,72,153,0.18),transparent 55%),rgba(15,23,42,0.82)',
        border: '1px solid rgba(129,140,248,0.26)',
      }}>
        <button onClick={() => onNavigate('/profile')} style={{
          display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0,
          background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0,
        }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
            background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: '2px solid rgba(255,255,255,0.22)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '19px', fontWeight: 900, color: '#fff',
          }}>
            {photo ? <img src={photo} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initial}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ ...trunc, fontSize: '15px', fontWeight: 800, color: '#f8fafc' }}>{displayName}</span>
              {isStaff && <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: 'rgba(245,158,11,0.22)', border: '1px solid rgba(245,158,11,0.45)', color: '#fcd34d' }}>👑 Staff</span>}
            </div>
            <div style={{ ...trunc, fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
              {handle ? (handle.includes('@') ? handle : `@${handle}`) : 'View your profile →'}
            </div>
          </div>
        </button>
        <div style={{ display: 'flex', gap: '7px', flexShrink: 0 }}>
          {isStaff && (
            <button onClick={() => onNavigate('/admin')} data-semantic="gold" style={{
              height: '36px', padding: '0 11px', borderRadius: '11px', cursor: 'pointer', fontSize: '12px', fontWeight: 700,
              background: 'rgba(245,158,11,0.18)', border: '1px solid rgba(245,158,11,0.4)', color: '#fcd34d',
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}><WireIcon name="shield" size={14} /> Admin</button>
          )}
          <button onClick={() => onNavigate('/settings')} aria-label="Settings" style={{
            width: '36px', height: '36px', borderRadius: '11px', cursor: 'pointer',
            background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(148,163,184,0.2)', color: '#e2e8f0',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          }}><WireIcon name="settings" size={17} /></button>
        </div>
      </div>

      {/* Spotlight Search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderRadius: '14px', background: 'rgba(2,6,23,0.65)', border: '1px solid rgba(148,163,184,0.2)' }}>
        <WireIcon name="search" size={15} style={{ opacity: 0.7 }} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Quick jump to any feature, tool, or setting…" aria-label="Search menu"
          style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: '#f8fafc', fontSize: '13.5px' }} />
        {query && <button onClick={() => setQuery('')} aria-label="Clear" style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><WireIcon name="x" size={15} /></button>}
      </div>
      {/* Featured Destinations Bento Row */}
      {filteredFeatured.length > 0 && (
        <div>
          <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.08em', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '9px' }}>
            Featured Hubs
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            {filteredFeatured.map((f) => (
              <button key={f.path} onClick={() => onNavigate(f.path)} data-semantic={f.path === '/live' ? 'live' : undefined} style={{
                padding: '14px', borderRadius: '18px', cursor: 'pointer', textAlign: 'left',
                background: f.grad, border: `1px solid ${f.border}`,
                display: 'flex', flexDirection: 'column', gap: '8px',
              }}>
                <WireIcon emoji={f.icon} size={22} />
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#f8fafc' }}>{f.label}</div>
                <div style={{ fontSize: '11.5px', color: f.accent, fontWeight: 600 }}>{f.sub}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Categorized Bento Shortcut Grids */}
      {filteredSections.map((sec) => (
        <div key={sec.label}>
          <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.08em', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '9px' }}>
            {sec.label}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '9px' }}>
            {sec.items.map((item) => (
              <BentoTile
                key={item.label}
                item={item}
                badge={item.badgeKey ? (badges[item.badgeKey] || 0) : 0}
                onClick={() => onNavigate(item.path, item.state)}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Collapsible LynkApp Labs (Coming Soon hubs) */}
      {filteredLabs.length > 0 && (
        <div style={{ borderRadius: '16px', background: 'rgba(15,23,42,0.58)', border: '1px solid rgba(148,163,184,0.12)', overflow: 'hidden' }}>
          <button onClick={() => setShowLabs((v) => !v)} style={{
            width: '100%', padding: '12px 14px', background: 'none', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#94a3b8', fontSize: '12px', fontWeight: 700,
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><WireIcon name="flask" size={14} /> LynkApp Labs (Music · Gaming · AR/VR)</span>
            <span>{showLabs || q ? '▲' : '▼'}</span>
          </button>
          {(showLabs || Boolean(q)) && (
            <div style={{ padding: '0 12px 12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px' }}>
              {filteredLabs.map((item) => (
                <BentoTile key={item.path} item={{ ...item, tint: '#818cf8' }} badge={0} onClick={() => onNavigate(item.path)} />
              ))}
            </div>
          )}
        </div>
      )}

      {q && filteredFeatured.length === 0 && filteredSections.length === 0 && filteredLabs.length === 0 && (
        <div style={{ textAlign: 'center', padding: '28px 16px', color: '#64748b', fontSize: '13px' }}>
          No features matched “{query}”.
        </div>
      )}

      {/* Sign Out */}
      <button onClick={onSignOut} data-semantic="danger" style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
        width: '100%', padding: '13px', borderRadius: '14px', cursor: 'pointer',
        background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.28)',
        color: '#f87171', fontSize: '14px', fontWeight: 800,
      }}>
        <WireIcon name="logout" size={16} /> Sign Out
      </button>
    </div>
  );
}
