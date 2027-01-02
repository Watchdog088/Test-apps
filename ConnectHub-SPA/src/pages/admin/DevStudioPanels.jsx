import React, { useState } from 'react';
import WireIcon from '@components/common/WireIcon';

const badgeStyle = (status) => {
  const s = status || 'pending_approval';
  return {
    fontSize: 10, fontWeight: 800, padding: '3px 9px', borderRadius: 99, textTransform: 'uppercase',
    background: s === 'deployed' ? 'rgba(16,185,129,0.2)' : s === 'rejected' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)',
    color: s === 'deployed' ? '#34d399' : s === 'rejected' ? '#f87171' : '#fbbf24',
  };
};

export function DevApprovalQueuePanel({ requests, isCEO, busyId, onApproveDeploy, onReject, onOpenPreview }) {
  const [notes, setNotes] = useState({});
  return (
    <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>✅ Change Requests &amp; Production Deploy Queue</h2>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: '#94a3b8' }}>
        {isCEO
          ? 'Review exact before/after diffs, preview changes live in Dev Sandbox, and deploy to Production with 1 click.'
          : 'All submitted Dev Sandbox proposals appear here. Only the CEO / Super Admin can approve and deploy to Production.'}
      </p>
      {requests.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>No change requests submitted yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {requests.map(r => (
            <div key={r.id} style={{ background: '#0a0a18', border: '1px solid #1e293b', borderRadius: 14, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <span style={{ fontWeight: 800, fontSize: 15 }}>{r.title}</span>{' '}
                  <span style={badgeStyle(r.status)}>{(r.status || 'pending_approval').replace('_', ' ')}</span>
                  {r.releaseVersion && <span style={{ marginLeft: 6, fontSize: 11, color: '#34d399', fontWeight: 700 }}>v{r.releaseVersion}</span>}
                </div>
                <span style={{ fontSize: 11, color: '#64748b' }}>By {r.authorName || r.authorEmail} · {(r.createdAtIso || '').slice(0, 16).replace('T', ' ')}</span>
              </div>
              {r.summary && <p style={{ margin: '8px 0', fontSize: 13, color: '#cbd5e1' }}>{r.summary}</p>}
              {r.prUrl && <a href={r.prUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#38bdf8', display: 'inline-block', marginBottom: 8 }}>🔗 Linked PR / Build Reference</a>}
              {(r.diffs || []).length > 0 && (
                <div style={{ background: '#12132a', borderRadius: 10, padding: 10, marginTop: 8, fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>Changed Fields ({r.diffs.length}):</div>
                  {r.diffs.map((d, idx) => (
                    <div key={idx} style={{ padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', fontFamily: 'monospace' }}>
                      <strong style={{ color: '#e2e8f0' }}>{d.key}:</strong>{' '}
                      <span style={{ color: '#f87171', textDecoration: 'line-through' }}>{String(d.before)}</span>{' → '}
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{String(d.after)}</span>
                    </div>
                  ))}
                </div>
              )}
              {r.reviewNote && <div style={{ marginTop: 8, fontSize: 12, color: '#fbbf24' }}>💬 Review Note ({r.approvedBy || r.rejectedBy || 'CEO'}): {r.reviewNote}</div>}
              {r.status === 'pending_approval' && isCEO && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input placeholder="Optional CEO review note..." value={notes[r.id] || ''} onChange={e => setNotes({ ...notes, [r.id]: e.target.value })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: '#12132a', border: '1px solid #334155', color: '#fff', boxSizing: 'border-box', fontSize: 12 }} />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={onOpenPreview} style={{ padding: '8px 13px', borderRadius: 8, background: '#1e293b', border: '1px solid rgba(6,182,212,0.4)', color: '#67e8f9', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="eye" size={15} /> Preview Staging Live</button>
                    <button onClick={() => onApproveDeploy(r.id, notes[r.id] || '')} disabled={busyId === r.id} style={{ padding: '8px 16px', borderRadius: 8, background: 'linear-gradient(135deg,#10b981,#059669)', border: 'none', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>{busyId === r.id ? 'Deploying...' : '🚀 Approve & Deploy to Production'}</button>
                    <button onClick={() => onReject(r.id, notes[r.id] || '')} disabled={busyId === r.id} style={{ padding: '8px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><WireIcon name="x" size={15} /> Reject</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export function DevReleasesPanel({ releases, isCEO, busyId, onRollback }) {
  return (
    <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>📜 Production Release History &amp; 1-Click Rollback</h2>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: '#94a3b8' }}>
        Every approved deployment is versioned &amp; snapshotted. Super Admin can roll Production back to any version in 1 click.
      </p>
      {releases.length === 0 ? (
        <p style={{ color: '#64748b', fontSize: 13 }}>No releases deployed yet (running clean baseline defaults).</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {releases.map((rel, i) => (
            <div key={rel.id} style={{ background: '#0a0a18', border: '1px solid #1e293b', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 14 }}>
                  <span style={{ color: '#34d399' }}>v{rel.version}</span> · {rel.title}
                  {i === 0 && <span style={{ marginLeft: 8, fontSize: 10, padding: '2px 8px', borderRadius: 99, background: 'rgba(16,185,129,0.2)', color: '#34d399' }}>LIVE NOW</span>}
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  Deployed {(rel.deployedAtIso || '').slice(0, 19).replace('T', ' ')} · Approved by {rel.approvedBy} · Author: {rel.authorName}
                </div>
              </div>
              {isCEO && i > 0 && (
                <button onClick={() => onRollback(rel.id, rel.version)} disabled={busyId === rel.id}
                  style={{ padding: '7px 13px', borderRadius: 8, background: 'rgba(245,158,11,0.18)', border: '1px solid rgba(245,158,11,0.45)', color: '#fbbf24', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>
                  {busyId === rel.id ? 'Rolling back...' : `⏪ Rollback to v${rel.version}`}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DevDiagnosticsPanel({ health, onRecheck, prodCfg, stagingCfg }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ background: '#12132a', border: '1px solid rgba(6,182,212,0.3)', borderRadius: 16, padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>🩺 Live Environment Health (Read-Only)</h2>
          <button onClick={onRecheck} style={{ padding: '6px 12px', borderRadius: 8, background: '#1e293b', border: '1px solid #334155', color: '#fff', fontSize: 12, cursor: 'pointer' }}><WireIcon name="refresh" size={15} /> Ping API</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, fontSize: 13 }}>
          <div style={{ background: '#0a0a18', padding: 12, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>API Status</div>
            <div style={{ fontWeight: 800, color: health?.ok ? '#34d399' : '#f87171', marginTop: 4 }}>{health?.ok ? '● OPERATIONAL' : 'Checking...'}</div>
          </div>
          <div style={{ background: '#0a0a18', padding: 12, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Latency</div>
            <div style={{ fontWeight: 800, color: '#38bdf8', marginTop: 4 }}>{health?.latencyMs ? `${health.latencyMs} ms` : '—'}</div>
          </div>
          <div style={{ background: '#0a0a18', padding: 12, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Mounted API Routes</div>
            <div style={{ fontWeight: 800, color: '#a5b4fc', marginTop: 4 }}>{health?.data?.routes ?? '—'}</div>
          </div>
          <div style={{ background: '#0a0a18', padding: 12, borderRadius: 10 }}>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Production Config Version</div>
            <div style={{ fontWeight: 800, color: '#fbbf24', marginTop: 4 }}>v{prodCfg.version || 0}</div>
          </div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, padding: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#34d399', marginBottom: 8 }}>🟢 Production Snapshot (Read-Only)</div>
          <pre style={{ margin: 0, fontSize: 11, color: '#cbd5e1', background: '#0a0a18', padding: 10, borderRadius: 8, overflowX: 'auto' }}>{JSON.stringify(prodCfg, null, 2)}</pre>
        </div>
        <div style={{ background: '#12132a', border: '1px solid rgba(6,182,212,0.3)', borderRadius: 14, padding: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#38bdf8', marginBottom: 8 }}>🧪 Dev Staging Snapshot</div>
          <pre style={{ margin: 0, fontSize: 11, color: '#cbd5e1', background: '#0a0a18', padding: 10, borderRadius: 8, overflowX: 'auto' }}>{JSON.stringify(stagingCfg, null, 2)}</pre>
        </div>
      </div>
    </div>
  );
}
export function DevSandboxEditorPanel({
  flagMeta, prodCfg, stagingCfg, setStagingCfg, diffs, savingStaging, onSaveStaging, onResetStaging,
  relTitle, setRelTitle, relSummary, setRelSummary, relPrUrl, setRelPrUrl, submitting, onSubmitForApproval,
}) {
  const inp = { width: '100%', padding: '9px 11px', borderRadius: 9, background: '#0a0a18', border: '1px solid #334155', color: '#fff', boxSizing: 'border-box' };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
      <div style={{ background: '#12132a', border: '1px solid rgba(6,182,212,0.3)', borderRadius: 16, padding: 20 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>🎛️ Feature Flags (Dev Staging)</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {flagMeta.map(([key, label, desc]) => (
            <label key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0a0a18', padding: '10px 12px', borderRadius: 10, cursor: 'pointer', border: String(stagingCfg[key]) !== String(prodCfg[key]) ? '1px solid #06b6d4' : '1px solid #1e293b' }}>
              <div><div style={{ fontWeight: 700, fontSize: 13 }}>{label}</div><div style={{ fontSize: 11, color: '#94a3b8' }}>{desc}</div></div>
              <input type="checkbox" checked={Boolean(stagingCfg[key])} onChange={e => setStagingCfg({ ...stagingCfg, [key]: e.target.checked })} style={{ width: 18, height: 18 }} />
            </label>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ background: '#12132a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>📢 Live Banner &amp; Safe Theme</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, marginBottom: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={Boolean(stagingCfg.bannerEnabled)} onChange={e => setStagingCfg({ ...stagingCfg, bannerEnabled: e.target.checked })} /> Enable Top Banner
          </label>
          <input placeholder="Banner text..." value={stagingCfg.bannerText || ''} onChange={e => setStagingCfg({ ...stagingCfg, bannerText: e.target.value })} style={{ ...inp, marginBottom: 8 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8, marginBottom: 12 }}>
            <input placeholder="Optional link (/dating/speed)" value={stagingCfg.bannerLink || ''} onChange={e => setStagingCfg({ ...stagingCfg, bannerLink: e.target.value })} style={inp} />
            <input type="color" value={stagingCfg.bannerColor || '#6366f1'} onChange={e => setStagingCfg({ ...stagingCfg, bannerColor: e.target.value })} style={{ ...inp, height: 38, padding: 4 }} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, marginBottom: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={Boolean(stagingCfg.customThemeEnabled)} onChange={e => setStagingCfg({ ...stagingCfg, customThemeEnabled: e.target.checked })} /> Enable Safe Accent Override
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            <input type="color" value={stagingCfg.primaryColor || '#6366f1'} onChange={e => setStagingCfg({ ...stagingCfg, primaryColor: e.target.value })} style={{ ...inp, height: 38, padding: 4 }} />
            <input type="color" value={stagingCfg.accentColor || '#ec4899'} onChange={e => setStagingCfg({ ...stagingCfg, accentColor: e.target.value })} style={{ ...inp, height: 38, padding: 4 }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onSaveStaging} disabled={savingStaging} style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: 'none', background: '#0284c7', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{savingStaging ? 'Saving...' : '💾 Save to Dev Staging'}</button>
            <button onClick={onResetStaging} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #334155', background: '#1e293b', color: '#cbd5e1', fontWeight: 700, cursor: 'pointer' }}><WireIcon name="refresh" size={15} /> Reset</button>
          </div>
        </div>
        <form onSubmit={onSubmitForApproval} style={{ background: '#12132a', border: '1px solid rgba(99,102,241,0.35)', borderRadius: 16, padding: 20 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>🚀 Submit Release for CEO Approval</h2>
          <p style={{ margin: '0 0 10px', fontSize: 12, color: '#94a3b8' }}>{diffs.length} staging change(s) ready to propose for Production.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input required placeholder="Release Title (e.g. Weekend Promo Banner)" value={relTitle} onChange={e => setRelTitle(e.target.value)} style={inp} />
            <textarea rows={2} placeholder="What was tested in Dev Sandbox?" value={relSummary} onChange={e => setRelSummary(e.target.value)} style={{ ...inp, resize: 'vertical' }} />
            <input placeholder="Optional GitHub PR / Ticket URL" value={relPrUrl} onChange={e => setRelPrUrl(e.target.value)} style={inp} />
            <button type="submit" disabled={submitting} style={{ padding: '11px 16px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{submitting ? 'Submitting...' : '📨 Submit for CEO Approval & Deploy'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

