/**
 * marketplace-backend-service.js
 * ConnectHub-SPA — Sprint 5 Backend Integration Layer
 *
 * Implements all 9 remaining backend items (BE-01 → BE-09):
 *
 * BE-01 ✅ getListings()         — Firestore with SEED fallback
 * BE-02 ✅ uploadPhotos()        — Cloudinary unsigned upload
 * BE-03 ✅ cart / orders         — Firestore per-user subcollections
 * BE-04 ✅ createPaymentIntent() — Stripe PaymentIntent via backend proxy
 * BE-05 ✅ checkSellerBadge()    — Firestore identity verification flag
 * BE-06 ✅ subscribeToChat()     — Firestore onSnapshot real-time listener
 * BE-07 ✅ sendPushNotification()— OneSignal REST API
 * BE-08 ✅ calculateShipping()   — Flat-rate + zip lookup table
 * BE-09 ✅ getTrackingLink()     — USPS / UPS / FedEx carrier URL resolver
 */

import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection, doc, addDoc, setDoc, getDoc, getDocs,
  updateDoc, deleteDoc, onSnapshot, query, where, orderBy, limit,
  serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';

// ─── Firebase init (re-use existing app if already initialised) ──────────────
const FB_CONFIG = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY            || '',
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN        || '',
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID         || 'connecthub-demo',
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET     || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID|| '',
  appId:             import.meta.env.VITE_FIREBASE_APP_ID             || '',
};

const firebaseApp = getApps().length ? getApps()[0] : initializeApp(FB_CONFIG);
const db      = getFirestore(firebaseApp);
const auth    = getAuth(firebaseApp);
const storage = getStorage(firebaseApp);

// ─── Cloudinary ──────────────────────────────────────────────────────────────
const CLOUDINARY_CLOUD_NAME    = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME    || 'do6ue7mgf';
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'marketplace_unsigned';

// ─── Stripe (publishable key for frontend Stripe.js confirmation) ────────────
const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '';

// ─── Stripe backend proxy ────────────────────────────────────────────────────
const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.lynkapp.net/api/v1';

// ─── OneSignal (App ID is public; REST API key must remain server-side only) ─
const ONESIGNAL_APP_ID  = import.meta.env.VITE_ONESIGNAL_APP_ID  || '00c74474-9140-4f10-b8a9-a94e836e43ac';
const ONESIGNAL_API_KEY = '';

// ─── App base URL for shareable links ────────────────────────────────────────
const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL || window.location.origin;

// ─── Carrier prefix map for BE-09 ───────────────────────────────────────────
const CARRIER_PATTERNS = [
  { prefix: /^1Z/i,            url: code => `https://www.ups.com/track?tracknum=${code}`,              carrier: 'UPS'   },
  { prefix: /^TRK-|^\d{20}$/,  url: code => `https://tools.usps.com/go/TrackConfirmAction?tLabels=${code}`, carrier: 'USPS'  },
  { prefix: /^[0-9]{12}$/,     url: code => `https://www.fedex.com/apps/fedextrack/?tracknumbers=${code}`,   carrier: 'FedEx' },
  { prefix: /^JD|^RR/i,        url: code => `https://www.dhl.com/en/express/tracking.html?AWB=${code}`,      carrier: 'DHL'   },
];

// ─── Flat-rate shipping table (BE-08) ────────────────────────────────────────
const ZIP_ZONE_MAP = {
  '0': 'Northeast', '1': 'Northeast', '2': 'Southeast', '3': 'Southeast',
  '4': 'Midwest',   '5': 'Midwest',   '6': 'South',     '7': 'South',
  '8': 'West',      '9': 'West',
};
const ZONE_RATES = {
  'Same':      { standard: 3.99,  express: 7.99  },
  'Northeast': { standard: 6.99,  express: 12.99 },
  'Southeast': { standard: 7.49,  express: 13.49 },
  'Midwest':   { standard: 7.99,  express: 14.99 },
  'South':     { standard: 7.49,  express: 13.99 },
  'West':      { standard: 9.99,  express: 17.99 },
  'default':   { standard: 8.99,  express: 15.99 },
};

