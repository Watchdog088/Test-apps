import React, { useState, useEffect, useCallback, useMemo } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, setDoc, doc,
  query, where, limit, serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { STAFF_ROLES, isHRManager, isSuperAdmin } from '../../config/staffRoles';
import { HRApprovalsPanel, HROnboardPanel, HRDirectoryPanel, HRTimecardPanel } from './HRManagerPanels';
import { OffboardEmployeeModal, HRArchivesPanel } from './HROffboardPanel';

const API_BASE = (import.meta.env.VITE_API_URL || 'https://api.lynkapp.net/api/v1').replace(/\/$/, '');
const CLOCK_KEY = 'lynkapp_hr_clock_in';

function formatElapsed(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function suggestAlias(fullName) {
  return String(fullName || '')
    .trim().toLowerCase().replace(/[^a-z0-9\s.-]/g, '')
    .split(/\s+/).filter(Boolean).slice(0, 2).join('.');
}

const inputStyle = {
  width: '100%', padding: '9px 11px', borderRadius: 9,
  background: '#0a0a18', border: '1px solid #334155', color: '#fff', boxSizing: 'border-box',
};

const statusPill = (status) => {
  const s = status || 'pending';
  const bg = s === 'approved' ? 'rgba(16,185,129,0.2)' : s === 'rejected' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)';
  const color = s === 'approved' ? '#34d399' : s === 'rejected' ? '#f87171' : '#fbbf24';
  return { fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 99, textTransform: 'uppercase', background: bg, color };
};

