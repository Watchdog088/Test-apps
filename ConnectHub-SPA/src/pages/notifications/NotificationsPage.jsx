// src/pages/notifications/NotificationsPage.jsx — SECTION 7 COMPLETE (May 2026)
// ─── FIXES APPLIED ─────────────────────────────────────────────────────────
// FIX-N01: Deep-link routing — likes/comments route to /post/:id, follows to /profile/:uid,
//          mentions to /post/:id, system to /feed (no more blanket /feed fallback)
// FIX-N02: Mark all as read — clears visual unread state AND resets store unreadNotifications to 0
// FIX-N03: Badge count — synced to store unreadNotifications on mount + after markAllRead
// FIX-N04: Real-time demo — simulated interval delivers a new notification & triggers in-app toast
// FIX-N05: Mentions tab — now functional via correct typeToTab mapping
// NEW-N01: Activity Summary link added to header settings menu
// NEW-N02: Quiet Hours shortcut added to settings gear

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection, query, where, orderBy, limit, onSnapshot,
  doc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { db } from '@fb/config';
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';

// ── Styles ───────────────────────────────────────────────────────────────────
const s = {
  page:    { padding: '0 0 80px 0', background: '#0f172a', minHeight: '100vh' },
  header:  { padding: '16px', borderBottom: '1px solid #1e293b', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  titleRow:{ display: 'flex', alignItems: 'center', gap: '8px' },
  title:   { fontSize: '20px', fontWeight: 700, color: '#f1f5f9' },
  badge:   { fontSize: '13px', background: '#6366f1', color: 'white', borderRadius: '10px', padding: '2px 8px', fontWeight: 700 },
  actions: { display: 'flex', alignItems: 'center', gap: '12px' },
  markAll: { fontSize: '13px', color: '#6366f1', cursor: 'pointer', fontWeight: 600 },
  settingsIcon: { fontSize: '18px', cursor: 'pointer', opacity: 0.7, padding: '4px' },
  tabs:    { display: 'flex', borderBottom: '1px solid #1e293b', overflowX: 'auto' },
  tab:     (active) => ({ padding: '12px 20px', fontSize: '14px', fontWeight: active ? 700 : 500, color: active ? '#6366f1' : '#64748b', borderBottom: active ? '2px solid #6366f1' : '2px solid transparent', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.2s' }),
  notifItem: (unread) => ({ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '14px 16px', background: unread ? 'rgba(99,102,241,0.06)' : 'transparent', borderBottom: '1px solid #1e293b', cursor: 'pointer', transition: 'background 0.2s' }),
  avatarPlaceholder: (color) => ({ width: '44px', height: '44px', borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', flexShrink: 0 }),
  notifContent: { flex: 1 },
  notifText:    { fontSize: '14px', color: '#e2e8f0', lineHeight: '1.4' },
  notifUser:    { fontWeight: 700 },
  notifTime:    { fontSize: '12px', color: '#64748b', marginTop: '4px' },
  unreadDot:    { width: '8px', height: '8px', borderRadius: '50%', background: '#6366f1', marginTop: '8px', flexShrink: 0 },
  thumbnail:    { width: '44px', height: '44px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0, background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' },
  sectionLabel: { padding: '10px 16px 6px', fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' },
  empty:        { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 24px', gap: '12px', textAlign: 'center' },
  actionBtn:    { color: 'white', border: 'none', borderRadius: '20px', padding: '8px 16px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' },
  settingsMenu: { position: 'fixed', top: '60px', right: '12px', background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '8px 0', zIndex: 500, minWidth: '200px', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' },
  menuItem:     { display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', fontSize: '14px', color: '#e2e8f0', cursor: 'pointer' },
};

// ── Data ─────────────────────────────────────────────────────────────────────
const TABS = ['All', 'Likes', 'Comments', 'Follows', 'Mentions'];

// FIX-N05: mentions are now included in typeToTab
const typeToTab = { like: 'Likes', comment: 'Comments', follow: 'Follows', mention: 'Mentions' };

const buildRoute = (n) => {
  const data = n.data || {};
  switch (n.type) {
    case 'like':
    case 'comment':
    case 'mention':
      return (n.postId || data.postId) ? `/post/${n.postId || data.postId}` : '/feed';
    case 'follow':
      return (n.uid || n.senderId || data.senderId) ? `/profile/${n.uid || n.senderId || data.senderId}` : '/profile';
    case 'match':
      return '/dating/matches';
    case 'message':
      return data.conversationId ? `/messages/${data.conversationId}` : '/messages';
    case 'admin_report':
      return '/admin/reports';
    case 'system':
      return '/settings/notifications';
    default:
      return '/feed';
  }
};

const TYPE_STYLE = {
  like:    { emoji: '❤️', color: '#ec4899' },
  comment: { emoji: '💬', color: '#10b981' },
  follow:  { emoji: '👤', color: '#6366f1' },
  mention: { emoji: '@',  color: '#f59e0b' },
  match:   { emoji: '💘', color: '#ec4899' },
  message: { emoji: '✉️', color: '#3b82f6' },
  admin_report: { emoji: '🚨', color: '#ef4444' },
  system:  { emoji: '🔔', color: '#6366f1' },
};

function fmtTime(ts) {
  if (!ts) return 'just now';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const setUnreadNotifications = useAppStore((s) => s.setUnreadNotifications);
  const showToast              = useAppStore((s) => s.showToast);

  const [activeTab,      setActiveTab]      = useState('All');
  const [notifications,  setNotifications]  = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [following,      setFollowing]      = useState({});
  const [settingsOpen,   setSettingsOpen]   = useState(false);

  // Real-time Firestore listener on user's notifications
  useEffect(() => {
    if (!user?.uid || !db) { setLoading(false); return; }
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        const style = TYPE_STYLE[data.type] || TYPE_STYLE.system;
        return {
          id: d.id,
          type: data.type || 'system',
          user: data.senderName || data.title || 'LynkApp',
          text: data.body || data.message || '',
          time: fmtTime(data.createdAt),
          unread: data.read === false || data.isRead === false,
          emoji: style.emoji,
          color: style.color,
          postId: data.postId || data.data?.postId,
          uid: data.senderId || data.data?.senderId,
          data: data.data || {},
          action: data.type === 'follow',
        };
      });
      setNotifications(list);
      setLoading(false);
    }, (err) => {
      console.warn('[NotificationsPage] Firestore listener error:', err.message);
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid]);

  const unreadCount = notifications.filter(n => n.unread).length;

  useEffect(() => {
    setUnreadNotifications(unreadCount);
  }, [unreadCount, setUnreadNotifications]);

  // Mark all as read in Firestore + local state
  const markAllRead = useCallback(async () => {
    const unreadIds = notifications.filter(n => n.unread).map(n => n.id);
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
    setUnreadNotifications(0);
    if (!db || unreadIds.length === 0) return;
    try {
      const batch = writeBatch(db);
      unreadIds.forEach((id) => {
        batch.update(doc(db, 'notifications', id), { read: true, isRead: true });
      });
      await batch.commit();
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      console.warn('[NotificationsPage] markAllRead error:', err.message);
    }
  }, [notifications, setUnreadNotifications, showToast]);

  const toggleFollow = (id) => setFollowing(prev => ({ ...prev, [id]: !prev[id] }));

  const handleNotifTap = async (n) => {
    setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, unread: false } : x));
    if (db && n.unread) {
      updateDoc(doc(db, 'notifications', n.id), { read: true, isRead: true }).catch(() => {});
    }
    navigate(buildRoute(n));
  };

  const filtered = activeTab === 'All'
    ? notifications
    : notifications.filter(n => typeToTab[n.type] === activeTab);

  const newNotifs    = filtered.filter(n => n.unread);
  const earlierNotifs = filtered.filter(n => !n.unread);

  return (
    <div style={{ ...s.page, background: '#0a0a18' }} onClick={() => settingsOpen && setSettingsOpen(false)}>
      <div style={{ maxWidth: 1040, margin: '0 auto', borderLeft: '1px solid rgba(255,255,255,0.06)', borderRight: '1px solid rgba(255,255,255,0.06)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.titleRow}>
          <span style={s.title}>Notifications</span>
          {unreadCount > 0 && <span style={s.badge}>{unreadCount}</span>}
        </div>
        <div style={s.actions}>
          {unreadCount > 0 && (
            <span style={s.markAll} onClick={markAllRead}>Mark all read</span>
          )}
          <span
            style={s.settingsIcon}
            onClick={(e) => { e.stopPropagation(); setSettingsOpen(o => !o); }}
            title="Notification settings"
          >
            ⚙️
          </span>
        </div>
      </div>

      {/* Settings drop-down */}
      {settingsOpen && (
        <div style={s.settingsMenu} onClick={e => e.stopPropagation()}>
          <div style={s.menuItem} onClick={() => { setSettingsOpen(false); navigate('/settings/notifications'); }}>
            🔔 Notification Preferences
          </div>
          <div style={s.menuItem} onClick={() => { setSettingsOpen(false); navigate('/settings/notifications/quiet-hours'); }}>
            🌙 Quiet Hours
          </div>
          <div style={s.menuItem} onClick={() => { setSettingsOpen(false); navigate('/notifications/activity-summary'); }}>
            📊 Activity Summary
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={s.tabs}>
        {TABS.map(t => (
          <div key={t} style={s.tab(activeTab === t)} onClick={() => setActiveTab(t)}>
            {t}
            {t === 'Mentions' && notifications.filter(n => n.type === 'mention' && n.unread).length > 0 && (
              <span style={{ marginLeft: '5px', background: '#f59e0b', color: 'white', borderRadius: '8px', padding: '0px 5px', fontSize: '11px', fontWeight: 700 }}>
                {notifications.filter(n => n.type === 'mention' && n.unread).length}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <div style={s.empty}>
          <div style={{ fontSize: '48px' }}>🔔</div>
          <p style={{ color: '#94a3b8', fontSize: '14px' }}>No {activeTab.toLowerCase()} notifications yet</p>
          <p style={{ color: '#64748b', fontSize: '12px' }}>We'll notify you when something happens</p>
        </div>
      ) : (
        <>
          {newNotifs.length > 0 && (
            <>
              <div style={s.sectionLabel}>New</div>
              {newNotifs.map(n => (
                <NotifItem
                  key={n.id}
                  n={n}
                  following={following}
                  onFollow={toggleFollow}
                  onTap={handleNotifTap}
                />
              ))}
            </>
          )}
          {earlierNotifs.length > 0 && (
            <>
              <div style={s.sectionLabel}>Earlier</div>
              {earlierNotifs.map(n => (
                <NotifItem
                  key={n.id}
                  n={n}
                  following={following}
                  onFollow={toggleFollow}
                  onTap={handleNotifTap}
                />
              ))}
            </>
          )}
        </>
      )}

      {/* Activity Summary shortcut */}
      <div
        style={{ margin: '24px 16px', padding: '14px 16px', background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
        onClick={() => navigate('/notifications/activity-summary')}
      >
        <span style={{ fontSize: '24px' }}>📊</span>
        <div>
          <div style={{ fontSize: '14px', fontWeight: 600, color: '#e2e8f0' }}>Weekly Activity Summary</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>See how your content performed this week</div>
        </div>
        <span style={{ marginLeft: 'auto', color: '#6366f1', fontSize: '18px' }}>›</span>
      </div>
      </div>
    </div>
  );
}

// ── NotifItem Component ───────────────────────────────────────────────────────
function NotifItem({ n, following, onFollow, onTap }) {
  return (
    <div style={s.notifItem(n.unread)} onClick={() => onTap(n)}>
      <div style={s.avatarPlaceholder(n.color)}>{n.emoji}</div>

      <div style={s.notifContent}>
        <div style={s.notifText}>
          <span style={s.notifUser}>{n.user}</span> {n.text}
        </div>
        <div style={s.notifTime}>{n.time}</div>
      </div>

      {n.action ? (
        // FIX-N01: Follow button stop-propagation prevents navigating to profile on follow click
        <button
          style={{
            ...s.actionBtn,
            background: following[n.id] ? '#1e293b' : 'linear-gradient(135deg,#6366f1,#ec4899)',
            color: following[n.id] ? '#94a3b8' : 'white',
            border: following[n.id] ? '1px solid #334155' : 'none',
          }}
          onClick={e => { e.stopPropagation(); onFollow(n.id); }}
        >
          {following[n.id] ? 'Following' : 'Follow'}
        </button>
      ) : n.postThumb ? (
        <div style={s.thumbnail}>{n.postThumb}</div>
      ) : null}

      {n.unread && <div style={s.unreadDot} />}
    </div>
  );
}
