/**
 * AdUnit.jsx — Reusable ad slot component
 *
 * Props:
 *  type         'banner' | 'rectangle' | 'interstitial' | 'rewarded'
 *  placement    label string e.g. 'feed-between-posts'
 *  onClose      () => void   (interstitial only)
 *  onReward     (coins) => void  (rewarded only)
 *  userProfile  {isPremium: bool}  — hides ad for premium users
 *
 * Rendering priority:
 *  1. If premium user → renders nothing
 *  2. If window.adsbygoogle ready → real AdSense unit
 *  3. Fallback → house ad (always fills)
 */

import React, { useEffect, useRef, useState } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { collection, doc, getDocs, updateDoc, query, where, limit, increment, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@fb/config';
import adService from '@services/ad-service';
import admobService from '@services/admob-service';

let _cachedCampaigns = null;
let _cacheTs = 0;
async function fetchActiveCampaigns() {
  if (_cachedCampaigns && Date.now() - _cacheTs < 60000) return _cachedCampaigns;
  if (!db) return [];
  try {
    const snap = await getDocs(query(collection(db, 'ad_campaigns'), where('status', '==', 'active'), limit(15)));
    const now = Date.now();
    _cachedCampaigns = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => !c.endsAt || new Date(c.endsAt).getTime() > now);
    _cacheTs = Date.now();
    return _cachedCampaigns;
  } catch { return []; }
}

