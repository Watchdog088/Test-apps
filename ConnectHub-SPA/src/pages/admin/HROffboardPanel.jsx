import React, { useState } from 'react';
import WireIcon from '@components/common/WireIcon';
import { STAFF_ROLES } from '../../config/staffRoles';

const inputStyle = {
  width: '100%', padding: '9px 11px', borderRadius: 9,
  background: '#0a0a18', border: '1px solid #334155', color: '#fff', boxSizing: 'border-box',
};

export function OffboardEmployeeModal({ employee, onClose, onConfirm, busy }) {
  const [reason, setReason] = useState('Voluntary Resignation');
  const [notes, setNotes] = useState('');
  const [emailAction, setEmailAction] = useState('reroute');
  const [rerouteEmail, setRerouteEmail] = useState('jeremynewball@gmail.com');
  const [suspendAccount, setSuspendAccount] = useState(false);

  if (!employee) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2100, padding: 16 }}>
      <div style={{ background: '#12132a', border: '1px solid rgba(239,68,68,0.45)', borderRadius: 16, padding: 22, width: '100%', maxWidth: 480, maxHeight: '92vh', overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 6px', color: '#fca5a5' }}>🚪 Offboard {employee.name}</h3>
        <p style={{ margin: '0 0 14px', fontSize: 12, color: '#94a3b8' }}>
          Immediately revokes internal staff/admin access and saves a permanent compliance snapshot (HR profile, all timesheets, estimated pay &amp; audit logs) in <strong>Offboarded &amp; Archives</strong> for later review.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div>
            <label style={{ fontSize: 12, color: '#94a3b8', display: 'block', marginBottom: 4 }}>Offboarding Reason</label>
            <select value={reason} onChange={e => setReason(e.target.value)} style={inputStyle}>
              <option>Voluntary Resignation</option>
              <option>Involuntary Termination</option>
              <option>Contract / Temp Assignment Ended</option>
              <option>Role Transition</option>
              <option>Other</option>
            </select>
          </div>
          {employee.workEmail && (
            <div>
              <label style={{ fontSize: 12, color: '#94a3b8', display: 'block', marginBottom: 4 }}>
                What should happen to <strong style={{ color: '#a5b4fc' }}>{employee.workEmail}</strong>?
              </label>
              <select value={emailAction} onChange={e => setEmailAction(e.target.value)} style={inputStyle}>
                <option value="reroute">Reroute incoming mail to Manager / HR (Recommended)</option>
                <option value="disable">Deactivate @lynkapp.net alias completely</option>
                <option value="keep">Keep forwarding temporarily during transition</option>
              </select>
              {emailAction === 'reroute' && (
                <input type="email" value={rerouteEmail} onChange={e => setRerouteEmail(e.target.value)} placeholder="Forward to email..." style={{ ...inputStyle, marginTop: 8 }} />
              )}
            </div>
          )}
          <div>
            <label style={{ fontSize: 12, color: '#94a3b8', display: 'block', marginBottom: 4 }}>Exit / Compliance Notes (Saved in Archive)</label>
            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Final shift notes, equipment returned, severance, legal hold..." style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: '#fca5a5', cursor: 'pointer', background: 'rgba(239,68,68,0.1)', padding: 10, borderRadius: 10 }}>
            <input type="checkbox" checked={suspendAccount} onChange={e => setSuspendAccount(e.target.checked)} style={{ marginTop: 2 }} />
            <span>Also disable their entire LynkApp login account (leave unchecked to revoke staff access only while preserving normal user login)</span>
          </label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button onClick={onClose} disabled={busy} style={{ padding: '9px 14px', borderRadius: 9, background: '#1e293b', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}>Cancel</button>
          <button onClick={() => onConfirm({ empId: employee.id, uid: employee.uid || '', reason, notes, emailAction, rerouteEmail, suspendAccount })} disabled={busy}
            style={{ padding: '9px 16px', borderRadius: 9, background: 'linear-gradient(135deg,#dc2626,#be123c)', border: 'none', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>
            {busy ? 'Archiving & Offboarding...' : '🗄️ Archive Data & Offboard'}
          </button>
        </div>
      </div>
    </div>
  );
}
export function HRArchivesPanel({ archives }) {
  const [selected, setSelected] = useState(null);

  const downloadJSON = (arch) => {
    const blob = new Blob([JSON.stringify(arch, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lynkapp-hr-archive-${(arch.name || arch.id).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTimesheetsCSV = (arch) => {
    const rows = [
      ['Date', 'Hours', 'Department', 'Status', 'Reviewed By', 'Notes'],
      ...(arch.timesheets || []).map(t => [t.workDate, t.hours, t.department, t.status, t.reviewedBy || '', (t.notes || '').replace(/"/g, '""')]),
    ];
    const blob = new Blob([rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lynkapp-timesheets-archive-${(arch.name || arch.id).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>🗄️ Offboarded Employees &amp; Compliance Data Archives</h2>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: '#94a3b8' }}>
        Immutable HR snapshots preserved for 7-year compliance, payroll reconciliation, and legal/audit review.
      </p>
      {archives.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>No offboarded employee archives yet. When you offboard someone from the Employee Directory, their complete record is saved here automatically.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {archives.map(arch => {
            const rMeta = STAFF_ROLES[arch.previousStaffRole] || { badge: arch.previousStaffRole || 'STAFF', bg: '#1e293b', color: '#94a3b8' };
            const sum = arch.summary || {};
            return (
              <div key={arch.id} style={{ background: '#0a0a18', border: '1px solid #1e293b', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: 15 }}>{arch.name}</span>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: 'rgba(239,68,68,0.18)', color: '#fca5a5' }}>OFFBOARDED</span>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: rMeta.bg, color: rMeta.color }}>Former {rMeta.badge}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                    📅 Offboarded {(arch.offboardedAtIso || '').slice(0, 10) || '—'} · Reason: <strong>{arch.reason}</strong> · Retention until {arch.retentionUntil || '7 yrs'}
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                    ⏱️ Saved: <strong>{sum.totalHours || 0}h</strong> ({sum.approvedHours || 0}h approved, {sum.pendingHours || 0}h pending) · Est. Pay: <strong style={{ color: '#34d399' }}>${Number(sum.estApprovedPay || 0).toFixed(2)}</strong> · 📧 {arch.workEmail || 'No work email'} ({arch.emailDisposition || 'none'}{arch.emailForwardedTo ? ` → ${arch.emailForwardedTo}` : ''})
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button onClick={() => setSelected(arch)} style={{ padding: '7px 12px', borderRadius: 8, background: '#4f46e5', border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="search" size={15} /> Review Saved Data</button>
                  <button onClick={() => downloadJSON(arch)} style={{ padding: '7px 11px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="download" size={15} /> JSON</button>
                  <button onClick={() => downloadTimesheetsCSV(arch)} style={{ padding: '7px 11px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#34d399', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="download" size={15} /> Hours CSV</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2200, padding: 16 }}>
          <div style={{ background: '#12132a', border: '1px solid rgba(99,102,241,0.45)', borderRadius: 16, padding: 22, width: '100%', maxWidth: 680, maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>🗄️ Compliance Archive — {selected.name}</h3>
              <button onClick={() => setSelected(null)} style={{ background: '#1e293b', border: 'none', color: '#fff', borderRadius: 8, padding: '6px 10px', cursor: 'pointer' }}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, fontSize: 12, background: '#0a0a18', padding: 12, borderRadius: 10, marginBottom: 14 }}>
              <div><strong>Email:</strong> {selected.email || '—'}</div>
              <div><strong>Work Email:</strong> {selected.workEmail || '—'}</div>
              <div><strong>Email Disposition:</strong> {selected.emailDisposition}{selected.emailForwardedTo ? ` → ${selected.emailForwardedTo}` : ''}</div>
              <div><strong>Account Login:</strong> {selected.accountSuspended ? 'Suspended' : 'Staff Access Revoked Only'}</div>
              <div><strong>Offboarded By:</strong> {selected.offboardedByEmail}</div>
              <div><strong>Retention Until:</strong> {selected.retentionUntil}</div>
            </div>
            {selected.notes && (
              <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 10, padding: 12, fontSize: 13, marginBottom: 14 }}>
                <strong>Exit / Compliance Notes:</strong><br />{selected.notes}
              </div>
            )}
            <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>⏱️ Saved Timesheets ({(selected.timesheets || []).length})</h4>
            {(selected.timesheets || []).length === 0 ? <p style={{ fontSize: 12, color: '#64748b' }}>No timesheets on record.</p> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                {selected.timesheets.map(t => (
                  <div key={t.id} style={{ background: '#0a0a18', padding: '8px 10px', borderRadius: 8, fontSize: 12, display: 'flex', justifyContent: 'space-between' }}>
                    <span>{t.workDate} · <strong>{t.hours}h</strong> · {t.department} {t.notes ? `(${t.notes})` : ''}</span>
                    <span style={{ textTransform: 'uppercase', color: t.status === 'approved' ? '#34d399' : '#fbbf24', fontWeight: 700 }}>{t.status}</span>
                  </div>
                ))}
              </div>
            )}
            <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>📜 Saved Admin Activity Trail ({(selected.activityLogs || []).length})</h4>
            {(selected.activityLogs || []).length === 0 ? <p style={{ fontSize: 12, color: '#64748b' }}>No admin actions logged.</p> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selected.activityLogs.slice(0, 30).map(l => (
                  <div key={l.id} style={{ background: '#0a0a18', padding: '7px 10px', borderRadius: 8, fontSize: 12 }}>
                    <strong>{l.action}</strong> {l.targetUid ? `→ ${l.targetUid}` : ''} <span style={{ color: '#64748b' }}>({(l.createdAt || '').slice(0, 19).replace('T', ' ')})</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
