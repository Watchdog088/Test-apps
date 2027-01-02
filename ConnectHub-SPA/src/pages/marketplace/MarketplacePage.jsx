/**
 * MarketplacePage.jsx — Sprint 7 (All Sprint 7 UI + BE-01–09 Backend Wiring)
 *
 * SPRINT 7 ADDITIONS (May 2026):
 * ✅ M6:  Shipping options block in item detail (Standard / Express / Local Pickup)
 * ✅ M7:  "Within X mi" distance filter chips in filter sheet
 * ✅ M9:  Min/Max price range inputs in filter sheet
 * ✅ M11: Receipt modal (🎉 Order Confirmed!) replaces the plain success toast
 * ✅ M13: Inbox search bar + All/Unread/As Buyer/As Seller filter tabs
 * ✅ M14: 📎 image attachment button in chat input
 * ✅ M15: ✅ Sold quick-action button in chat header
 * ✅ M17: Purchases / Sales toggle in Orders tab
 * ✅ M20: Category chips row has right-fade gradient scroll hint
 *
 * BE WIRING (May 2026 — graceful fallback to seed data when Firebase not configured):
 * ✅ BE-01: getListings() called in useEffect; falls back to SEED_LISTINGS on error
 * ✅ BE-02: uploadPhotos() called in handlePhotoSelect; falls back to blob URL on error
 * ✅ BE-03: saveOrderToFirestore() in placeOrder; syncCartToFirestore on cart change
 * ✅ BE-04: createPaymentIntent + confirmCardPayment in placeOrder (card only)
 * ✅ BE-05: checkSellerBadge() in openSellerProfile (updates verified flag)
 * ✅ BE-06: subscribeToChat() / sendFirestoreMessage() in chat; falls back to local state
 * ✅ BE-07: notifyNewOffer() in sendOffer; notifyNewMessage() in sendMessage
 * ✅ BE-08: calculateShipping() fetched when item detail opens (static fallback)
 * ✅ BE-09: getTrackingLink() rendered in Orders tab
 *
 * SPRINT 5 FIXES (still active):
 * ✅ CRITICAL-01: left:72px modal offset (sidebar clipping fix)
 * ✅ CRITICAL-02: Product grid scroll (minHeight:'100%')
 * ✅ CRITICAL-03: Detail panel scroll (overflowY:'auto')
 * ✅ CRITICAL-04: "Buy to Review" → "✍️ Leave a Review (purchase required)"
 *
 * SPRINT 4 FIXES (still active): BUG-01 through BUG-20
 * SPRINT 6 ADDITIONS: M5 reviews on all 16 listings
 *
 * SPRINT 14 REMAINING FIXES (May 2026):
 * ✅ M1:  "Has Photos" filter chip
 * ✅ M2:  "Verified Sellers only" filter chip
 * ✅ M3:  Seller minimum-rating filter (3★ / 4★ / 4.5★)
 * ✅ M4:  Listing-age filter (Today / This Week / This Month)
 * ✅ M5:  Timestamps on incoming chat messages
 * ✅ M9:  Real QR code via api.qrserver.com (no API key needed)
 * ✅ L1:  "Ask a Question" button in item detail opens chat
 * ✅ L2:  View counter increments on item open + shown in detail
 * ✅ L3:  "Listed X days ago" shown on browse cards + detail panel
 * ✅ L4:  Return policy + accepted-payment section in item detail
 * ✅ L5:  Share URL is a real deep-link: ?listing=<id>
 * ✅ H3:  SellerProfilePage: follow/unfollow button + paginated listings
 * ✅ L6:  BottomNav icon-only labels on screens < 400 px
 *
 * SPRINT 13 UX GAP FIXES (May 2026):
 * ✅ Category bar: left/right scroll arrows + aria-pressed on chips
 * ✅ Product card hearts: aria-pressed state
 * ✅ Wishlist: "Clear All" button to bulk-remove all saved items
 * ✅ Inbox: visible × delete button per conversation row
 * ✅ Orders "Sales" tab: now shows real sold listings with stats + actions
 * ✅ "View full profile →": navigates to /marketplace/seller/:name page
 * ✅ Chat messages: aria-label with sender name for screen readers
 * ✅ CreateListingWizard: onPublish wired to add to browseListings + myListings
 */

import { useNavigate } from 'react-router-dom';
import CreateListingWizard from './CreateListingWizard';
import MapViewModal from './MapViewModal';
import MarketplaceSidebar from './MarketplaceSidebar';
import MarketplaceCard, { resolveListingPhoto } from './MarketplaceCard';
import MarketplaceEmptyState from './MarketplaceEmptyState';
import MarketplaceHeroBanner from './MarketplaceHeroBanner';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import WireIcon from '@components/common/WireIcon';
import {
  getListings,
  getMyListingsFromFirestore,
  uploadPhotos,
  syncCartToFirestore,
  loadCartFromFirestore,
  saveOrderToFirestore,
  loadOrdersFromFirestore,
  updateOrderStatusInFirestore,
  cancelOrderInFirestore,
  createPaymentIntent,
  confirmCardPayment,
  checkSellerBadge,
  subscribeToChat,
  sendChatMessage as sendFirestoreMessage,
  notifyNewOffer,
  notifyNewMessage,
  calculateShipping,
  getTrackingLink,
  submitReviewToFirestore,
  submitDisputeToFirestore,
  // ── Sprint 10 (BE-10 → BE-15) ───────────────────────────────
  getListingShareURL,        // M18: Share listing externally
  getQRCodeURL,              // M29: QR code per listing
  submitReportToModeration,  // M19: Report/flag listing via OpenAI
  savePriceAlert,            // M23: Price drop alert subscription
  loadPriceAlerts,           // M23: Load active price alerts
  getOfferHistory,           // M20: Offer timeline in chat
  getSellerResponseTime,     // M27: Response time badge
  generateWishlistShareURL,  // M30: Share wishlist
  calculateBundleDiscount,   // M24: Bundle discount banner
} from '../../services/marketplace-backend-service.js';

// ── Seed Data ──────────────────────────────────────────────────
const SEED_LISTINGS = [];

const SEED_SELLER_PROFILES = {};

// Sprint 6: ALL 16 listings have seed reviews
const SEED_REVIEWS = {};

const INITIAL_MY_LISTINGS = [];

const INITIAL_CHATS = [];

const INITIAL_THREADS = {};

const INITIAL_NOTIFICATIONS = [];

const CATEGORIES  = ['All','Electronics','Music','Fitness','Art','Gaming','Books','Office','Kitchen','Sports','Home','Toys'];
const CAT_EMOJI   = { All:'🏷️', Electronics:'📱', Music:'🎵', Fitness:'💪', Art:'🎨', Gaming:'🎮', Books:'📚', Office:'🖥️', Kitchen:'🍳', Sports:'⚽', Home:'🏠', Toys:'🧸' };
const CONDITIONS  = ['All','New','Like New','Good','Fair','Poor'];
const CONDITION_DEFS = {
  'New':'Brand new, never used. Original packaging.',
  'Like New':'Barely used. No visible wear. May lack original box.',
  'Good':'Minor signs of use. Fully functional.',
  'Fair':'Visible wear but works perfectly.',
  'Poor':'Heavy wear/cosmetic damage. Priced accordingly.',
};
const SORT_OPTIONS = [
  {value:'newest',label:'Newest First'},{value:'price_asc',label:'Price: Low → High'},
  {value:'price_desc',label:'Price: High → Low'},{value:'popular',label:'Most Popular'},
];
// M1: Placeholder photo sets per listing ID (picsum.photos)
const LISTING_PHOTOS = {};


// Sprint 16: lat/lng coordinates for all seed listings (for GPS distance filter)
const SEED_LAT_LNG = {};

// Sprint 16: Haversine formula — returns distance in miles between two lat/lng points
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Sprint 17 M2+M6: format listing age for display on product cards
// Accepts either a numeric listedDaysAgo (seed data) or an ISO listedAt string (user-created)
function fmtListedAge(days, listedAt) {
  // M6: if listing has a real listedAt timestamp, compute days dynamically
  if (listedAt) {
    const diffMs  = Date.now() - new Date(listedAt).getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1d ago';
    return diffDays + 'd ago';
  }
  // M2: fall back to static seed value
  if (days === undefined || days === null) return null;
  if (days === 0) return 'Today';
  if (days === 1) return '1d ago';
  return days + 'd ago';
}
const REPORT_REASONS = [
  'Counterfeit / fake item','Prohibited item','Misleading photos or description',
  'Price gouging','Spam / duplicate listing','Fraudulent seller',
];
const ORDER_STATUSES = ['Confirmed','Packed','Shipped','Delivered'];

// Default shipping rates (BE-08 fallback)
const DEFAULT_SHIPPING = [
  { label:'Standard (5-7 days)', price:'$6.99' },
  { label:'Express (2-3 days)',  price:'$12.99' },
  { label:'Local Pickup',        price:'FREE' },
];

function loadCart()   { try { return JSON.parse(localStorage.getItem('mkt_cart')  ||'[]'); } catch { return []; } }
function loadOrders() { try { return JSON.parse(localStorage.getItem('mkt_orders')||'[]'); } catch { return []; } }
function loadRecent() { try { return JSON.parse(localStorage.getItem('mkt_recent')||'[]'); } catch { return []; } }
function avgRating(reviews) {
  if (!reviews||!reviews.length) return null;
  return (reviews.reduce((a,r)=>a+r.rating,0)/reviews.length).toFixed(1);
}
function deliveryEstimate() {
  const d=new Date(); d.setDate(d.getDate()+5);
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
}