// Banner Ad: 1) Active Paid Sponsored Campaign (Web + iOS + Android) -> 2) Google AdSense (Web only) -> 3) House Ad
function BannerAd({ placement, userProfile, style: extraStyle }) {
  const navigate      = useNavigate();
  const adRef         = useRef(null);
  const trackedRef    = useRef(false);
  const [houseAd]     = useState(() => adService.nextHouseAd('banner'));
  const [campaign, setCampaign] = useState(null);
  const [adsenseLoaded, setAdsenseLoaded] = useState(false);

  const isNative = Capacitor.isNativePlatform();
  const adsensePublisherId = import.meta.env.VITE_ADSENSE_PUBLISHER_ID || '';
  const adsenseValid = !isNative && Boolean(adsensePublisherId && adsensePublisherId.startsWith('ca-pub-'));

  useEffect(() => {
    let cancelled = false;
    if (adService.shouldShowAds(userProfile) === false) return;
    fetchActiveCampaigns().then((list) => {
      if (cancelled) return;
      const matching = list.filter(c => !c.placement || c.placement === 'all' || String(placement || '').includes(c.placement));
      if (matching.length) {
        const picked = matching[Math.floor(Math.random() * matching.length)];
        setCampaign(picked);
        if (!trackedRef.current && db) {
          trackedRef.current = true;
          updateDoc(doc(db, 'ad_campaigns', picked.id), { impressions: increment(1), lastServedAt: serverTimestamp() }).catch(() => {});
        }
        return;
      }
      if (adsenseValid) {
        try {
          if (window.adsbygoogle && adRef.current) {
            (window.adsbygoogle = window.adsbygoogle || []).push({});
            setAdsenseLoaded(true);
          }
        } catch (_) {}
      }
      adService.recordBannerImpression();
    });
    return () => { cancelled = true; };
  }, [adsenseValid, placement, userProfile]);

  if (adService.shouldShowAds(userProfile) === false) return null;

  const handleCampaignClick = () => {
    if (!campaign) return;
    if (db) updateDoc(doc(db, 'ad_campaigns', campaign.id), { clicks: increment(1) }).catch(() => {});
    const target = campaign.ctaUrl || '/business/ads';
    if (target.startsWith('/')) navigate(target);
    else window.open(target, '_blank', 'noopener,noreferrer');
  };

  return (
    <div style={{
      margin: '8px 12px', borderRadius: 14, overflow: 'hidden',
      border: '1px solid rgba(255,255,255,0.06)',
      ...extraStyle,
    }} data-ad-placement={placement}>

      {/* 1. Active Paid Sponsored Campaign (Works on Web, iOS & Android) */}
      {campaign && (
        <div onClick={handleCampaignClick} style={{
          background: 'linear-gradient(135deg,#1e1b4b,#312e81)',
          padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', minHeight: 74,
        }}>
          {campaign.imageUrl && (
            <img src={campaign.imageUrl} alt={campaign.headline} style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: '#fff', marginBottom: 2 }}>{campaign.headline}</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.35 }}>{campaign.body}</div>
          </div>
          <button style={{ flexShrink: 0, padding: '7px 14px', borderRadius: 20, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
            {campaign.ctaText || 'Learn More'}
          </button>
        </div>
      )}

      {/* 2. Real AdSense slot (Web only) */}
      {!campaign && adsenseLoaded && (
        <ins
          ref={adRef}
          className="adsbygoogle"
          style={{ display: 'block', minHeight: 80 }}
          data-ad-client={adsensePublisherId}
          data-ad-slot={import.meta.env.VITE_ADSENSE_BANNER_SLOT || ''}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      )}

      {/* 3. House Ad fallback */}
      {!campaign && !adsenseLoaded && houseAd && (
        <div
          onClick={() => navigate(houseAd.ctaPath)}
          style={{
            background: houseAd.bg,
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            cursor: 'pointer',
            minHeight: 72,
          }}
        >
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: 'white', marginBottom: 2 }}>{houseAd.headline}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.85)', lineHeight: 1.3 }}>{houseAd.sub}</div>
          </div>
          <button style={{ flexShrink: 0, padding: '7px 14px', borderRadius: 20, background: 'rgba(255,255,255,0.25)', border: '1.5px solid rgba(255,255,255,0.6)', color: 'white', fontWeight: 700, fontSize: 12, cursor: 'pointer', backdropFilter: 'blur(4px)' }}>
            {houseAd.cta}
          </button>
        </div>
      )}

      {/* Sponsored / About Ads footer */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 12px', fontSize: 9, color: 'rgba(255,255,255,0.38)', background: 'rgba(0,0,0,0.45)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
        <span>{campaign ? 'Sponsored' : 'Advertisement'}</span>
        <span onClick={() => navigate('/ads/info')} style={{ cursor: 'pointer', textDecoration: 'underline' }}>Advertise / Why this ad?</span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Interstitial (full-screen overlay — tries Native AdMob first on iOS/Android)
// ─────────────────────────────────────────────────────────────
function InterstitialAd({ onClose, userProfile }) {
  const navigate        = useNavigate();
  const [countdown, setCountdown] = useState(5);
  const [houseAd]       = useState(() => adService.nextHouseAd('banner'));
  const [tryingNative, setTryingNative] = useState(() => admobService.isNative());

  useEffect(() => {
    if (!adService.shouldShowAds(userProfile)) {
      onClose?.();
      return;
    }
    let cancelled = false;
    let timer = null;

    const startFallback = () => {
      if (cancelled) return;
      setTryingNative(false);
      adService.recordInterstitialShown();
      timer = setInterval(() => setCountdown(c => {
        if (c <= 1) { clearInterval(timer); return 0; }
        return c - 1;
      }), 1000);
    };

    if (admobService.isNative()) {
      admobService.showNativeInterstitial().then((shown) => {
        if (cancelled) return;
        if (shown) {
          adService.recordInterstitialShown();
          onClose?.();
        } else {
          startFallback();
        }
      });
    } else {
      startFallback();
    }

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [onClose, userProfile]);

  if (!adService.shouldShowAds(userProfile) || tryingNative) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(8px)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    }}>
      {/* Close button (enabled after countdown) */}
      <button
        onClick={countdown === 0 ? onClose : undefined}
        style={{
          position: 'absolute', top: 20, right: 20,
          width: 36, height: 36, borderRadius: '50%',
          background: countdown === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.07)',
          border: '1px solid rgba(255,255,255,0.2)', color: 'white',
          fontSize: 16, cursor: countdown === 0 ? 'pointer' : 'default',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {countdown > 0 ? countdown : '✕'}
      </button>

      {/* Ad label */}
      <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginBottom: 12, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
        Advertisement
      </div>

      {/* Ad card */}
      <div style={{
        width: 'min(360px, 90vw)', borderRadius: 24, overflow: 'hidden',
        background: houseAd.bg, boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
      }}>
        <div style={{ padding: '40px 28px', textAlign: 'center' }}>
          <div style={{ fontSize: 52, marginBottom: 16 }}>
            {houseAd.headline.split(' ')[0]}
          </div>
          <div style={{ fontWeight: 800, fontSize: 22, color: 'white', marginBottom: 10 }}>
            {houseAd.headline.replace(/^\S+\s/, '')}
          </div>
          <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, lineHeight: 1.5, marginBottom: 24 }}>
            {houseAd.sub}
          </div>
          <button
            onClick={() => { navigate(houseAd.ctaPath); onClose?.(); }}
            style={{
              padding: '14px 36px', borderRadius: 24,
              background: 'rgba(255,255,255,0.25)', color: 'white',
              fontWeight: 800, fontSize: 16, cursor: 'pointer',
              backdropFilter: 'blur(4px)', border: '2px solid rgba(255,255,255,0.5)',
            }}
          >
            {houseAd.cta}
          </button>
        </div>
      </div>

      {/* Upgrade hint */}
      <button
        onClick={() => { navigate('/premium'); onClose?.(); }}
        style={{ marginTop: 20, background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', fontSize: 12, cursor: 'pointer' }}
      >
        <WireIcon name="star" size={15} /> Upgrade to Premium to remove ads
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Rewarded Ad (user opts in for coins — tries Native AdMob first on iOS/Android)
// ─────────────────────────────────────────────────────────────
function RewardedAd({ onReward, onClose, userProfile }) {
  const [phase, setPhase] = useState('prompt'); // 'prompt' | 'watching' | 'done'
  const [progress, setProgress] = useState(0);
  const [earnedCoins, setEarnedCoins] = useState(50);
  const DURATION = 10; // seconds

  const creditCoins = async (coins) => {
    adService.recordRewardedImpression();
    adService.grantReward();
    if (db && auth?.currentUser?.uid) {
      updateDoc(doc(db, 'users', auth.currentUser.uid), {
        coins: increment(coins),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    setEarnedCoins(coins);
    setPhase('done');
    onReward?.(coins);
  };

  const startWatching = async () => {
    setPhase('watching');
    if (admobService.isNative()) {
      const res = await admobService.showNativeRewarded();
      if (res.shown) {
        if (res.rewarded) {
          await creditCoins(50);
        } else {
          onClose?.();
        }
        return;
      }
    }
    let elapsed = 0;
    const t = setInterval(() => {
      elapsed++;
      setProgress((elapsed / DURATION) * 100);
      if (elapsed >= DURATION) {
        clearInterval(t);
        creditCoins(50);
      }
    }, 1000);
  };

  if (!adService.shouldShowAds(userProfile)) { onClose?.(); return null; }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(8px)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24,
    }}>
      {phase === 'prompt' && (
        <div style={{ textAlign: 'center', maxWidth: 320 }}>
          <div style={{ fontSize: 52, marginBottom: 16 }}>🎬</div>
          <div style={{ fontWeight: 800, fontSize: 22, color: '#f1f5f9', marginBottom: 10 }}>Watch & Earn</div>
          <div style={{ color: '#94a3b8', fontSize: 14, marginBottom: 28, lineHeight: 1.5 }}>
            Watch a short 10-second ad to earn <strong style={{ color: '#f59e0b' }}>50 LynkApp Coins</strong>!
          </div>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button onClick={onClose} style={{ padding: '12px 24px', borderRadius: 14, background: '#1e293b', border: 'none', color: '#94a3b8', fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>
              Not Now
            </button>
            <button onClick={startWatching} style={{ padding: '12px 28px', borderRadius: 14, background: 'linear-gradient(135deg,#f59e0b,#ef4444)', border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>
              Watch Ad 🎯
            </button>
          </div>
        </div>
      )}

      {phase === 'watching' && (
        <div style={{ textAlign: 'center', maxWidth: 320, width: '100%' }}>
          <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: 18, marginBottom: 24 }}>Ad Playing…</div>
          <div style={{ width: '100%', height: 200, borderRadius: 18, background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 60, marginBottom: 20 }}>
            🎬
          </div>
          <div style={{ background: '#1e293b', borderRadius: 8, height: 8, overflow: 'hidden', marginBottom: 10 }}>
            <div style={{ width: `${progress}%`, height: '100%', background: 'linear-gradient(90deg,#6366f1,#ec4899)', borderRadius: 8, transition: 'width 0.9s linear' }} />
          </div>
          <div style={{ color: '#64748b', fontSize: 12 }}>Keep watching to earn your reward…</div>
        </div>
      )}

      {phase === 'done' && (
        <div style={{ textAlign: 'center', maxWidth: 320 }}>
          <div style={{ fontSize: 60, marginBottom: 16 }}>🎉</div>
          <div style={{ fontWeight: 800, fontSize: 22, color: '#f1f5f9', marginBottom: 10 }}>Reward Earned!</div>
          <div style={{ color: '#f59e0b', fontWeight: 800, fontSize: 28, marginBottom: 16 }}>+{earnedCoins} Coins 🪙</div>
          <div style={{ color: '#94a3b8', fontSize: 14, marginBottom: 24 }}>Coins added to your wallet!</div>
          <button onClick={onClose} style={{ padding: '14px 36px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
            <WireIcon name="home" size={15} /> Continue
          </button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main export — dispatches to correct ad type
// ─────────────────────────────────────────────────────────────
export default function AdUnit({ type = 'banner', ...props }) {
  if (type === 'interstitial') return <InterstitialAd {...props} />;
  if (type === 'rewarded')     return <RewardedAd {...props} />;
  return <BannerAd type={type} {...props} />;
}

export { BannerAd, InterstitialAd, RewardedAd };
