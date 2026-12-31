import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import { canAccessAdminSection } from '../../config/staffRoles';

export const DEFAULT_RUNTIME_CONFIG = {
  marketplaceEnabled: true,
  datingEnabled: true,
  speedDatingEnabled: true,
  videoCallsEnabled: true,
  liveStreamingEnabled: true,
  storiesEnabled: true,
  betaFeaturesEnabled: false,
  maintenanceMode: false,
  bannerEnabled: false,
  bannerText: '',
  bannerLink: '',
  bannerColor: '#6366f1',
  customThemeEnabled: false,
  primaryColor: '#6366f1',
  accentColor: '#ec4899',
  welcomeTagline: '',
};

export default function DevRuntimeBridge() {
  const userProfile = useAppStore((s) => s.userProfile);
  const canDev = canAccessAdminSection(userProfile, 'dev');

  const [isDevPreview, setIsDevPreview] = useState(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('env') === 'dev') {
        sessionStorage.setItem('lynkapp_preview_env', 'dev');
        return true;
      }
      if (sp.get('env') === 'prod') {
        sessionStorage.removeItem('lynkapp_preview_env');
        return false;
      }
      return sessionStorage.getItem('lynkapp_preview_env') === 'dev';
    } catch { return false; }
  });

  const activeEnv = isDevPreview && canDev ? 'staging' : 'production';
  const [cfg, setCfg] = useState(DEFAULT_RUNTIME_CONFIG);

  useEffect(() => {
    if (!db) return;
    let unsub = () => {};
    try {
      unsub = onSnapshot(
        doc(db, 'devConfigs', activeEnv),
        (snap) => {
          const merged = snap.exists() ? { ...DEFAULT_RUNTIME_CONFIG, ...snap.data() } : DEFAULT_RUNTIME_CONFIG;
          setCfg(merged);
          window.__LYNK_ENV__ = activeEnv;
          window.__LYNK_CONFIG__ = merged;
          if (merged.customThemeEnabled) {
            document.documentElement.style.setProperty('--lynk-primary', merged.primaryColor || '#6366f1');
            document.documentElement.style.setProperty('--lynk-accent', merged.accentColor || '#ec4899');
          } else {
            document.documentElement.style.removeProperty('--lynk-primary');
            document.documentElement.style.removeProperty('--lynk-accent');
          }
        },
        () => {}
      );
    } catch {}
    return () => { try { unsub(); } catch {} };
  }, [activeEnv]);

  const exitPreview = () => {
    try { sessionStorage.removeItem('lynkapp_preview_env'); } catch {}
    setIsDevPreview(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('env');
    window.history.replaceState({}, '', url.toString());
  };

  return (
    <>
      {cfg.maintenanceMode && (
        <div style={{ position: 'sticky', top: 0, zIndex: 9998, background: '#b45309', color: '#fff', textAlign: 'center', padding: '7px 14px', fontSize: 12, fontWeight: 700 }}>
          🛠️ LynkApp Scheduled Maintenance Mode Active{activeEnv === 'staging' ? ' (DEV PREVIEW)' : ''}
        </div>
      )}
      {cfg.bannerEnabled && cfg.bannerText && (
        <div style={{ position: 'sticky', top: 0, zIndex: 9997, background: cfg.bannerColor || '#6366f1', color: '#fff', textAlign: 'center', padding: '8px 14px', fontSize: 13, fontWeight: 700 }}>
          {cfg.bannerLink ? (
            <a href={cfg.bannerLink} style={{ color: '#fff', textDecoration: 'underline' }}>{cfg.bannerText}</a>
          ) : cfg.bannerText}
        </div>
      )}
      {activeEnv === 'staging' && (
        <div style={{
          position: 'fixed', bottom: 76, right: 14, zIndex: 9999, display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(6,182,212,0.95)', color: '#042f2e', padding: '8px 12px', borderRadius: 99,
          fontWeight: 800, fontSize: 12, boxShadow: '0 6px 22px rgba(0,0,0,0.45)',
        }}>
          <span>🧪 DEV SANDBOX PREVIEW</span>
          <button onClick={exitPreview} style={{ background: '#042f2e', color: '#fff', border: 'none', borderRadius: 99, padding: '3px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
            Exit
          </button>
        </div>
      )}
    </>
  );
}
