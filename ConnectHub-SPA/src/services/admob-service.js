// src/services/admob-service.js
// Native Google AdMob integration for iOS & Android via @capacitor-community/admob
import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  AdmobConsentStatus,
  MaxAdContentRating,
} from '@capacitor-community/admob';

const GOOGLE_TEST_UNITS = {
  ios: {
    banner: 'ca-app-pub-3940256099942544/2934735716',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
  android: {
    banner: 'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
};

function getUnitId(type) {
  const platform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
  const envMap = {
    ios: {
      banner: import.meta.env.VITE_ADMOB_IOS_BANNER_ID,
      interstitial: import.meta.env.VITE_ADMOB_IOS_INTERSTITIAL_ID,
      rewarded: import.meta.env.VITE_ADMOB_IOS_REWARDED_ID,
    },
    android: {
      banner: import.meta.env.VITE_ADMOB_ANDROID_BANNER_ID,
      interstitial: import.meta.env.VITE_ADMOB_ANDROID_INTERSTITIAL_ID,
      rewarded: import.meta.env.VITE_ADMOB_ANDROID_REWARDED_ID,
    },
  };
  const val = (envMap[platform]?.[type] || '').trim();
  return val.startsWith('ca-app-pub-') ? val : GOOGLE_TEST_UNITS[platform][type];
}

function isUsingTestUnit(adId) {
  if (import.meta.env.VITE_ADMOB_TESTING === 'true') return true;
  if (import.meta.env.VITE_ADMOB_TESTING === 'false') return false;
  return String(adId || '').startsWith('ca-app-pub-3940256099942544/');
}

class AdMobService {
  constructor() {
    this.initialized = false;
    this.initializingPromise = null;
    this.bannerVisible = false;
    this.npa = false;
  }

  isNative() {
    return Capacitor.isNativePlatform();
  }

  async init(allowPersonalized = true) {
    if (!this.isNative()) return false;
    if (this.initialized) return true;
    if (this.initializingPromise) return this.initializingPromise;
    this.npa = !allowPersonalized;

    this.initializingPromise = (async () => {
      try {
        if (Capacitor.getPlatform() === 'ios') {
          try {
            const st = await AdMob.trackingAuthorizationStatus();
            if (st?.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
            const after = await AdMob.trackingAuthorizationStatus();
            if (after?.status && after.status !== 'authorized') this.npa = true;
          } catch (e) { console.warn('[AdMob] ATT skipped:', e?.message || e); }
        }
        try {
          const info = await AdMob.requestConsentInfo();
          if (info?.isConsentFormAvailable && info?.status === AdmobConsentStatus.REQUIRED) {
            await AdMob.showConsentForm();
          }
        } catch (e) { console.warn('[AdMob] UMP skipped:', e?.message || e); }

        await AdMob.initialize({
          initializeForTesting: isUsingTestUnit(getUnitId('banner')),
          tagForChildDirectedTreatment: false,
          tagForUnderAgeOfConsent: false,
          maxAdContentRating: MaxAdContentRating.Teen,
        });
        this.initialized = true;
        return true;
      } catch (err) {
        console.warn('[AdMob] Init failed:', err?.message || err);
        return false;
      } finally {
        this.initializingPromise = null;
      }
    })();

    return this.initializingPromise;
  }

  async showBanner({ marginBottom = 68 } = {}) {
    if (!this.isNative() || !(await this.init())) return false;
    const adId = getUnitId('banner');
    try {
      if (this.bannerVisible) { await AdMob.resumeBanner(); return true; }
      await AdMob.showBanner({
        adId,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: marginBottom,
        isTesting: isUsingTestUnit(adId),
        npa: this.npa,
      });
      this.bannerVisible = true;
      return true;
    } catch (err) {
      console.warn('[AdMob] showBanner failed:', err?.message || err);
      return false;
    }
  }

  async hideBanner() {
    if (!this.isNative() || !this.bannerVisible) return;
    try { await AdMob.hideBanner(); } catch {}
  }

  async removeBanner() {
    if (!this.isNative()) return;
    try { await AdMob.removeBanner(); } catch {}
    finally { this.bannerVisible = false; }
  }

  async showNativeInterstitial() {
    if (!this.isNative() || !(await this.init())) return false;
    const adId = getUnitId('interstitial');
    try {
      await AdMob.prepareInterstitial({ adId, isTesting: isUsingTestUnit(adId), npa: this.npa });
      await AdMob.showInterstitial();
      return true;
    } catch (err) {
      console.warn('[AdMob] Interstitial fallback:', err?.message || err);
      return false;
    }
  }

  async showNativeRewarded() {
    if (!this.isNative() || !(await this.init())) return { shown: false, rewarded: false };
    const adId = getUnitId('rewarded');
    try {
      await AdMob.prepareRewardVideoAd({ adId, isTesting: isUsingTestUnit(adId), npa: this.npa });
      const reward = await AdMob.showRewardVideoAd();
      return {
        shown: true,
        rewarded: Boolean(reward && Number(reward.amount) > 0),
        amount: Number(reward?.amount) || 50,
        type: reward?.type || 'coins',
      };
    } catch (err) {
      console.warn('[AdMob] Rewarded fallback:', err?.message || err);
      return { shown: false, rewarded: false };
    }
  }
}

export const admobService = new AdMobService();
export default admobService;
