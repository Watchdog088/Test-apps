// src/pages/admin/AdminTeamPage.jsx — Super Admin Staff Onboarding & Role Management (/admin/team)
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, doc, updateDoc, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { STAFF_ROLES, ASSIGNABLE_STAFF_ROLES, getStaffRole } from '../../config/staffRoles';

const S = {
  page: { minHeight: '100dvh', background: '#0a0a18', color: '#f1f5f9', fontFamily: 'system-ui,sans-serif', paddingBottom: 90 },
  hdr: { position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,10,24,0.97)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 },
  back: { background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' },
  card: { background: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 16, border: '1px solid rgba(255,255,255,0.08)', marginBottom: 12 },
  inp: { width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', color: '#f1f5f9', fontSize: 14, outline: 'none', marginBottom: 10 },
  btn: { padding: '11px 18px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' },
  tab: (a) => ({ flex: 1, padding: '11px 6px', fontSize: 12, fontWeight: 700, background: 'none', border: 'none', borderBottom: `2px solid ${a ? '#6366f1' : 'transparent'}`, color: a ? '#a5b4fc' : '#64748b', cursor: 'pointer' }),
};

export default function AdminTeamPage() {
  const navigate = useNavigate();
  const showToast = useAppStore((s) => s.showToast);
  const [tab, setTab] = useState('invite'); // 'invite' | 'roster' | 'invites' | 'audit'
  const [form, setForm] = useState({ name: '', email: '', staffRole: 'marketing', note: '' });
  const [sending, setSending] = useState(false);
  const [lastInvite, setLastInvite] = useState(null);
  const [roster, setRoster] = useState([]);
  const [invites, setInvites] = useState([]);
  const [logs, setLogs] = useState([]);
  const [busyUid, setBusyUid] = useState('');

  useEffect(() => {
    if (!db) return;
    const u1 = onSnapshot(query(collection(db, 'users'), limit(300)), (snap) => {
      const staff = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => Boolean(getStaffRole(u)));
      setRoster(staff);
    }, () => {});
    const u2 = onSnapshot(query(collection(db, 'staffInvites'), orderBy('createdAt', 'desc'), limit(50)), (snap) => {
      setInvites(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    const u3 = onSnapshot(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(50)), (snap) => {
      setLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    return () => { u1(); u2(); u3(); };
  }, []);

  const apiBase = (import.meta.env.VITE_API_BASE_URL || 'https://api.lynkapp.net/api/v1').replace(/\/$/, '');

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || sending) return;
    setSending(true);
    setLastInvite(null);
    try {
      const tok = await auth.currentUser.getIdToken();
      const res = await fetch(`${apiBase}/admin-team/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invite failed');
      setLastInvite(data);
      showToast(data.autoActivated ? '✅ Existing user promoted & emailed!' : '✅ Staff invite created & emailed!', 'success');
      setForm({ name: '', email: '', staffRole: 'marketing', note: '' });
    } catch (err) {
      showToast(err?.message || 'Could not send invite', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleRoleChange = async (uid, nextRole) => {
    setBusyUid(uid);
    try {
      const tok = await auth.currentUser.getIdToken();
      const res = await fetch(`${apiBase}/admin-team/update-role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ uid, staffRole: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      showToast(nextRole === 'user' ? '🔒 Staff access revoked' : `✅ Role updated to ${STAFF_ROLES[nextRole]?.label || nextRole}`, 'success');
    } catch (err) {
      showToast(err?.message || 'Could not update role', 'error');
    } finally {
      setBusyUid('');
    }
  };

  const revokeInvite = async (id) => {
    if (!db) return;
    await updateDoc(doc(db, 'staffInvites', id), { status: 'revoked', revokedAt: serverTimestamp() }).catch(() => {});
    showToast('Invite revoked', 'info');
  };

  const copyLink = (url) => {
    navigator.clipboard?.writeText(url).then(() => showToast('📋 Onboarding link copied!', 'success')).catch(() => {});
  };

  return (
    <div style={S.page}>
      <div style={S.hdr}>
        <button style={S.back} onClick={() => navigate('/admin')}>←</button>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17 }}>🧑‍💼 Team &amp; Staff Onboarding</div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>Invite new hires &amp; assign scoped team dashboards</div>
        </div>
        <span style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 8, background: 'rgba(239,68,68,0.16)', color: '#ef4444', fontSize: 11, fontWeight: 800 }}>👑 CEO</span>
      </div>

      <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        {[['invite', '➕ Invite'], ['roster', `👥 Team (${roster.length})`], ['invites', `📨 Invites (${invites.length})`], ['audit', '📜 Audit']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={S.tab(tab === k)}>{l}</button>
        ))}
      </div>

      <div style={{ padding: 16 }}>
        {tab === 'invite' && (
          <>
            <form onSubmit={handleInvite} style={S.card}>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 12 }}>Onboard New Team Member</div>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name (e.g. Sarah Johnson)" style={S.inp} />
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Work or login email (e.g. sarah@lynkapp.net)" style={S.inp} />
              <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>SELECT TEAM ROLE</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                {ASSIGNABLE_STAFF_ROLES.map((rk) => {
                  const r = STAFF_ROLES[rk];
                  const active = form.staffRole === rk;
                  return (
                    <button type="button" key={rk} onClick={() => setForm({ ...form, staffRole: rk })}
                      style={{ textAlign: 'left', padding: '11px 14px', borderRadius: 12, cursor: 'pointer', background: active ? r.bg : 'rgba(255,255,255,0.03)', border: active ? `1.5px solid ${r.color}` : '1px solid rgba(255,255,255,0.08)', color: '#f1f5f9' }}>
                      <div style={{ fontWeight: 800, fontSize: 13, color: active ? r.color : '#f1f5f9' }}>{r.badge} — {r.label}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{r.desc}</div>
                    </button>
                  );
                })}
              </div>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Department or onboarding note (optional)" style={S.inp} />
              <button type="submit" disabled={sending} style={{ ...S.btn, width: '100%', opacity: sending ? 0.65 : 1 }}>
                {sending ? 'Sending Staff Invite…' : '📨 Send Onboarding Invite & Email'}
              </button>
            </form>
            {lastInvite && (
              <div style={{ ...S.card, border: '1px solid rgba(16,185,129,0.4)', background: 'rgba(16,185,129,0.08)' }}>
                <div style={{ fontWeight: 800, color: '#6ee7b7', marginBottom: 6 }}>{lastInvite.autoActivated ? '✅ Account Activated Immediately!' : '✅ Staff Invite Ready!'}</div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 10 }}>{lastInvite.emailSent ? 'An onboarding email was sent via AWS SES.' : 'Share the onboarding link below with your new hire:'}</div>
                <button onClick={() => copyLink(lastInvite.inviteUrl)} style={{ ...S.btn, width: '100%', background: '#10b981' }}><WireIcon name="copy" size={15} /> Copy 1-Click Onboarding Link</button>
              </div>
            )}
          </>
        )}
        {tab === 'roster' && roster.map((u) => {
          const rKey = getStaffRole(u);
          const rInfo = STAFF_ROLES[rKey] || STAFF_ROLES.super_admin;
          const isMe = u.id === auth?.currentUser?.uid;
          return (
            <div key={u.id} style={S.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{u.displayName || u.username || u.email} {isMe && <span style={{ color: '#818cf8', fontSize: 11 }}>(You)</span>}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>{u.email}</div>
                </div>
                <span style={{ padding: '3px 9px', borderRadius: 8, background: rInfo.bg, color: rInfo.color, fontSize: 11, fontWeight: 800 }}>{rInfo.badge}</span>
              </div>
              {!isMe && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select disabled={busyUid === u.id} value={rKey} onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    style={{ flex: 1, padding: '8px 10px', borderRadius: 10, background: '#13132b', border: '1px solid rgba(255,255,255,0.15)', color: '#f1f5f9', fontSize: 12 }}>
                    {ASSIGNABLE_STAFF_ROLES.map((rk) => <option key={rk} value={rk}>{STAFF_ROLES[rk].label}</option>)}
                  </select>
                  <button disabled={busyUid === u.id} onClick={() => handleRoleChange(u.id, 'user')}
                    style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.35)', color: '#f87171', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    Revoke Access
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {tab === 'invites' && (invites.length === 0 ? <div style={{ ...S.card, textAlign: 'center', color: '#64748b' }}>No staff invites yet</div> : invites.map((inv) => (
          <div key={inv.id} style={S.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong>{inv.name || inv.email}</strong>
              <span style={{ fontSize: 11, fontWeight: 700, color: inv.status === 'accepted' ? '#10b981' : inv.status === 'revoked' ? '#ef4444' : '#f59e0b', textTransform: 'uppercase' }}>{inv.status}</span>
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8 }}>{inv.email} · Role: <strong>{inv.roleLabel || inv.staffRole}</strong></div>
            {inv.status === 'pending' && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => copyLink(inv.inviteUrl)} style={{ flex: 1, padding: '7px 12px', borderRadius: 10, background: 'rgba(99,102,241,0.2)', border: 'none', color: '#a5b4fc', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}><WireIcon name="copy" size={15} /> Copy Link</button>
                <button onClick={() => revokeInvite(inv.id)} style={{ padding: '7px 12px', borderRadius: 10, background: 'rgba(239,68,68,0.15)', border: 'none', color: '#f87171', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Revoke</button>
              </div>
            )}
          </div>
        )))}

        {tab === 'audit' && (logs.length === 0 ? <div style={{ ...S.card, textAlign: 'center', color: '#64748b' }}>No admin audit events yet</div> : logs.map((l) => (
          <div key={l.id} style={{ ...S.card, padding: '10px 14px' }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{l.action} → <span style={{ color: '#818cf8' }}>{l.staffRole || ''}</span></div>
            <div style={{ fontSize: 11, color: '#64748b' }}>Target: {l.targetEmail || l.targetUid || '—'} · {l.createdAt?.toDate ? l.createdAt.toDate().toLocaleString() : 'Recent'}</div>
          </div>
        )))}
      </div>
    </div>
  );
}
