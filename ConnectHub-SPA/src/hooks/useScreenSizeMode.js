// src/hooks/useScreenSizeMode.js
// Platform-adaptive screen size switcher: 'normal' | 'theater' | 'full'
// Uses native Fullscreen API on Desktop Web & Android, with seamless viewport-fill fallback on iOS.
import { useState, useEffect, useCallback } from 'react';

export function useViewportPlatform() {
  const getInfo = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIOS = /iPad|iPhone|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isDesktop = w >= 1024;
    const isTablet = w >= 640 && w < 1024;
    const isMobile = w < 640;
    return { width: w, isDesktop, isTablet, isMobile, isIOS, isAndroid };
  };
  const [info, setInfo] = useState(getInfo);
  useEffect(() => {
    const onResize = () => setInfo(getInfo());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return info;
}

export default function useScreenSizeMode(targetRef = null) {
  const platform = useViewportPlatform();
  const [mode, setMode] = useState('normal'); // 'normal' | 'theater' | 'full'

  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) setMode((prev) => (prev === 'full' ? 'normal' : prev));
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMode((prev) => (prev === 'full' ? 'normal' : prev));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const enterFull = useCallback(() => {
    setMode('full');
    try {
      const el = targetRef?.current || document.documentElement;
      if (!platform.isIOS) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      }
    } catch {}
  }, [platform.isIOS, targetRef]);

  const exitToNormal = useCallback(() => {
    setMode('normal');
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch {}
  }, []);

  const toggleFull = useCallback(() => {
    if (mode === 'full') exitToNormal();
    else enterFull();
  }, [mode, enterFull, exitToNormal]);

  const toggleTheater = useCallback(() => {
    if (mode === 'full') {
      exitToNormal();
      setMode('theater');
    } else {
      setMode((prev) => (prev === 'theater' ? 'normal' : 'theater'));
    }
  }, [mode, exitToNormal]);

  return { mode, setMode, toggleFull, toggleTheater, exitToNormal, platform };
}
