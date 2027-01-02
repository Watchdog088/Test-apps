import React, { useState, useEffect, useCallback, useMemo } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, query, limit, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { isSuperAdmin } from '../../config/staffRoles';
import { DEFAULT_RUNTIME_CONFIG } from '../../components/layout/DevRuntimeBridge';
import { DevApprovalQueuePanel, DevReleasesPanel, DevDiagnosticsPanel, DevSandboxEditorPanel } from './DevStudioPanels';

const API_BASE = (import.meta.env.VITE_API_URL || 'https://api.lynkapp.net/api/v1').replace(/\/$/, '');
const HEALTH_URL = API_BASE.replace(/\/api\/v1$/, '') + '/health';

const FLAG_META = [
  ['marketplaceEnabled', '🛒 Marketplace Module', 'Enable listings, seller dashboard & checkout'],
  ['datingEnabled', '❤️ Dating Discovery', 'Enable dating profiles, swipes & matches'],
  ['speedDatingEnabled', '⚡ Live Speed Dating', 'Enable 3-minute live speed dating rooms'],
  ['videoCallsEnabled', '📹 1-on-1 HD Video Calls', 'Enable WebRTC HD video calls'],
  ['liveStreamingEnabled', '📡 Live Streaming', 'Enable live broadcast streams & viewer rooms'],
  ['storiesEnabled', '📸 Stories & Highlights', 'Enable 24-hour user stories'],
  ['betaFeaturesEnabled', '🧪 Beta Labs Features', 'Unlock experimental UI modules for testing'],
  ['maintenanceMode', '🛠️ Maintenance Banner', 'Show global scheduled maintenance notice'],
];

const inputStyle = {
  width: '100%', padding: '9px 11px', borderRadius: 9,
  background: '#0a0a18', border: '1px solid #334155', color: '#fff', boxSizing: 'border-box',
};

