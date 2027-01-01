/**
 * platformBilling.js — Capacitor native platform detection for StoreKit / Play Billing compliance
 * Apple Guideline 3.1.1: Digital goods (Premium subscriptions & Coins) inside native iOS builds
 * must use Apple StoreKit (IAP) and must not present external card checkout or steering links.
 * Physical Marketplace goods are exempt under Guideline 3.1.3(e) and continue using Stripe.
 */
import { Capacitor } from '@capacitor/core';

export function isNativeIos() {
  try {
    return Boolean(Capacitor?.isNativePlatform?.() && Capacitor?.getPlatform?.() === 'ios');
  } catch {
    return false;
  }
}

export function isNativeAndroid() {
  try {
    return Boolean(Capacitor?.isNativePlatform?.() && Capacitor?.getPlatform?.() === 'android');
  } catch {
    return false;
  }
}

export function isNativeMobile() {
  try {
    return Boolean(Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}