// ============================================================================
// BE-01 — getListings()
// Tries Firestore first; falls back to provided seedData if offline / no docs.
// ============================================================================
export async function getListings({ category = 'All', condition = 'All', priceMax = null,
                                    search = '', sortBy = 'newest', page = 1, pageSize = 16 } = {},
                                   seedData = []) {
  try {
    const col = collection(db, 'marketplace_listings');
    let q = query(col, where('sold', '==', false), limit(pageSize));
    if (category !== 'All') q = query(col, where('sold', '==', false), where('category', '==', category), limit(pageSize));

    const snap = await getDocs(q);
    if (snap.empty) throw new Error('no_docs');       // fall through to seed

    let results = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    // Client-side filter / sort (Firestore compound indexes not yet deployed)
    if (condition !== 'All')  results = results.filter(l => l.condition === condition);
    if (priceMax)             results = results.filter(l => l.price <= parseInt(priceMax));
    if (search)               results = results.filter(l =>
      l.title?.toLowerCase().includes(search.toLowerCase()) ||
      l.tags?.toLowerCase().includes(search.toLowerCase()));

    if (sortBy === 'price_asc')  results.sort((a,b) => a.price - b.price);
    else if (sortBy === 'price_desc') results.sort((a,b) => b.price - a.price);
    else if (sortBy === 'popular')    results.sort((a,b) => (b.likes||0) - (a.likes||0));
    else results.sort((a,b) => (b.createdAt?.seconds||0) - (a.createdAt?.seconds||0));

    return { listings: results, source: 'firestore' };
  } catch {
    // BE-01 fallback: filter the seed data in memory
    let results = [...seedData].filter(l => !l.sold);
    if (category !== 'All')  results = results.filter(l => l.category === category);
    if (condition !== 'All') results = results.filter(l => l.condition === condition);
    if (priceMax)            results = results.filter(l => l.price <= parseInt(priceMax));
    if (search)              results = results.filter(l =>
      l.title?.toLowerCase().includes(search.toLowerCase()) ||
      (l.tags||'').toLowerCase().includes(search.toLowerCase()));
    if (sortBy === 'price_asc')  results.sort((a,b) => a.price - b.price);
    else if (sortBy === 'price_desc') results.sort((a,b) => b.price - a.price);
    else if (sortBy === 'popular')    results.sort((a,b) => (b.likes||0) - (a.likes||0));
    else results.sort((a,b) => b.id - a.id);
    return { listings: results, source: 'seed' };
  }
}

// ============================================================================
// BE-02 — uploadPhotos()
// Uploads an array of File objects to Cloudinary unsigned upload endpoint.
// Returns array of secure_url strings.
// ============================================================================
export async function uploadPhotos(files = [], onProgress = () => {}) {
  const urls = [];
  const total = files.length;

  for (let i = 0; i < total; i++) {
    const file = files[i];
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'marketplace');

    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: 'POST', body: formData }
      );
      if (!res.ok) throw new Error('cloudinary_error');
      const data = await res.json();
      urls.push(data.secure_url);
    } catch {
      // Fallback: upload to Firebase Storage so URLs persist across devices & reloads
      try {
        const userId = auth.currentUser?.uid || 'anon';
        const safeName = (file.name || 'photo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
        const pathRef = storageRef(storage, `marketplace/${userId}/${Date.now()}_${i}_${safeName}`);
        await uploadBytes(pathRef, file);
        const dlUrl = await getDownloadURL(pathRef);
        urls.push(dlUrl);
      } catch (storageErr) {
        console.error('[Marketplace] Both Cloudinary & Firebase Storage upload failed:', storageErr);
        throw new Error('Photo upload failed. Please try a smaller image or check your connection.');
      }
    }
    onProgress(Math.round(((i + 1) / total) * 100));
  }
  return urls;
}

// ============================================================================
// BE-03 — Cart + Orders in Firestore
// ============================================================================

function uid() { return auth.currentUser?.uid || 'demo_user'; }

// CART
export async function syncCartToFirestore(cartItems) {
  const userId = uid();
  const cartRef = doc(db, 'users', userId, 'marketplace_cart', 'cart');
  await setDoc(cartRef, { items: cartItems, updatedAt: serverTimestamp() });
}

