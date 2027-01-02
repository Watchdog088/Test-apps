import React from 'react';
import WireIcon from '@components/common/WireIcon';
import { STAFF_ROLES, ASSIGNABLE_STAFF_ROLES } from '../../config/staffRoles';

const inputStyle = {
  width: '100%', padding: '9px 11px', borderRadius: 9,
  background: '#0a0a18', border: '1px solid #334155', color: '#fff', boxSizing: 'border-box',
};

const statusPill = (status) => {
  const s = status || 'pending';
  return {
    fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 99, textTransform: 'uppercase',
    background: s === 'approved' ? 'rgba(16,185,129,0.2)' : s === 'rejected' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)',
    color: s === 'approved' ? '#34d399' : s === 'rejected' ? '#f87171' : '#fbbf24',
  };
};

export function HRApprovalsPanel({ entries, tsFilter, setTsFilter, rateLookup, onReview, onExportCSV }) {
  return (
    <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {['all', 'pending', 'approved', 'rejected'].map(f => (
            <button key={f} onClick={() => setTsFilter(f)} style={{
              padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, textTransform: 'capitalize', cursor: 'pointer',
              background: tsFilter === f ? '#6366f1' : '#1e293b', color: '#fff', border: 'none',
            }}>{f}</button>
          ))}
        </div>
        <button onClick={onExportCSV} style={{ padding: '8px 14px', borderRadius: 8, background: '#10b981', border: 'none', color: '#052e16', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
          <WireIcon name="download" size={15} /> Export Payroll CSV
        </button>
      </div>
      {entries.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>No timesheet entries matching this filter.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {entries.map(e => {
            const rate = rateLookup[e.uid] || 0;
            const estPay = rate > 0 ? `$${(Number(e.hours || 0) * rate).toFixed(2)}` : '—';
            return (
              <div key={e.id} style={{ background: '#0a0a18', border: '1px solid #1e293b', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {e.employeeName} <span style={{ color: '#94a3b8', fontWeight: 500, fontSize: 12 }}>({e.employeeEmail})</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 2 }}>
                    📅 {e.workDate} · <strong style={{ color: '#818cf8' }}>{Number(e.hours || 0).toFixed(2)} hrs</strong> · Est. Pay: <strong style={{ color: '#34d399' }}>{estPay}</strong> · {e.department}
                  </div>
                  {e.notes && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{e.notes}</div>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={statusPill(e.status)}>{e.status || 'pending'}</span>
                  {e.status !== 'approved' && <button onClick={() => onReview(e.id, 'approved')} style={{ padding: '6px 11px', borderRadius: 8, background: '#10b981', border: 'none', color: '#052e16', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Approve</button>}
                  {e.status !== 'rejected' && <button onClick={() => onReview(e.id, 'rejected')} style={{ padding: '6px 11px', borderRadius: 8, background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', color: '#f87171', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>Reject</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
export function HROnboardPanel({
  empName, setEmpName, empEmail, setEmpEmail, workAlias, setWorkAlias, aliasEdited, setAliasEdited,
  empRole, setEmpRole, empTitle, setEmpTitle, empRate, setEmpRate, empDept, setEmpDept,
  canAssignSuper, sendingInvite, lastResult, onSubmit, onCopy, suggestAlias,
}) {
  return (
    <div style={{ background: '#12132a', border: '1px solid rgba(168,85,247,0.3)', borderRadius: 16, padding: 22 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>📧 Onboard New Hire & Issue @lynkapp.net Work Email</h2>
      <p style={{ margin: '0 0 18px', fontSize: 13, color: '#94a3b8' }}>
        Assigns an instant <strong style={{ color: '#e2e8f0' }}>@lynkapp.net</strong> work email alias (100% automatic via AWS SES Email Forwarding to their personal inbox), creates their HR Employee Profile, and sends their 1-click onboarding invite.
      </p>
      <form onSubmit={onSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Full Name *</label>
          <input required placeholder="e.g. Sarah Jenkins" value={empName} onChange={e => {
            setEmpName(e.target.value);
            if (!aliasEdited) setWorkAlias(suggestAlias(e.target.value));
          }} style={inputStyle} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Personal / Forwarding Email *</label>
          <input type="email" required placeholder="sarah.personal@gmail.com" value={empEmail} onChange={e => setEmpEmail(e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>New @lynkapp.net Work Email</label>
          <div style={{ display: 'flex', alignItems: 'center', background: '#0a0a18', border: '1px solid #4338ca', borderRadius: 9, overflow: 'hidden' }}>
            <input placeholder="sarah.jenkins" value={workAlias} onChange={e => { setAliasEdited(true); setWorkAlias(e.target.value.replace(/@.*/, '')); }}
              style={{ flex: 1, minWidth: 0, padding: '9px 10px', background: 'transparent', border: 'none', color: '#fff', outline: 'none' }} />
            <span style={{ padding: '9px 10px', background: 'rgba(99,102,241,0.2)', color: '#a5b4fc', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>@lynkapp.net</span>
          </div>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Team Role & Dashboard *</label>
          <select value={empRole} onChange={e => setEmpRole(e.target.value)} style={inputStyle}>
            {ASSIGNABLE_STAFF_ROLES.filter(r => r !== 'super_admin' || canAssignSuper).map(r => (
              <option key={r} value={r}>{STAFF_ROLES[r].badge} — {STAFF_ROLES[r].label}</option>
            ))}
          </select>
        </div>
        <div><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Job Title</label><input placeholder="e.g. Support Specialist" value={empTitle} onChange={e => setEmpTitle(e.target.value)} style={inputStyle} /></div>
        <div><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Hourly Rate ($ USD)</label><input type="number" step="0.5" min="0" placeholder="e.g. 25" value={empRate} onChange={e => setEmpRate(e.target.value)} style={inputStyle} /></div>
        <div><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Department</label><input placeholder="e.g. Customer Support" value={empDept} onChange={e => setEmpDept(e.target.value)} style={inputStyle} /></div>
        <div style={{ gridColumn: '1 / -1' }}>
          <button type="submit" disabled={sendingInvite} style={{ padding: '12px 24px', borderRadius: 10, border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg,#6366f1,#a855f7)', color: '#fff', fontWeight: 800, fontSize: 14 }}>
            {sendingInvite ? 'Provisioning & Sending Invite...' : '🚀 Provision @lynkapp.net Email & Send Onboarding Invite'}
          </button>
        </div>
      </form>
      {lastResult && (
        <div style={{ marginTop: 18, padding: 16, borderRadius: 12, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)' }}>
          <div style={{ fontWeight: 800, color: '#34d399', marginBottom: 6 }}>✅ Employee Onboarded!</div>
          {lastResult.workEmail && (
            <div style={{ fontSize: 13, marginBottom: 6 }}>
              Work Email: <strong>{lastResult.workEmail}</strong>{' '}
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 99, background: lastResult.workEmailStatus === 'active' ? '#065f46' : '#78350f', color: '#fff' }}>
                {lastResult.workEmailStatus === 'active' ? 'Live via AWS SES Auto-Forwarding' : 'Pending AWS SES alias sync'}
              </span>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button onClick={() => onCopy(lastResult.inviteUrl, 'Onboarding Link')} style={{ padding: '7px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="copy" size={15} /> Copy 1-Click Onboarding Link</button>
            {lastResult.workEmail && <button onClick={() => onCopy(lastResult.workEmail, '@lynkapp.net Email')} style={{ padding: '7px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#a5b4fc', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="mail" size={15} /> Copy {lastResult.workEmail}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
export function HRDirectoryPanel({ employees, currentUid, editingEmp, setEditingEmp, onSaveEdit, onStartOffboard }) {
  return (
    <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
      <h2 style={{ margin: '0 0 14px', fontSize: 16 }}>👥 LynkApp Employee Directory</h2>
      {employees.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>No HR employee records yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {employees.map(emp => {
            const roleMeta = STAFF_ROLES[emp.staffRole] || STAFF_ROLES.support;
            const isOff = emp.status === 'offboarded';
            const isSelf = (emp.uid || emp.id) === currentUid;
            return (
              <div key={emp.id} style={{ background: '#0a0a18', border: `1px solid ${isOff ? 'rgba(239,68,68,0.28)' : '#1e293b'}`, opacity: isOff ? 0.72 : 1, borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: 15 }}>{emp.name}</span>
                    {isOff && <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: 'rgba(239,68,68,0.2)', color: '#fca5a5' }}>OFFBOARDED</span>}
                    {!isOff && emp.isHeadOfHR && <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: 'rgba(168,85,247,0.2)', color: '#d8b4fe' }}>👑 HEAD OF HR</span>}
                    <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: roleMeta.bg, color: roleMeta.color }}>{roleMeta.badge}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 3 }}>{emp.jobTitle || roleMeta.label} · {emp.department || 'LynkApp'} · Started {emp.startDate || '—'}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                    📧 Work: <strong style={{ color: '#a5b4fc' }}>{emp.workEmail || 'Not assigned'}</strong>
                    {emp.email && emp.email !== emp.workEmail ? ` → ${emp.workEmailForwardedTo || emp.email}` : ''}
                    {' · '}💵 Rate: <strong style={{ color: '#34d399' }}>{emp.hourlyRate ? `$${emp.hourlyRate}/hr` : 'Salaried / N/A'}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => setEditingEmp({ ...emp })} style={{ padding: '7px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#e2e8f0', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="edit" size={15} /> Edit</button>
                  {!isOff && !isSelf && (
                    <button onClick={() => onStartOffboard(emp)} style={{ padding: '7px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.16)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontWeight: 700, fontSize: 12, cursor: 'pointer' }} data-semantic="danger"><WireIcon name="logout" size={15} /> Offboard</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {editingEmp && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 16 }}>
          <div style={{ background: '#12132a', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 16, padding: 22, width: '100%', maxWidth: 440 }}>
            <h3 style={{ margin: '0 0 14px' }}>✏️ Edit {editingEmp.name}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div><label style={{ fontSize: 12, color: '#94a3b8' }}>Job Title</label><input value={editingEmp.jobTitle || ''} onChange={e => setEditingEmp({ ...editingEmp, jobTitle: e.target.value })} style={inputStyle} /></div>
              <div><label style={{ fontSize: 12, color: '#94a3b8' }}>Department</label><input value={editingEmp.department || ''} onChange={e => setEditingEmp({ ...editingEmp, department: e.target.value })} style={inputStyle} /></div>
              <div><label style={{ fontSize: 12, color: '#94a3b8' }}>@lynkapp.net Work Email</label><input value={editingEmp.workEmail || ''} onChange={e => setEditingEmp({ ...editingEmp, workEmail: e.target.value })} placeholder="name@lynkapp.net" style={inputStyle} /></div>
              <div><label style={{ fontSize: 12, color: '#94a3b8' }}>Hourly Rate ($/hr)</label><input type="number" step="0.5" value={editingEmp.hourlyRate || 0} onChange={e => setEditingEmp({ ...editingEmp, hourlyRate: e.target.value })} style={inputStyle} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button onClick={() => setEditingEmp(null)} style={{ padding: '8px 14px', borderRadius: 8, background: '#1e293b', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}>Cancel</button>
              <button onClick={onSaveEdit} style={{ padding: '8px 16px', borderRadius: 8, background: '#6366f1', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export function HRTimecardPanel({
  clockInMs, nowMs, formatElapsed, onClockIn, onClockOut, submittingTs,
  entryDate, setEntryDate, entryHours, setEntryHours, entryDept, setEntryDept,
  entryNotes, setEntryNotes, onSubmitManual, loading, myEntries, onDeleteEntry,
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ background: '#12132a', border: '1px solid rgba(99,102,241,0.3)', borderRadius: 16, padding: 20 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>⏱️ Live Shift Clock</h2>
          <p style={{ margin: '0 0 14px', fontSize: 12, color: '#94a3b8' }}>Clock in when starting work — clicking Clock Out submits your shift to HR.</p>
          {clockInMs ? (
            <div style={{ textAlign: 'center', padding: '10px 0' }}>
              <div style={{ fontSize: 34, fontWeight: 900, fontVariantNumeric: 'tabular-nums', color: '#34d399' }}>{formatElapsed(nowMs - clockInMs)}</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>Clocked in at {new Date(clockInMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
              <button onClick={onClockOut} disabled={submittingTs} style={{ width: '100%', padding: 12, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}><WireIcon name="stop" size={15} /> Clock Out & Submit Shift</button>
            </div>
          ) : (
            <button onClick={onClockIn} style={{ width: '100%', padding: 12, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}><WireIcon name="play" size={15} /> Clock In Now</button>
          )}
        </div>
        <form onSubmit={onSubmitManual} style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>📝 Log Hours Manually</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Date</label><input type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)} required style={inputStyle} /></div>
            <div><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Hours Worked</label><input type="number" step="0.25" min="0.1" max="24" placeholder="e.g. 7.5" value={entryHours} onChange={e => setEntryHours(e.target.value)} required style={inputStyle} /></div>
          </div>
          <div style={{ marginBottom: 10 }}><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Department / Project</label><input value={entryDept} onChange={e => setEntryDept(e.target.value)} style={inputStyle} /></div>
          <div style={{ marginBottom: 14 }}><label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Work Summary / Notes</label><textarea rows={2} value={entryNotes} onChange={e => setEntryNotes(e.target.value)} placeholder="Tasks completed..." style={{ ...inputStyle, resize: 'vertical' }} /></div>
          <button type="submit" disabled={submittingTs} style={{ width: '100%', padding: 11, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{submittingTs ? 'Submitting...' : 'Submit Time Entry'}</button>
        </form>
      </div>
      <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>📅 My Submitted Hours</h2>
        {loading ? <p style={{ color: '#94a3b8' }}>Loading...</p> : myEntries.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: 13 }}>No hours logged yet. Clock in or submit your first entry!</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 540, overflowY: 'auto' }}>
            {myEntries.map(e => (
              <div key={e.id} style={{ background: '#0a0a18', border: '1px solid #1e293b', borderRadius: 12, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{e.workDate} · <span style={{ color: '#818cf8' }}>{Number(e.hours || 0).toFixed(2)} hrs</span></div>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{e.department} {e.notes ? `— ${e.notes}` : ''}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={statusPill(e.status)}>{e.status || 'pending'}</span>
                  {(e.status || 'pending') === 'pending' && <button onClick={() => onDeleteEntry(e.id)} title="Delete" style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }} data-semantic="danger"><WireIcon name="trash" size={15} /></button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