export default function AdminHRPage() {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const showToast = useAppStore((s) => s.showToast);
  const toast = useCallback((msg, type = 'info') => showToast?.(msg, type), [showToast]);

  const canManageHR = isHRManager(userProfile);
  const canAssignSuper = isSuperAdmin(userProfile);
  const isHeadOfHR = Boolean(userProfile?.isHeadOfHR) || userProfile?.hrTitle === 'Head of HR';

  const [tab, setTab] = useState('timecard');
  const [loading, setLoading] = useState(true);
  const [myEntries, setMyEntries] = useState([]);
  const [allEntries, setAllEntries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tsFilter, setTsFilter] = useState('all');

  const [clockInMs, setClockInMs] = useState(() => {
    try { const v = localStorage.getItem(CLOCK_KEY); return v ? Number(v) : null; } catch { return null; }
  });
  const [nowMs, setNowMs] = useState(Date.now());
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryHours, setEntryHours] = useState('');
  const [entryDept, setEntryDept] = useState(() => userProfile?.department || userProfile?.staffRole || 'Operations');
  const [entryNotes, setEntryNotes] = useState('');
  const [submittingTs, setSubmittingTs] = useState(false);

  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [workAlias, setWorkAlias] = useState('');
  const [aliasEdited, setAliasEdited] = useState(false);
  const [empRole, setEmpRole] = useState('support');
  const [empTitle, setEmpTitle] = useState('');
  const [empRate, setEmpRate] = useState('');
  const [empDept, setEmpDept] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [editingEmp, setEditingEmp] = useState(null);
  const [archives, setArchives] = useState([]);
  const [offboardingEmp, setOffboardingEmp] = useState(null);
  const [offboardingBusy, setOffboardingBusy] = useState(false);

  useEffect(() => {
    if (!clockInMs) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [clockInMs]);

  const loadData = useCallback(async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const mySnap = await getDocs(query(collection(db, 'hrTimesheets'), where('uid', '==', user.uid), limit(100)));
      setMyEntries(
        mySnap.docs.map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(b.workDate || '').localeCompare(String(a.workDate || '')) || ((b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)))
      );
      if (canManageHR) {
        const [allTsSnap, empSnap, archSnap] = await Promise.all([
          getDocs(query(collection(db, 'hrTimesheets'), limit(250))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'hrEmployees'), limit(150))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'hrArchives'), limit(150))).catch(() => ({ docs: [] })),
        ]);
        setAllEntries(
          allTsSnap.docs.map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.workDate || '').localeCompare(String(a.workDate || '')) || ((b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)))
        );
        setEmployees(
          empSnap.docs.map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.isHeadOfHR ? 1 : 0) - (a.isHeadOfHR ? 1 : 0) || (a.status === 'offboarded' ? 1 : 0) - (b.status === 'offboarded' ? 1 : 0) || String(a.name || '').localeCompare(String(b.name || '')))
        );
        setArchives(
          archSnap.docs.map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.offboardedAtIso || '').localeCompare(String(a.offboardedAtIso || '')))
        );
      }
    } catch (err) {
      console.error('[AdminHRPage]', err);
      toast('Could not load HR records', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.uid, canManageHR, toast]);

  useEffect(() => { loadData(); }, [loadData]);
  const handleClockIn = () => {
    const start = Date.now();
    setClockInMs(start); setNowMs(start);
    try { localStorage.setItem(CLOCK_KEY, String(start)); } catch {}
    toast('⏱️ Clocked in! Shift timer running.', 'success');
  };

  const handleClockOut = async () => {
    if (!clockInMs || !user?.uid) return;
    const elapsedHrs = Math.max(0.05, Math.round(((Date.now() - clockInMs) / 3600000) * 100) / 100);
    setSubmittingTs(true);
    try {
      await addDoc(collection(db, 'hrTimesheets'), {
        uid: user.uid,
        employeeName: userProfile?.displayName || userProfile?.name || user.email?.split('@')[0] || 'Staff',
        employeeEmail: userProfile?.workEmail || user.email || '',
        staffRole: userProfile?.staffRole || userProfile?.role || 'staff',
        workDate: new Date().toISOString().slice(0, 10), hours: elapsedHrs,
        department: entryDept || 'Operations',
        notes: `Live shift (${new Date(clockInMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
        source: 'clock', status: 'pending', createdAt: serverTimestamp(),
      });
      setClockInMs(null);
      try { localStorage.removeItem(CLOCK_KEY); } catch {}
      toast(`✅ Clocked out — logged ${elapsedHrs.toFixed(2)} hrs`, 'success');
      loadData();
    } catch (err) { toast(err.message || 'Failed to save shift', 'error'); }
    finally { setSubmittingTs(false); }
  };

  const handleManualTimesheet = async (e) => {
    e.preventDefault();
    const hrs = Number(entryHours);
    if (!entryDate || !Number.isFinite(hrs) || hrs <= 0 || hrs > 24) return toast('Enter valid hours (0.1–24)', 'error');
    setSubmittingTs(true);
    try {
      await addDoc(collection(db, 'hrTimesheets'), {
        uid: user.uid,
        employeeName: userProfile?.displayName || userProfile?.name || user.email?.split('@')[0] || 'Staff',
        employeeEmail: userProfile?.workEmail || user.email || '',
        staffRole: userProfile?.staffRole || userProfile?.role || 'staff',
        workDate: entryDate, hours: Math.round(hrs * 100) / 100,
        department: entryDept || 'Operations', notes: entryNotes.trim(),
        source: 'manual', status: 'pending', createdAt: serverTimestamp(),
      });
      setEntryHours(''); setEntryNotes('');
      toast(`✅ Submitted ${hrs} hrs for ${entryDate}`, 'success');
      loadData();
    } catch (err) { toast(err.message || 'Failed to submit', 'error'); }
    finally { setSubmittingTs(false); }
  };

  const handleDeleteEntry = async (id) => {
    try { await deleteDoc(doc(db, 'hrTimesheets', id)); toast('Entry deleted', 'success'); loadData(); }
    catch (err) { toast(err.message, 'error'); }
  };

  const handleReviewTimesheet = async (entryId, nextStatus) => {
    try {
      await updateDoc(doc(db, 'hrTimesheets', entryId), { status: nextStatus, reviewedBy: user?.email || 'Head of HR', reviewedAt: serverTimestamp() });
      toast(`Timesheet ${nextStatus}`, 'success'); loadData();
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleExportCSV = () => {
    const rMap = Object.fromEntries(employees.map(e => [e.uid || e.id, Number(e.hourlyRate || 0)]));
    const rows = [
      ['Date', 'Employee', 'Email', 'Department', 'Hours', 'Hourly Rate', 'Est. Pay', 'Status', 'Notes'],
      ...allEntries.filter(e => tsFilter === 'all' || (e.status || 'pending') === tsFilter).map(e => {
        const rate = rMap[e.uid] || 0;
        return [e.workDate || '', e.employeeName || '', e.employeeEmail || '', e.department || '', e.hours || 0, rate, (Number(e.hours || 0) * rate).toFixed(2), e.status || 'pending', (e.notes || '').replace(/"/g, '""')];
      }),
    ];
    const blob = new Blob([rows.map(r => r.map(v => `"${v}"`).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `lynkapp-timesheets-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast('📥 Timesheets CSV downloaded', 'success');
  };
  const handleOnboard = async (e) => {
    e.preventDefault();
    if (!empEmail.trim() || !empEmail.includes('@')) return toast('Enter a valid forwarding email', 'error');
    setSendingInvite(true); setLastResult(null);
    try {
      const idToken = await auth.currentUser?.getIdToken(true);
      const res = await fetch(`${API_BASE}/admin-team/invite`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          name: empName.trim(), email: empEmail.trim().toLowerCase(),
          workAlias: workAlias.trim().toLowerCase(), staffRole: empRole,
          jobTitle: empTitle.trim() || STAFF_ROLES[empRole]?.label || empRole,
          hourlyRate: Number(empRate || 0), note: empDept.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Onboarding failed');
      setLastResult(data);
      toast(data.workEmail ? `✅ Onboarded with ${data.workEmail}!` : '✅ Onboarding invite sent!', 'success');
      setEmpName(''); setEmpEmail(''); setWorkAlias(''); setAliasEdited(false); setEmpTitle(''); setEmpRate(''); setEmpDept('');
      loadData();
    } catch (err) { toast(err.message || 'Onboarding failed', 'error'); }
    finally { setSendingInvite(false); }
  };

  const handleSaveEmployeeEdit = async () => {
    if (!editingEmp) return;
    try {
      const cleanAlias = String(editingEmp.workEmail || '').trim().toLowerCase();
      await setDoc(doc(db, 'hrEmployees', editingEmp.id), {
        jobTitle: editingEmp.jobTitle || '', department: editingEmp.department || '',
        hourlyRate: Number(editingEmp.hourlyRate || 0), workEmail: cleanAlias, updatedAt: serverTimestamp(),
      }, { merge: true });
      if (cleanAlias.endsWith('@lynkapp.net') && editingEmp.email) {
        const idToken = await auth.currentUser?.getIdToken(true);
        await fetch(`${API_BASE}/admin-team/provision-email`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ empId: editingEmp.id, workAlias: cleanAlias, forwardTo: editingEmp.email }),
        }).catch(() => {});
      }
      toast('✅ Employee updated', 'success'); setEditingEmp(null); loadData();
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleConfirmOffboard = async (payload) => {
    setOffboardingBusy(true);
    try {
      const idToken = await auth.currentUser?.getIdToken(true);
      const res = await fetch(`${API_BASE}/admin-team/offboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Offboarding failed');
      toast(`🗄️ Offboarded & archived (${data.savedTimesheets || 0} timesheets saved)`, 'success');
      setOffboardingEmp(null);
      setTab('archives');
      loadData();
    } catch (err) {
      toast(err.message || 'Offboarding failed', 'error');
    } finally {
      setOffboardingBusy(false);
    }
  };

  const myHoursThisWeek = useMemo(() => {
    const cutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    return myEntries.filter(e => (e.workDate || '') >= cutoff).reduce((s, e) => s + Number(e.hours || 0), 0);
  }, [myEntries]);
  const pendingCount = useMemo(() => allEntries.filter(e => (e.status || 'pending') === 'pending').length, [allEntries]);
  const approvedHours = useMemo(() => allEntries.filter(e => e.status === 'approved').reduce((s, e) => s + Number(e.hours || 0), 0), [allEntries]);
  const filteredAllEntries = useMemo(() => allEntries.filter(e => tsFilter === 'all' || (e.status || 'pending') === tsFilter), [allEntries, tsFilter]);
  const rateLookup = useMemo(() => Object.fromEntries(employees.map(e => [e.uid || e.id, Number(e.hourlyRate || 0)])), [employees]);
  const copyText = (val, label) => { navigator.clipboard?.writeText(val); toast(`📋 ${label} copied`, 'success'); };

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a18', color: '#f1f5f9', padding: '20px 16px 88px' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={() => navigate('/admin')} style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 600 }}>← Admin</button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>🧑‍🤝‍🧑 HR Portal & Time Tracking</h1>
                {isHeadOfHR && <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 99, background: 'rgba(168,85,247,0.2)', color: '#d8b4fe', border: '1px solid rgba(168,85,247,0.45)' }}>👑 HEAD OF HR</span>}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: '#94a3b8' }}>
                {canManageHR ? 'Employee onboarding, @lynkapp.net work emails, directory & timesheet approvals' : 'Clock in/out and submit your weekly hours to HR'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {canManageHR && <button onClick={() => navigate('/admin/team')} style={{ background: '#1e293b', border: '1px solid rgba(99,102,241,0.35)', color: '#a5b4fc', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}><WireIcon name="lock" size={15} /> Role Permissions</button>}
            <button onClick={loadData} style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}><WireIcon name="refresh" size={15} /> Refresh</button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 20 }}>
          <div style={{ background: '#12132a', border: '1px solid rgba(99,102,241,0.25)', borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>⏱️ My Hours (Last 7 Days)</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#818cf8', marginTop: 4 }}>{myHoursThisWeek.toFixed(2)}h</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>{userProfile?.workEmail || user?.email}</div>
          </div>
          {canManageHR && (
            <>
              <div style={{ background: '#12132a', border: '1px solid rgba(168,85,247,0.25)', borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>👥 Directory Headcount</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#c084fc', marginTop: 4 }}>{employees.length}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>Active & onboarding staff</div>
              </div>
              <div style={{ background: '#12132a', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>⏳ Pending Timesheets</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#fbbf24', marginTop: 4 }}>{pendingCount}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>Awaiting HR approval</div>
              </div>
              <div style={{ background: '#12132a', border: '1px solid rgba(16,185,129,0.25)', borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>✅ Approved Hours</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#34d399', marginTop: 4 }}>{approvedHours.toFixed(2)}h</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>Ready for payroll export</div>
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {[
            { id: 'timecard', label: '⏱️ My Timecard', show: true },
            { id: 'approvals', label: `✅ Timesheet Approvals (${pendingCount})`, show: canManageHR },
            { id: 'onboard', label: '📧 @lynkapp.net & Onboard', show: canManageHR },
            { id: 'directory', label: `👥 Employee Directory (${employees.length})`, show: canManageHR },
            { id: 'archives', label: `🗄️ Offboarded & Archives (${archives.length})`, show: canManageHR },
          ].filter(t => t.show).map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: '9px 16px', borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer',
              background: tab === t.id ? 'linear-gradient(135deg,#6366f1,#a855f7)' : '#1e293b',
              color: '#fff', border: tab === t.id ? 'none' : '1px solid rgba(255,255,255,0.1)',
            }}>{t.label}</button>
          ))}
        </div>

        {tab === 'timecard' && (
          <HRTimecardPanel
            clockInMs={clockInMs} nowMs={nowMs} formatElapsed={formatElapsed}
            onClockIn={handleClockIn} onClockOut={handleClockOut} submittingTs={submittingTs}
            entryDate={entryDate} setEntryDate={setEntryDate} entryHours={entryHours} setEntryHours={setEntryHours}
            entryDept={entryDept} setEntryDept={setEntryDept} entryNotes={entryNotes} setEntryNotes={setEntryNotes}
            onSubmitManual={handleManualTimesheet} loading={loading} myEntries={myEntries} onDeleteEntry={handleDeleteEntry}
          />
        )}
        {tab === 'approvals' && canManageHR && (
          <HRApprovalsPanel entries={filteredAllEntries} tsFilter={tsFilter} setTsFilter={setTsFilter} rateLookup={rateLookup} onReview={handleReviewTimesheet} onExportCSV={handleExportCSV} />
        )}
        {tab === 'onboard' && canManageHR && (
          <HROnboardPanel
            empName={empName} setEmpName={setEmpName} empEmail={empEmail} setEmpEmail={setEmpEmail}
            workAlias={workAlias} setWorkAlias={setWorkAlias} aliasEdited={aliasEdited} setAliasEdited={setAliasEdited}
            empRole={empRole} setEmpRole={setEmpRole} empTitle={empTitle} setEmpTitle={setEmpTitle}
            empRate={empRate} setEmpRate={setEmpRate} empDept={empDept} setEmpDept={setEmpDept}
            canAssignSuper={canAssignSuper} sendingInvite={sendingInvite} lastResult={lastResult}
            onSubmit={handleOnboard} onCopy={copyText} suggestAlias={suggestAlias}
          />
        )}
        {tab === 'directory' && canManageHR && (
          <HRDirectoryPanel employees={employees} currentUid={user?.uid} editingEmp={editingEmp} setEditingEmp={setEditingEmp} onSaveEdit={handleSaveEmployeeEdit} onStartOffboard={setOffboardingEmp} />
        )}
        {tab === 'archives' && canManageHR && (
          <HRArchivesPanel archives={archives} />
        )}
        <OffboardEmployeeModal employee={offboardingEmp} onClose={() => setOffboardingEmp(null)} onConfirm={handleConfirmOffboard} busy={offboardingBusy} />
      </div>
    </div>
  );
}