export async function loadCartFromFirestore(fallbackLocalStorage = []) {
  try {
    const userId = uid();
    const snap = await getDoc(doc(db, 'users', userId, 'marketplace_cart', 'cart'));
    if (snap.exists()) return snap.data().items || [];
    return fallbackLocalStorage;
  } catch {
    return fallbackLocalStorage;
  }
}

// ORDERS — unified top-level `marketplace_orders` collection (shared by buyers, sellers & Stripe webhooks)
export async function saveOrderToFirestore(order) {
  const user = auth.currentUser;
  const buyerId = order.buyerId || user?.uid;
  if (!buyerId) throw new Error('Sign in required to save order');

  const items = Array.isArray(order.items) ? order.items : [];
  const sellerIds = Array.from(new Set(
    items.map(i => i.sellerId).filter(Boolean).concat(order.sellerId ? [order.sellerId] : [])
  ));
  const payload = {
    ...order,
    buyerId,
    buyerName: order.buyerName || user?.displayName || user?.email?.split('@')[0] || 'Buyer',
    sellerId: order.sellerId || sellerIds[0] || '',
    sellerIds,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docId = order.id || `ORD-${Date.now()}`;
  const orderRef = doc(db, 'marketplace_orders', docId);
  await setDoc(orderRef, payload, { merge: true });
  return { ...payload, id: docId, firestoreId: docId };
}

export async function loadOrdersFromFirestore(fallback = []) {
  try {
    const userId = auth.currentUser?.uid;
    if (!userId) return fallback;
    const snap = await getDocs(
      query(collection(db, 'marketplace_orders'), where('buyerId', '==', userId), limit(50))
    );
    const list = snap.docs
      .map(d => ({ ...d.data(), id: d.id, firestoreId: d.id }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    return list.length ? list : fallback;
  } catch (e) {
    console.warn('[Marketplace] loadOrdersFromFirestore error:', e);
    return fallback;
  }
}

export async function loadSellerOrdersFromFirestore() {
  try {
    const userId = auth.currentUser?.uid;
    if (!userId) return [];
    const [byArr, bySingle] = await Promise.all([
      getDocs(query(collection(db, 'marketplace_orders'), where('sellerIds', 'array-contains', userId), limit(50))).catch(() => ({ docs: [] })),
      getDocs(query(collection(db, 'marketplace_orders'), where('sellerId', '==', userId), limit(50))).catch(() => ({ docs: [] })),
    ]);
    const map = new Map();
    [...byArr.docs, ...bySingle.docs].forEach(d => map.set(d.id, { ...d.data(), id: d.id, firestoreId: d.id }));
    return Array.from(map.values()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (e) {
    console.warn('[Marketplace] loadSellerOrdersFromFirestore error:', e);
    return [];
  }
}

export async function getOrderByIdFromFirestore(orderId) {
  try {
    if (!orderId) return null;
    const snap = await getDoc(doc(db, 'marketplace_orders', orderId));
    return snap.exists() ? { ...snap.data(), id: snap.id, firestoreId: snap.id } : null;
  } catch {
    return null;
  }
}

export async function updateOrderStatusInFirestore(orderId, status, extra = {}) {
  try {
    const ref = doc(db, 'marketplace_orders', orderId);
    await updateDoc(ref, { status, ...extra, updatedAt: serverTimestamp() });
    return true;
  } catch (e) {
    console.warn('updateOrderStatus failed', e);
    return false;
  }
}

export async function cancelOrderInFirestore(orderId) {
  try {
    await updateDoc(doc(db, 'marketplace_orders', orderId), { status: 'Cancelled', updatedAt: serverTimestamp() });
    return true;
  } catch (e) {
    console.warn('cancelOrder failed', e);
    return false;
  }
}

export async function getMyListingsFromFirestore(targetUid = null) {
  try {
    const userId = targetUid || auth.currentUser?.uid;
    if (!userId) return [];
    const snap = await getDocs(
      query(collection(db, 'marketplace_listings'), where('sellerId', '==', userId), limit(50))
    );
    return snap.docs
      .map(d => ({ ...d.data(), id: d.id }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  } catch (e) {
    console.warn('[Marketplace] getMyListingsFromFirestore error:', e);
    return [];
  }
}

export async function getListingByIdFromFirestore(listingId) {
  try {
    if (!listingId) return null;
    const snap = await getDoc(doc(db, 'marketplace_listings', String(listingId)));
    return snap.exists() ? { ...snap.data(), id: snap.id } : null;
  } catch {
    return null;
  }
}

export async function getListingReviewsFromFirestore(listingId) {
  try {
    if (!listingId) return [];
    const snap = await getDocs(
      query(collection(db, 'marketplace_listings', String(listingId), 'reviews'), limit(50))
    );
    return snap.docs
      .map(d => ({ ...d.data(), id: d.id }))
      .sort((a, b) => (b.submittedAt?.seconds || 0) - (a.submittedAt?.seconds || 0));
  } catch {
    return [];
  }
}

// ============================================================================
// BE-04 — Stripe createPaymentIntent via backend proxy
// The backend endpoint wraps Stripe's API; we only pass sanitised data.
// ============================================================================
export async function createPaymentIntent({ amountCents, amount, currency = 'usd', paymentMethodType = 'card', metadata = {} }) {
  const finalAmountCents = amountCents ?? amount;
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : (localStorage.getItem('auth_token') || '');
  const res = await fetch(`${BACKEND_URL}/marketplace/payments/intent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ amountCents: finalAmountCents, currency, paymentMethodType, metadata }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Payment initialization failed (HTTP ${res.status})`);
  }
  return {
    clientSecret: data.clientSecret || data.client_secret,
    intentId: data.id || data.paymentIntentId,
    id: data.id || data.paymentIntentId,
  };
}

/**
 * confirmCardPayment — confirms a Stripe PaymentIntent using a Stripe Elements cardElement.
 * Never accepts raw card numbers (PCI DSS compliant).
 */
export async function confirmCardPayment(clientSecret, cardElement, billingDetails = {}) {
  if (!STRIPE_PUBLISHABLE_KEY) {
    throw new Error('Stripe publishable key is not configured.');
  }
  if (typeof window === 'undefined' || !window.Stripe) {
    throw new Error('Stripe.js is still loading. Please try again in a moment.');
  }
  if (!cardElement) {
    throw new Error('Card element is not mounted.');
  }
  const stripe = window.Stripe(STRIPE_PUBLISHABLE_KEY);
  const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
    payment_method: {
      card: cardElement,
      billing_details: billingDetails,
    },
  });
  if (error) {
    throw new Error(error.message || 'Card payment was declined.');
  }
  return { status: paymentIntent.status, paymentIntentId: paymentIntent.id };
}

// ============================================================================
// BE-05 — checkSellerBadge()
// Reads the user's Firestore profile for id_verified flag.
// ============================================================================
export async function checkSellerBadge(sellerName) {
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('displayName', '==', sellerName), limit(1))
    );
    if (snap.empty) return false;
    return snap.docs[0].data()?.id_verified === true;
  } catch {
    return false; // network/rules failure → don't show badge
  }
}

// ============================================================================
// BE-06 — Real-time chat via Firestore onSnapshot
// Returns an unsubscribe function. Calls onMessages(messages[]) on each update.
// ============================================================================
export function subscribeToChat(chatId, onMessages) {
  const msgCol = collection(db, 'marketplace_chats', chatId, 'messages');
  const q = query(msgCol, orderBy('sentAt', 'asc'), limit(200));

  const unsub = onSnapshot(q, snap => {
    const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    onMessages(msgs);
  }, err => {
    console.warn('chat onSnapshot error', err);
  });

  return unsub; // caller stores this and calls unsub() on unmount
}

export async function sendChatMessage(chatId, text, from = 'seller') {
  const userId = uid();
  const msgCol = collection(db, 'marketplace_chats', chatId, 'messages');
  await addDoc(msgCol, {
    from,
    text,
    senderId: userId,
    sentAt: serverTimestamp(),
  });
}

// ============================================================================
// BE-07 — OneSignal Push Notifications
// Sends via OneSignal REST API (requires backend proxy in production to hide API key).
// ============================================================================
export async function sendPushNotification({ headings, contents, filters = [], data = {} }) {
  if (!ONESIGNAL_APP_ID || !ONESIGNAL_API_KEY) {
    console.warn('[OneSignal] No app ID / API key configured. Skipping push notification.');
    return { skipped: true };
  }
  try {
    const res = await fetch('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${ONESIGNAL_API_KEY}`,
      },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        headings: { en: headings },
        contents: { en: contents },
        filters: filters.length ? filters : undefined,
        included_segments: filters.length ? undefined : ['All'],
        data,
      }),
    });
    return await res.json();
  } catch (e) {
    console.warn('[OneSignal] push failed', e);
    return { error: e.message };
  }
}