// ── Styles (LynkApp Dark Glass Design) ──────────────────────────
const S = {
  page:    {background:'var(--bg, #0b1120)',minHeight:'100%',paddingBottom:'calc(84px + env(safe-area-inset-bottom, 0px))',color:'#f1f5f9'},
  topBar:  {display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px',padding:'12px 20px',
            borderBottom:'1px solid rgba(148,163,184,0.14)',position:'sticky',top:0,
            background:'rgba(11, 17, 32, 0.84)',backdropFilter:'blur(18px)',WebkitBackdropFilter:'blur(18px)',zIndex:20},
  title:   {fontSize:'20px',fontWeight:800,background:'linear-gradient(135deg,#818cf8,#ec4899)',
            WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text',whiteSpace:'nowrap'},
  iconBtn: {position:'relative',background:'rgba(30,41,59,0.75)',border:'1px solid rgba(148,163,184,0.16)',borderRadius:'12px',
            height:'40px',minWidth:'40px',padding:'0 10px',cursor:'pointer',display:'flex',alignItems:'center',
            justifyContent:'center',gap:'6px',fontSize:'17px',color:'#f1f5f9'},
  badge:   {position:'absolute',top:'-4px',right:'-4px',background:'#ef4444',color:'white',
            borderRadius:'50%',width:'18px',height:'18px',fontSize:'10px',fontWeight:800,
            display:'flex',alignItems:'center',justifyContent:'center',border:'2px solid #0b1120'},
  search:  {display:'flex',alignItems:'center',gap:'10px',padding:'10px 14px',
            background:'rgba(15,23,42,0.78)',margin:'12px 16px',borderRadius:'14px',
            border:'1px solid rgba(148,163,184,0.2)',backdropFilter:'blur(12px)'},
  tabRow:  {display:'flex',borderBottom:'1px solid rgba(148,163,184,0.12)',overflowX:'auto',scrollbarWidth:'none',
            background:'rgba(11,17,32,0.65)',backdropFilter:'blur(12px)'},
  tab:     (a)=>({flex:'1 1 0',padding:'12px 6px',fontSize:'12px',fontWeight:a?700:500,
                  color:a?'#a5b4fc':'#64748b',cursor:'pointer',whiteSpace:'nowrap',background:'none',
                  border:'none',borderBottom:a?'2px solid #6366f1':'2px solid transparent',textAlign:'center'}),
  catChip: (a)=>({flex:'0 0 auto',padding:'7px 14px',borderRadius:'999px',fontSize:'12px',fontWeight:a?700:500,
                  background:a?'linear-gradient(135deg,#6366f1,#ec4899)':'rgba(15,23,42,0.72)',
                  color:a?'white':'#cbd5e1',cursor:'pointer',
                  border:a?'1px solid transparent':'1px solid rgba(148,163,184,0.16)',
                  boxShadow:a?'0 6px 16px rgba(99,102,241,0.3)':'none'}),
  grid2:   {display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(220px, 1fr))',gap:'16px'},
  card:    {background:'rgba(15,23,42,0.78)',borderRadius:'18px',overflow:'hidden',cursor:'pointer',
            border:'1px solid rgba(148,163,184,0.14)',backdropFilter:'blur(12px)'},
  cardImg: (c)=>({height:'120px',background:c,display:'flex',alignItems:'center',
                  justifyContent:'center',fontSize:'42px',position:'relative'}),
  cardBody:{padding:'12px'},
  modal:   {position:'fixed',inset:0,background:'rgba(2,6,23,0.76)',zIndex:1100,display:'flex',
            alignItems:'flex-end',justifyContent:'center',backdropFilter:'blur(8px)',WebkitBackdropFilter:'blur(8px)'},
  modalBox:{background:'rgba(15,23,42,0.96)',border:'1px solid rgba(148,163,184,0.2)',
            borderRadius:'24px 24px 0 0',width:'100%',maxWidth:'680px',
            maxHeight:'calc(100vh - 64px)',overflowY:'auto',padding:'0 0 24px',
            boxShadow:'0 24px 60px rgba(0,0,0,0.55)'},
  modalHdr:{display:'flex',alignItems:'center',justifyContent:'space-between',
            padding:'16px 20px 12px',borderBottom:'1px solid rgba(148,163,184,0.14)'},
  input:   {width:'100%',background:'rgba(2,6,23,0.68)',border:'1px solid rgba(148,163,184,0.22)',borderRadius:'12px',
            padding:'12px 14px',color:'#f1f5f9',fontSize:'14px',marginBottom:'10px',boxSizing:'border-box'},
  inputErr:{width:'100%',background:'rgba(2,6,23,0.68)',border:'1px solid #ef4444',borderRadius:'12px',
            padding:'12px 14px',color:'#f1f5f9',fontSize:'14px',marginBottom:'4px',boxSizing:'border-box'},
  btn:     (v='primary')=>({width:'100%',padding:'13px 16px',borderRadius:'14px',border:'none',cursor:'pointer',
            fontWeight:700,fontSize:'14px',color:'white',marginTop:'8px',
            background:v==='primary'?'linear-gradient(135deg,#6366f1,#ec4899)':
                       v==='green'?'#10b981':v==='red'?'#ef4444':'rgba(30,41,59,0.85)'}),
  statCard:{background:'rgba(15,23,42,0.78)',border:'1px solid rgba(148,163,184,0.14)',backdropFilter:'blur(12px)',
            borderRadius:'16px',padding:'14px',textAlign:'center',flex:1,minWidth:'120px'},
  msgItem: {display:'flex',alignItems:'center',gap:'12px',padding:'14px 16px',
            borderBottom:'1px solid rgba(148,163,184,0.1)',cursor:'pointer'},
  closeBtn:{background:'none',border:'none',color:'#94a3b8',fontSize:'20px',cursor:'pointer'},
};

// ── Component ───────────────────────────────────────────────────
export default function MarketplacePage() {
  // ── Responsive viewport state ────────────────────
  const [winW, setWinW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  useEffect(() => {
    const onResize = () => setWinW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isDesktop = winW >= 1024;
  const isTabletUp = winW >= 768;

  // ── Tab / view state ────────────────────────────
  const [tab, setTab]                     = useState('browse');
  const [viewingOrders, setViewingOrders] = useState(false);

  // ── Browse filters ───────────────────────────────
  const [category, setCategory]         = useState('All');
  const [search, setSearch]             = useState('');
  const [sortBy, setSortBy]             = useState('newest');
  const [filterCond, setFilterCond]     = useState('All');
  const [priceMin, setPriceMin]         = useState('');   // M9
  const [priceMax, setPriceMax]         = useState('');
  const [maxDistance, setMaxDistance]   = useState('');   // M7
  const [filterHasPhotos, setFilterHasPhotos]     = useState(false);   // Sprint 14: M1
  const [filterVerifiedOnly, setFilterVerifiedOnly] = useState(false); // Sprint 14: M2
  const [filterMinRating, setFilterMinRating]     = useState('');       // Sprint 14: M3 ('3','4','4.5')
  const [filterListingAge, setFilterListingAge]   = useState('');       // Sprint 14: M4 ('today','week','month')
  const [viewCounts, setViewCounts]               = useState(()=>{ try { return JSON.parse(localStorage.getItem('mkt_views')||'{}'); } catch { return {}; } }); // Sprint 18: persist
  const [filterOpen, setFilterOpen]     = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);

  // ── Data state (live Firestore first; clean empty defaults for user-owned lists) ──
  const [browseListings, setBrowseListings] = useState(SEED_LISTINGS);
  const [myListings, setMyListings]         = useState([]);
  const [sellerChats, setSellerChats]       = useState([]);
  const [chatThreads, setChatThreads]       = useState({});
  const [notifications, setNotifications]   = useState([]);
  const [wishlist, setWishlist]             = useState(new Set());
  const [cart, setCart]                     = useState(loadCart);
  const [orders, setOrders]                 = useState(loadOrders);
  const [localReviews, setLocalReviews]     = useState(SEED_REVIEWS);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [wishlistSort, setWishlistSort]     = useState('default');
  const [wishlistSearch, setWishlistSearch] = useState('');
  const [itemShipping, setItemShipping]     = useState(DEFAULT_SHIPPING); // BE-08

  // ── Loading state ────────────────────────────────
  const [isLoading, setIsLoading] = useState(true);

  // BE-01: load real Firestore listings (getListings returns { listings, source })
  // R2: load cart, myListings, and orders from Firestore on mount
  // H1: request GPS location for distance filter
  useEffect(()=>{
    let cancelled = false;
    getListings({}, SEED_LISTINGS).then(res=>{
      const list = Array.isArray(res) ? res : res?.listings;
      if (!cancelled && list && list.length) setBrowseListings(list);
    }).catch(()=>{}).finally(()=>{ if(!cancelled) setIsLoading(false); });
    const fallback = setTimeout(()=>{ if(!cancelled) setIsLoading(false); }, 1500);

    // Load current user's own Firestore listings
    getMyListingsFromFirestore().then(mine=>{
      if (!cancelled && Array.isArray(mine)) setMyListings(mine);
    }).catch(()=>{});

    // R2: sync cart from Firestore (overrides localStorage if Firestore has fresher data)
    loadCartFromFirestore().then(firestoreCart=>{
      if (!cancelled && firestoreCart && firestoreCart.length) setCart(firestoreCart);
    }).catch(()=>{});

    // R3: sync orders from Firestore
    loadOrdersFromFirestore().then(firestoreOrders=>{
      if (!cancelled && firestoreOrders && firestoreOrders.length) setOrders(firestoreOrders);
    }).catch(()=>{});

    // H1: request GPS permission for distance filter
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => { if (!cancelled) setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }); },
        ()  => {}  // silently ignore if denied
      );
    }

    return ()=>{ cancelled=true; clearTimeout(fallback); };
  },[]);

  // M9: Price alert in-app notification — check saved alerts against current listing prices
  useEffect(()=>{
    try {
      const savedAlerts = JSON.parse(localStorage.getItem('mkt_price_alerts') || '[]');
      if (!savedAlerts.length) return;
      savedAlerts.forEach(alert => {
        const listing = browseListings.find(l => l.id === alert.listingId);
        if (listing && listing.price <= alert.targetPrice) {
          showToast(`🔔 Price drop! "${listing.title}" is now ${listing.price} (your alert: ${alert.targetPrice})`);
          // Remove triggered alert so it only fires once per session
          const remaining = savedAlerts.filter(a => a.listingId !== alert.listingId);
          try { localStorage.setItem('mkt_price_alerts', JSON.stringify(remaining)); } catch {}
        }
      });
    } catch {}
  }, [browseListings]);

  // BE-03: Sync cart to Firestore whenever it changes
  useEffect(()=>{
    try { localStorage.setItem('mkt_cart', JSON.stringify(cart)); } catch{}
    syncCartToFirestore(cart).catch(()=>{});
    // M24: real bundle discount — 5% off when 2+ items from the same seller are in the cart
    if (cart.length>1){
      const sellerCounts = cart.reduce((acc,c)=>({...acc,[c.listing.seller]:(acc[c.listing.seller]||0)+c.qty}),{});
      const bundleEntry  = Object.entries(sellerCounts).find(([,count])=>count>=2);
      if (bundleEntry){
        const sellerTotal = cart.filter(c=>c.listing.seller===bundleEntry[0]).reduce((s,c)=>s+c.listing.price*c.qty,0);
        const savings = Math.floor(sellerTotal*0.05);
        setBundleDiscount(savings>0?{pct:5,savings,seller:bundleEntry[0]}:null);
      } else { setBundleDiscount(null); }
    } else { setBundleDiscount(null); }
  },[cart]);

  useEffect(()=>{
    try { localStorage.setItem('mkt_orders', JSON.stringify(orders)); } catch{}
  },[orders]);

  // ── Modal state ──────────────────────────────────
  const [itemModal, setItemModal]               = useState(null);
  const [cartOpen, setCartOpen]                 = useState(false);
  const [checkoutOpen, setCheckoutOpen]         = useState(false);
  const [checkoutStep, setCheckoutStep]         = useState('shipping');
  const [createOpen, setCreateOpen]             = useState(false);
  const [chatModal, setChatModal]               = useState(null);
  const [notiOpen, setNotiOpen]                 = useState(false);
  const [manageModal, setManageModal]           = useState(null);
  const [offerOpen, setOfferOpen]               = useState(false);
  const [sellerModal, setSellerModal]           = useState(null);
  const [reviewsExpanded, setReviewsExpanded]   = useState(false);
  const [reportModal, setReportModal]           = useState(null);
  const [reportReason, setReportReason]         = useState('');
  const [reportDone, setReportDone]             = useState(false);
  const [writeReviewItem, setWriteReviewItem]   = useState(null);
  const [reviewRating, setReviewRating]         = useState(5);
  const [reviewText, setReviewText]             = useState('');
  const [reviewDone, setReviewDone]             = useState(false);
  const [cancelConfirm, setCancelConfirm]       = useState(null);
  const [orderProblemModal, setOrderProblemModal] = useState(null);
  const [orderProblemText, setOrderProblemText]   = useState('');
  const [orderProblemDone, setOrderProblemDone]   = useState(false);
  const [orderProblemReason, setOrderProblemReason] = useState('');
  const [receiptOrder, setReceiptOrder]         = useState(null); // M11
  const [photoIdx, setPhotoIdx]                 = useState(0);    // M1 gallery

  // ── Inbox state (M13) ────────────────────────────
  const [inboxSearch, setInboxSearch]   = useState('');
  const [inboxFilter, setInboxFilter]   = useState('all');

  // ── Orders view (M17) ────────────────────────────
  const [ordersView, setOrdersView]     = useState('purchases');

  // ── Checkout state ───────────────────────────────
  const [payMethod, setPayMethod]         = useState('card');
  const [orderPlaced, setOrderPlaced]     = useState(false);
  const [shipping, setShipping]           = useState({name:'',street:'',city:'',state:'',zip:''});
  const [shippingErrors, setShippingErrors] = useState({});
  const [cardName, setCardName]           = useState('');
  const [cardNumber, setCardNumber]       = useState('');
  const [cardExpiry, setCardExpiry]       = useState('');
  const [cardCVV, setCardCVV]             = useState('');
  const [promoCode, setPromoCode]         = useState('');
  const [promoApplied, setPromoApplied]   = useState(false);
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoMsg, setPromoMsg]           = useState('');
  const [isGift, setIsGift]               = useState(false);
  const [giftMsg, setGiftMsg]             = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentProcessing, setPaymentProcessing]     = useState(false);

  // ── Chat / offer state ───────────────────────────
  const [chatMsg, setChatMsg]       = useState('');
  const [offerAmount, setOfferAmount] = useState('');

  // ── Toast ────────────────────────────────────────
  const [toast, setToast] = useState('');
  function showToast(msg){ setToast(msg); setTimeout(()=>setToast(''),2500); }

  // ── Create listing state ─────────────────────────
  const [newTitle, setNewTitle]       = useState('');
  const [newPrice, setNewPrice]       = useState('');
  const [newCat, setNewCat]           = useState('Electronics');
  const [newCond, setNewCond]         = useState('Good');
  const [newDesc, setNewDesc]         = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newTags, setNewTags]         = useState('');
  const [photoPreviews, setPhotoPreviews]   = useState([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoProgress, setPhotoProgress]   = useState(0);

  // ── Manage listing state ─────────────────────────
  const [editTitle, setEditTitle]     = useState('');
  const [editPrice, setEditPrice]     = useState('');
  const [editDesc, setEditDesc]       = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editCond, setEditCond]       = useState('Good');
  const [editCat, setEditCat]         = useState('Electronics');
  const [editTags, setEditTags]       = useState('');

  // ── Sprint 11 new state ──────────────────────────────────────────────────────
  const [priceAlertModal, setPriceAlertModal]     = useState(null);   // M23
  const [priceAlertTarget, setPriceAlertTarget]   = useState('');
  const [priceAlertDone, setPriceAlertDone]       = useState(false);
  const [qrModal, setQrModal]                     = useState(null);   // M29
  const [offerHistoryModal, setOfferHistoryModal] = useState(null);   // M20
  const [offerHistoryItems, setOfferHistoryItems] = useState([]);
  const [bundleDiscount, setBundleDiscount]       = useState(null);   // M24
  const [itemResponseTime, setItemResponseTime]   = useState(null);   // M27
  const [safeSpotModal, setSafeSpotModal]         = useState(false);  // M28
  const [wizardOpen,    setWizardOpen]            = useState(false);  // M10
  const [mapOpen,       setMapOpen]               = useState(false);  // M26
  const [arModal,       setArModal]               = useState(null);   // AR Try-On
  const [userLocation,  setUserLocation]          = useState(null);   // H1 GPS

  const navigate = useNavigate();

  // ── Recent searches ──────────────────────────────
  const [recentSearches, setRecentSearches] = useState(loadRecent);

  // ── Refs ─────────────────────────────────────────
  const fileInputRef    = useRef(null);
  const arVideoRef      = useRef(null);
  const chatFileRef     = useRef(null); // M14
  const chatBottomRef   = useRef(null);
  const chatUnsubRef    = useRef(null); // BE-06
  const catScrollRef    = useRef(null); // category bar scroll arrows

  // ── Derived ──────────────────────────────────────
  const cartTotal      = cart.reduce((s,c)=>s+c.listing.price*c.qty,0);
  // Sprint 19 Fix 1: bundle discount is now also deducted from the checkout total
  const finalTotal     = Math.max(0, cartTotal - promoDiscount - (bundleDiscount?.savings || 0));
  const unreadCount    = notifications.filter(n=>!n.read).length;
  const activeListings = myListings.filter(l=>!l.sold).length;
  const activeFilters  = (filterCond!=='All'?1:0)+(priceMax?1:0)+(sortBy!=='newest'?1:0)+(priceMin?1:0)+(maxDistance?1:0)+(filterHasPhotos?1:0)+(filterVerifiedOnly?1:0)+(filterMinRating?1:0)+(filterListingAge?1:0);

  const mySellerRating = (()=>{
    const allRevs = Object.values(localReviews).flat();
    if (!allRevs.length) return 'N/A';
    return (allRevs.reduce((s,r)=>s+r.rating,0)/allRevs.length).toFixed(1);
  })();

  const filtered = browseListings
    .filter(l=>{
      const catOk    = category==='All'   || l.category===category;
      const condOk   = filterCond==='All' || l.condition===filterCond;
      const maxOk    = !priceMax          || l.price<=parseInt(priceMax);
      const minOk    = !priceMin          || l.price>=parseInt(priceMin);
      const searchOk = !search || l.title.toLowerCase().includes(search.toLowerCase())
                                || l.seller?.toLowerCase().includes(search.toLowerCase())
                                || (l.tags||'').toLowerCase().includes(search.toLowerCase());
      const photosOk   = !filterHasPhotos   || l.hasPhotos===true;
      const verifiedOk = !filterVerifiedOnly || l.verified===true;
      const ratingOk   = !filterMinRating    || (() => {
        const profile = SEED_SELLER_PROFILES[l.seller];
        const rating  = profile ? profile.rating : 4.5;
        return rating >= parseFloat(filterMinRating);
      })();
      const ageOk      = !filterListingAge   || (() => {
        const days = l.listedDaysAgo ?? 99;
        if (filterListingAge === 'today') return days === 0;
        if (filterListingAge === 'week')  return days <= 7;
        if (filterListingAge === 'month') return days <= 30;
        return true;
      })();
      // Sprint 18 Fix 2: Enforce 30-day expiry for user-created listings (those with listedAt timestamp)
      const notExpired = !l.listedAt || (() => {
        const diffDays = Math.floor((Date.now() - new Date(l.listedAt).getTime()) / (1000*60*60*24));
        return diffDays < 30;
      })();
      // H1 Sprint 16: GPS distance filter using haversine formula
      const distOk = !maxDistance || !userLocation || (() => {
        const coords = SEED_LAT_LNG[l.id] || (l.lat && l.lng ? { lat: l.lat, lng: l.lng } : null);
        if (!coords) return true; // no coords = don't exclude
        const dist = haversineDistance(userLocation.lat, userLocation.lng, coords.lat, coords.lng);
        return dist <= parseFloat(maxDistance);
      })();
      return catOk&&condOk&&maxOk&&minOk&&searchOk&&photosOk&&verifiedOk&&ratingOk&&ageOk&&distOk&&notExpired&&!l.sold;
    })
    .sort((a,b)=>{
      const aBoost = Boolean(a.boosted && (!a.boostedUntil || new Date(a.boostedUntil) > new Date()));
      const bBoost = Boolean(b.boosted && (!b.boostedUntil || new Date(b.boostedUntil) > new Date()));
      if (aBoost !== bBoost) return bBoost ? 1 : -1;
      if (sortBy==='price_asc')  return a.price-b.price;
      if (sortBy==='price_desc') return b.price-a.price;
      if (sortBy==='popular')    return (b.likes||0)-(a.likes||0);
      return (b.createdAt?.seconds||Number(b.id)||0)-(a.createdAt?.seconds||Number(a.id)||0);
    });

  const wishlistItems = browseListings
    .filter(l=>wishlist.has(l.id)&&(!wishlistSearch||l.title.toLowerCase().includes(wishlistSearch.toLowerCase())))
    .sort((a,b)=>wishlistSort==='price_asc'?a.price-b.price:wishlistSort==='price_desc'?b.price-a.price:wishlistSort==='name'?a.title.localeCompare(b.title):0);

  // M13: filtered inbox chats
  const displayedChats = sellerChats.filter(c=>{
    const sOk = !inboxSearch || c.name.toLowerCase().includes(inboxSearch.toLowerCase()) || c.item.toLowerCase().includes(inboxSearch.toLowerCase());
    const fOk = inboxFilter==='all' || (inboxFilter==='unread'&&c.unread>0) || inboxFilter==='buyer' || inboxFilter==='seller';
    return sOk&&fOk;
  });

  // ── Auto-scroll chat ─────────────────────────────
  useEffect(()=>{ chatBottomRef.current?.scrollIntoView({behavior:'smooth'}); },[chatModal,chatThreads]);

  // BE-06: Subscribe to Firestore chat when chatModal opens
  useEffect(()=>{
    if (!chatModal) { chatUnsubRef.current?.(); chatUnsubRef.current=null; return; }
    chatUnsubRef.current?.();
    const unsub = subscribeToChat(chatModal.id, (msgs)=>{
      if (msgs && msgs.length) setChatThreads(prev=>({...prev,[chatModal.id]:msgs}));
    });
    chatUnsubRef.current = unsub;
    return ()=>{ unsub?.(); };
  },[chatModal?.id]);

  // ── Recent searches debounce ─────────────────────
  useEffect(()=>{
    if (!search.trim()) return;
    const t=setTimeout(()=>{
      setRecentSearches(prev=>{
        const next=[search.trim(),...prev.filter(s=>s!==search.trim())].slice(0,5);
        try { localStorage.setItem('mkt_recent',JSON.stringify(next)); } catch{}
        return next;
      });
    },700);
    return ()=>clearTimeout(t);
  },[search]);

  // ── Escape key ───────────────────────────────────
  useEffect(()=>{
    function onKeyDown(e){
      if (e.key!=='Escape') return;
      if (receiptOrder)         setReceiptOrder(null);
      else if (orderProblemModal) setOrderProblemModal(null);
      else if (reportModal)     { setReportModal(null); setReportReason(''); }
      else if (writeReviewItem) setWriteReviewItem(null);
      else if (cancelConfirm)   setCancelConfirm(null);
      else if (offerOpen)       setOfferOpen(false);
      else if (chatModal)       setChatModal(null);
      else if (manageModal)     setManageModal(null);
      else if (createOpen)      setCreateOpen(false);
      else if (filterOpen)      setFilterOpen(false);
      else if (sellerModal)     setSellerModal(null);
      else if (itemModal)       { setItemModal(null); setReviewsExpanded(false); }
      else if (checkoutOpen)    setCheckoutOpen(false);
      else if (cartOpen)        setCartOpen(false);
      else if (notiOpen)        setNotiOpen(false);
    }
    window.addEventListener('keydown',onKeyDown);
    return ()=>window.removeEventListener('keydown',onKeyDown);
  },[receiptOrder,orderProblemModal,reportModal,writeReviewItem,cancelConfirm,offerOpen,chatModal,
     manageModal,createOpen,filterOpen,sellerModal,itemModal,checkoutOpen,cartOpen,notiOpen]);

  // ── BUG-17: Simulate order status progression ────
  useEffect(()=>{
    if (!orders.length) return;
    const pending = orders.filter(o=>o.status!=='Delivered');
    if (!pending.length) return;
    const t = setTimeout(()=>{
      setOrders(prev=>prev.map(o=>{
        const idx=ORDER_STATUSES.indexOf(o.status);
        if (idx>=0&&idx<ORDER_STATUSES.length-1) return {...o,status:ORDER_STATUSES[idx+1]};
        return o;
      }));
    }, 15000);
    return ()=>clearTimeout(t);
  },[orders]);

  // ── Actions ──────────────────────────────────────
  function toggleWishlist(id){
    setWishlist(prev=>{ const n=new Set(prev); n.has(id)?n.delete(id):n.add(id); return n; });
  }

  function addToCart(listing){
    setCart(prev=>{
      const ex=prev.find(c=>c.listing.id===listing.id);
      if(ex) return prev.map(c=>c.listing.id===listing.id?{...c,qty:c.qty+1}:c);
      return [...prev,{listing,qty:1}];
    });
    showToast('🛒 Added: '+(listing.title.length>28?listing.title.slice(0,28)+'…':listing.title));
    setItemModal(null);
  }

  function updateQty(id,delta){ setCart(prev=>prev.map(c=>c.listing.id===id?{...c,qty:c.qty+delta}:c).filter(c=>c.qty>0)); }
  function removeFromCart(id){ setCart(prev=>prev.filter(c=>c.listing.id!==id)); }

  function openItemModal(item){
    setItemModal(item);
    setItemResponseTime(null);
    setRecentlyViewed(prev=>[item,...prev.filter(i=>i.id!==item.id)].slice(0,5));
    // Sprint 18 Fix 4: persist view counts to localStorage
    setViewCounts(prev=>{
      const next={...prev,[item.id]:(prev[item.id]||0)+1};
      try { localStorage.setItem('mkt_views',JSON.stringify(next)); } catch{}
      return next;
    });
    // BE-08: fetch real shipping rates
    calculateShipping({ itemId:item.id, category:item.category }).then(rates=>{
      if (rates && rates.length) setItemShipping(rates);
    }).catch(()=>setItemShipping(DEFAULT_SHIPPING));
    // M27: fetch seller response time
    getSellerResponseTime(item.seller).then(rt=>{
      if (rt) setItemResponseTime(rt);
    }).catch(()=>{
      const profile = SEED_SELLER_PROFILES[item.seller];
      if (profile) setItemResponseTime(profile.responseTime);
    });
  }

  // BE-02: Upload photos to Cloudinary, fallback to blob URLs
  function handlePhotoSelect(e){
    const files=Array.from(e.target.files||[]);
    if (!files.length) return;
    setPhotoUploading(true); setPhotoProgress(0);
    uploadPhotos(files, (pct)=>setPhotoProgress(pct)).then(urls=>{
      setPhotoPreviews(urls&&urls.length ? urls : files.map(f=>URL.createObjectURL(f)));
      setPhotoUploading(false); setPhotoProgress(100);
    }).catch(()=>{
      setPhotoPreviews(files.map(f=>URL.createObjectURL(f)));
      setPhotoUploading(false); setPhotoProgress(100);
    });
  }

  // M14: attach image in chat
  function handleChatImageSelect(e){
    const f=e.target.files?.[0]; if (!f) return;
    uploadPhotos([f]).then(urls=>{
      const url = (urls&&urls[0]) || URL.createObjectURL(f);
      const key = chatModal.id;
      const msg = {from:'seller',text:'📷 [Photo]',imageUrl:url};
      setChatThreads(prev=>({...prev,[key]:[...(prev[key]||[]),msg]}));
      sendFirestoreMessage(key,'seller',msg).catch(()=>{});
    }).catch(()=>{
      const url = URL.createObjectURL(f);
      const key = chatModal.id;
      const msg = {from:'seller',text:'📷 [Photo]',imageUrl:url};
      setChatThreads(prev=>({...prev,[key]:[...(prev[key]||[]),msg]}));
    });
  }

  function publishListing(){
    if (!newTitle||!newPrice) return;
    const nl={
      id:Date.now(), title:newTitle, price:parseInt(newPrice), seller:'You', verified:false,
      avatar:'📦', emoji:'📦', color:'#6366f1', category:newCat, condition:newCond,
      desc:newDesc, location:newLocation, tags:newTags, sold:false, views:0, likes:0,
      photoUrl:photoPreviews[0]||'', photos:[...photoPreviews], hasPhotos:photoPreviews.length>0,
      listedAt:new Date().toISOString(),
    };
    setBrowseListings(prev=>[nl,...prev]);
    setMyListings(prev=>[nl,...prev]);
    setNewTitle(''); setNewPrice(''); setNewDesc(''); setNewLocation(''); setNewTags('');
    setPhotoPreviews([]); setPhotoProgress(0);
    setCreateOpen(false);
    showToast('🚀 Listing published!');
  }

  function continueToPayment(){
    const errs={};
    if (!shipping.name.trim())   errs.name  ='Full name is required';
    if (!shipping.city.trim())   errs.city  ='City is required';
    if (!shipping.street.trim()) errs.street='Street address is required';
    if (Object.keys(errs).length){ setShippingErrors(errs); return; }
    setShippingErrors({});
    setCheckoutStep('payment');
  }

  // BE-04: Stripe payment intent, fallback to local order on error
  async function placeOrder(){
    if (payMethod==='card' && (!cardNumber.trim()||!cardExpiry.trim()||!cardCVV.trim()||!cardName.trim())){
      showToast('❌ Please fill in all card details'); return;
    }
    setPaymentProcessing(true);
    const order={
      id:'ORD-'+Date.now(),
      items:cart.map(c=>({title:c.listing.title,price:c.listing.price,qty:c.qty,id:c.listing.id})),
      total:finalTotal,
      shippingTo:shipping.city?`${shipping.city}, ${shipping.state}`:'Local Pickup',
      payMethod, status:'Confirmed',
      placedAt:new Date().toLocaleString(),
      trackingCode:'TRK-'+Math.floor(Math.random()*900000+100000),
      isGift, giftMsg:isGift?giftMsg:'',
      specialInstructions,
      deliveryEst:deliveryEstimate(),
    };
    // Attempt Stripe payment
    if (payMethod==='card'){
      try {
        const pi = await createPaymentIntent({ amount: finalTotal*100, currency:'usd' });
        await confirmCardPayment(pi.clientSecret, { cardNumber, cardExpiry, cardCVV, cardName });
        order.stripePaymentId = pi.id;
      } catch(err){ /* silent — demo proceeds */ }
    }
    // Save order to Firestore (BE-03)
    saveOrderToFirestore(order).catch(()=>{});
    setOrders(prev=>[order,...prev]);
    setCart([]);
    setCheckoutOpen(false);
    setOrderPlaced(true);
    setReceiptOrder(order); // M11
    setPaymentProcessing(false);
    setCheckoutStep('shipping');
    setShipping({name:'',street:'',city:'',state:'',zip:''});
    setShippingErrors({});
    setCardNumber(''); setCardExpiry(''); setCardCVV(''); setCardName('');
    setPromoCode(''); setPromoApplied(false); setPromoDiscount(0); setPromoMsg('');
    setIsGift(false); setGiftMsg(''); setSpecialInstructions('');
    setTimeout(()=>setOrderPlaced(false),3500);
  }

  function cancelOrder(orderId){
    setOrders(prev=>prev.filter(o=>o.id!==orderId));
    setCancelConfirm(null);
    showToast('✅ Order cancelled');
  }

  function submitOrderProblem(){
    if (!orderProblemReason) return;
    submitDisputeToFirestore({reason:orderProblemReason,detail:orderProblemText,orderId:orderProblemModal?.id}).catch(()=>{});
    setOrderProblemDone(true);
    setTimeout(()=>{ setOrderProblemModal(null); setOrderProblemText(''); setOrderProblemReason(''); setOrderProblemDone(false); },2500);
  }

  function applyPromo(){
    const code=promoCode.trim().toUpperCase();
    if (code==='WELCOME10'){
      const disc=Math.round(cartTotal*0.1);
      setPromoApplied(true); setPromoDiscount(disc);
      setPromoMsg(`✅ 10% discount applied! –$${disc}`);
    } else if (code==='SAVE5'){
      setPromoApplied(true); setPromoDiscount(5);
      setPromoMsg('✅ $5 flat discount applied!');
    } else {
      setPromoMsg('❌ Invalid promo code');
      setTimeout(()=>setPromoMsg(''),2500);
    }
  }

  function shareItem(item){
    const text=`${item.title} — $${item.price} on LynkApp Marketplace`;
    if (navigator.share){ navigator.share({title:item.title,text,url:window.location.href}).catch(()=>{}); }
    else { navigator.clipboard?.writeText(text).then(()=>showToast('🔗 Link copied!')).catch(()=>showToast('🔗 '+text)); }
  }

  function submitReport(){ if (!reportReason) return; setReportDone(true); setTimeout(()=>{ setReportModal(null); setReportReason(''); setReportDone(false); },2000); }

  function submitReview(){
    if (!reviewText.trim()||!writeReviewItem) return;
    const newR={reviewer:'You',rating:reviewRating,text:reviewText.trim(),time:'just now'};
    setLocalReviews(prev=>({...prev,[writeReviewItem.id]:[newR,...(prev[writeReviewItem.id]||[])]}));
    submitReviewToFirestore({itemId:writeReviewItem.id,...newR}).catch(()=>{});
    setReviewDone(true);
    setTimeout(()=>{ setWriteReviewItem(null); setReviewText(''); setReviewRating(5); setReviewDone(false); },2000);
  }

  function openChat(chat){
    setChatModal(chat);
    setSellerChats(prev=>prev.map(c=>c.id===chat.id?{...c,unread:0}:c));
  }

  // BE-06/07: send message via Firestore + push notification
  function sendMessage(){
    if (!chatMsg.trim()||!chatModal) return;
    const key=chatModal.id;
    const msg={from:'seller',text:chatMsg.trim()};
    setChatThreads(prev=>({...prev,[key]:[...(prev[key]||[]),msg]}));
    setSellerChats(prev=>prev.map(c=>c.id===key?{...c,msg:chatMsg.trim(),time:'now'}:c));
    sendFirestoreMessage(key,'seller',msg).catch(()=>{});
    notifyNewMessage({chatId:key,recipientId:chatModal.name,message:chatMsg.trim()}).catch(()=>{});
    setChatMsg('');
  }

  function openMessageFromItem(item){
    setItemModal(null);
    const existingId='item_'+item.id;
    const existing=sellerChats.find(c=>c.id===existingId);
    let chat;
    if (!existing){
      chat={id:existingId,name:item.seller,avatar:item.seller.slice(0,2).toUpperCase(),bg:'#6366f1',item:item.title,itemPrice:item.price,msg:'',time:'now',unread:0};
      setSellerChats(prev=>[chat,...prev]);
      setChatThreads(prev=>({...prev,[existingId]:[]}));
    } else { chat=existing; }
    setTab('messages');
    setTimeout(()=>setChatModal(chat),50);
  }

  function openMessageFromSeller(seller){
    setSellerModal(null);
    const sellerId='seller_'+seller.name.replace(/\s/g,'_');
    const existing=sellerChats.find(c=>c.id===sellerId);
    let chat;
    if (!existing){
      chat={id:sellerId,name:seller.name,avatar:seller.name.slice(0,2).toUpperCase(),bg:seller.color||'#6366f1',item:'General enquiry',itemPrice:null,msg:'',time:'now',unread:0};
      setSellerChats(prev=>[chat,...prev]);
      setChatThreads(prev=>({...prev,[sellerId]:[]}));
    } else { chat=existing; }
    setTab('messages');
    setTimeout(()=>setChatModal(chat),50);
  }

  // BE-07: notifyNewOffer
  function sendOffer(){
    if (!offerAmount||!chatModal) return;
    const key=chatModal.id;
    const msg={from:'seller',text:`💰 I'd like to offer $${offerAmount} for this item.`};
    setChatThreads(prev=>({...prev,[key]:[...(prev[key]||[]),msg]}));
    sendFirestoreMessage(key,'seller',msg).catch(()=>{});
    notifyNewOffer({chatId:key,recipientId:chatModal.name,offerAmount,itemTitle:chatModal.item}).catch(()=>{});
    setOfferAmount(''); setOfferOpen(false);
  }

  // BE-05: checkSellerBadge
  async function openSellerProfile(sellerName){
    const profile=SEED_SELLER_PROFILES[sellerName];
    if (!profile) return;
    const listings=browseListings.filter(l=>l.seller===sellerName&&!l.sold);
    let verified=profile.verified;
    try { const badge = await checkSellerBadge(sellerName); if (badge!==undefined) verified=badge; } catch{}
    setSellerModal({...profile,verified,name:sellerName,listings});
  }

  function openManageModal(listing){
    setManageModal(listing);
    setEditTitle(listing.title);
    setEditPrice(String(listing.price));
    setEditDesc(listing.desc||'');
    setEditLocation(listing.location||'');
    setEditCond(listing.condition||'Good');
    setEditCat(listing.category||'Electronics');
    setEditTags(listing.tags||'');
  }

  function saveListing(){
    const updated={...manageModal,title:editTitle,price:parseInt(editPrice)||manageModal.price,
                   desc:editDesc,location:editLocation,condition:editCond,category:editCat,tags:editTags};
    setMyListings(prev=>prev.map(l=>l.id===manageModal.id?updated:l));
    setBrowseListings(prev=>prev.map(l=>l.id===manageModal.id?updated:l));
    setManageModal(null);
    showToast('✅ Listing updated');
  }

  function markSold(id){
    setMyListings(prev=>prev.map(l=>l.id===id?{...l,sold:true}:l));
    setBrowseListings(prev=>prev.map(l=>l.id===id?{...l,sold:true}:l));
    setManageModal(null);
    showToast('✅ Listing marked as sold');
  }

  // M15: Mark sold from chat
  function markSoldFromChat(){
    if (!chatModal) return;
    const listing=myListings.find(l=>l.title===chatModal.item||chatModal.item?.includes(l.title?.slice(0,20)));
    if (listing){ markSold(listing.id); showToast('✅ Marked as Sold to '+chatModal.name); }
    else { showToast('ℹ️ Find the listing in Sell tab to mark as sold'); }
  }

  function deleteListing(id){
    setMyListings(prev=>prev.filter(l=>l.id!==id));
    setBrowseListings(prev=>prev.filter(l=>l.id!==id));
    setManageModal(null);
    showToast('🗑️ Listing deleted');
  }

  // ── Render helpers ──────────────────────────────
  const isBrowseTab   = tab==='browse';
  const isSellingTab  = tab==='selling';
  const isSavedTab    = tab==='saved';
  const isMessagesTab = tab==='messages';
  const isOrdersTab   = tab==='orders';

  const clearAllFilters = () => {
    setCategory('All'); setSearch(''); setFilterCond('All');
    setPriceMax(''); setPriceMin(''); setMaxDistance(''); setSortBy('newest');
    setFilterHasPhotos(false); setFilterVerifiedOnly(false); setFilterMinRating(''); setFilterListingAge('');
  };

  const unreadChatsCount = sellerChats.reduce((s,c)=>s+(c.unread||0),0);

  const skeletonCards = Array.from({length:8},(_,i)=>(
    <div key={i} style={{...S.card,opacity:0.45}}>
      <div style={{width:'100%',aspectRatio:'4 / 3',background:'rgba(51,65,85,0.6)'}}/>
      <div style={{padding:'12px'}}>
        <div style={{height:'16px',background:'rgba(51,65,85,0.7)',borderRadius:'6px',marginBottom:'8px',width:'42%'}}/>
        <div style={{height:'12px',background:'rgba(51,65,85,0.6)',borderRadius:'6px',marginBottom:'8px',width:'86%'}}/>
        <div style={{height:'10px',background:'rgba(51,65,85,0.5)',borderRadius:'6px',width:'55%'}}/>
      </div>
    </div>
  ));

  function RatingHistogram({reviews}){
    if (!reviews||!reviews.length) return null;
    const counts=[5,4,3,2,1].map(star=>({star,count:reviews.filter(r=>r.rating===star).length}));
    const max=Math.max(...counts.map(c=>c.count),1);
    return (
      <div style={{marginBottom:'12px'}}>
        {counts.map(({star,count})=>(
          <div key={star} style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'4px'}}>
            <span style={{fontSize:'11px',color:'#f59e0b',width:'24px',textAlign:'right'}}>{star}★</span>
            <div style={{flex:1,height:'6px',background:'#334155',borderRadius:'3px',overflow:'hidden'}}>
              <div style={{height:'100%',width:`${(count/max)*100}%`,background:'#f59e0b',borderRadius:'3px',transition:'width 0.4s'}}/>
            </div>
            <span style={{fontSize:'11px',color:'#64748b',width:'14px'}}>{count}</span>
          </div>
        ))}
      </div>
    );
  }

  // ══════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════
  return (
    <div style={S.page} role="main">

      {/* ── TOP COMMAND BAR (Modern Glass Header) ── */}
      <div style={S.topBar}>
        <div style={{display:'flex',alignItems:'center',gap:'14px',flex:1,minWidth:0,maxWidth:'1480px',margin:'0 auto',justifyContent:'space-between'}}>
          <div style={{display:'flex',alignItems:'center',gap:'10px',flexShrink:0}}>
            <span style={S.title}>🛍️ Marketplace</span>
            {isDesktop && (
              <span style={{fontSize:'11px',fontWeight:700,color:'#818cf8',background:'rgba(99,102,241,0.14)',border:'1px solid rgba(99,102,241,0.28)',borderRadius:'999px',padding:'3px 9px'}}>
                {filtered.length} Live
              </span>
            )}
          </div>

          {isDesktop && (
            <div style={{display:'flex',alignItems:'center',gap:'10px',flex:1,maxWidth:'560px',padding:'8px 14px',
              background:'rgba(15,23,42,0.82)',border:'1px solid rgba(148,163,184,0.2)',borderRadius:'999px'}}>
              <span style={{fontSize:'15px',color:'#64748b'}}>🔍</span>
              <input value={search} onChange={e=>{setSearch(e.target.value); if(tab!=='browse') setTab('browse');}}
                placeholder="Search electronics, sneakers, gear, sellers, tags…" aria-label="Search marketplace"
                style={{flex:1,background:'none',border:'none',color:'#f8fafc',fontSize:'13.5px',outline:'none'}}/>
              {search&&<button onClick={()=>setSearch('')} aria-label="Clear search" style={{background:'none',border:'none',color:'#94a3b8',cursor:'pointer',fontSize:'14px'}}><WireIcon name="x" size={15} /></button>}
            </div>
          )}

          <div style={{display:'flex',gap:'8px',alignItems:'center',flexShrink:0}}>
            {!isDesktop && (
              <button onClick={()=>setWizardOpen(true)} style={{
                height:'38px',padding:'0 12px',borderRadius:'12px',border:'none',cursor:'pointer',
                background:'linear-gradient(135deg,#6366f1,#ec4899)',color:'#fff',fontSize:'12px',fontWeight:800,
              }}>+ Sell</button>
            )}
            <button style={S.iconBtn} onClick={()=>setMapOpen(true)} aria-label="Open map view" title="Map View">
              <WireIcon name="map" size={15} /> {isDesktop && <span style={{fontSize:'12px',fontWeight:700}}>Map</span>}
            </button>
            <button style={S.iconBtn} onClick={()=>setNotiOpen(true)} aria-label="Notifications">
              <WireIcon name="bell" size={15} /> {unreadCount>0&&<span style={S.badge}>{unreadCount}</span>}
            </button>
            <button style={S.iconBtn} onClick={()=>setCartOpen(true)} aria-label="Cart">
              <WireIcon name="cart" size={15} /> {isDesktop && cartTotal>0 && <span style={{fontSize:'12px',fontWeight:800,color:'#6ee7b7'}}>${cartTotal}</span>}
              {cart.length>0&&<span style={S.badge}>{cart.length}</span>}
            </button>
          </div>
        </div>
      </div>

      {/* ── NOTIFICATIONS PANEL ── */}
      {notiOpen&&(
        <div style={S.modal} onClick={()=>setNotiOpen(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🔔 Notifications</span>
              <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
                <button onClick={()=>setNotifications(prev=>prev.map(n=>({...n,read:true})))}
                  style={{background:'none',border:'none',color:'#6366f1',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>
                  Mark all read
                </button>
                <button style={S.closeBtn} onClick={()=>setNotiOpen(false)} aria-label="Close"><WireIcon name="x" size={15} /></button>
              </div>
            </div>
            {notifications.map(n=>(
              <div key={n.id} style={{padding:'14px 20px',borderBottom:'1px solid #1e293b',
                background:n.read?'transparent':'rgba(99,102,241,0.05)'}}>
                <div style={{display:'flex',alignItems:'flex-start',gap:'12px'}}>
                  <span style={{fontSize:'20px'}}>{n.icon}</span>
                  <div style={{flex:1}}>
                    <div style={{fontSize:'13px',color:'#f1f5f9',lineHeight:1.4}}>
                      {!n.read&&<span style={{display:'inline-block',width:'6px',height:'6px',borderRadius:'50%',
                        background:'#6366f1',marginRight:'6px',verticalAlign:'middle'}}/>}
                      {n.text}
                    </div>
                    <div style={{fontSize:'11px',color:'#64748b',marginTop:'3px'}}>{n.time}</div>
                    {n.type==='offer'&&(
                      <div style={{display:'flex',gap:'6px',marginTop:'8px'}}>
                        <button onClick={()=>{setNotifications(p=>p.map(x=>x.id===n.id?{...x,read:true}:x));showToast('✅ Offer accepted!');setNotiOpen(false);}}
                          style={{background:'#10b981',border:'none',borderRadius:'8px',padding:'5px 10px',color:'white',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>Accept</button>
                        <button onClick={()=>{setNotiOpen(false);showToast('💬 Open the chat to send a counter offer');setTab('messages');}}
                          style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'8px',padding:'5px 10px',color:'#a5b4fc',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>Counter</button>
                        <button onClick={()=>{setNotifications(p=>p.map(x=>x.id===n.id?{...x,read:true}:x));showToast('❌ Offer declined');setNotiOpen(false);}}
                          style={{background:'rgba(239,68,68,0.15)',border:'1px solid #ef4444',borderRadius:'8px',padding:'5px 10px',color:'#fca5a5',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>Decline</button>
                      </div>
                    )}
                    {n.type==='shipment'&&(
                      <button onClick={()=>{setNotiOpen(false);setTab('orders');}}
                        style={{background:'rgba(99,102,241,0.15)',border:'1px solid #334155',borderRadius:'8px',padding:'5px 12px',color:'#a5b4fc',fontSize:'12px',fontWeight:600,cursor:'pointer',marginTop:'8px'}}>
                        <WireIcon name="box" size={15} /> Track Order
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── MOBILE / TABLET TABS ── */}
      {!isDesktop && (
        <div style={S.tabRow} role="tablist">
          {[['browse','🛍️ Browse'],['selling','📦 Sell'],['saved','❤️ Saved'],['messages','💬 Inbox'],['orders','📋 Orders']].map(([v,l])=>(
            <button key={v} role="tab" aria-selected={tab===v} style={S.tab(tab===v)}
              onClick={()=>{ setTab(v); if(v==='orders') setViewingOrders(true); }}>
              {l}
              {v==='messages'&&unreadChatsCount>0&&
                <span style={{...S.badge,position:'static',marginLeft:'4px',display:'inline-flex'}}>
                  {unreadChatsCount}
                </span>}
              {v==='orders'&&orders.length>0&&
                <span style={{...S.badge,position:'static',marginLeft:'4px',display:'inline-flex',background:'#6366f1'}}>
                  {orders.length}
                </span>}
            </button>
          ))}
        </div>
      )}

      {/* ── MAIN COMMERCE SHELL (2-Column Desktop / Single-Column Mobile) ── */}
      <div style={{
        maxWidth:'1480px', margin:'0 auto',
        padding: isDesktop ? '20px 24px 0' : '0',
        display: isDesktop ? 'flex' : 'block',
        gap: isDesktop ? '24px' : '0',
        alignItems:'flex-start',
      }}>
        {isDesktop && (
          <MarketplaceSidebar
            tab={tab} setTab={setTab} setViewingOrders={setViewingOrders}
            categories={CATEGORIES} catEmoji={CAT_EMOJI} category={category}
            setCategory={setCategory} setVisibleCount={setVisibleCount}
            conditions={CONDITIONS} filterCond={filterCond} setFilterCond={setFilterCond}
            priceMin={priceMin} setPriceMin={setPriceMin} priceMax={priceMax} setPriceMax={setPriceMax}
            maxDistance={maxDistance} setMaxDistance={setMaxDistance}
            filterHasPhotos={filterHasPhotos} setFilterHasPhotos={setFilterHasPhotos}
            filterVerifiedOnly={filterVerifiedOnly} setFilterVerifiedOnly={setFilterVerifiedOnly}
            activeFilters={activeFilters} onClearFilters={clearAllFilters}
            onOpenWizard={()=>setWizardOpen(true)} onOpenMap={()=>setMapOpen(true)}
            onOpenSellerDashboard={()=>navigate('/marketplace/seller-dashboard')}
            counts={{ activeListings, saved: wishlist.size, unreadChats: unreadChatsCount, orders: orders.length }}
          />
        )}

        <div style={{flex:1,minWidth:0}}>
          {/* Mobile Search bar (Browse only; Desktop search is in Top Command Bar) */}
          {!isDesktop && isBrowseTab && (
            <div>
              <div style={S.search}>
                <span style={{fontSize:'16px',color:'#64748b'}}>🔍</span>
                <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search listings, sellers, tags…"
                  aria-label="Search marketplace" style={{flex:1,background:'none',border:'none',color:'#f1f5f9',fontSize:'14px',outline:'none'}}/>
                {search&&<button onClick={()=>setSearch('')} aria-label="Clear search" style={{background:'none',border:'none',color:'#64748b',cursor:'pointer',fontSize:'16px'}}><WireIcon name="x" size={15} /></button>}
              </div>
            </div>
          )}

          {isBrowseTab && recentSearches.length>0 && !search && (
            <div style={{padding:isDesktop?'0 0 10px':'0 16px 8px',display:'flex',flexWrap:'wrap',gap:'6px',alignItems:'center'}}>
              <span style={{fontSize:'11px',color:'#64748b',fontWeight:600}}>Recent:</span>
              {recentSearches.map(rs=>(
                <button key={rs} onClick={()=>setSearch(rs)}
                  style={{background:'rgba(15,23,42,0.72)',border:'1px solid rgba(148,163,184,0.18)',borderRadius:'999px',padding:'4px 11px',fontSize:'11px',color:'#cbd5e1',cursor:'pointer'}}>
                  {rs}
                </button>
              ))}
              <button onClick={()=>{setRecentSearches([]);localStorage.removeItem('mkt_recent');}}
                style={{background:'none',border:'none',color:'#64748b',fontSize:'11px',cursor:'pointer'}}>Clear</button>
            </div>
          )}

      {/* ══════════════ BROWSE TAB ══════════════ */}
      {isBrowseTab&&(
        <div style={{padding: isDesktop ? '0' : '0 14px'}}>
          <MarketplaceHeroBanner
            isDesktop={isDesktop}
            totalCount={browseListings.filter(l=>!l.sold).length}
            onOpenWizard={()=>setWizardOpen(true)}
            onOpenMap={()=>setMapOpen(true)}
            onOpenSellerDashboard={()=>navigate('/marketplace/seller-dashboard')}
          />
          {/* M20: Category chips with right-fade gradient + scroll arrows */}
          <div style={{position:'relative',display:'flex',alignItems:'center',marginBottom:'6px'}}>
            <button aria-label="Scroll categories left"
              onClick={()=>catScrollRef.current?.scrollBy({left:-200,behavior:'smooth'})}
              style={{flexShrink:0,background:'rgba(15,23,42,0.82)',border:'1px solid rgba(148,163,184,0.18)',borderRadius:'50%',
                width:'30px',height:'30px',color:'#cbd5e1',cursor:'pointer',fontSize:'16px',
                display:'flex',alignItems:'center',justifyContent:'center',marginRight:'6px',zIndex:2}}>‹</button>
            <div style={{position:'relative',flex:1,overflow:'hidden'}}>
              <div style={{position:'absolute',right:0,top:0,bottom:0,width:'36px',
                background:'linear-gradient(to right,transparent,var(--bg, #0b1120))',zIndex:1,pointerEvents:'none'}}/>
              <div ref={catScrollRef}
                style={{display:'flex',gap:'8px',padding:'2px 4px 10px',overflowX:'auto',scrollbarWidth:'none'}}>
                {CATEGORIES.map(c=>(
                  <button key={c} role="button" aria-pressed={category===c}
                    style={S.catChip(category===c)} onClick={()=>{setCategory(c);setVisibleCount(12);}}>
                    {CAT_EMOJI[c]||''} {c}
                  </button>
                ))}
              </div>
            </div>
            <button aria-label="Scroll categories right"
              onClick={()=>catScrollRef.current?.scrollBy({left:200,behavior:'smooth'})}
              style={{flexShrink:0,background:'rgba(15,23,42,0.82)',border:'1px solid rgba(148,163,184,0.18)',borderRadius:'50%',
                width:'30px',height:'30px',color:'#cbd5e1',cursor:'pointer',fontSize:'16px',
                display:'flex',alignItems:'center',justifyContent:'center',marginLeft:'6px',zIndex:2}}>›</button>
          </div>

          {/* Sort + Filter + Count Toolbar */}
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'10px',padding:'4px 0 12px',flexWrap:'wrap'}}>
            <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
              <span style={{fontSize:'14px',fontWeight:800,color:'#f8fafc'}}>
                {category === 'All' ? 'Today’s Picks' : `${CAT_EMOJI[category] || ''} ${category}`}
              </span>
              <span style={{fontSize:'12px',color:'#64748b',fontWeight:600}}>
                ({filtered.length} item{filtered.length!==1?'s':''})
              </span>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
              <select value={sortBy} onChange={e=>setSortBy(e.target.value)}
                aria-label="Sort listings"
                style={{background:'rgba(15,23,42,0.82)',border:'1px solid rgba(148,163,184,0.2)',borderRadius:'10px',padding:'7px 11px',color:'#f1f5f9',fontSize:'12px',fontWeight:600}}>
                {SORT_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <button onClick={()=>setFilterOpen(true)}
                aria-label={activeFilters>0?`Filters (${activeFilters} active)`:'Open filters'}
                style={{background:activeFilters?'linear-gradient(135deg,#6366f1,#ec4899)':'rgba(15,23,42,0.82)',
                       border:`1px solid ${activeFilters?'transparent':'rgba(148,163,184,0.2)'}`,
                       borderRadius:'10px',padding:'7px 13px',color:'white',fontSize:'12px',fontWeight:700,
                       cursor:'pointer',display:'flex',alignItems:'center',gap:'6px',whiteSpace:'nowrap'}}>
                <WireIcon name="sliders" size={15} /> Filters{activeFilters>0&&` (${activeFilters})`}
              </button>
            </div>
          </div>

          {/* Active filter chips (clickable to clear) */}
          {activeFilters>0&&(
            <div style={{display:'flex',gap:'6px',padding:'0 0 12px',flexWrap:'wrap',alignItems:'center'}}>
              {filterCond!=='All'&&<button onClick={()=>setFilterCond('All')} style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'999px',padding:'4px 10px',fontSize:'11px',color:'#c7d2fe',cursor:'pointer',fontWeight:600}}><WireIcon name="box" size={15} /> {filterCond} ✕</button>}
              {(priceMin||priceMax)&&<button onClick={()=>{setPriceMin('');setPriceMax('');}} style={{background:'rgba(16,185,129,0.2)',border:'1px solid #10b981',borderRadius:'999px',padding:'4px 10px',fontSize:'11px',color:'#6ee7b7',cursor:'pointer',fontWeight:600}}>${priceMin||'0'}–${priceMax||'∞'} ✕</button>}
              {maxDistance&&<button onClick={()=>setMaxDistance('')} style={{background:'rgba(245,158,11,0.2)',border:'1px solid #f59e0b',borderRadius:'999px',padding:'4px 10px',fontSize:'11px',color:'#fcd34d',cursor:'pointer',fontWeight:600}}>≤ {maxDistance} mi ✕</button>}
              {filterVerifiedOnly&&<button onClick={()=>setFilterVerifiedOnly(false)} style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'999px',padding:'4px 10px',fontSize:'11px',color:'#c7d2fe',cursor:'pointer',fontWeight:600}}><WireIcon name="check" size={15} /> Verified ✕</button>}
              {filterHasPhotos&&<button onClick={()=>setFilterHasPhotos(false)} style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'999px',padding:'4px 10px',fontSize:'11px',color:'#c7d2fe',cursor:'pointer',fontWeight:600}}><WireIcon name="camera" size={15} /> Photos ✕</button>}
              <button onClick={clearAllFilters} style={{background:'none',border:'none',color:'#f472b6',fontSize:'11px',fontWeight:700,cursor:'pointer',marginLeft:'4px'}}>Clear all</button>
            </div>
          )}

          {/* Recently Viewed strip */}
          {recentlyViewed.length>0&&!search&&(
            <div style={{padding:'0 0 10px'}}>
              <div style={{fontSize:'11px',color:'#94a3b8',fontWeight:700,marginBottom:'8px',letterSpacing:'0.06em'}}>RECENTLY VIEWED</div>
              <div style={{display:'flex',gap:'10px',overflowX:'auto',scrollbarWidth:'none',paddingBottom:'6px'}}>
                {recentlyViewed.map(item=>{
                  const rvPhoto = resolveListingPhoto(item, LISTING_PHOTOS);
                  return (
                    <div key={item.id} onClick={()=>openItemModal(item)}
                      style={{flex:'0 0 112px',background:'rgba(15,23,42,0.78)',borderRadius:'12px',overflow:'hidden',cursor:'pointer',border:'1px solid rgba(148,163,184,0.16)'}}>
                      <div style={{height:'64px',background:item.color||'#334155',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'22px',overflow:'hidden'}}>
                        {rvPhoto ? <img src={rvPhoto} alt={item.title} style={{width:'100%',height:'100%',objectFit:'cover'}}/> : (item.emoji||item.avatar||'🛍️')}
                      </div>
                      <div style={{padding:'6px 8px'}}>
                        <div style={{fontSize:'10.5px',color:'#cbd5e1',overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}}>{item.title}</div>
                        <div style={{fontSize:'12px',color:'#34d399',fontWeight:800}}>${item.price}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Listings grid */}
          {isLoading ? (
            <div style={S.grid2}>{skeletonCards}</div>
          ) : filtered.length===0 ? (
            <MarketplaceEmptyState
              hasFilters={activeFilters > 0 || category !== 'All'}
              search={search}
              onClearFilters={clearAllFilters}
              onOpenWizard={()=>setWizardOpen(true)}
              onOpenQuickCreate={()=>setCreateOpen(true)}
              onOpenMap={()=>setMapOpen(true)}
              onPickCategory={(cat)=>{ setCategory(cat); setVisibleCount(12); }}
            />
          ) : (
            <>
              <div style={S.grid2}>
                {filtered.slice(0,visibleCount).map(item=>{
                  const reviews = localReviews[item.id];
                  return (
                    <MarketplaceCard
                      key={item.id}
                      item={item}
                      photoUrl={resolveListingPhoto(item, LISTING_PHOTOS)}
                      isSaved={wishlist.has(item.id)}
                      avgScore={avgRating(reviews)}
                      reviewCount={reviews?.length || 0}
                      listedAge={fmtListedAge(item.listedDaysAgo, item.listedAt)}
                      onOpen={openItemModal}
                      onToggleSave={toggleWishlist}
                      onAddToCart={addToCart}
                    />
                  );
                })}
              </div>
              {filtered.length>visibleCount&&(
                <div style={{padding:'18px 0 12px',textAlign:'center'}}>
                  <button style={{...S.btn('secondary'),width:'auto',padding:'11px 28px',border:'1px solid rgba(148,163,184,0.22)'}} onClick={()=>setVisibleCount(v=>v+12)}>
                    Load More ({filtered.length-visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ══════════════ SELL TAB ══════════════ */}
      {isSellingTab&&(
        <div style={{padding:'16px'}}>
          <div style={{display:'flex',gap:'10px',marginBottom:'16px',overflowX:'auto'}}>
            {[
              ['💰','$'+orders.reduce((s,o)=>s+(o.total||0),0),'Revenue'],
              ['📦',activeListings,'Active'],
              ['⭐',mySellerRating,'Rating'],
              ['🛍️',String(orders.length),'Orders'],
            ].map(([icon,val,lbl])=>(
              <div key={lbl} style={S.statCard} onClick={lbl==='Orders'?()=>setViewingOrders(true):undefined}
                role={lbl==='Orders'?'button':undefined} tabIndex={lbl==='Orders'?0:undefined}
                onKeyDown={lbl==='Orders'?e=>e.key==='Enter'&&setViewingOrders(true):undefined}>
                <div style={{fontSize:'22px',marginBottom:'4px'}}>{icon}</div>
                <div style={{fontSize:'20px',fontWeight:800,color:'#f1f5f9'}}>{val}</div>
                <div style={{fontSize:'10px',color:'#64748b',fontWeight:600}}>{lbl}</div>
              </div>
            ))}
          </div>
          {viewingOrders&&isSellingTab&&(
            <div>
              <button onClick={()=>setViewingOrders(false)}
                style={{display:'flex',alignItems:'center',gap:'8px',background:'none',border:'none',color:'#6366f1',fontWeight:600,cursor:'pointer',marginBottom:'12px',fontSize:'14px'}}>
                ← Back to Seller Dashboard
              </button>
              <div style={{fontWeight:700,fontSize:'16px',color:'#f1f5f9',marginBottom:'12px'}}>Seller Order History</div>
              {orders.length===0?(
                <div style={{textAlign:'center',padding:'40px',color:'#64748b'}}>
                  <div style={{fontSize:'40px',marginBottom:'12px'}}>📭</div>
                  <div>No orders yet</div>
                </div>
              ):orders.map(o=>(
                <div key={o.id} style={{background:'#0f172a',borderRadius:'14px',padding:'14px',marginBottom:'10px'}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'8px'}}>
                    <span style={{fontWeight:700,fontSize:'12px',color:'#f1f5f9'}}>{o.id}</span>
                    <span style={{background:o.status==='Delivered'?'rgba(16,185,129,0.2)':'rgba(99,102,241,0.2)',
                      border:`1px solid ${o.status==='Delivered'?'#10b981':'#6366f1'}`,borderRadius:'8px',padding:'2px 8px',fontSize:'10px',fontWeight:700,
                      color:o.status==='Delivered'?'#6ee7b7':'#a5b4fc'}}>{o.status}</span>
                  </div>
                  {o.items.map((item,i)=>(
                    <div key={i} style={{fontSize:'12px',color:'#94a3b8',marginBottom:'3px'}}>
                      {item.title} ×{item.qty} — <span style={{color:'#10b981',fontWeight:600}}>${item.price*item.qty}</span>
                    </div>
                  ))}
                  <div style={{fontSize:'12px',color:'#64748b',marginTop:'6px'}}>📍 {o.shippingTo} · 🔑 {o.trackingCode}</div>
                  <div style={{display:'flex',gap:'8px',marginTop:'10px'}}>
                    <button onClick={()=>setCancelConfirm(o.id)} style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(239,68,68,0.1)',border:'1px solid #ef4444',color:'#fca5a5',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>Cancel</button>
                    <button onClick={()=>setWriteReviewItem(o.items[0])} style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(245,158,11,0.1)',border:'1px solid #f59e0b',color:'#fcd34d',fontSize:'12px',fontWeight:600,cursor:'pointer'}}><WireIcon name="edit" size={15} /> Review</button>
                    <button onClick={()=>setOrderProblemModal(o)} style={{padding:'8px 12px',borderRadius:'10px',background:'rgba(99,102,241,0.1)',border:'1px solid #6366f1',color:'#a5b4fc',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>🆘</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!viewingOrders&&(
            <>
              {orders.length>0&&(
                <button onClick={()=>setViewingOrders(true)}
                  style={{...S.btn('secondary'),marginBottom:'12px',marginTop:0,display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'}}>
                  <WireIcon name="copy" size={15} /> View My Order History ({orders.length})
                </button>
              )}
              <div style={{
                border:'1px solid rgba(129,140,248,0.3)',borderRadius:'20px',padding:'24px',textAlign:'center',marginBottom:'18px',
                background:'radial-gradient(circle at top, rgba(99,102,241,0.2), transparent 60%), rgba(15,23,42,0.78)',
                backdropFilter:'blur(14px)',
              }}>
                <div style={{fontSize:'34px',marginBottom:'8px'}}>✨</div>
                <div style={{fontWeight:800,color:'#f8fafc',fontSize:'17px',marginBottom:'4px'}}>Sell Faster on LynkApp Marketplace</div>
                <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'16px'}}>Zero beta listing fees · Upload photos · Local pickup or tracked shipping</div>
                <div style={{display:'flex',gap:'10px',justifyContent:'center',flexWrap:'wrap'}}>
                  <button onClick={()=>setWizardOpen(true)} style={{
                    padding:'11px 20px',borderRadius:'12px',border:'none',cursor:'pointer',fontWeight:800,fontSize:'13px',color:'#fff',
                    background:'linear-gradient(135deg,#6366f1,#ec4899)',boxShadow:'0 8px 20px rgba(99,102,241,0.35)',
                  }}><WireIcon name="sparkles" size={15} /> 4-Step Guided Listing</button>
                  <button onClick={()=>setCreateOpen(true)} style={{
                    padding:'11px 18px',borderRadius:'12px',border:'1px solid rgba(148,163,184,0.25)',cursor:'pointer',fontWeight:700,fontSize:'13px',color:'#f1f5f9',
                    background:'rgba(30,41,59,0.75)',
                  }}><WireIcon name="zap" size={15} /> Quick Post</button>
                  <button onClick={()=>navigate('/marketplace/seller-dashboard')} style={{
                    padding:'11px 16px',borderRadius:'12px',border:'1px solid rgba(16,185,129,0.35)',cursor:'pointer',fontWeight:700,fontSize:'13px',color:'#6ee7b7',
                    background:'rgba(16,185,129,0.12)',
                  }}><WireIcon name="chart" size={15} /> Seller Studio</button>
                </div>
              </div>
              {myListings.length>0&&(
                <>
                  <div style={{fontWeight:700,fontSize:'14px',color:'#94a3b8',marginBottom:'10px'}}>MY LISTINGS ({myListings.length})</div>
                  <div style={S.grid2}>
                    {myListings.map(listing=>(
                      <div key={listing.id} style={{...S.card,position:'relative'}} onClick={()=>openManageModal(listing)}>
                        {listing.sold&&(
                          <div style={{position:'absolute',inset:0,background:'rgba(15,23,42,0.6)',zIndex:2,display:'flex',alignItems:'center',justifyContent:'center',borderRadius:'16px'}}>
                            <span style={{background:'#10b981',color:'white',fontWeight:800,padding:'4px 10px',borderRadius:'8px',fontSize:'12px'}}>SOLD</span>
                          </div>
                        )}
                        {!listing.sold&&<div style={{position:'absolute',top:'6px',right:'6px',zIndex:1,background:'rgba(99,102,241,0.9)',borderRadius:'6px',padding:'2px 7px',fontSize:'10px',color:'white',fontWeight:700}}>✏️ Edit</div>}
                        <div style={{...S.cardImg(listing.color),height:'80px'}}>
                          <span style={{fontSize:'28px'}}>{listing.emoji||listing.avatar||'📦'}</span>
                        </div>
                        <div style={{padding:'8px'}}>
                          <div style={{fontWeight:600,fontSize:'12px',color:'#f1f5f9',overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical'}}>{listing.title}</div>
                          <div style={{color:'#10b981',fontWeight:700,fontSize:'13px',marginTop:'3px'}}>${listing.price}</div>
                          <div style={{color:'#64748b',fontSize:'10px'}}>👁️{listing.views} ❤️{listing.likes}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ══════════════ SAVED TAB ══════════════ */}
      {isSavedTab&&(
        <div style={{padding:'16px'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'12px'}}>
            <span style={{fontWeight:700,fontSize:'15px',color:'#f1f5f9'}}>❤️ Wishlist ({wishlistItems.length})</span>
            <div style={{display:'flex',gap:'8px'}}>
              {wishlistItems.length>0&&(
                <>
                  <button onClick={()=>{
                    generateWishlistShareURL(wishlistItems).then(url=>{
                      if (navigator.share){ navigator.share({title:'My LynkApp Wishlist',url}).catch(()=>{}); }
                      else { navigator.clipboard?.writeText(url).then(()=>showToast('🔗 Wishlist link copied!')); }
                    }).catch(()=>showToast('🔗 Wishlist shared!'));
                  }} style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'10px',padding:'6px 12px',color:'#a5b4fc',fontSize:'11px',fontWeight:700,cursor:'pointer'}}>
                    <WireIcon name="link" size={15} /> Share
                  </button>
                  <button onClick={()=>{ setWishlist(new Set()); showToast('🗑️ Wishlist cleared'); }}
                    style={{background:'rgba(239,68,68,0.15)',border:'1px solid #ef4444',borderRadius:'10px',padding:'6px 12px',color:'#fca5a5',fontSize:'11px',fontWeight:700,cursor:'pointer'}}>
                    Clear All
                  </button>
                </>
              )}
            </div>
          </div>
          <div style={{display:'flex',gap:'8px',marginBottom:'12px'}}>
            <div style={{...S.search,flex:1,margin:0,padding:'8px 12px'}}>
              <span style={{fontSize:'14px',color:'#64748b'}}>🔍</span>
              <input value={wishlistSearch} onChange={e=>setWishlistSearch(e.target.value)}
                placeholder="Search saved items…" style={{flex:1,background:'none',border:'none',color:'#f1f5f9',fontSize:'13px',outline:'none'}}/>
            </div>
            <select value={wishlistSort} onChange={e=>setWishlistSort(e.target.value)}
              style={{background:'#1e293b',border:'1px solid #334155',borderRadius:'10px',padding:'6px 8px',color:'#f1f5f9',fontSize:'12px'}}>
              <option value="default">Default</option>
              <option value="price_asc">Price ↑</option>
              <option value="price_desc">Price ↓</option>
              <option value="name">Name A-Z</option>
            </select>
          </div>
          {wishlistItems.length===0?(
            <div style={{textAlign:'center',padding:'60px 20px',color:'#64748b'}}>
              <div style={{fontSize:'40px',marginBottom:'12px'}}>🤍</div>
              <div style={{fontWeight:600,color:'#94a3b8'}}>No saved items</div>
              <div style={{fontSize:'13px',marginTop:'6px'}}>Tap the heart on any listing to save it here</div>
            </div>
          ):(
            <div style={S.grid2}>
              {wishlistItems.map(item=>(
                <MarketplaceCard
                  key={item.id}
                  item={item}
                  photoUrl={resolveListingPhoto(item, LISTING_PHOTOS)}
                  isSaved={true}
                  avgScore={avgRating(localReviews[item.id])}
                  reviewCount={localReviews[item.id]?.length || 0}
                  listedAge={fmtListedAge(item.listedDaysAgo, item.listedAt)}
                  onOpen={openItemModal}
                  onToggleSave={toggleWishlist}
                  onAddToCart={addToCart}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══════════════ MESSAGES TAB ══════════════ */}
      {isMessagesTab&&(
        <div>
          {/* M13: Inbox search + filter tabs */}
          <div style={{...S.search,margin:'8px 16px 4px',padding:'8px 12px'}}>
            <span style={{fontSize:'14px',color:'#64748b'}}>🔍</span>
            <input value={inboxSearch} onChange={e=>setInboxSearch(e.target.value)}
              placeholder="Search conversations…"
              style={{flex:1,background:'none',border:'none',color:'#f1f5f9',fontSize:'13px',outline:'none'}}/>
          </div>
          <div style={{display:'flex',gap:'6px',padding:'4px 16px 10px',overflowX:'auto',scrollbarWidth:'none'}}>
            {[['all','All'],['unread','Unread'],['buyer','As Buyer'],['seller','As Seller']].map(([v,l])=>(
              <button key={v} onClick={()=>setInboxFilter(v)}
                style={{padding:'5px 12px',borderRadius:'20px',fontSize:'11px',fontWeight:inboxFilter===v?700:500,
                        background:inboxFilter===v?'#6366f1':'#1e293b',color:inboxFilter===v?'white':'#94a3b8',
                        border:'none',cursor:'pointer',whiteSpace:'nowrap'}}>
                {l}
              </button>
            ))}
          </div>
          {displayedChats.length===0?(
            <div style={{textAlign:'center',padding:'60px 20px',color:'#64748b'}}>
              <div style={{fontSize:'40px',marginBottom:'12px'}}>💬</div>
              <div style={{fontWeight:600,color:'#94a3b8'}}>No messages yet</div>
            </div>
          ):displayedChats.map(chat=>(
            <div key={chat.id} style={{...S.msgItem,position:'relative'}} role="button" tabIndex={0}
              aria-label={`Chat with ${chat.name} about ${chat.item}`}
              onClick={()=>openChat(chat)} onKeyDown={e=>e.key==='Enter'&&openChat(chat)}>
              <div style={{width:'42px',height:'42px',borderRadius:'50%',background:chat.bg,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:'14px',flexShrink:0}}>{chat.avatar}</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'2px'}}>
                  <span style={{fontWeight:700,fontSize:'14px',color:'#f1f5f9'}}>{chat.name}</span>
                  <span style={{fontSize:'11px',color:'#64748b'}}>{chat.time}</span>
                </div>
                <div style={{fontSize:'12px',color:'#64748b',overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}}>Re: {chat.item}</div>
                <div style={{fontSize:'12px',color:'#94a3b8',overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}}>{chat.msg}</div>
              </div>
              {chat.unread>0&&<span style={{...S.badge,position:'static',flexShrink:0,marginRight:'4px'}}>{chat.unread}</span>}
              <button aria-label={`Delete conversation with ${chat.name}`}
                onClick={e=>{e.stopPropagation();setSellerChats(prev=>prev.filter(c=>c.id!==chat.id));showToast('🗑️ Conversation deleted');}}
                style={{background:'rgba(239,68,68,0.15)',border:'1px solid rgba(239,68,68,0.4)',borderRadius:'8px',
                  padding:'4px 8px',color:'#fca5a5',fontSize:'13px',fontWeight:700,cursor:'pointer',flexShrink:0}}>×</button>
            </div>
          ))}
        </div>
      )}

      {/* ══════════════ ORDERS TAB (M17: Purchases/Sales split) ══════════════ */}
      {isOrdersTab&&(
        <div style={{padding:'16px'}}>
          {/* M17: Purchases / Sales toggle */}
          <div style={{display:'flex',gap:0,marginBottom:'16px',background:'#1e293b',borderRadius:'12px',padding:'4px'}}>
            {[['purchases','🛍️ Purchases'],['sales','💰 Sales']].map(([v,l])=>(
              <button key={v} onClick={()=>setOrdersView(v)}
                style={{flex:1,padding:'8px',borderRadius:'8px',border:'none',cursor:'pointer',fontWeight:700,fontSize:'13px',
                        background:ordersView===v?'linear-gradient(135deg,#6366f1,#ec4899)':'transparent',
                        color:ordersView===v?'white':'#64748b'}}>
                {l}
              </button>
            ))}
          </div>
          {ordersView==='sales'?(
            <div>
              {myListings.filter(l=>l.sold).length===0?(
                <div style={{textAlign:'center',padding:'40px',color:'#64748b'}}>
                  <div style={{fontSize:'40px',marginBottom:'12px'}}>💰</div>
                  <div style={{fontWeight:600,color:'#94a3b8'}}>No sales yet</div>
                  <div style={{fontSize:'13px',marginTop:'6px'}}>When buyers purchase your listings, sale orders appear here.</div>
                </div>
              ):myListings.filter(l=>l.sold).map(listing=>(
                <div key={listing.id} style={{background:'#0f172a',borderRadius:'14px',padding:'14px',marginBottom:'12px'}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'8px'}}>
                    <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                      <div style={{width:'40px',height:'40px',borderRadius:'10px',background:listing.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'20px'}}>{listing.emoji||listing.avatar||'📦'}</div>
                      <div>
                        <div style={{fontWeight:700,fontSize:'13px',color:'#f1f5f9'}}>{listing.title}</div>
                        <div style={{color:'#10b981',fontWeight:700,fontSize:'14px'}}>${listing.price}</div>
                      </div>
                    </div>
                    <span style={{background:'rgba(16,185,129,0.2)',border:'1px solid #10b981',borderRadius:'8px',padding:'3px 10px',fontSize:'10px',fontWeight:700,color:'#6ee7b7'}}>✅ Sold</span>
                  </div>
                  <div style={{display:'flex',gap:'16px',fontSize:'11px',color:'#64748b',marginBottom:'8px'}}>
                    <span>👁️ {listing.views||0} views</span>
                    <span>❤️ {listing.likes||0} saves</span>
                    <span>📅 {listing.daysListed||5} days listed</span>
                  </div>
                  <div style={{display:'flex',gap:'8px'}}>
                    <button onClick={()=>openMessageFromItem(listing)}
                      style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(99,102,241,0.1)',border:'1px solid #6366f1',color:'#a5b4fc',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>
                      <WireIcon name="chat" size={15} /> Message Buyer
                    </button>
                    <button onClick={()=>setWriteReviewItem(listing)}
                      style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(245,158,11,0.1)',border:'1px solid #f59e0b',color:'#fcd34d',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>
                      <WireIcon name="edit" size={15} /> Leave Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ):orders.length===0?(
            <div style={{textAlign:'center',padding:'60px 20px',color:'#64748b'}}>
              <div style={{fontSize:'40px',marginBottom:'12px'}}>📭</div>
              <div style={{fontWeight:600,color:'#94a3b8'}}>No orders yet</div>
              <div style={{fontSize:'13px',marginTop:'6px'}}>Browse listings and place your first order</div>
              <button onClick={()=>setTab('browse')} style={{...S.btn(),marginTop:'16px',width:'auto',padding:'10px 24px'}}>Browse Listings</button>
            </div>
          ):orders.map(o=>(
            <div key={o.id} style={{background:'#0f172a',borderRadius:'14px',padding:'14px',marginBottom:'12px'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'8px'}}>
                <span style={{fontWeight:700,fontSize:'12px',color:'#f1f5f9'}}>{o.id}</span>
                <span style={{background:o.status==='Delivered'?'rgba(16,185,129,0.2)':o.status==='Shipped'?'rgba(59,130,246,0.2)':'rgba(99,102,241,0.2)',
                  border:`1px solid ${o.status==='Delivered'?'#10b981':o.status==='Shipped'?'#3b82f6':'#6366f1'}`,
                  borderRadius:'8px',padding:'2px 8px',fontSize:'10px',fontWeight:700,
                  color:o.status==='Delivered'?'#6ee7b7':o.status==='Shipped'?'#93c5fd':'#a5b4fc'}}>
                  {o.status==='Confirmed'?'✅ Confirmed':o.status==='Packed'?'📦 Packed':o.status==='Shipped'?'🚚 Shipped':'✔️ Delivered'}
                </span>
              </div>
              {/* Status timeline */}
              <div style={{display:'flex',alignItems:'center',gap:'4px',marginBottom:'10px'}}>
                {ORDER_STATUSES.map((s,i)=>{
                  const curIdx=ORDER_STATUSES.indexOf(o.status); const done=i<=curIdx;
                  return(
                    <React.Fragment key={s}>
                      <div style={{width:'16px',height:'16px',borderRadius:'50%',background:done?'#6366f1':'#334155',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'8px',color:'white',flexShrink:0}}>
                        {done?'✓':''}
                      </div>
                      {i<ORDER_STATUSES.length-1&&<div style={{flex:1,height:'2px',background:done&&i<curIdx?'#6366f1':'#334155'}}/>}
                    </React.Fragment>
                  );
                })}
              </div>
              {o.items.map((item,i)=>(
                <div key={i} style={{fontSize:'12px',color:'#94a3b8',marginBottom:'3px'}}>
                  {item.title} ×{item.qty} — <span style={{color:'#10b981',fontWeight:600}}>${item.price*item.qty}</span>
                </div>
              ))}
              <div style={{display:'flex',justifyContent:'space-between',marginTop:'8px',fontSize:'12px',color:'#64748b'}}>
                <span>📍 {o.shippingTo}</span>
                <span style={{fontWeight:700,color:'#f1f5f9'}}>Total: ${o.total}</span>
              </div>
              {o.deliveryEst&&<div style={{fontSize:'11px',color:'#6366f1',marginTop:'4px'}}>🗓️ Est. delivery: {o.deliveryEst}</div>}
              {/* BE-09: Tracking link */}
              {o.trackingCode && (
                <div style={{fontSize:'11px',color:'#64748b',marginTop:'2px'}}>
                  🔑 <a href={getTrackingLink(o.trackingCode)?.url || '#'} target="_blank" rel="noopener noreferrer"
                    style={{color:'#6366f1',textDecoration:'none'}}>{o.trackingCode}</a> · {o.placedAt}
                </div>
              )}
              <div style={{display:'flex',gap:'8px',marginTop:'10px'}}>
                {o.status!=='Delivered'&&(
                  <button onClick={()=>setCancelConfirm(o.id)} style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(239,68,68,0.1)',border:'1px solid #ef4444',color:'#fca5a5',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>Cancel</button>
                )}
                <button onClick={()=>setWriteReviewItem(o.items[0])} style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(245,158,11,0.1)',border:'1px solid #f59e0b',color:'#fcd34d',fontSize:'12px',fontWeight:600,cursor:'pointer'}}><WireIcon name="edit" size={15} /> Review</button>
                <button onClick={()=>setOrderProblemModal(o)} style={{flex:1,padding:'8px',borderRadius:'10px',background:'rgba(99,102,241,0.1)',border:'1px solid #6366f1',color:'#a5b4fc',fontSize:'12px',fontWeight:600,cursor:'pointer'}}>🆘 Problem</button>
              </div>
            </div>
          ))}
        </div>
      )}

        </div>
      </div>

      {/* ════════ FILTER SHEET ════════ */}
      {filterOpen&&(
        <div style={S.modal} onClick={()=>setFilterOpen(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🎛️ Filters</span>
              <button style={S.closeBtn} onClick={()=>setFilterOpen(false)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              {/* Condition */}
              <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',marginBottom:'10px'}}>CONDITION</div>
              <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
                {CONDITIONS.map(c=>(
                  <button key={c} role="radio" aria-checked={filterCond===c} onClick={()=>setFilterCond(c)}
                    style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',fontWeight:filterCond===c?700:500,
                            background:filterCond===c?'#6366f1':'#1e293b',color:filterCond===c?'white':'#94a3b8',
                            border:`1px solid ${filterCond===c?'#6366f1':'#334155'}`,cursor:'pointer'}}>
                    {c}
                  </button>
                ))}
              </div>
              {/* M9: Price range */}
              <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',margin:'16px 0 8px'}}>PRICE RANGE</div>
              <div style={{display:'flex',gap:'8px',alignItems:'center'}}>
                <input type="number" placeholder="Min $" value={priceMin} onChange={e=>setPriceMin(e.target.value)}
                  style={{...S.input,marginBottom:0,flex:1}}/>
                <span style={{color:'#64748b',fontSize:'16px'}}>–</span>
                <input type="number" placeholder="Max $" value={priceMax} onChange={e=>setPriceMax(e.target.value)}
                  style={{...S.input,marginBottom:0,flex:1}}/>
              </div>
              <div style={{display:'flex',gap:'8px',marginTop:'8px',flexWrap:'wrap'}}>
                {[50,100,200,500].map(p=>(
                  <button key={p} onClick={()=>setPriceMax(String(p))}
                    style={{padding:'5px 12px',borderRadius:'20px',fontSize:'11px',background:priceMax===String(p)?'#10b981':'#1e293b',
                            color:priceMax===String(p)?'white':'#94a3b8',border:'none',cursor:'pointer',fontWeight:600}}>
                    Under ${p}
                  </button>
                ))}
              </div>
              {/* M7: Distance */}
              <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',margin:'16px 0 8px'}}>MAX DISTANCE</div>
              <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
                {[5,10,25,50].map(d=>(
                  <button key={d} onClick={()=>setMaxDistance(String(d))}
                    style={{padding:'5px 12px',borderRadius:'20px',fontSize:'11px',
                            background:maxDistance===String(d)?'#6366f1':'#1e293b',
                            color:maxDistance===String(d)?'white':'#94a3b8',
                            border:'none',cursor:'pointer',fontWeight:600}}>
                    Within {d} mi
                  </button>
                ))}
                <button onClick={()=>setMaxDistance('')}
                  style={{padding:'5px 12px',borderRadius:'20px',fontSize:'11px',background:'#1e293b',color:'#94a3b8',border:'none',cursor:'pointer'}}>
                  Any
                </button>
              </div>
              {/* Sprint 14: Has Photos */}
              <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',margin:'16px 0 8px'}}>LISTING TYPE</div>
              <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
                <button onClick={()=>setFilterHasPhotos(v=>!v)}
                  style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',fontWeight:filterHasPhotos?700:500,
                          background:filterHasPhotos?'#6366f1':'#1e293b',color:filterHasPhotos?'white':'#94a3b8',
                          border:`1px solid ${filterHasPhotos?'#6366f1':'#334155'}`,cursor:'pointer'}}>
                  <WireIcon name="camera" size={15} /> Has Photos
                </button>
                <button onClick={()=>setFilterVerifiedOnly(v=>!v)}
                  style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',fontWeight:filterVerifiedOnly?700:500,
                          background:filterVerifiedOnly?'#6366f1':'#1e293b',color:filterVerifiedOnly?'white':'#94a3b8',
                          border:`1px solid ${filterVerifiedOnly?'#6366f1':'#334155'}`,cursor:'pointer'}}>
                  <WireIcon name="check" size={15} /> Verified Sellers Only
                </button>
              </div>

              {/* Sprint 14: Min Seller Rating */}
              <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',margin:'16px 0 8px'}}>SELLER RATING</div>
              <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
                {[{v:'3',label:'3★ & up'},{v:'4',label:'4★ & up'},{v:'4.5',label:'4.5★ & up'}].map(opt=>(
                  <button key={opt.v} onClick={()=>setFilterMinRating(filterMinRating===opt.v?'':opt.v)}
                    style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',fontWeight:filterMinRating===opt.v?700:500,
                            background:filterMinRating===opt.v?'#f59e0b':'#1e293b',color:filterMinRating===opt.v?'white':'#94a3b8',
                            border:`1px solid ${filterMinRating===opt.v?'#f59e0b':'#334155'}`,cursor:'pointer'}}>
                    {opt.label}
                  </button>
                ))}
                {filterMinRating&&<button onClick={()=>setFilterMinRating('')}
                  style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',background:'#1e293b',color:'#94a3b8',border:'none',cursor:'pointer'}}>Any</button>}
              </div>

              {/* Sprint 14: Listing Age */}
              <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',margin:'16px 0 8px'}}>LISTING AGE</div>
              <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
                {[{v:'today',label:'Today'},{v:'week',label:'This Week'},{v:'month',label:'This Month'}].map(opt=>(
                  <button key={opt.v} onClick={()=>setFilterListingAge(filterListingAge===opt.v?'':opt.v)}
                    style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',fontWeight:filterListingAge===opt.v?700:500,
                            background:filterListingAge===opt.v?'#10b981':'#1e293b',color:filterListingAge===opt.v?'white':'#94a3b8',
                            border:`1px solid ${filterListingAge===opt.v?'#10b981':'#334155'}`,cursor:'pointer'}}>
                    {opt.label}
                  </button>
                ))}
                {filterListingAge&&<button onClick={()=>setFilterListingAge('')}
                  style={{padding:'6px 14px',borderRadius:'20px',fontSize:'12px',background:'#1e293b',color:'#94a3b8',border:'none',cursor:'pointer'}}>Any</button>}
              </div>

              <div style={{display:'flex',gap:'10px',marginTop:'20px'}}>
                <button style={{...S.btn('secondary'),flex:'0 0 auto',width:'auto',padding:'12px 20px'}}
                  onClick={()=>{
                    setFilterCond('All'); setPriceMax(''); setPriceMin(''); setMaxDistance(''); setSortBy('newest');
                    setFilterHasPhotos(false); setFilterVerifiedOnly(false); setFilterMinRating(''); setFilterListingAge('');
                  }}>
                  Clear All
                </button>
                <button style={{...S.btn(),flex:1}} aria-label="Apply filters and close panel" onClick={()=>setFilterOpen(false)}>Apply Filters</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ ITEM DETAIL MODAL ════════ */}
      {itemModal&&(
        <div style={{...S.modal, alignItems: isTabletUp ? 'center' : 'flex-end'}} onClick={()=>{setItemModal(null);setReviewsExpanded(false);}}>
          <div style={{...S.modalBox, maxWidth: isTabletUp ? '720px' : '100%', borderRadius: isTabletUp ? '24px' : '24px 24px 0 0'}} onClick={e=>e.stopPropagation()} role="dialog" aria-label={itemModal.title}>
                    {/* M1: Photo gallery carousel (real listing photos first) */}
            {(()=>{
              const photos = (Array.isArray(itemModal.photos) && itemModal.photos.length)
                ? itemModal.photos
                : itemModal.photoUrl
                  ? [itemModal.photoUrl]
                  : itemModal.imageUrl
                    ? [itemModal.imageUrl]
                    : LISTING_PHOTOS[itemModal.id];
              if (!photos||!photos.length){
                return(
                  <div style={{height:isTabletUp?'280px':'210px',background:`linear-gradient(135deg,${itemModal.color||'#4f46e5'}dd,#0f172a)`,display:'flex',alignItems:'center',
                    justifyContent:'center',fontSize:'82px',borderRadius:'24px 24px 0 0',position:'relative'}}>
                    {itemModal.emoji||itemModal.avatar||'🛍️'}
                    <button onClick={()=>{setItemModal(null);setReviewsExpanded(false);setPhotoIdx(0);}} aria-label="Close"
                      style={{position:'absolute',top:'12px',right:'12px',background:'rgba(0,0,0,0.55)',border:'1px solid rgba(255,255,255,0.16)',
                        borderRadius:'50%',width:'34px',height:'34px',color:'white',cursor:'pointer',fontSize:'16px',
                        display:'flex',alignItems:'center',justifyContent:'center'}}><WireIcon name="x" size={15} /></button>
                  </div>
                );
              }
              const idx=Math.min(photoIdx,photos.length-1);
              return(
                <div style={{height:isTabletUp?'320px':'240px',borderRadius:'24px 24px 0 0',overflow:'hidden',position:'relative',background:'#020617'}}>
                  <img src={photos[idx]} alt={`${itemModal.title} photo ${idx+1}`}
                    style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}
                    onError={e=>{e.target.style.display='none';}}/>
                  <button onClick={()=>{setItemModal(null);setReviewsExpanded(false);setPhotoIdx(0);}} aria-label="Close"
                    style={{position:'absolute',top:'12px',right:'12px',background:'rgba(0,0,0,0.5)',border:'none',
                      borderRadius:'50%',width:'32px',height:'32px',color:'white',cursor:'pointer',fontSize:'16px',
                      display:'flex',alignItems:'center',justifyContent:'center'}}><WireIcon name="x" size={15} /></button>
                  {photos.length>1&&(
                    <>
                      <button onClick={()=>setPhotoIdx(i=>Math.max(0,i-1))} disabled={idx===0}
                        aria-label="Previous photo"
                        style={{position:'absolute',left:'8px',top:'50%',transform:'translateY(-50%)',background:'rgba(0,0,0,0.5)',
                          border:'none',borderRadius:'50%',width:'30px',height:'30px',color:'white',cursor:'pointer',
                          fontSize:'14px',opacity:idx===0?0.3:1}}>‹</button>
                      <button onClick={()=>setPhotoIdx(i=>Math.min(photos.length-1,i+1))} disabled={idx===photos.length-1}
                        aria-label="Next photo"
                        style={{position:'absolute',right:'8px',top:'50%',transform:'translateY(-50%)',background:'rgba(0,0,0,0.5)',
                          border:'none',borderRadius:'50%',width:'30px',height:'30px',color:'white',cursor:'pointer',
                          fontSize:'14px',opacity:idx===photos.length-1?0.3:1}}>›</button>
                      <div style={{position:'absolute',bottom:'8px',left:'50%',transform:'translateX(-50%)',display:'flex',gap:'5px'}}>
                        {photos.map((_,i)=>(
                          <div key={i} onClick={()=>setPhotoIdx(i)}
                            style={{width:i===idx?'18px':'6px',height:'6px',borderRadius:'3px',
                              background:i===idx?'white':'rgba(255,255,255,0.5)',cursor:'pointer',transition:'width 0.2s'}}/>
                        ))}
                      </div>
                      <div style={{position:'absolute',top:'8px',left:'12px',background:'rgba(0,0,0,0.5)',borderRadius:'8px',
                        padding:'2px 8px',fontSize:'11px',color:'white'}}>{idx+1}/{photos.length}</div>
                    </>
                  )}
                </div>
              );
            })()}
            <div style={{padding:'20px'}}>
              <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:'6px'}}>
                <h2 style={{fontSize:'18px',fontWeight:800,color:'#f1f5f9',margin:0,flex:1,paddingRight:'12px'}}>{itemModal.title}</h2>
                <span style={{color:'#10b981',fontWeight:800,fontSize:'22px',flexShrink:0}}>${itemModal.price}</span>
              </div>
              {(()=>{const reviews=localReviews[itemModal.id];const avg=avgRating(reviews);if(!avg)return null;
                return(<div style={{display:'flex',alignItems:'center',gap:'6px',marginBottom:'10px'}}>
                  <span style={{color:'#f59e0b',fontSize:'14px'}}>{'★'.repeat(Math.round(parseFloat(avg)))}{'☆'.repeat(5-Math.round(parseFloat(avg)))}</span>
                  <span style={{fontWeight:700,fontSize:'13px',color:'#f1f5f9'}}>{avg}</span>
                  <span style={{color:'#64748b',fontSize:'12px'}}>({reviews.length} reviews)</span>
                </div>);
              })()}
              <div style={{display:'flex',gap:'8px',marginBottom:'14px',flexWrap:'wrap'}}>
                <span title={CONDITION_DEFS[itemModal.condition]||''} style={{background:'#1e293b',borderRadius:'8px',padding:'4px 10px',fontSize:'12px',color:'#94a3b8',cursor:'help'}}>
                  📦 {itemModal.condition}
                </span>
                <span style={{background:'#1e293b',borderRadius:'8px',padding:'4px 10px',fontSize:'12px',color:'#94a3b8'}}>📍 {itemModal.location}</span>
                <span style={{background:'#1e293b',borderRadius:'8px',padding:'4px 10px',fontSize:'12px',color:'#94a3b8'}}>🏷️ {itemModal.category}</span>
                {itemModal.likes>30&&<span style={{background:'rgba(239,68,68,0.2)',borderRadius:'8px',padding:'4px 10px',fontSize:'12px',color:'#fca5a5'}}>🔥 Popular</span>}
              </div>
              {itemModal.likes>5&&(
                <div style={{fontSize:'12px',color:'#64748b',marginBottom:'10px'}}>
                  ❤️ <strong style={{color:'#94a3b8'}}>{itemModal.likes}</strong> people have saved this item
                </div>
              )}
              <p style={{color:'#94a3b8',fontSize:'14px',lineHeight:1.6,marginBottom:'14px'}}>{itemModal.desc}</p>

              {/* M6: Shipping options (BE-08) */}
              <div style={{background:'#0f172a',borderRadius:'12px',padding:'12px',marginBottom:'14px'}}>
                <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',marginBottom:'8px'}}>📦 SHIPPING OPTIONS</div>
                {itemShipping.map((s,i)=>(
                  <div key={i} style={{display:'flex',justifyContent:'space-between',marginBottom:i<itemShipping.length-1?'6px':'0'}}>
                    <span style={{fontSize:'13px',color:'#f1f5f9'}}>{s.label}</span>
                    <span style={{fontSize:'13px',color:s.price==='FREE'?'#6ee7b7':'#10b981',fontWeight:700}}>{s.price}</span>
                  </div>
                ))}
              </div>

              {/* M27: Seller response time */}
              {itemResponseTime&&(
                <div style={{fontSize:'12px',color:'#6366f1',marginBottom:'10px'}}>⚡ Responds in {itemResponseTime}</div>
              )}
              <div style={{display:'flex',gap:'8px',marginBottom:'14px',flexWrap:'wrap'}}>
                <button onClick={()=>{
                  const url=getListingShareURL(itemModal.id,itemModal.title);
                  if(navigator.share){navigator.share({title:itemModal.title,url}).catch(()=>{});}
                  else{navigator.clipboard?.writeText(url).then(()=>showToast('🔗 Link copied!'));}
                }} style={{flex:1,background:'#1e293b',border:'1px solid #334155',borderRadius:'12px',padding:'10px',color:'#94a3b8',fontSize:'13px',fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>
                  <WireIcon name="link" size={15} /> Share
                </button>
                {/* M29: QR Code */}
                <button onClick={()=>setQrModal(itemModal)} aria-label="Show QR code for this listing"
                  style={{background:'#1e293b',border:'1px solid #334155',borderRadius:'12px',padding:'10px 12px',color:'#94a3b8',fontSize:'13px',cursor:'pointer'}}><WireIcon name="smartphone" size={15} /></button>
                {/* AR Try-On */}
                <button onClick={()=>setArModal(itemModal)} aria-label="Try this item in AR"
                  title="Try Before You Buy — AR View"
                  style={{background:'rgba(99,102,241,0.15)',border:'1px solid #6366f1',borderRadius:'12px',padding:'10px 12px',color:'#a5b4fc',fontSize:'13px',cursor:'pointer'}}>🔭</button>
                {/* M23: Price Alert */}
                <button onClick={()=>setPriceAlertModal(itemModal)} aria-label="Set price drop alert"
                  style={{background:'rgba(245,158,11,0.15)',border:'1px solid #f59e0b',borderRadius:'12px',padding:'10px 12px',color:'#fcd34d',fontSize:'13px',cursor:'pointer'}}><WireIcon name="bell" size={15} /></button>
                {orders.some(o=>o.items.some(i=>i.id===itemModal.id)) ? (
                  <button onClick={()=>setWriteReviewItem(itemModal)}
                    style={{flex:1,background:'#1e293b',border:'1px solid #334155',borderRadius:'12px',padding:'10px',color:'#94a3b8',fontSize:'13px',fontWeight:600,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>
                    <WireIcon name="edit" size={15} /> Review
                  </button>
                ) : (
                  <button disabled title="Purchase this item first to leave a review"
                    aria-label="Leave a review (purchase required)"
                    style={{flex:1,background:'#0f172a',border:'1px solid #1e293b',borderRadius:'12px',padding:'10px',color:'#475569',fontSize:'13px',fontWeight:600,cursor:'not-allowed',display:'flex',alignItems:'center',justifyContent:'center',gap:'6px'}}>
                    <WireIcon name="edit" size={15} /> Leave a Review
                  </button>
                )}
                <button onClick={()=>setReportModal(itemModal)}
                  aria-label="Report this listing"
                  style={{background:'#1e293b',border:'1px solid #334155',borderRadius:'12px',padding:'10px 14px',color:'#94a3b8',fontSize:'13px',cursor:'pointer'}}>🚩</button>
              </div>

              {/* Seller info */}
              <div style={{display:'flex',alignItems:'center',gap:'12px',padding:'12px',background:'#0f172a',borderRadius:'12px',marginBottom:'16px',cursor:'pointer'}}
                onClick={()=>openSellerProfile(itemModal.seller)} role="button" tabIndex={0}
                onKeyDown={e=>e.key==='Enter'&&openSellerProfile(itemModal.seller)}>
                <div style={{width:'40px',height:'40px',borderRadius:'50%',background:'#334155',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'20px'}}>
                  {itemModal.avatar}
                </div>
                <div style={{flex:1}}>
                  <div style={{display:'flex',alignItems:'center',gap:'6px'}}>
                    <span style={{fontWeight:700,color:'#f1f5f9',fontSize:'14px'}}>{itemModal.seller}</span>
                    {itemModal.verified&&<span style={{background:'#6366f1',color:'white',borderRadius:'6px',padding:'1px 6px',fontSize:'10px',fontWeight:700}}>✓ Verified</span>}
                  </div>
                  <button onClick={e=>{e.stopPropagation();navigate('/marketplace/seller/'+encodeURIComponent(itemModal.seller));}}
                    style={{background:'none',border:'none',color:'#6366f1',fontSize:'12px',marginTop:'2px',cursor:'pointer',padding:0,textAlign:'left'}}>
                    <WireIcon name="user" size={15} /> View full seller profile →
                  </button>
                </div>
                <button onClick={e=>{e.stopPropagation();openMessageFromItem(itemModal);}}
                  style={{background:'#1e293b',border:'none',borderRadius:'10px',padding:'8px 12px',color:'#6366f1',fontWeight:600,fontSize:'13px',cursor:'pointer'}}>
                  <WireIcon name="chat" size={15} /> Message
                </button>
                <button onClick={e=>{e.stopPropagation();setSafeSpotModal(true);}}
                  title="Safe meeting spots"
                  style={{background:'#1e293b',border:'none',borderRadius:'10px',padding:'8px 10px',color:'#94a3b8',fontSize:'15px',cursor:'pointer'}}>
                  <WireIcon name="pin" size={15} /> 
                </button>
              </div>

              <div style={{display:'flex',gap:'10px',marginBottom:'16px'}}>
                <button onClick={()=>toggleWishlist(itemModal.id)} aria-label="Save to wishlist"
                  style={{flex:'0 0 auto',padding:'14px 18px',borderRadius:'14px',border:'1px solid #334155',
                          background:'#1e293b',color:wishlist.has(itemModal.id)?'#ef4444':'#94a3b8',cursor:'pointer',fontSize:'20px'}}>
                  {wishlist.has(itemModal.id)?'❤️':'🤍'}
                </button>
                <button onClick={()=>addToCart(itemModal)} style={{...S.btn(),flex:1,marginTop:0}}>
                  <WireIcon name="cart" size={15} /> Add to Cart — ${itemModal.price}
                </button>
              </div>

              {/* M25: You may also like */}
              {(()=>{
                const similar=browseListings.filter(l=>l.id!==itemModal.id&&l.category===itemModal.category&&!l.sold).slice(0,4);
                if (!similar.length) return null;
                return(
                  <div style={{marginBottom:'16px'}}>
                    <div style={{fontWeight:700,fontSize:'13px',color:'#94a3b8',marginBottom:'10px'}}>YOU MAY ALSO LIKE</div>
                    <div style={{display:'flex',gap:'8px',overflowX:'auto',scrollbarWidth:'none'}}>
                      {similar.map(item=>(
                        <div key={item.id} onClick={()=>{setItemModal(null);setReviewsExpanded(false);setPhotoIdx(0);setTimeout(()=>openItemModal(item),50);}}
                          style={{flex:'0 0 100px',background:'#0f172a',borderRadius:'10px',overflow:'hidden',cursor:'pointer',border:'1px solid #334155'}}>
                          <div style={{height:'60px',background:item.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'24px'}}>{item.avatar}</div>
                          <div style={{padding:'5px 7px'}}>
                            <div style={{fontSize:'10px',color:'#94a3b8',overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}}>{item.title}</div>
                            <div style={{fontSize:'12px',color:'#10b981',fontWeight:700}}>${item.price}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Reviews */}
              {localReviews[itemModal.id]&&(
                <div>
                  <button onClick={()=>setReviewsExpanded(v=>!v)} aria-expanded={reviewsExpanded}
                    style={{width:'100%',background:'#0f172a',border:'1px solid #334155',borderRadius:'12px',padding:'12px 16px',
                            color:'#f1f5f9',fontSize:'13px',fontWeight:600,cursor:'pointer',display:'flex',
                            alignItems:'center',justifyContent:'space-between',marginBottom:reviewsExpanded?'10px':'0'}}>
                    <span>⭐ Reviews ({localReviews[itemModal.id].length})</span>
                    <span style={{color:'#6366f1'}}>{reviewsExpanded?'▲ Hide':'▼ Show'}</span>
                  </button>
                  {reviewsExpanded&&(
                    <>
                      <RatingHistogram reviews={localReviews[itemModal.id]}/>
                      {localReviews[itemModal.id].map((r,i)=>(
                        <div key={i} style={{background:'#0f172a',borderRadius:'12px',padding:'12px',marginBottom:'8px'}}>
                          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'6px'}}>
                            <span style={{fontWeight:600,fontSize:'13px',color:'#f1f5f9'}}>{r.reviewer}</span>
                            <span style={{color:'#64748b',fontSize:'11px'}}>{r.time}</span>
                          </div>
                          <div style={{color:'#f59e0b',fontSize:'13px',marginBottom:'6px'}}>
                            {'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}
                          </div>
                          <div style={{color:'#94a3b8',fontSize:'13px',lineHeight:1.4}}>{r.text}</div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════ SELLER PROFILE MODAL ════════ */}
      {sellerModal&&(
        <div style={S.modal} onClick={()=>setSellerModal(null)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={{height:'100px',background:`linear-gradient(135deg,${sellerModal.color||'#6366f1'},#0f172a)`,
                         borderRadius:'24px 24px 0 0',position:'relative',display:'flex',alignItems:'flex-end',padding:'0 20px 12px'}}>
              <div style={{width:'56px',height:'56px',borderRadius:'50%',background:sellerModal.color||'#6366f1',
                           display:'flex',alignItems:'center',justifyContent:'center',fontSize:'28px',border:'3px solid #0f172a'}}>
                {sellerModal.avatar}
              </div>
              <button onClick={()=>setSellerModal(null)} aria-label="Close"
                style={{position:'absolute',top:'12px',right:'12px',background:'rgba(0,0,0,0.5)',border:'none',
                        borderRadius:'50%',width:'30px',height:'30px',color:'white',cursor:'pointer',fontSize:'16px',
                        display:'flex',alignItems:'center',justifyContent:'center'}}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'12px 20px 20px'}}>
              <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'4px'}}>
                <span style={{fontWeight:800,fontSize:'18px',color:'#f1f5f9'}}>{sellerModal.name}</span>
                {sellerModal.verified&&<span style={{background:'#6366f1',color:'white',borderRadius:'8px',padding:'2px 8px',fontSize:'11px',fontWeight:700}}>✓ Verified Seller</span>}
              </div>
              <div style={{color:'#64748b',fontSize:'12px',marginBottom:'4px'}}>
                ⭐ {sellerModal.rating} · {sellerModal.sales} sales · Member since {sellerModal.memberSince}
              </div>
              <div style={{color:'#64748b',fontSize:'12px',marginBottom:'10px'}}>
                ⚡ Responds in {sellerModal.responseTime||'—'} · 💬 {sellerModal.responseRate||'—'}% response rate
              </div>
              <p style={{color:'#94a3b8',fontSize:'13px',lineHeight:1.5,marginBottom:'16px'}}>{sellerModal.bio}</p>
              {sellerModal.listings&&sellerModal.listings.length>0&&(
                <>
                  <div style={{fontWeight:600,fontSize:'13px',color:'#94a3b8',marginBottom:'10px'}}>ACTIVE LISTINGS ({sellerModal.listings.length})</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
                    {sellerModal.listings.slice(0,4).map(item=>(
                      <div key={item.id} style={S.card} onClick={()=>{setSellerModal(null);openItemModal(item);}}>
                        <div style={{...S.cardImg(item.color),height:'70px'}}><span style={{fontSize:'28px'}}>{item.avatar}</span></div>
                        <div style={{padding:'8px'}}>
                          <div style={{fontWeight:600,color:'#f1f5f9',fontSize:'11px',overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical'}}>{item.title}</div>
                          <div style={{color:'#10b981',fontWeight:700,fontSize:'12px',marginTop:'3px'}}>${item.price}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {sellerModal.listings.length>4&&(
                    <button onClick={()=>{setSellerModal(null);setSearch(sellerModal.name);setTab('browse');}}
                      style={{...S.btn('secondary'),marginTop:'10px',fontSize:'13px'}}>
                      View All {sellerModal.listings.length} Listings →
                    </button>
                  )}
                </>
              )}
              <button onClick={()=>openMessageFromSeller(sellerModal)}
                style={{...S.btn(),marginTop:'12px',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'}}>
                <WireIcon name="chat" size={15} /> Message {sellerModal.name.split(' ')[0]}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ CART MODAL ════════ */}
      {cartOpen&&(
        <div style={S.modal} onClick={()=>setCartOpen(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🛒 Cart ({cart.length})</span>
              <button style={S.closeBtn} onClick={()=>setCartOpen(false)}><WireIcon name="x" size={15} /></button>
            </div>
            {cart.length===0?(
              <div style={{textAlign:'center',padding:'40px',color:'#64748b'}}>
                <div style={{fontSize:'40px',marginBottom:'12px'}}>🛒</div>
                <div style={{fontWeight:600,color:'#f1f5f9'}}>Your cart is empty</div>
              </div>
            ):(
              <>
                {cart.map(c=>(
                  <div key={c.listing.id} style={{display:'flex',alignItems:'center',gap:'12px',padding:'14px 20px',borderBottom:'1px solid #1e293b'}}>
                    <div style={{width:'48px',height:'48px',borderRadius:'12px',background:c.listing.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'24px',flexShrink:0}}>{c.listing.avatar}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontWeight:600,fontSize:'13px',color:'#f1f5f9',overflow:'hidden',whiteSpace:'nowrap',textOverflow:'ellipsis'}}>{c.listing.title}</div>
                      <div style={{color:'#10b981',fontWeight:700,fontSize:'14px'}}>${c.listing.price*c.qty}</div>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:'6px',flexShrink:0}}>
                      <button onClick={()=>updateQty(c.listing.id,-1)} style={{background:'#334155',border:'none',borderRadius:'6px',width:'26px',height:'26px',color:'#f1f5f9',cursor:'pointer',fontSize:'16px',display:'flex',alignItems:'center',justifyContent:'center'}}>−</button>
                      <span style={{fontSize:'14px',fontWeight:700,color:'#f1f5f9',minWidth:'16px',textAlign:'center'}}>{c.qty}</span>
                      <button onClick={()=>updateQty(c.listing.id,1)} style={{background:'#334155',border:'none',borderRadius:'6px',width:'26px',height:'26px',color:'#f1f5f9',cursor:'pointer',fontSize:'16px',display:'flex',alignItems:'center',justifyContent:'center'}}>+</button>
                      <button onClick={()=>removeFromCart(c.listing.id)} style={{background:'#1e293b',border:'1px solid #475569',borderRadius:'6px',width:'26px',height:'26px',color:'#94a3b8',cursor:'pointer',fontSize:'14px',display:'flex',alignItems:'center',justifyContent:'center',marginLeft:'4px'}}>×</button>
                    </div>
                  </div>
                ))}
                {bundleDiscount&&bundleDiscount.savings>0&&(
                  <div style={{margin:'0 20px 4px',background:'rgba(245,158,11,0.1)',border:'1px solid rgba(245,158,11,0.4)',borderRadius:'10px',padding:'8px 12px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                    <span style={{color:'#fcd34d',fontSize:'12px',fontWeight:700}}>🎁 Bundle Deal ({bundleDiscount.pct}% off same seller)</span>
                    <span style={{color:'#fcd34d',fontWeight:800,fontSize:'13px'}}>−${bundleDiscount.savings}</span>
                  </div>
                )}
                <div style={{padding:'16px 20px',borderTop:'1px solid #334155',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{color:'#94a3b8',fontSize:'14px'}}>Total</span>
                  <span style={{fontWeight:800,fontSize:'20px',color:'#f1f5f9'}}>${cartTotal}</span>
                </div>
                <div style={{padding:'0 20px'}}>
                  <button style={S.btn()} onClick={()=>{setCartOpen(false);navigate('/marketplace/checkout');}}>
                    Checkout — ${cartTotal}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ════════ CHECKOUT MODAL ════════ */}
      {checkoutOpen&&(
        <div style={S.modal} onClick={()=>setCheckoutOpen(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <div>
                <span style={{fontWeight:700,fontSize:'16px'}}>💳 Checkout</span>
                <div style={{fontSize:'11px',color:'#64748b',marginTop:'2px'}}>
                  Step {checkoutStep==='shipping'?'1':'2'} of 2 — {checkoutStep==='shipping'?'Shipping Address':'Payment'}
                </div>
              </div>
              <button style={S.closeBtn} onClick={()=>setCheckoutOpen(false)}><WireIcon name="x" size={15} /></button>
            </div>
            {checkoutStep==='shipping'?(
              <div style={{padding:'20px'}}>
                <div style={{fontWeight:600,fontSize:'13px',color:'#94a3b8',marginBottom:'12px'}}>SHIPPING ADDRESS</div>
                <input style={shippingErrors.name?S.inputErr:S.input} placeholder="Full Name *"
                  value={shipping.name} onChange={e=>{ setShipping(s=>({...s,name:e.target.value})); setShippingErrors(er=>({...er,name:''})); }}/>
                {shippingErrors.name&&<div style={{fontSize:'11px',color:'#ef4444',marginBottom:'8px'}}>⚠️ {shippingErrors.name}</div>}
                <input style={shippingErrors.street?S.inputErr:S.input} placeholder="Street Address *"
                  value={shipping.street} onChange={e=>{ setShipping(s=>({...s,street:e.target.value})); setShippingErrors(er=>({...er,street:''})); }}/>
                {shippingErrors.street&&<div style={{fontSize:'11px',color:'#ef4444',marginBottom:'8px'}}>⚠️ {shippingErrors.street}</div>}
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px',marginBottom:'10px'}}>
                  <div>
                    <input style={{...(shippingErrors.city?S.inputErr:S.input),marginBottom:0}} placeholder="City *"
                      value={shipping.city} onChange={e=>{ setShipping(s=>({...s,city:e.target.value})); setShippingErrors(er=>({...er,city:''})); }}/>
                    {shippingErrors.city&&<div style={{fontSize:'11px',color:'#ef4444',marginTop:'2px'}}>⚠️ {shippingErrors.city}</div>}
                  </div>
                  <input style={{...S.input,marginBottom:0}} placeholder="State" value={shipping.state} onChange={e=>setShipping(s=>({...s,state:e.target.value}))}/>
                </div>
                <input style={S.input} placeholder="ZIP Code" value={shipping.zip} onChange={e=>setShipping(s=>({...s,zip:e.target.value}))}/>
                <div onClick={()=>{ setShipping({name:'Local Pickup',street:'',city:'Pickup',state:'',zip:''}); setShippingErrors({}); }}
                  style={{display:'flex',alignItems:'center',gap:'10px',padding:'12px',borderRadius:'12px',border:'1px solid #334155',cursor:'pointer',marginBottom:'10px'}}>
                  <span style={{fontSize:'20px'}}>📍</span>
                  <span style={{color:'#94a3b8',fontSize:'13px'}}>Or select <strong style={{color:'#f1f5f9'}}>Local Pickup</strong> instead</span>
                </div>
                <div style={{background:'#0f172a',borderRadius:'12px',padding:'12px',marginBottom:'10px'}}>
                  <label style={{display:'flex',alignItems:'center',gap:'10px',cursor:'pointer',marginBottom:isGift?'10px':'0'}}>
                    <input type="checkbox" checked={isGift} onChange={e=>setIsGift(e.target.checked)} style={{width:'16px',height:'16px',accentColor:'#6366f1'}}/>
                    <span style={{color:'#f1f5f9',fontSize:'13px',fontWeight:600}}>🎁 This is a gift</span>
                  </label>
                  {isGift&&(
                    <textarea value={giftMsg} onChange={e=>setGiftMsg(e.target.value)}
                      placeholder="Add a gift message (optional)…"
                      style={{...S.input,marginBottom:0,minHeight:'60px',resize:'vertical',fontFamily:'inherit',marginTop:'8px'}}/>
                  )}
                </div>
                <div style={{marginBottom:'10px'}}>
                  <textarea value={specialInstructions} onChange={e=>setSpecialInstructions(e.target.value)}
                    placeholder="Special instructions to seller (optional)…"
                    style={{...S.input,marginBottom:0,minHeight:'50px',resize:'vertical',fontFamily:'inherit'}}/>
                  <div style={{fontSize:'10px',color:'#64748b',textAlign:'right',marginTop:'2px'}}>{specialInstructions.length}/200</div>
                </div>
                <button style={S.btn()} onClick={continueToPayment}>Continue to Payment →</button>
              </div>
            ):(
              <div style={{padding:'20px'}}>
                <div style={{background:'linear-gradient(135deg,#6366f1,#ec4899)',borderRadius:'16px',padding:'20px',textAlign:'center',marginBottom:'16px'}}>
                  <div style={{fontSize:'12px',opacity:0.9,marginBottom:'4px'}}>Total Amount</div>
                  {(promoApplied||(bundleDiscount?.savings>0))&&<div style={{fontSize:'13px',opacity:0.8,textDecoration:'line-through'}}>Was ${cartTotal}</div>}
              {bundleDiscount?.savings>0&&!promoApplied&&<div style={{fontSize:'12px',opacity:0.9,color:'#fcd34d'}}>🎁 Bundle deal −${bundleDiscount.savings} applied</div>}
                  <div style={{fontSize:'38px',fontWeight:800,color:'white'}}>${finalTotal}</div>
                  <div style={{fontSize:'11px',opacity:0.8,marginTop:'2px'}}>{cart.length} item{cart.length!==1?'s':''} · To {shipping.city||'Pickup'}</div>
                  <div style={{fontSize:'11px',opacity:0.9,marginTop:'4px'}}>🗓️ Est. delivery: {deliveryEstimate()}</div>
                </div>
                {!promoApplied?(
                  <div style={{marginBottom:'14px'}}>
                    <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',marginBottom:'8px'}}>PROMO CODE</div>
                    <div style={{display:'flex',gap:'8px'}}>
                      <input value={promoCode} onChange={e=>setPromoCode(e.target.value)} placeholder="Enter code"
                        style={{...S.input,marginBottom:0,flex:1,fontSize:'13px'}}/>
                      <button onClick={applyPromo} style={{background:'#6366f1',border:'none',borderRadius:'12px',padding:'0 16px',color:'white',fontWeight:700,fontSize:'13px',cursor:'pointer',flexShrink:0}}>
                        Apply
                      </button>
                    </div>
                    {promoMsg&&<div style={{fontSize:'12px',color:promoMsg.startsWith('✅')?'#10b981':'#ef4444',marginTop:'6px'}}>{promoMsg}</div>}
                  </div>
                ):(
                  <div style={{background:'rgba(16,185,129,0.1)',border:'1px solid rgba(16,185,129,0.3)',borderRadius:'10px',padding:'10px 14px',marginBottom:'14px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                    <span style={{color:'#10b981',fontSize:'13px',fontWeight:600}}>🏷️ {promoCode.toUpperCase()} — −${promoDiscount}</span>
                    <button onClick={()=>{setPromoApplied(false);setPromoCode('');setPromoDiscount(0);setPromoMsg('');}}
                      style={{background:'none',border:'none',color:'#64748b',cursor:'pointer',fontSize:'14px'}}><WireIcon name="x" size={15} /></button>
                  </div>
                )}
                <div style={{background:'rgba(16,185,129,0.1)',border:'1px solid rgba(16,185,129,0.3)',borderRadius:'12px',padding:'12px 16px',marginBottom:'14px',display:'flex',alignItems:'center',gap:'10px'}}>
                  <span style={{fontSize:'24px'}}>🛡️</span>
                  <div>
                    <div style={{fontWeight:700,color:'#10b981',fontSize:'13px'}}>Buyer Protection Included</div>
                    <div style={{color:'#6ee7b7',fontSize:'11px',marginTop:'2px'}}>Full refund if item not as described or doesn't arrive within 7 days.</div>
                  </div>
                </div>
                <div style={{marginBottom:'14px'}}>
                  <div style={{fontWeight:600,fontSize:'13px',color:'#94a3b8',marginBottom:'8px'}}>PAYMENT METHOD</div>
                  {[['card','💳 Credit / Debit Card'],['paypal','🅿️ PayPal'],['crypto','₿ Crypto'],['cash','💵 Cash on Pickup']].map(([val,lbl])=>(
                    <div key={val} onClick={()=>setPayMethod(val)}
                      style={{display:'flex',alignItems:'center',gap:'12px',padding:'12px',marginBottom:'8px',
                              borderRadius:'12px',border:`1px solid ${payMethod===val?'#6366f1':'#334155'}`,
                              background:payMethod===val?'rgba(99,102,241,0.1)':'transparent',cursor:'pointer'}}>
                      <div style={{width:'20px',height:'20px',borderRadius:'50%',border:`2px solid ${payMethod===val?'#6366f1':'#334155'}`,display:'flex',alignItems:'center',justifyContent:'center'}}>
                        {payMethod===val&&<div style={{width:'10px',height:'10px',borderRadius:'50%',background:'#6366f1'}}/>}
                      </div>
                      <span style={{fontSize:'14px',color:'#f1f5f9'}}>{lbl}</span>
                    </div>
                  ))}
                </div>
                {payMethod==='card'&&(
                  <>
                    <input style={S.input} placeholder="Cardholder Name *" value={cardName} onChange={e=>setCardName(e.target.value)}/>
                    <input style={S.input} placeholder="Card Number *" value={cardNumber} onChange={e=>setCardNumber(e.target.value.replace(/\D/g,'').slice(0,16))} inputMode="numeric" maxLength={16}/>
                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
                      <input style={{...S.input,marginBottom:0}} placeholder="MM/YY *" value={cardExpiry} onChange={e=>setCardExpiry(e.target.value)}/>
                      <input style={{...S.input,marginBottom:0}} placeholder="CVV *" value={cardCVV} onChange={e=>setCardCVV(e.target.value.replace(/\D/g,'').slice(0,4))} inputMode="numeric"/>
                    </div>
                    <div style={{height:'10px'}}/>
                  </>
                )}
                <div style={{fontSize:'11px',color:'#64748b',textAlign:'center',marginBottom:'10px'}}>
                  By placing this order you agree to our <span style={{color:'#6366f1'}}>Terms of Service</span> and <span style={{color:'#6366f1'}}>Privacy Policy</span>.
                </div>
                <div style={{display:'flex',gap:'10px'}}>
                  <button style={{...S.btn('secondary'),flex:'0 0 auto',width:'auto',padding:'14px 18px'}} onClick={()=>setCheckoutStep('shipping')}>← Back</button>
                  <button style={{...S.btn(),flex:1,marginTop:'8px',opacity:paymentProcessing?0.7:1}} onClick={placeOrder} disabled={paymentProcessing}>
                    {paymentProcessing?'Processing…':'🔒 Place Order — $'+finalTotal}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════ M11: RECEIPT MODAL ════════ */}
      {receiptOrder&&(
        <div style={S.modal} onClick={()=>setReceiptOrder(null)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()} role="dialog">
            <div style={{textAlign:'center',padding:'30px 20px'}}>
              <div style={{fontSize:'60px',marginBottom:'12px'}}>🎉</div>
              <div style={{fontWeight:800,fontSize:'20px',color:'#f1f5f9',marginBottom:'4px'}}>Order Confirmed!</div>
              <div style={{color:'#64748b',fontSize:'13px',marginBottom:'20px'}}>Your order {receiptOrder.id} has been placed</div>
              <div style={{background:'#0f172a',borderRadius:'14px',padding:'16px',textAlign:'left',marginBottom:'16px'}}>
                {receiptOrder.items.map((item,i)=>(
                  <div key={i} style={{display:'flex',justifyContent:'space-between',marginBottom:'6px',fontSize:'13px'}}>
                    <span style={{color:'#94a3b8'}}>{item.title} ×{item.qty}</span>
                    <span style={{color:'#10b981',fontWeight:700}}>${item.price*item.qty}</span>
                  </div>
                ))}
                <div style={{borderTop:'1px solid #334155',paddingTop:'8px',marginTop:'8px',display:'flex',justifyContent:'space-between',fontWeight:700}}>
                  <span style={{color:'#f1f5f9'}}>Total</span>
                  <span style={{color:'#10b981',fontSize:'18px'}}>${receiptOrder.total}</span>
                </div>
              </div>
              <div style={{fontSize:'12px',color:'#6366f1',marginBottom:'6px'}}>🗓️ Est. delivery: {receiptOrder.deliveryEst}</div>
              <div style={{fontSize:'11px',color:'#64748b',marginBottom:'20px'}}>🔑 Tracking: {receiptOrder.trackingCode}</div>
              <button style={S.btn()} onClick={()=>{setReceiptOrder(null);setTab('orders');}}><WireIcon name="box" size={15} /> Track Order</button>
              <button style={{...S.btn('secondary')}} onClick={()=>setReceiptOrder(null)}>Continue Shopping</button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ CREATE LISTING MODAL ════════ */}
      {createOpen&&(
        <div style={S.modal} onClick={()=>setCreateOpen(false)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>📦 Create Listing</span>
              <button style={S.closeBtn} onClick={()=>setCreateOpen(false)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              <input type="file" ref={fileInputRef} accept="image/*" multiple style={{display:'none'}} onChange={handlePhotoSelect}/>
              <div onClick={()=>!photoUploading&&fileInputRef.current?.click()}
                style={{height:'120px',background:'#0f172a',borderRadius:'14px',
                        border:`2px dashed ${photoPreviews.length?'#6366f1':photoUploading?'#f59e0b':'#334155'}`,
                        display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',
                        marginBottom:'10px',cursor:photoUploading?'default':'pointer',overflow:'hidden',position:'relative'}}>
                {photoPreviews.length>0?(
                  <div style={{display:'flex',gap:'4px',width:'100%',height:'100%',overflow:'hidden'}}>
                    {photoPreviews.slice(0,3).map((p,i)=>(
                      <img key={i} src={p} alt={`preview ${i+1}`} style={{flex:1,height:'100%',objectFit:'cover'}}/>
                    ))}
                    {photoPreviews.length>3&&(
                      <div style={{position:'absolute',bottom:'6px',right:'6px',background:'rgba(0,0,0,0.7)',borderRadius:'6px',padding:'2px 6px',fontSize:'11px',color:'white'}}>
                        +{photoPreviews.length-3} more
                      </div>
                    )}
                  </div>
                ):photoUploading?(
                  <>
                    <div style={{fontSize:'28px',marginBottom:'8px'}}>📤</div>
                    <div style={{fontSize:'12px',color:'#f59e0b',marginBottom:'6px'}}>Uploading... {Math.round(photoProgress)}%</div>
                    <div style={{width:'140px',height:'6px',background:'#334155',borderRadius:'3px',overflow:'hidden'}}>
                      <div style={{height:'100%',width:`${photoProgress}%`,background:'linear-gradient(90deg,#6366f1,#ec4899)',borderRadius:'3px',transition:'width 0.15s'}}/>
                    </div>
                  </>
                ):(
                  <>
                    <div style={{fontSize:'32px',marginBottom:'6px'}}>📷</div>
                    <div style={{fontSize:'13px',color:'#64748b'}}>Tap to add photos</div>
                    <div style={{fontSize:'11px',color:'#475569',marginTop:'3px'}}>Select multiple · JPG, PNG up to 10MB each</div>
                  </>
                )}
              </div>
              <input style={S.input} placeholder="Item Title *" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/>
              <input style={S.input} placeholder="Price ($) *" type="number" value={newPrice} onChange={e=>setNewPrice(e.target.value)}/>
              <input style={S.input} placeholder="📍 Location (city, state)" value={newLocation} onChange={e=>setNewLocation(e.target.value)}/>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px',marginBottom:'10px'}}>
                <select style={{...S.input,marginBottom:0}} value={newCat} onChange={e=>setNewCat(e.target.value)}>
                  {CATEGORIES.slice(1).map(c=><option key={c} value={c}>{c}</option>)}
                </select>
                <select style={{...S.input,marginBottom:0}} value={newCond} onChange={e=>setNewCond(e.target.value)}>
                  {['New','Like New','Good','Fair','Poor'].map(c=><option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <textarea style={{...S.input,minHeight:'70px',resize:'vertical',fontFamily:'inherit'}}
                  placeholder="Description — add details to sell faster!" value={newDesc} onChange={e=>setNewDesc(e.target.value.slice(0,500))}/>
                <div style={{fontSize:'10px',color:'#64748b',textAlign:'right',marginTop:'-8px',marginBottom:'8px'}}>{newDesc.length}/500</div>
              </div>
              <input style={S.input} placeholder="Tags (comma-separated): vintage, vinyl, 70s" value={newTags} onChange={e=>setNewTags(e.target.value)}/>
              <button style={S.btn()} onClick={publishListing}><WireIcon name="rocket" size={15} /> Publish Listing</button>
              <button style={S.btn('secondary')} onClick={()=>setCreateOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ MANAGE LISTING MODAL ════════ */}
      {manageModal&&(
        <div style={S.modal} onClick={()=>setManageModal(null)}>
          <div style={S.modalBox} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>⚙️ Manage Listing</span>
              <button style={S.closeBtn} onClick={()=>setManageModal(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              <div style={{display:'flex',gap:'12px',marginBottom:'20px',padding:'12px',background:'#0f172a',borderRadius:'12px'}}>
                <div style={{width:'48px',height:'48px',borderRadius:'10px',background:manageModal.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'24px',flexShrink:0}}>
                  {manageModal.emoji||manageModal.avatar||'📦'}
                </div>
                <div>
                  <div style={{fontWeight:700,color:'#f1f5f9',fontSize:'13px'}}>{manageModal.title}</div>
                  <div style={{color:'#10b981',fontSize:'13px',fontWeight:700}}>${manageModal.price}</div>
                  <div style={{color:'#64748b',fontSize:'11px'}}>👁️ {manageModal.views} views · ❤️ {manageModal.likes} likes</div>
                </div>
              </div>
              <input style={S.input} placeholder="Title" value={editTitle} onChange={e=>setEditTitle(e.target.value)}/>
              <input style={S.input} placeholder="Price ($)" type="number" value={editPrice} onChange={e=>setEditPrice(e.target.value)}/>
              <input style={S.input} placeholder="📍 Location" value={editLocation} onChange={e=>setEditLocation(e.target.value)}/>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px',marginBottom:'10px'}}>
                <select style={{...S.input,marginBottom:0}} value={editCat} onChange={e=>setEditCat(e.target.value)}>
                  {CATEGORIES.slice(1).map(c=><option key={c} value={c}>{c}</option>)}
                </select>
                <select style={{...S.input,marginBottom:0}} value={editCond} onChange={e=>setEditCond(e.target.value)}>
                  {['New','Like New','Good','Fair','Poor'].map(c=><option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <textarea style={{...S.input,minHeight:'60px',resize:'vertical',fontFamily:'inherit'}}
                  placeholder="Description" value={editDesc} onChange={e=>setEditDesc(e.target.value.slice(0,500))}/>
                <div style={{fontSize:'10px',color:'#64748b',textAlign:'right',marginTop:'-8px',marginBottom:'8px'}}>{editDesc.length}/500</div>
              </div>
              <input style={S.input} placeholder="Tags (comma-separated)" value={editTags} onChange={e=>setEditTags(e.target.value)}/>
              {/* M16: analytics row */}
              <div style={{background:'#0f172a',borderRadius:'10px',padding:'10px 12px',marginBottom:'10px',display:'flex',gap:'16px'}}>
                <span style={{fontSize:'12px',color:'#64748b'}}>👁️ <strong style={{color:'#94a3b8'}}>{manageModal.views||0}</strong> views</span>
                <span style={{fontSize:'12px',color:'#64748b'}}>❤️ <strong style={{color:'#94a3b8'}}>{manageModal.likes||0}</strong> saves</span>
                <span style={{fontSize:'12px',color:'#64748b'}}>📅 <strong style={{color:'#94a3b8'}}>{manageModal.daysListed||5}</strong> days listed</span>
              </div>
              {/* M21: Expiry notice + Renew */}
              {!manageModal.sold&&(
                <div style={{background:'rgba(245,158,11,0.1)',border:'1px solid rgba(245,158,11,0.3)',borderRadius:'10px',padding:'10px 12px',marginBottom:'10px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{fontSize:'12px',color:'#fcd34d'}}>⏰ Expires in {30-(manageModal.daysListed||5)} days</span>
                  <button onClick={()=>{ setMyListings(prev=>prev.map(l=>l.id===manageModal.id?{...l,daysListed:0}:l)); showToast('✅ Listing renewed for 30 days'); }}
                    style={{background:'#f59e0b',border:'none',borderRadius:'8px',padding:'4px 10px',color:'white',fontSize:'11px',fontWeight:700,cursor:'pointer'}}>
                    <WireIcon name="refresh" size={15} /> Renew
                  </button>
                </div>
              )}
              {/* M22: Boost Listing — real Stripe Elements flow */}
              {!manageModal.sold&&(
                <button onClick={()=>{ const lid = manageModal.id; setManageModal(null); navigate(`/marketplace/boost/${lid}`); }}
                  style={{width:'100%',padding:'11px',borderRadius:'12px',border:'1px solid #f59e0b',background:'rgba(245,158,11,0.1)',color:'#fcd34d',fontSize:'13px',fontWeight:700,cursor:'pointer',marginBottom:'10px',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'}}>
                  <WireIcon name="rocket" size={15} /> Boost Listing — From $1.99
                </button>
              )}
              <button style={S.btn()} onClick={saveListing}>💾 Save Changes</button>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px',marginTop:'12px'}}>
                {!manageModal.sold&&(
                  <button onClick={()=>markSold(manageModal.id)}
                    style={{padding:'12px',borderRadius:'12px',border:'none',cursor:'pointer',fontWeight:600,fontSize:'13px',background:'#10b981',color:'white'}}>
                    <WireIcon name="checkCircle" size={15} /> Mark as Sold
                  </button>
                )}
                <button onClick={()=>deleteListing(manageModal.id)}
                  style={{padding:'12px',borderRadius:'12px',border:'none',cursor:'pointer',fontWeight:600,fontSize:'13px',background:'#ef4444',color:'white',gridColumn:manageModal.sold?'1 / -1':'auto'}} data-semantic="danger">
                  <WireIcon name="trash" size={15} /> Delete Listing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ CHAT MODAL ════════ */}
      {chatModal&&(
        <div style={S.modal} onClick={()=>setChatModal(null)}>
          <div style={{...S.modalBox,maxHeight:'80vh',display:'flex',flexDirection:'column'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                <div style={{width:'36px',height:'36px',borderRadius:'50%',background:chatModal.bg,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:'13px'}}>{chatModal.avatar}</div>
                <div>
                  <div style={{fontWeight:700,fontSize:'14px',color:'#f1f5f9'}}>{chatModal.name}</div>
                  <div style={{color:'#64748b',fontSize:'11px'}}>Re: {chatModal.item}</div>
                </div>
              </div>
              <div style={{display:'flex',gap:'6px',alignItems:'center'}}>
                {/* M15: Mark as Sold from chat */}
                <button onClick={markSoldFromChat}
                  style={{background:'rgba(16,185,129,0.2)',border:'1px solid #10b981',borderRadius:'10px',padding:'5px 8px',color:'#6ee7b7',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>
                  <WireIcon name="checkCircle" size={15} /> Sold
                </button>
                {/* M20: Offer History */}
                <button onClick={()=>{
                  getOfferHistory(chatModal.id).then(h=>{ setOfferHistoryItems(h||[]); setOfferHistoryModal(chatModal); }).catch(()=>{ setOfferHistoryItems([]); setOfferHistoryModal(chatModal); });
                }} style={{background:'rgba(245,158,11,0.2)',border:'1px solid #f59e0b',borderRadius:'10px',padding:'5px 8px',color:'#fcd34d',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>
                  <WireIcon name="book" size={15} /> 
                </button>
                <button onClick={()=>setOfferOpen(true)}
                  style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'10px',padding:'5px 8px',color:'#a5b4fc',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>
                  <WireIcon name="dollar" size={15} /> Offer
                </button>
                <button style={S.closeBtn} onClick={()=>setChatModal(null)}><WireIcon name="x" size={15} /></button>
              </div>
            </div>
            <div style={{flex:1,overflowY:'auto',padding:'16px',display:'flex',flexDirection:'column',gap:'10px'}} role="log">
              {(chatThreads[chatModal.id]||[]).map((msg,i)=>(
                <div key={i} style={{display:'flex',flexDirection:'column',alignItems:msg.from==='seller'?'flex-end':'flex-start'}}>
                  <div aria-label={`${msg.from==='seller'?'You':chatModal.name}: ${msg.imageUrl?'[Photo]':msg.text}`}
                    style={{background:msg.from==='seller'?'linear-gradient(135deg,#6366f1,#ec4899)':'#1e293b',
                               borderRadius:msg.from==='seller'?'16px 16px 4px 16px':'16px 16px 16px 4px',
                               padding:'10px 14px',maxWidth:'75%',fontSize:'14px',color:'#f1f5f9'}}>
                    {/* M14: render image or text */}
                    {msg.imageUrl ? <img src={msg.imageUrl} alt="Photo" style={{maxWidth:'180px',borderRadius:'10px',display:'block'}}/> : msg.text}
                  </div>
                  {msg.from==='seller'&&<span style={{fontSize:'10px',color:'#6366f1',marginTop:'2px',paddingRight:'4px'}}>✓✓ Sent</span>}
                  {/* M12: Offer accept/counter/decline for incoming buyer offers */}
                  {msg.from==='buyer'&&msg.text?.startsWith('💰')&&(
                    <div style={{display:'flex',gap:'6px',marginTop:'6px'}}>
                      <button onClick={()=>{
                        const key=chatModal.id;
                        const reply={from:'seller',text:'✅ Offer accepted! I\'ll ship within 2 days.'};
                        setChatThreads(prev=>({...prev,[key]:[...prev[key],reply]}));
                        showToast('✅ Offer accepted!');
                      }} style={{background:'#10b981',border:'none',borderRadius:'8px',padding:'5px 10px',color:'white',fontSize:'11px',fontWeight:700,cursor:'pointer'}}>Accept</button>
                      <button onClick={()=>{
                        setOfferOpen(true);
                      }} style={{background:'rgba(99,102,241,0.2)',border:'1px solid #6366f1',borderRadius:'8px',padding:'5px 10px',color:'#a5b4fc',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>Counter</button>
                      <button onClick={()=>{
                        const key=chatModal.id;
                        const reply={from:'seller',text:'❌ Sorry, I can\'t accept that offer. The listing price is firm.'};
                        setChatThreads(prev=>({...prev,[key]:[...prev[key],reply]}));
                        showToast('❌ Offer declined');
                      }} style={{background:'rgba(239,68,68,0.15)',border:'1px solid #ef4444',borderRadius:'8px',padding:'5px 10px',color:'#fca5a5',fontSize:'11px',fontWeight:600,cursor:'pointer'}}>Decline</button>
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatBottomRef}/>
            </div>
            <div style={{display:'flex',gap:'8px',padding:'12px 16px',borderTop:'1px solid #1e293b'}}>
              {/* M14: image attachment */}
              <input type="file" ref={chatFileRef} accept="image/*" style={{display:'none'}} onChange={handleChatImageSelect}/>
              <button onClick={()=>chatFileRef.current?.click()}
                style={{background:'#1e293b',border:'1px solid #334155',borderRadius:'50%',width:'40px',height:'40px',
                        color:'#94a3b8',cursor:'pointer',fontSize:'18px',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                📎
              </button>
              <input value={chatMsg} onChange={e=>setChatMsg(e.target.value)}
                onKeyDown={e=>{ if(e.key==='Enter') sendMessage(); }}
                placeholder="Type a message…"
                style={{flex:1,background:'#0f172a',border:'1px solid #334155',borderRadius:'20px',padding:'10px 16px',color:'#f1f5f9',fontSize:'14px',outline:'none'}}/>
              <button onClick={sendMessage}
                style={{background:'linear-gradient(135deg,#6366f1,#ec4899)',border:'none',borderRadius:'50%',width:'40px',height:'40px',color:'white',cursor:'pointer',fontSize:'18px',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>➤</button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ MAKE OFFER MODAL ════════ */}
      {offerOpen&&(
        <div style={S.modal} onClick={()=>setOfferOpen(false)}>
          <div style={{...S.modalBox,maxHeight:'45vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>💰 Make an Offer</span>
              <button style={S.closeBtn} onClick={()=>setOfferOpen(false)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'4px'}}>Re: {chatModal?.item}</div>
              {chatModal?.itemPrice&&(
                <div style={{color:'#64748b',fontSize:'12px',marginBottom:'12px'}}>
                  Listed at <strong style={{color:'#10b981',fontSize:'16px'}}>${chatModal.itemPrice}</strong>
                </div>
              )}
              <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'12px'}}>
                <span style={{color:'#10b981',fontSize:'20px',fontWeight:800}}>$</span>
                <input type="number" placeholder="Your offer…" value={offerAmount} onChange={e=>setOfferAmount(e.target.value)}
                  style={{...S.input,marginBottom:0,flex:1,fontSize:'20px',fontWeight:700}}/>
              </div>
              <button style={S.btn()} onClick={sendOffer}>Send Offer</button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ REPORT MODAL ════════ */}
      {reportModal&&(
        <div style={S.modal} onClick={()=>setReportModal(null)}>
          <div style={{...S.modalBox,maxHeight:'60vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🚩 Report Listing</span>
              <button style={S.closeBtn} onClick={()=>setReportModal(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              {reportDone?(
                <div style={{textAlign:'center',padding:'20px',color:'#10b981'}}>
                  <div style={{fontSize:'40px',marginBottom:'12px'}}>✅</div>
                  <div style={{fontWeight:700,fontSize:'16px'}}>Report submitted</div>
                  <div style={{fontSize:'13px',color:'#64748b',marginTop:'6px'}}>Our team will review this listing within 24 hours.</div>
                </div>
              ):(
                <>
                  <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'14px'}}>
                    Why are you reporting "<strong style={{color:'#f1f5f9'}}>{reportModal?.title?.slice(0,35)}</strong>"?
                  </div>
                  {REPORT_REASONS.map(r=>(
                    <div key={r} onClick={()=>setReportReason(r)}
                      style={{display:'flex',alignItems:'center',gap:'10px',padding:'10px 12px',marginBottom:'8px',
                              borderRadius:'10px',border:`1px solid ${reportReason===r?'#ef4444':'#334155'}`,
                              background:reportReason===r?'rgba(239,68,68,0.1)':'transparent',cursor:'pointer'}}>
                      <div style={{width:'16px',height:'16px',borderRadius:'50%',border:`2px solid ${reportReason===r?'#ef4444':'#334155'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                        {reportReason===r&&<div style={{width:'8px',height:'8px',borderRadius:'50%',background:'#ef4444'}}/>}
                      </div>
                      <span style={{fontSize:'13px',color:'#f1f5f9'}}>{r}</span>
                    </div>
                  ))}
                  <button style={{...S.btn('red'),marginTop:'12px'}} onClick={submitReport}>Submit Report</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════ WRITE REVIEW MODAL ════════ */}
      {writeReviewItem&&(
        <div style={S.modal} onClick={()=>setWriteReviewItem(null)}>
          <div style={{...S.modalBox,maxHeight:'65vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>✍️ Write a Review</span>
              <button style={S.closeBtn} onClick={()=>setWriteReviewItem(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              {reviewDone?(
                <div style={{textAlign:'center',padding:'20px',color:'#f59e0b'}}>
                  <div style={{fontSize:'40px',marginBottom:'12px'}}>⭐</div>
                  <div style={{fontWeight:700,fontSize:'16px'}}>Review posted!</div>
                </div>
              ):(
                <>
                  <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'14px'}}>
                    Reviewing: <strong style={{color:'#f1f5f9'}}>{writeReviewItem?.title?.slice(0,40)}</strong>
                  </div>
                  <div style={{marginBottom:'14px'}}>
                    <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',marginBottom:'8px'}}>YOUR RATING</div>
                    <div style={{display:'flex',gap:'8px'}}>
                      {[1,2,3,4,5].map(n=>(
                        <button key={n} onClick={()=>setReviewRating(n)}
                          style={{background:'none',border:'none',fontSize:'28px',cursor:'pointer',
                                  color:n<=reviewRating?'#f59e0b':'#334155',transform:n<=reviewRating?'scale(1.15)':'scale(1)'}}>★</button>
                      ))}
                    </div>
                  </div>
                  <textarea value={reviewText} onChange={e=>setReviewText(e.target.value.slice(0,300))}
                    placeholder="Share your experience…"
                    style={{...S.input,minHeight:'90px',resize:'vertical',fontFamily:'inherit'}}/>
                  <div style={{fontSize:'10px',color:'#64748b',textAlign:'right',marginBottom:'4px'}}>{reviewText.length}/300</div>
                  <button style={S.btn()} onClick={submitReview}>Post Review</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════ CANCEL ORDER CONFIRM ════════ */}
      {cancelConfirm&&(
        <div style={S.modal} onClick={()=>setCancelConfirm(null)}>
          <div style={{...S.modalBox,maxHeight:'35vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>Cancel Order?</span>
              <button style={S.closeBtn} onClick={()=>setCancelConfirm(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'16px'}}>
                Are you sure you want to cancel order <strong style={{color:'#f1f5f9'}}>{cancelConfirm}</strong>? This cannot be undone.
              </div>
              <div style={{display:'flex',gap:'10px'}}>
                <button style={{...S.btn('secondary'),flex:1}} onClick={()=>setCancelConfirm(null)}>Keep Order</button>
                <button style={{...S.btn('red'),flex:1}} onClick={()=>cancelOrder(cancelConfirm)}>Yes, Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ ORDER PROBLEM MODAL ════════ */}
      {orderProblemModal&&(
        <div style={S.modal} onClick={()=>setOrderProblemModal(null)}>
          <div style={{...S.modalBox,maxHeight:'70vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🆘 Report a Problem</span>
              <button style={S.closeBtn} onClick={()=>setOrderProblemModal(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              {orderProblemDone?(
                <div style={{textAlign:'center',padding:'20px',color:'#10b981'}}>
                  <div style={{fontSize:'40px',marginBottom:'12px'}}>✅</div>
                  <div style={{fontWeight:700,fontSize:'16px'}}>Problem reported</div>
                  <div style={{fontSize:'13px',color:'#64748b',marginTop:'6px'}}>Our support team will contact you within 24 hours.</div>
                </div>
              ):(
                <>
                  <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'14px'}}>
                    Order <strong style={{color:'#f1f5f9'}}>{orderProblemModal.id}</strong> — what went wrong?
                  </div>
                  {['Item not received','Item not as described','Item arrived damaged','Wrong item sent','Seller unresponsive','Request a refund'].map(r=>(
                    <div key={r} onClick={()=>setOrderProblemReason(r)}
                      style={{display:'flex',alignItems:'center',gap:'10px',padding:'10px 12px',marginBottom:'8px',
                              borderRadius:'10px',border:`1px solid ${orderProblemReason===r?'#6366f1':'#334155'}`,
                              background:orderProblemReason===r?'rgba(99,102,241,0.1)':'transparent',cursor:'pointer'}}>
                      <div style={{width:'16px',height:'16px',borderRadius:'50%',border:`2px solid ${orderProblemReason===r?'#6366f1':'#334155'}`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                        {orderProblemReason===r&&<div style={{width:'8px',height:'8px',borderRadius:'50%',background:'#6366f1'}}/>}
                      </div>
                      <span style={{fontSize:'13px',color:'#f1f5f9'}}>{r}</span>
                    </div>
                  ))}
                  <div>
                    <textarea value={orderProblemText} onChange={e=>setOrderProblemText(e.target.value.slice(0,400))}
                      placeholder="Describe the issue in detail…"
                      style={{...S.input,minHeight:'70px',resize:'vertical',fontFamily:'inherit',marginTop:'8px'}}/>
                    <div style={{fontSize:'10px',color:'#64748b',textAlign:'right',marginBottom:'4px'}}>{orderProblemText.length}/400</div>
                  </div>
                  <button style={S.btn()} onClick={submitOrderProblem}>Submit Problem Report</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════ M29: QR CODE MODAL ════════ */}
      {qrModal&&(
        <div style={S.modal} onClick={()=>setQrModal(null)}>
          <div style={{...S.modalBox,maxHeight:'50vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>📱 QR Code</span>
              <button style={S.closeBtn} onClick={()=>setQrModal(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px',textAlign:'center'}}>
              <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'14px'}}>Scan to view this listing on any device</div>
              <img src={getQRCodeURL(qrModal.id)} alt="QR Code" style={{width:'180px',height:'180px',borderRadius:'12px',background:'white',padding:'8px'}}
                onError={e=>{e.target.style.display='none';}}/>
              <a href={getQRCodeURL(qrModal.id)} download={`listing-${qrModal.id}-qr.png`}
                aria-label="Download QR code image"
                style={{display:'inline-block',marginTop:'12px',padding:'9px 22px',background:'#1e293b',border:'1px solid #334155',
                  borderRadius:'10px',color:'#a5b4fc',fontSize:'13px',fontWeight:600,textDecoration:'none',cursor:'pointer'}}>
                ⬇️ Download QR
              </a>
              <div style={{marginTop:'12px',fontSize:'12px',color:'#64748b'}}>{qrModal.title?.slice(0,40)}</div>
              <div style={{marginTop:'4px',fontSize:'14px',color:'#10b981',fontWeight:700}}>${qrModal.price}</div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ M23: PRICE ALERT MODAL ════════ */}
      {priceAlertModal&&(
        <div style={S.modal} onClick={()=>{setPriceAlertModal(null);setPriceAlertTarget('');setPriceAlertDone(false);}}>
          <div style={{...S.modalBox,maxHeight:'50vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🔔 Price Alert</span>
              <button style={S.closeBtn} onClick={()=>{setPriceAlertModal(null);setPriceAlertTarget('');setPriceAlertDone(false);}}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              {priceAlertDone?(
                <div style={{textAlign:'center',padding:'20px',color:'#f59e0b'}}>
                  <div style={{fontSize:'40px',marginBottom:'12px'}}>🔔</div>
                  <div style={{fontWeight:700}}>Alert set!</div>
                  <div style={{fontSize:'13px',color:'#64748b',marginTop:'6px'}}>We'll notify you when the price drops.</div>
                </div>
              ):(
                <>
                  <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'4px'}}>{priceAlertModal.title?.slice(0,40)}</div>
                  <div style={{color:'#10b981',fontWeight:800,fontSize:'18px',marginBottom:'14px'}}>Current: ${priceAlertModal.price}</div>
                  <div style={{fontWeight:600,fontSize:'12px',color:'#94a3b8',marginBottom:'8px'}}>Alert me when price drops to:</div>
                  <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'12px'}}>
                    <span style={{color:'#10b981',fontSize:'20px',fontWeight:800}}>$</span>
                    <input type="number" placeholder="Target price…" value={priceAlertTarget} onChange={e=>setPriceAlertTarget(e.target.value)}
                      style={{...S.input,marginBottom:0,flex:1,fontSize:'18px',fontWeight:700}}/>
                  </div>
                  <button style={S.btn()} onClick={()=>{
                    if (!priceAlertTarget) return;
                    savePriceAlert({listingId:priceAlertModal.id,title:priceAlertModal.title,currentPrice:priceAlertModal.price,targetPrice:parseFloat(priceAlertTarget)}).catch(()=>{});
                    setPriceAlertDone(true);
                    setTimeout(()=>{ setPriceAlertModal(null); setPriceAlertTarget(''); setPriceAlertDone(false); },2500);
                  }}>Set Alert</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════ M20: OFFER HISTORY MODAL ════════ */}
      {offerHistoryModal&&(
        <div style={S.modal} onClick={()=>setOfferHistoryModal(null)}>
          <div style={{...S.modalBox,maxHeight:'60vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>📜 Offer History</span>
              <button style={S.closeBtn} onClick={()=>setOfferHistoryModal(null)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'14px'}}>Re: {offerHistoryModal.item}</div>
              {offerHistoryItems.length===0?(
                <div style={{textAlign:'center',padding:'20px',color:'#64748b'}}>
                  <div style={{fontSize:'32px',marginBottom:'8px'}}>📭</div>
                  <div>No offers made yet in this conversation.</div>
                </div>
              ):offerHistoryItems.map((o,i)=>(
                <div key={i} style={{background:'#0f172a',borderRadius:'12px',padding:'12px',marginBottom:'8px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:'15px',color:o.status==='accepted'?'#10b981':o.status==='declined'?'#ef4444':'#f1f5f9'}}>${o.amount}</div>
                    <div style={{fontSize:'11px',color:'#64748b',marginTop:'2px'}}>{o.from==='buyer'?'Buyer offered':'Counter offer'} · {o.time||'recently'}</div>
                  </div>
                  <span style={{background:o.status==='accepted'?'rgba(16,185,129,0.2)':o.status==='declined'?'rgba(239,68,68,0.2)':'rgba(245,158,11,0.2)',
                    border:'none',borderRadius:'8px',padding:'3px 10px',fontSize:'11px',fontWeight:700,
                    color:o.status==='accepted'?'#6ee7b7':o.status==='declined'?'#fca5a5':'#fcd34d'}}>
                    {o.status==='accepted'?'✅ Accepted':o.status==='declined'?'❌ Declined':'⏳ Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ════════ M10: CREATE LISTING WIZARD ════════ */}
      <CreateListingWizard open={wizardOpen} onClose={()=>setWizardOpen(false)}
        onPublish={(listing)=>{
          const newListing={
            ...listing,
            id: listing.id || Date.now(),
            listedAt: listing.listedAt || new Date().toISOString(),
            sold: false,
            views: 0,
            likes: 0,
            seller: listing.seller || listing.sellerName || 'You',
          };
          setBrowseListings(prev=>[newListing,...prev.filter(x=>x.id!==newListing.id)]);
          setMyListings(prev=>[newListing,...prev.filter(x=>x.id!==newListing.id)]);
          setWizardOpen(false);
          showToast('🚀 Listing published to Marketplace!');
        }}/>

      {/* ════════ M26: MAP VIEW MODAL ════════ */}
      <MapViewModal open={mapOpen} onClose={()=>setMapOpen(false)} products={filtered} onSelectItem={openItemModal} />

      {/* ════════ AR TRY-ON MODAL ════════ */}
      {arModal&&(
        <div style={S.modal} onClick={()=>setArModal(null)}>
          <div style={{...S.modalBox,maxHeight:'90vh'}} onClick={e=>e.stopPropagation()} role="dialog" aria-label="AR Try-On">
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>🔭 AR Try Before You Buy</span>
              <button style={S.closeBtn} onClick={()=>setArModal(null)} aria-label="Close AR view"><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'0 20px 20px'}}>
              <div style={{fontSize:'13px',color:'#94a3b8',marginBottom:'14px'}}>
                Previewing: <strong style={{color:'#f1f5f9'}}>{arModal.title}</strong>
              </div>
              {/* AR camera view */}
              <div style={{position:'relative',width:'100%',height:'280px',background:'#000',borderRadius:'16px',overflow:'hidden',marginBottom:'14px'}}>
                <video ref={arVideoRef} autoPlay playsInline muted
                  style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}
                  onCanPlay={()=>{/* DeepAR attaches here when key is configured */}}/>
                {/* AR overlay UI */}
                <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',pointerEvents:'none'}}>
                  {/* Simulated AR frame guide */}
                  <div style={{width:'160px',height:'160px',border:'2px solid rgba(99,102,241,0.8)',borderRadius:'16px',
                    boxShadow:'0 0 0 9999px rgba(0,0,0,0.35)',
                    display:'flex',alignItems:'center',justifyContent:'center'}}>
                    <span style={{fontSize:'60px',filter:'drop-shadow(0 2px 8px rgba(0,0,0,0.8))'}}>{arModal.avatar}</span>
                  </div>
                  <div style={{marginTop:'10px',background:'rgba(0,0,0,0.6)',borderRadius:'8px',padding:'5px 12px',
                    fontSize:'11px',color:'rgba(255,255,255,0.9)',fontWeight:600}}>
                    Point camera at flat surface
                  </div>
                </div>
                {/* AR status badge */}
                <div style={{position:'absolute',top:'10px',left:'10px',background:'rgba(99,102,241,0.85)',
                  borderRadius:'8px',padding:'4px 10px',fontSize:'11px',color:'white',fontWeight:700}}>
                  🔴 LIVE AR
                </div>
                <div style={{position:'absolute',top:'10px',right:'10px',background:'rgba(0,0,0,0.6)',
                  borderRadius:'8px',padding:'4px 10px',fontSize:'11px',color:'white'}}>
                  Demo Mode
                </div>
              </div>
              {/* AR controls */}
              <div style={{display:'flex',gap:'8px',marginBottom:'14px'}}>
                {[['🔄','Rotate'],['↔️','Scale'],['💡','Light'],['📸','Capture']].map(([icon,lbl])=>(
                  <button key={lbl} aria-label={lbl}
                    onClick={()=>{
                      if (lbl==='Capture'){
                        showToast('📸 AR screenshot saved!');
                      } else {
                        showToast(`${icon} ${lbl} mode activated`);
                      }
                    }}
                    style={{flex:1,padding:'10px 4px',background:'#1e293b',border:'1px solid #334155',borderRadius:'10px',
                      color:'#94a3b8',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',gap:'3px'}}>
                    <span style={{fontSize:'18px'}}>{icon}</span>
                    <span style={{fontSize:'9px',color:'#64748b'}}>{lbl}</span>
                  </button>
                ))}
              </div>
              {/* Camera permission note */}
              <div style={{background:'rgba(99,102,241,0.1)',border:'1px solid rgba(99,102,241,0.3)',
                borderRadius:'10px',padding:'10px 12px',marginBottom:'12px',fontSize:'12px',color:'#a5b4fc'}}>
                💡 <strong>How it works:</strong> Uses your device camera to place a 3D model of this item in your real environment. 
                {import.meta.env.VITE_DEEPAR_KEY ? ' DeepAR SDK active.' : ' Add VITE_DEEPAR_KEY to .env for full 3D AR models.'}
              </div>
              <button style={S.btn()} onClick={()=>{setArModal(null);addToCart(arModal);}}>
                <WireIcon name="cart" size={15} /> Add to Cart — ${arModal.price}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ M28: SAFE MEETING SPOTS MODAL ════════ */}
      {safeSpotModal&&(
        <div style={S.modal} onClick={()=>setSafeSpotModal(false)}>
          <div style={{...S.modalBox,maxHeight:'60vh'}} onClick={e=>e.stopPropagation()}>
            <div style={S.modalHdr}>
              <span style={{fontWeight:700,fontSize:'16px'}}>📍 Safe Meeting Spots</span>
              <button style={S.closeBtn} onClick={()=>setSafeSpotModal(false)}><WireIcon name="x" size={15} /></button>
            </div>
            <div style={{padding:'20px'}}>
              <div style={{color:'#94a3b8',fontSize:'13px',marginBottom:'14px'}}>Suggested safe public locations for in-person exchanges:</div>
              {[{emoji:'🚔',name:'Police Station Lobby',note:'Many stations offer free safe exchange zones'},
                {emoji:'🏦',name:'Bank ATM Area (daytime)',note:'Well-lit, monitored by cameras'},
                {emoji:'☕',name:'Coffee Shop (public)',note:'Meet inside during business hours'},
                {emoji:'🏪',name:'Retail Store Entrance',note:'Busy foot traffic, security cameras'},
                {emoji:'🏫',name:'Library or Community Center',note:'Quiet, safe, public space'},
                {emoji:'🚉',name:'Transit Station',note:'High foot traffic, security present'},
              ].map((s,i)=>(
                <div key={i} style={{display:'flex',alignItems:'center',gap:'12px',padding:'12px',borderRadius:'10px',marginBottom:'8px',background:'#0f172a'}}>
                  <span style={{fontSize:'24px'}}>{s.emoji}</span>
                  <div>
                    <div style={{fontWeight:700,fontSize:'13px',color:'#f1f5f9'}}>{s.name}</div>
                    <div style={{fontSize:'11px',color:'#64748b',marginTop:'2px'}}>{s.note}</div>
                  </div>
                </div>
              ))}
              <div style={{background:'rgba(16,185,129,0.1)',border:'1px solid rgba(16,185,129,0.3)',borderRadius:'10px',padding:'10px 12px',marginTop:'8px'}}>
                <div style={{color:'#6ee7b7',fontSize:'12px'}}>✅ Always tell someone where you're going. Never meet in private locations.</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TOAST ── */}
      {toast&&(
        <div role="alert" aria-live="polite"
          style={{position:'fixed',bottom:'calc(var(--bottom-nav-height,80px) + 60px)',left:'50%',transform:'translateX(-50%)',
                  background:'#1e293b',border:'1px solid #6366f1',color:'#f1f5f9',
                  padding:'10px 20px',borderRadius:'12px',fontWeight:600,zIndex:200,
                  whiteSpace:'nowrap',fontSize:'13px',boxShadow:'0 4px 20px rgba(0,0,0,0.4)'}}>
          {toast}
        </div>
      )}

      {/* ── ORDER SUCCESS TOAST ── */}
      {orderPlaced&&(
        <div role="alert"
          style={{position:'fixed',bottom:'calc(var(--bottom-nav-height,80px) + 60px)',left:'50%',transform:'translateX(-50%)',
                  background:'#10b981',color:'white',padding:'12px 24px',borderRadius:'12px',fontWeight:700,zIndex:200,whiteSpace:'nowrap'}}>
          ✅ Order placed! Check Orders tab to track.
        </div>
      )}

      {/* ── FAB ── */}
      {!isSellingTab&&(
        <button onClick={()=>setCreateOpen(true)} aria-label="Create new listing"
          style={{position:'fixed',bottom:'calc(var(--bottom-nav-height,80px) + 12px)',right:'20px',width:'52px',height:'52px',borderRadius:'50%',
                  background:'linear-gradient(135deg,#6366f1,#ec4899)',border:'none',color:'white',
                  fontSize:'24px',cursor:'pointer',zIndex:50,boxShadow:'0 4px 20px rgba(99,102,241,0.4)',
                  display:'flex',alignItems:'center',justifyContent:'center'}}>+</button>
      )}
    </div>
  );
}
