// src/pages/connect/ConnectHubPage.jsx
// Unified MS Teams-style Communications Hub: Chats · Video Calls & Meetings · Live Streams
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useAppStore from '@store/useAppStore';
import useScreenSizeMode from '../../hooks/useScreenSizeMode';
import WireIcon from '@components/common/WireIcon';

const MessagesPage         = lazy(() => import('../messages/MessagesPage'));
const MeetingDashboardPage = lazy(() => import('../meetings/MeetingDashboardPage'));
const LivePage             = lazy(() => import('../live/LivePage'));

function CallsAndMeetingsWorkspace({ onNavigate }) {
  return (
    <div style={{ minHeight: '100%', background: '#0a0a18', color: '#f1f5f9', paddingBottom: 80 }}>
      <div style={{ padding: '16px 16px 6px', maxWidth: 960, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          {[
            { icon: '📹', title: 'Instant 1-on-1 Video Call', sub: 'Encrypted HD WebRTC room', path: '/videocalls/new', accent: 'linear-gradient(135deg,#6366f1,#ec4899)' },
            { icon: '⚡', title: 'Live Speed Dating', sub: '3-min live video & chat', path: '/dating/speed', accent: 'linear-gradient(135deg,#ec4899,#f59e0b)' },
            { icon: '📋', title: 'Call History', sub: 'Recent video & voice calls', path: '/videocalls/history', accent: null },
          ].map((c) => (
            <button key={c.path} onClick={() => onNavigate(c.path)} style={{
              background: c.accent || 'rgba(255,255,255,0.05)',
              border: c.accent ? 'none' : '1px solid rgba(255,255,255,0.1)',
              borderRadius: 16, padding: '14px 16px', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', color: '#fff',
            }}>
              <WireIcon emoji={c.icon} size={22} />
              <div>
                <div style={{ fontWeight: 800, fontSize: 14 }}>{c.title}</div>
                <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>{c.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
      <MeetingDashboardPage />
    </div>
  );
}

const RAIL_GROUPS = [
  {
    title: 'CHATS',
    items: [
      { icon: '💬', label: 'All Messages', tab: 'chats', path: '/messages' },
      { icon: '✏️', label: 'New Message', path: '/messages/new' },
      { icon: '👥', label: 'New Group Chat', path: '/messages/group/create' },
      { icon: '📨', label: 'Message Requests', path: '/messages/requests' },
    ],
  },
  {
    title: 'CALLS & MEETINGS',
    items: [
      { icon: '📹', label: 'Calls & Meetings', tab: 'calls', path: '/videocalls' },
      { icon: '🚀', label: 'Start 1-on-1 Call', path: '/videocalls/new' },
      { icon: '📋', label: 'Call History', path: '/videocalls/history' },
    ],
  },
  {
    title: 'LIVE BROADCASTS',
    items: [
      { icon: '🔴', label: 'Browse Live', tab: 'live', path: '/live' },
      { icon: '🎥', label: 'Go Live Studio', path: '/live/setup' },
      { icon: '🎬', label: 'Live Clips', path: '/live/clips' },
    ],
  },
];

export default function ConnectHubPage({ initialTab = 'chats' }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const unreadMessages = useAppStore((s) => s.unreadMessages || 0);
  const hubRef = useRef(null);
  const { mode, toggleFull, toggleTheater, exitToNormal, platform } = useScreenSizeMode(hubRef);
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (pathname.startsWith('/videocalls') || pathname.startsWith('/meetings')) setActiveTab('calls');
    else if (pathname.startsWith('/live')) setActiveTab('live');
    else if (pathname.startsWith('/messages')) setActiveTab('chats');
  }, [pathname]);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    const target = tabId === 'chats' ? '/messages' : tabId === 'calls' ? '/videocalls' : '/live';
    if (pathname !== target) navigate(target, { replace: true });
  };

  const isFull = mode === 'full';
  const showDesktopRail = platform.isDesktop && mode === 'normal';
  const containerStyle = isFull
    ? { position: 'fixed', inset: 0, zIndex: 2400, background: '#0a0a18', color: '#f1f5f9', display: 'flex', flexDirection: 'column', height: '100dvh', width: '100vw', paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }
    : { minHeight: 'calc(100dvh - var(--top-nav-h, 56px))', background: '#0a0a18', color: '#f1f5f9', display: 'flex', flexDirection: 'column' };

  return (
    <div ref={hubRef} style={containerStyle}>
      <div style={{
        position: 'sticky', top: 0, zIndex: 40, background: 'rgba(10,8,28,0.96)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(99,102,241,0.18)', padding: platform.isMobile ? '8px 10px' : '10px 18px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap',
      }}>
        <div style={{ display: 'flex', gap: 5, alignItems: 'center', background: 'rgba(255,255,255,0.04)', padding: 4, borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)' }}>
          {[
            { id: 'chats', icon: '💬', label: 'Chats', badge: unreadMessages },
            { id: 'calls', icon: '📹', label: platform.isMobile ? 'Calls' : 'Calls & Meetings' },
            { id: 'live',  icon: '🔴', label: 'Live' },
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <button key={t.id} onClick={() => switchTab(t.id)} data-semantic={t.id === 'live' ? 'live' : active ? 'active' : undefined} style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: platform.isMobile ? '7px 11px' : '8px 15px',
                borderRadius: 9, border: 'none', cursor: 'pointer', fontSize: platform.isMobile ? 12 : 13, fontWeight: 700,
                background: active ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'transparent', color: active ? '#fff' : '#94a3b8',
              }}>
                <WireIcon emoji={t.icon} size={15} /><span>{t.label}</span>
                {t.badge > 0 && <span style={{ background: '#ef4444', color: '#fff', fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 99 }}>{t.badge > 99 ? '99+' : t.badge}</span>}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {!platform.isMobile && (
            <button onClick={() => navigate(activeTab === 'live' ? '/live/setup' : '/videocalls/new')} data-semantic={activeTab === 'live' ? 'live' : undefined} style={{ padding: '7px 12px', borderRadius: 9, border: '1px solid rgba(99,102,241,0.4)', background: 'rgba(99,102,241,0.16)', color: '#c7d2fe', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <WireIcon name={activeTab === 'live' ? 'live' : 'video'} size={14} /> {activeTab === 'live' ? 'Go Live' : 'Instant Call'}
            </button>
          )}
          {platform.isDesktop && !isFull && (
            <button onClick={toggleTheater} title={mode === 'theater' ? 'Switch to Teams Split View' : 'Expand to Theater Width'} style={{ padding: '7px 11px', borderRadius: 9, border: '1px solid rgba(255,255,255,0.12)', background: mode === 'theater' ? 'rgba(99,102,241,0.22)' : 'rgba(255,255,255,0.05)', color: mode === 'theater' ? '#a5b4fc' : '#cbd5e1', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <WireIcon name="grid" size={14} /> {mode === 'theater' ? 'Split View' : 'Theater'}
            </button>
          )}
          <button onClick={isFull ? exitToNormal : toggleFull} title={isFull ? 'Back to Normal View (Esc)' : 'Expand to Full Size'} style={{ padding: platform.isMobile ? '7px 10px' : '7px 12px', borderRadius: 9, border: isFull ? '1px solid rgba(236,72,153,0.55)' : '1px solid rgba(255,255,255,0.12)', background: isFull ? 'rgba(236,72,153,0.22)' : 'rgba(255,255,255,0.05)', color: isFull ? '#f9a8d4' : '#e2e8f0', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <WireIcon name="tv" size={14} /> {isFull ? 'Normal' : 'Full Size'}
          </button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: isFull ? 'hidden' : 'visible' }}>
        {showDesktopRail && (
          <aside style={{ width: 232, flexShrink: 0, background: 'rgba(12,10,32,0.72)', borderRight: '1px solid rgba(255,255,255,0.07)', padding: '14px 10px', display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
            {RAIL_GROUPS.map((g) => (
              <div key={g.title}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.09em', color: '#64748b', padding: '0 10px 6px' }}>{g.title}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {g.items.map((item) => {
                    const active = item.tab ? activeTab === item.tab : pathname === item.path;
                    return (
                      <button key={item.label} onClick={() => (item.tab ? switchTab(item.tab) : navigate(item.path))} data-semantic={item.path === '/live' || item.path === '/live/setup' ? 'live' : active ? 'active' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: 13, fontWeight: active ? 700 : 500, background: active ? 'rgba(99,102,241,0.18)' : 'transparent', color: active ? '#e0e7ff' : '#94a3b8' }}>
                        <WireIcon emoji={item.icon} size={15} /><span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </aside>
        )}

        <div style={{ flex: 1, minWidth: 0, overflowY: isFull ? 'auto' : 'visible' }}>
          <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Loading…</div>}>
            {activeTab === 'chats' && <MessagesPage />}
            {activeTab === 'calls' && <CallsAndMeetingsWorkspace onNavigate={navigate} />}
            {activeTab === 'live' && <LivePage />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}