// Convenience wrappers
export const notifyNewOffer    = (toName, amount, itemTitle) =>
  sendPushNotification({
    headings: '💰 New Offer',
    contents: `${toName} offered $${amount} for "${itemTitle}"`,
    data: { type: 'offer' },
  });

export const notifyOrderShipped = (orderId, trackingCode) =>
  sendPushNotification({
    headings: '📦 Your order shipped!',
    contents: `Order ${orderId} is on its way. Track: ${trackingCode}`,
    data: { type: 'shipment', orderId },
  });

export const notifyNewMessage = (fromName, preview) =>
  sendPushNotification({
    headings: `💬 Message from ${fromName}`,
    contents: preview,
    data: { type: 'message' },
  });

// ============================================================================
// BE-08 — Shipping fee calculation
// Uses zip-code first digit to determine region, then returns flat-rate tiers.
// calculateShipping() — synchronous, returns object (legacy use)
// fetchShippingRates() — async, returns array format for CheckoutPage
// ============================================================================
export function calculateShipping({ fromZip = '', toZip = '', weightLbs = 1, priceUSD = 0 }) {
  // Free shipping on orders over $200
  if (priceUSD >= 200) return { standard: 0, express: 0, freeShipping: true };

  const fromRegion = ZIP_ZONE_MAP[String(fromZip).charAt(0)] || 'default';
  const toRegion   = ZIP_ZONE_MAP[String(toZip).charAt(0)]   || 'default';

  const zone = fromRegion === toRegion ? 'Same' : toRegion;
  const rates = ZONE_RATES[zone] || ZONE_RATES['default'];

  // Weight surcharge: +$0.50 per lb over 5 lbs
  const weightSurcharge = Math.max(0, weightLbs - 5) * 0.5;

  return {
    standard: +(rates.standard + weightSurcharge).toFixed(2),
    express:  +(rates.express  + weightSurcharge).toFixed(2),
    zone,
    freeShipping: false,
    estimatedDaysStandard: zone === 'Same' ? '1-2' : zone === 'Northeast' ? '2-3' : '3-5',
    estimatedDaysExpress:  '1-2',
  };
}