export default function AdminDevStudioPage() {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const userProfile = useAppStore((s) => s.userProfile);
  const showToast = useAppStore((s) => s.showToast);
  const toast = useCallback((m, t = 'info') => showToast?.(m, t), [showToast]);
  const isCEO = isSuperAdmin(userProfile);

  const [tab, setTab] = useState('sandbox');
  const [prodCfg, setProdCfg] = useState(DEFAULT_RUNTIME_CONFIG);
  const [stagingCfg, setStagingCfg] = useState(DEFAULT_RUNTIME_CONFIG);
  const [requests, setRequests] = useState([]);
  const [releases, setReleases] = useState([]);
  const [health, setHealth] = useState(null);
  const [savingStaging, setSavingStaging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [relTitle, setRelTitle] = useState('');
  const [relSummary, setRelSummary] = useState('');
  const [relPrUrl, setRelPrUrl] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [pSnap, sSnap, reqSnap, relSnap] = await Promise.all([
        getDoc(doc(db, 'devConfigs', 'production')).catch(() => null),
        getDoc(doc(db, 'devConfigs', 'staging')).catch(() => null),
        getDocs(query(collection(db, 'devChangeRequests'), limit(100))).catch(() => ({ docs: [] })),
        getDocs(query(collection(db, 'devReleases'), limit(60))).catch(() => ({ docs: [] })),
      ]);
      const pData = pSnap?.exists() ? { ...DEFAULT_RUNTIME_CONFIG, ...pSnap.data() } : DEFAULT_RUNTIME_CONFIG;
      const sData = sSnap?.exists() ? { ...DEFAULT_RUNTIME_CONFIG, ...sSnap.data() } : pData;
      setProdCfg(pData);
      setStagingCfg(sData);
      setRequests(reqSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAtIso || '').localeCompare(String(a.createdAtIso || ''))));
      setReleases(relSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => Number(b.version || 0) - Number(a.version || 0)));
    } catch (err) {
      toast('Could not load Dev Studio state', 'error');
    }
  }, [toast]);

  const checkHealth = useCallback(async () => {
    const t0 = performance.now();
    try {
      const r = await fetch(HEALTH_URL);
      const j = await r.json();
      setHealth({ ok: r.ok, latencyMs: Math.round(performance.now() - t0), data: j });
    } catch (e) { setHealth({ ok: false, latencyMs: 0, error: e.message }); }
  }, []);

  useEffect(() => { loadAll(); checkHealth(); }, [loadAll, checkHealth]);

  const diffs = useMemo(() => {
    const keys = Object.keys(DEFAULT_RUNTIME_CONFIG);
    return keys
      .filter(k => String(prodCfg[k] ?? '') !== String(stagingCfg[k] ?? ''))
      .map(k => ({ key: k, before: prodCfg[k] ?? '', after: stagingCfg[k] ?? '' }));
  }, [prodCfg, stagingCfg]);

  const cleanConfig = (obj) => {
    const out = {};
    for (const k of Object.keys(DEFAULT_RUNTIME_CONFIG)) out[k] = obj[k] ?? DEFAULT_RUNTIME_CONFIG[k];
    return out;
  };

  const handleSaveStaging = async () => {
    setSavingStaging(true);
    try {
      await setDoc(doc(db, 'devConfigs', 'staging'), {
        ...cleanConfig(stagingCfg),
        updatedBy: user?.email || 'developer',
        updatedAt: serverTimestamp(),
      }, { merge: true });
      toast('🧪 Saved to Dev Staging! Click Preview Live to test.', 'success');
    } catch (err) { toast(err.message || 'Failed to save staging', 'error'); }
    finally { setSavingStaging(false); }
  };

  const handleResetStaging = () => {
    setStagingCfg({ ...prodCfg });
    toast('🔄 Reset Dev Staging draft to match Production', 'info');
  };

  const handleOpenPreview = () => {
    window.open('/feed?env=dev', '_blank', 'noopener,noreferrer');
  };

  const handleSubmitForApproval = async (e) => {
    e.preventDefault();
    if (!relTitle.trim()) return toast('Enter a release title', 'error');
    if (diffs.length === 0 && !relPrUrl.trim()) return toast('Change at least one staging setting or attach a PR link before submitting', 'error');
    setSubmitting(true);
    try {
      const proposed = cleanConfig(stagingCfg);
      await setDoc(doc(db, 'devConfigs', 'staging'), { ...proposed, updatedBy: user?.email || 'developer', updatedAt: serverTimestamp() }, { merge: true });
      await addDoc(collection(db, 'devChangeRequests'), {
        title: relTitle.trim(),
        summary: relSummary.trim(),
        prUrl: relPrUrl.trim(),
        authorUid: user?.uid || '',
        authorName: userProfile?.displayName || userProfile?.name || user?.email?.split('@')[0] || 'Developer',
        authorEmail: userProfile?.workEmail || user?.email || '',
        status: 'pending_approval',
        diffs,
        proposedConfig: proposed,
        createdAtIso: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
      setRelTitle(''); setRelSummary(''); setRelPrUrl('');
      toast('🚀 Submitted to CEO Approval Queue!', 'success');
      setTab('approvals');
      loadAll();
    } catch (err) { toast(err.message || 'Failed to submit proposal', 'error'); }
    finally { setSubmitting(false); }
  };

  const handleApproveDeploy = async (requestId, reviewNote) => {
    setBusyId(requestId);
    try {
      const idToken = await auth.currentUser?.getIdToken(true);
      const res = await fetch(`${API_BASE}/admin-team/deploy-release`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ requestId, reviewNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Deploy failed');
      toast(`🚀 Deployed Release v${data.version} to Production!`, 'success');
      loadAll();
    } catch (err) { toast(err.message || 'Deploy failed', 'error'); }
    finally { setBusyId(''); }
  };

  const handleReject = async (requestId, reviewNote) => {
    setBusyId(requestId);
    try {
      await updateDoc(doc(db, 'devChangeRequests', requestId), {
        status: 'rejected',
        rejectedBy: user?.email || 'CEO',
        reviewNote: reviewNote || 'Changes requested before production deploy',
        rejectedAt: serverTimestamp(),
      });
      toast('Change request rejected', 'info');
      loadAll();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusyId(''); }
  };

  const handleRollback = async (releaseId, version) => {
    setBusyId(releaseId);
    try {
      const idToken = await auth.currentUser?.getIdToken(true);
      const res = await fetch(`${API_BASE}/admin-team/rollback-release`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ releaseId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Rollback failed');
      toast(`⏪ Rolled back Production to v${version} (now v${data.version})`, 'success');
      loadAll();
    } catch (err) { toast(err.message || 'Rollback failed', 'error'); }
    finally { setBusyId(''); }
  };

  const pendingCount = requests.filter(r => r.status === 'pending_approval').length;
  return (
    <div style={{ minHeight: '100vh', background: '#0a0a18', color: '#f1f5f9', padding: '20px 16px 88px' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={() => navigate('/admin')} style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 600 }}>← Admin</button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>💻 Developer Sandbox &amp; Release Studio</h1>
                <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 99, background: isCEO ? 'rgba(16,185,129,0.2)' : 'rgba(6,182,212,0.2)', color: isCEO ? '#34d399' : '#67e8f9' }}>
                  {isCEO ? '👑 DEPLOY APPROVER' : '🧪 SANDBOX ONLY (NO CODE / PROD ACCESS)'}
                </span>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: '#94a3b8' }}>
                Test feature flags, banners &amp; UI configs safely in Dev Staging without touching source code — CEO approves before Production deploy.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handleOpenPreview} style={{ background: 'rgba(6,182,212,0.2)', border: '1px solid rgba(6,182,212,0.45)', color: '#67e8f9', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 800, fontSize: 13 }}><WireIcon name="eye" size={15} /> Preview Dev Live</button>
            <button onClick={loadAll} style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}><WireIcon name="refresh" size={15} /> Refresh</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
          {[
            { id: 'sandbox', label: `🧪 Dev Sandbox (${diffs.length} unsynced)` },
            { id: 'approvals', label: `✅ Approval & Deploy Queue (${pendingCount})` },
            { id: 'releases', label: `📜 Release History (${releases.length})` },
            { id: 'diagnostics', label: '🩺 API & Env Diagnostics' },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: '9px 16px', borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer',
              background: tab === t.id ? 'linear-gradient(135deg,#06b6d4,#6366f1)' : '#1e293b',
              color: '#fff', border: tab === t.id ? 'none' : '1px solid rgba(255,255,255,0.1)',
            }}>{t.label}</button>
          ))}
        </div>

        {tab === 'sandbox' && (
          <DevSandboxEditorPanel
            flagMeta={FLAG_META} prodCfg={prodCfg} stagingCfg={stagingCfg} setStagingCfg={setStagingCfg}
            diffs={diffs} savingStaging={savingStaging} onSaveStaging={handleSaveStaging} onResetStaging={handleResetStaging}
            relTitle={relTitle} setRelTitle={setRelTitle} relSummary={relSummary} setRelSummary={setRelSummary}
            relPrUrl={relPrUrl} setRelPrUrl={setRelPrUrl} submitting={submitting} onSubmitForApproval={handleSubmitForApproval}
          />
        )}
        {tab === 'approvals' && <DevApprovalQueuePanel requests={requests} isCEO={isCEO} busyId={busyId} onApproveDeploy={handleApproveDeploy} onReject={handleReject} onOpenPreview={handleOpenPreview} />}
        {tab === 'releases' && <DevReleasesPanel releases={releases} isCEO={isCEO} busyId={busyId} onRollback={handleRollback} />}
        {tab === 'diagnostics' && <DevDiagnosticsPanel health={health} onRecheck={checkHealth} prodCfg={prodCfg} stagingCfg={stagingCfg} />}
      </div>
    </div>
  );
}