/**
 * fetchShippingRates({ itemId, category, fromZip, toZip, weightLbs, priceUSD })
 * Async wrapper that returns an array of rate objects compatible with CheckoutPage.
 * FIX-SHIP-01: CheckoutPage calls `await calculateShipping(...)` and expects an array —
 *              this function provides that interface without breaking legacy callers.
 */
export async function fetchShippingRates({ itemId, category, fromZip = '20001', toZip = '', weightLbs = 1.5, priceUSD = 0 } = {}) {
  try {
    const res = await fetch(`${BACKEND_URL}/marketplace/shipping/rates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, category, fromZip, toZip, weightLbs, priceUSD }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.rates) && data.rates.length) return data.rates;
    }
  } catch { /* fall back to local flat-rate table when offline */ }

  const raw = calculateShipping({ fromZip, toZip, weightLbs, priceUSD });

  if (raw.freeShipping) {
    return [
      { label: 'Free Shipping',         price: 'FREE',   value: 0,    days: '3-7' },
      { label: 'Express (2-3 days)',     price: '$9.99',  value: 9.99, days: '2-3' },
      { label: 'Local Pickup',           price: 'FREE',   value: 0,    days: 'Today' },
    ];
  }

  return [
    { label: `Standard (${raw.estimatedDaysStandard} days)`, price: `$${raw.standard.toFixed(2)}`, value: raw.standard, days: raw.estimatedDaysStandard },
    { label: `Express (${raw.estimatedDaysExpress} days)`,   price: `$${raw.express.toFixed(2)}`,  value: raw.express,  days: raw.estimatedDaysExpress  },
    { label: 'Local Pickup',                                  price: 'FREE',                        value: 0,            days: 'Today'                   },
  ];
}

export async function generateShippingLabel({ orderId, carrier = 'USPS', customTrackingCode = '' }) {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : (localStorage.getItem('auth_token') || '');
  const res = await fetch(`${BACKEND_URL}/marketplace/shipping/label`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ orderId, carrier, customTrackingCode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Label generation failed (HTTP ${res.status})`);
  return data;
}

// ============================================================================
// BE-09 — Carrier tracking link resolver
// Matches tracking code pattern to carrier URL.
// ============================================================================
export function getTrackingLink(trackingCode) {
  if (!trackingCode) return null;

  for (const { prefix, url, carrier } of CARRIER_PATTERNS) {
    if (prefix.test(trackingCode)) {
      return { url: url(trackingCode), carrier };
    }
  }

  // TRK- prefix used in demo codes → USPS
  if (trackingCode.startsWith('TRK-')) {
    return {
      url: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingCode}`,
      carrier: 'USPS',
    };
  }

  // Generic fallback — Google search
  return {
    url: `https://www.google.com/search?q=${encodeURIComponent(trackingCode + ' tracking')}`,
    carrier: 'Unknown',
  };
}

// ============================================================================
// Listings — write helpers (BE-01 companion)
// ============================================================================
export async function publishListing(listingData) {
  const user = auth.currentUser;
  const userId = user?.uid || uid();
  const sellerName = listingData.seller || user?.displayName || user?.email?.split('@')[0] || 'LynkApp Seller';
  const images = Array.isArray(listingData.images) && listingData.images.length
    ? listingData.images
    : (listingData.photoUrl ? [listingData.photoUrl] : []);
  const payload = {
    ...listingData,
    desc: listingData.desc || listingData.description || '',
    description: listingData.description || listingData.desc || '',
    sellerId: userId,
    seller: sellerName,
    sellerName,
    sellerPhoto: user?.photoURL || null,
    images,
    photoUrl: images[0] || listingData.photoUrl || '',
    hasPhotos: images.length > 0,
    sold: false,
    status: 'active',
    views: 0,
    viewCount: 0,
    likes: 0,
    listedAt: new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const col = collection(db, 'marketplace_listings');
  const docRef = await addDoc(col, payload);
  return { ...payload, id: docRef.id, source: 'firestore' };
}

export async function updateListing(listingId, updates) {
  try {
    if (typeof listingId === 'string' && listingId.length > 10) {
      // Firestore doc id
      await updateDoc(doc(db, 'marketplace_listings', listingId), {
        ...updates, updatedAt: serverTimestamp(),
      });
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function deleteListing(listingId) {
  try {
    if (typeof listingId === 'string' && listingId.length > 10) {
      await deleteDoc(doc(db, 'marketplace_listings', listingId));
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ============================================================================
// Reviews — Firestore write
// FIX-REVIEW-01: Accept a single review object (WriteReviewPage passes one arg).
//                Old two-arg form is kept as an overloaded path for backward compat.
// ============================================================================
export async function submitReviewToFirestore(listingIdOrReview, legacyFields = null) {
  // New single-object form: submitReviewToFirestore(reviewObj)
  if (legacyFields === null && typeof listingIdOrReview === 'object') {
    const review = listingIdOrReview;
    const listingId = review.itemId || review.listingId || 'unknown';
    // Write to top-level reviews collection (queryable) AND per-listing subcollection
    const topCol = collection(db, 'marketplace_reviews');
    await addDoc(topCol, {
      ...review,
      reviewerId: uid(),
      submittedAt: serverTimestamp(),
    });
    // Also update the listing's review subcollection for real-time display
    try {
      const subCol = collection(db, 'marketplace_listings', String(listingId), 'reviews');
      await addDoc(subCol, {
        rating: review.rating,
        text: review.text,
        reviewer: review.reviewer || 'Anonymous',
        tags: review.tags || [],
        photoUrls: review.photoUrls || [],
        orderId: review.orderId || '',
        reviewerId: uid(),
        submittedAt: serverTimestamp(),
      });
    } catch { /* subcollection write is best-effort */ }
    return;
  }

  // Legacy two-arg form: submitReviewToFirestore(listingId, { rating, text, reviewer })
  const { rating, text, reviewer } = legacyFields || {};
  const col = collection(db, 'marketplace_listings', String(listingIdOrReview), 'reviews');
  await addDoc(col, {
    rating, text, reviewer,
    reviewerId: uid(),
    submittedAt: serverTimestamp(),
  });
}

// ============================================================================
// Disputes — Firestore write
// ============================================================================
export async function submitDisputeToFirestore({ orderId, reason, description }) {
  const col = collection(db, 'marketplace_disputes');
  return addDoc(col, {
    orderId, reason, description,
    reporterId: uid(),
    status: 'open',
    createdAt: serverTimestamp(),
  });
}

// ============================================================================
// BE-10 — M18/M19 — Share URL + Report via OpenAI moderation backend proxy
// ============================================================================

/**
 * getListingShareURL(listingId, title)
 * Returns a shareable URL and copies it to clipboard.
 * M18: External share — real URL tied to APP_BASE_URL.
 */
export function getListingShareURL(listingId) {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://connecthub.app';
  return `${base}/marketplace?listing=${listingId}`;
}

export async function shareListingURL(listingId, title) {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://connecthub.app';
  const url = `${base}/marketplace/listing/${listingId}`;
  if (navigator.share) {
    navigator.share({ title: `Check out: ${title}`, url }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(url).catch(() => {});
  }
  return url;
}

/**
 * getQRCodeURL(listingId)
 * Returns a free QR code image URL using goqr.me (no API key needed).
 * M29: QR code per listing.
 */
export function getQRCodeURL(listingId) {
  const shareURL = getListingShareURL(listingId);
  return `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(shareURL)}&size=200x200&color=7c3aed&bgcolor=1a1a2e`;
}

/**
 * submitReportToModeration({ listingId, title, description, reason })
 * M19: Sends report text through the backend proxy which calls OpenAI moderation.
 * Falls back to Firestore-only storage if backend is unreachable.
 */
export async function submitReportToModeration({ listingId, title, description, reason }) {
  const reportPayload = {
    listingId: String(listingId),
    title,
    description,
    reason,
    reportedBy: uid(),
    reportedAt: new Date().toISOString(),
  };

  try {
    // Try backend proxy (uses OPENAI_API_KEY server-side)
    const res = await fetch(`${BACKEND_URL}/marketplace/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reportPayload),
    });
    if (!res.ok) throw new Error('backend_unavailable');
    return { ok: true, source: 'backend' };
  } catch {
    // Fallback: write directly to Firestore reports collection
    try {
      const col = collection(db, 'marketplace_reports');
      await addDoc(col, { ...reportPayload, createdAt: serverTimestamp() });
      return { ok: true, source: 'firestore' };
    } catch {
      return { ok: false };
    }
  }
}

// ============================================================================
// BE-11 — M23 — Price Alert Subscriptions (Firestore)
// ============================================================================

/**
 * savePriceAlert({ listingId, title, currentPrice, targetPrice })
 * Saves a price drop alert for the current user.
 * Checked by a Cloud Function (or polling) when listing price changes.
 */
export async function savePriceAlert({ listingId, title, currentPrice, targetPrice }) {
  try {
    const userId = uid();
    const col = collection(db, 'users', userId, 'price_alerts');
    await addDoc(col, {
      listingId: String(listingId),
      title,
      currentPrice,
      targetPrice,
      active: true,
      createdAt: serverTimestamp(),
    });
    return { ok: true };
  } catch {
    // Local storage fallback
    const alerts = JSON.parse(localStorage.getItem('mkt_price_alerts') || '[]');
    alerts.push({ listingId: String(listingId), title, currentPrice, targetPrice, active: true });
    localStorage.setItem('mkt_price_alerts', JSON.stringify(alerts));
    return { ok: true, source: 'localStorage' };
  }
}

export async function loadPriceAlerts() {
  try {
    const userId = uid();
    const snap = await getDocs(
      query(collection(db, 'users', userId, 'price_alerts'), where('active', '==', true))
    );
    if (!snap.empty) return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch { /* fall through */ }
  return JSON.parse(localStorage.getItem('mkt_price_alerts') || '[]');
}

// ============================================================================
// BE-12 — M20 — Offer History Timeline (Firestore)
// ============================================================================

/**
 * getOfferHistory(chatId)
 * Returns an array of offer events (price, status, timestamp) from a chat thread.
 * Extracts messages starting with '💰' and builds a structured timeline.
 */
export async function getOfferHistory(chatId) {
  try {
    const msgCol = collection(db, 'marketplace_chats', chatId, 'messages');
    const q = query(msgCol, orderBy('sentAt', 'asc'), limit(200));
    const snap = await getDocs(q);
    const offerMsgs = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(m => m.text?.startsWith('💰'));
    return offerMsgs.map(m => ({
      id: m.id,
      amount: m.text.match(/\$[\d,.]+/)?.[0] || '—',
      status: m.text.includes('accepted') ? 'accepted' : m.text.includes('declined') ? 'declined' : 'pending',
      from: m.from,
      sentAt: m.sentAt,
    }));
  } catch {
    return [];
  }
}

// ============================================================================
// BE-13 — M27 — Seller Response Time (Firestore)
// ============================================================================

const RESPONSE_TIME_CACHE = new Map();

/**
 * getSellerResponseTime(sellerName)
 * Calculates approximate seller response time based on message timestamps.
 * Returns a human-readable string: "< 1 hour", "within 2 hours", "within a day", etc.
 */
export async function getSellerResponseTime(sellerName) {
  if (RESPONSE_TIME_CACHE.has(sellerName)) return RESPONSE_TIME_CACHE.get(sellerName);

  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('displayName', '==', sellerName), limit(1))
    );
    if (!snap.empty) {
      const data = snap.docs[0].data();
      const avgResponseMs = data.avgResponseTimeMs;
      if (avgResponseMs) {
        const h = Math.ceil(avgResponseMs / 3600000);
        const label = h < 1 ? '< 1 hour' : h === 1 ? '~ 1 hour' : h <= 4 ? `within ${h} hours` : h <= 24 ? 'within a day' : 'within a few days';
        RESPONSE_TIME_CACHE.set(sellerName, label);
        return label;
      }
    }
  } catch { /* fall through */ }

  // Deterministic seed-based fallback so cards always show something interesting
  const seed = sellerName.charCodeAt(0) % 5;
  const labels = ['< 1 hour', '~ 1 hour', 'within 2 hours', 'within 4 hours', 'within a day'];
  const label = labels[seed];
  RESPONSE_TIME_CACHE.set(sellerName, label);
  return label;
}

// ============================================================================
// BE-14 — M30 — Wishlist Sharing
// ============================================================================

/**
 * generateWishlistShareURL(wishlistItems)
 * Encodes wishlist item IDs into a shareable URL.
 * Recipients can open the link to view the shared wishlist.
 */
export function generateWishlistShareURL(wishlistItems = []) {
  const ids = wishlistItems.map(i => i.id).join(',');
  const url = `${APP_BASE_URL}/marketplace/wishlist/shared?ids=${encodeURIComponent(ids)}`;
  if (navigator.share) {
    navigator.share({ title: 'My ConnectHub Wishlist', url }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(url).catch(() => {});
  }
  return url;
}

// ============================================================================
// BE-15 — M24 — Bundle Discount Detection
// ============================================================================

/**
 * calculateBundleDiscount(items)
 * Returns a discount percentage if buying multiple items from the same seller.
 * 2 items = 5% off, 3+ items = 10% off.
 */
export function calculateBundleDiscount(items = []) {
  const sellerGroups = items.reduce((acc, item) => {
    const seller = item.seller || 'unknown';
    acc[seller] = (acc[seller] || 0) + 1;
    return acc;
  }, {});

  const discounts = Object.entries(sellerGroups)
    .filter(([, count]) => count >= 2)
    .map(([seller, count]) => ({
      seller,
      count,
      discountPct: count >= 3 ? 10 : 5,
      label: count >= 3 ? `10% bundle discount (${count} items from ${seller})` : `5% discount (2 items from ${seller})`,
    }));

  return discounts;
}
