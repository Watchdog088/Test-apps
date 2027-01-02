// src/pages/marketplace/ProductDetailPage.jsx
// Live Firestore product detail page with gallery, seller profile, reviews, cart & checkout

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { db } from '@fb/config';
import useAppStore from '@store/useAppStore';
import VerifiedBadge from '../../components/common/VerifiedBadge';
import {
  getListingByIdFromFirestore,
  getListingReviewsFromFirestore,
  syncCartToFirestore,
} from '../../services/marketplace-backend-service.js';

function Stars({ rating, size = 14 }) {
  const count = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return <span style={{ fontSize: size }}>{'⭐'.repeat(count || 5)}</span>;
}

function readCart() {
  try { return JSON.parse(localStorage.getItem('mkt_cart') || '[]'); } catch { return []; }
}
function writeCart(next) {
  try { localStorage.setItem('mkt_cart', JSON.stringify(next)); } catch {}
  syncCartToFirestore(next).catch(() => {});
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const showToast = useAppStore(s => s.showToast);

  const [product, setProduct] = useState(null);
  const [sellerInfo, setSellerInfo] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const listing = await getListingByIdFromFirestore(id);
        if (cancelled) return;
        if (!listing) { setProduct(null); setLoading(false); return; }
        setProduct(listing);
        setLoading(false);
        if (db && listing.id) {
          updateDoc(doc(db, 'marketplace_listings', listing.id), { views: increment(1), viewCount: increment(1) }).catch(() => {});
        }
        const [revs, sellerSnap] = await Promise.all([
          getListingReviewsFromFirestore(listing.id),
          listing.sellerId && db ? getDoc(doc(db, 'users', listing.sellerId)).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setReviews(revs || []);
        if (sellerSnap?.exists?.()) setSellerInfo({ uid: sellerSnap.id, ...sellerSnap.data() });
      } catch {
        if (!cancelled) { setProduct(null); setLoading(false); }
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  function upsertCart(item, addQty) {
    const existing = readCart();
    const idx = existing.findIndex(c => String(c.listing?.id) === String(item.id));
    const normalized = {
      id: item.id,
      title: item.title,
      price: Number(item.price || 0),
      seller: sellerInfo?.displayName || item.seller || item.sellerName || 'Seller',
      sellerId: item.sellerId || '',
      category: item.category || '',
      photoUrl: item.photoUrl || item.images?.[0] || '',
    };
    const next = idx >= 0
      ? existing.map((c, i) => i === idx ? { ...c, qty: (c.qty || 1) + addQty } : c)
      : [...existing, { listing: normalized, qty: addQty }];
    writeCart(next);
  }

  function addToCart() {
    if (!product || product.sold) return;
    upsertCart(product, qty);
    showToast(`🛒 Added to cart! (x${qty})`, 'success');
  }

  function buyNow() {
    if (!product || product.sold) return;
    upsertCart(product, qty);
    navigate('/marketplace/checkout');
  }

  if (loading) {
    return <div style={{ background: '#0a0a18', minHeight: '100vh', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>⏳ Loading product…</div>;
  }
  if (!product) {
    return (
      <div style={{ background: '#0a0a18', minHeight: '100vh', color: '#f1f5f9', padding: 24, textAlign: 'center' }}>
        <div style={{ fontSize: 52, marginTop: 60, marginBottom: 12 }}>🔍</div>
        <h2 style={{ margin: '0 0 8px' }}>Listing Not Found</h2>
        <p style={{ color: '#64748b', marginBottom: 24 }}>This item may have been sold or removed by the seller.</p>
        <button onClick={() => navigate('/marketplace')} style={{ padding: '12px 24px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>← Back to Marketplace</button>
      </div>
    );
  }

  const images = (Array.isArray(product.images) && product.images.length) ? product.images : (product.photoUrl ? [product.photoUrl] : []);
  const sellerName = sellerInfo?.displayName || product.seller || product.sellerName || 'LynkApp Seller';
  const sellerVerified = Boolean(sellerInfo?.id_verified || sellerInfo?.isVerified || product.verified);
  const avg = reviews.length ? (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1) : null;
  const tags = Array.isArray(product.tags) ? product.tags : (typeof product.tags === 'string' && product.tags.trim() ? product.tags.split(',').map(t => t.trim()).filter(Boolean) : []);

  return (
    <div style={{ background: '#0a0a18', minHeight: '100vh', paddingBottom: 120 }}>
      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(10,10,24,0.95)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 22, cursor: 'pointer', padding: '4px 8px' }}>←</button>
        <span style={{ fontWeight: 700, fontSize: 17, color: '#f1f5f9' }}>Product Details</span>
        <button onClick={() => { setSaved(s => !s); showToast(saved ? 'Removed from wishlist' : '❤️ Saved to wishlist', 'success'); }} style={{ marginLeft: 'auto', background: 'none', border: 'none', fontSize: 24, cursor: 'pointer' }}>
          {saved ? '❤️' : '🤍'}
        </button>
      </div>

      {/* Image Gallery */}
      <div style={{ position: 'relative', height: 280, background: '#111827', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {images.length > 0 ? (
          <img src={images[imgIdx] || images[0]} alt={product.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ fontSize: 64 }}>{product.emoji || '🛍️'}</div>
        )}
        {product.sold && (
          <div style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(239,68,68,0.9)', borderRadius: 10, padding: '4px 12px', fontSize: 12, color: 'white', fontWeight: 800 }}>SOLD</div>
        )}
        {images.length > 1 && (
          <div style={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6 }}>
            {images.map((_, i) => (
              <button key={i} onClick={() => setImgIdx(i)} style={{ width: i === imgIdx ? 20 : 8, height: 8, borderRadius: 4, background: i === imgIdx ? 'white' : 'rgba(255,255,255,0.4)', border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.2s' }} />
            ))}
          </div>
        )}
      </div>

      {/* Thumbnail row */}
      {images.length > 1 && (
        <div style={{ display: 'flex', gap: 8, padding: '10px 16px', overflowX: 'auto' }}>
          {images.map((img, i) => (
            <div key={i} onClick={() => setImgIdx(i)} style={{ width: 60, height: 60, borderRadius: 10, overflow: 'hidden', border: `2px solid ${i === imgIdx ? '#6366f1' : 'transparent'}`, flexShrink: 0, cursor: 'pointer' }}>
              <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          ))}
        </div>
      )}

      {/* Product Info */}
      <div style={{ padding: '14px 16px 16px' }}>
        <div style={{ fontWeight: 800, fontSize: 19, color: '#f1f5f9', marginBottom: 8, lineHeight: 1.3 }}>{product.title}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span style={{ fontSize: 28, fontWeight: 900, color: '#10b981' }}>${Number(product.price || 0).toFixed(2)}</span>
          {product.acceptsOffers && <span style={{ background: 'rgba(245,158,11,0.15)', color: '#fbbf24', borderRadius: 8, padding: '3px 8px', fontSize: 12, fontWeight: 700 }}>💰 Accepts Offers</span>}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {[['📦', product.shipping === 'local' ? 'Local Pickup' : 'Ships Nationwide'], ['🏷️', product.condition || 'Good'], ['📂', product.category || 'General'], ...(product.location ? [['📍', product.location]] : [])].map(([icon, text], i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 10, padding: '5px 10px', fontSize: 12, color: '#94a3b8' }}>
              <span>{icon}</span><span>{text}</span>
            </div>
          ))}
        </div>

        {avg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
            <Stars rating={avg} /><span style={{ fontSize: 13, color: '#94a3b8' }}>{avg} ({reviews.length} review{reviews.length === 1 ? '' : 's'})</span>
          </div>
        )}

        {/* Seller Card */}
        <div onClick={() => navigate(`/marketplace/seller/${encodeURIComponent(product.sellerId || sellerName)}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 14, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.07)', marginBottom: 16 }}>
          {sellerInfo?.photoURL ? (
            <img src={sellerInfo.photoURL} alt={sellerName} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: '#fff', fontWeight: 700 }}>{sellerName.charAt(0).toUpperCase()}</div>
          )}
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#f1f5f9', display: 'flex', gap: 6, alignItems: 'center' }}>
              {sellerName}
              {sellerVerified && <VerifiedBadge variant="marketplace" size="sm" style={{ marginLeft: 4 }} />}
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{sellerInfo?.marketplaceSalesCount ? `${sellerInfo.marketplaceSalesCount} sales · ` : ''}View Seller Profile ›</div>
          </div>
          {product.sellerId && (
            <button onClick={e => { e.stopPropagation(); navigate(`/messages/${product.sellerId}`); }} style={{ padding: '7px 14px', borderRadius: 14, background: 'rgba(99,102,241,0.2)', border: 'none', color: '#818cf8', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Message</button>
          )}
        </div>

        {/* Description */}
        <div style={{ fontSize: 14, color: '#94a3b8', fontWeight: 700, marginBottom: 8 }}>Description</div>
        <div style={{ fontSize: 14, color: '#cbd5e1', lineHeight: 1.7, marginBottom: 16 }}>{product.description || product.desc || 'No additional description provided.'}</div>

        {/* Tags */}
        {tags.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
            {tags.map(tag => (
              <span key={tag} onClick={() => navigate(`/hashtag/${encodeURIComponent(tag)}`)} style={{ background: 'rgba(99,102,241,0.12)', color: '#818cf8', borderRadius: 10, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>#{tag}</span>
            ))}
          </div>
        )}

        {/* Reviews */}
        <div style={{ fontSize: 14, color: '#94a3b8', fontWeight: 700, marginBottom: 12 }}>⭐ Reviews ({reviews.length})</div>
        {reviews.length === 0 ? (
          <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 14, padding: 16, fontSize: 13, color: '#64748b', textAlign: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
            No reviews yet. Verified buyers can leave a review after purchase.
          </div>
        ) : reviews.map(r => (
          <div key={r.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 12, marginBottom: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#ec4899)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: '#fff', fontWeight: 700 }}>{(r.reviewer || 'B').charAt(0).toUpperCase()}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#f1f5f9' }}>{r.reviewer || 'Verified Buyer'}</div>
                <div style={{ fontSize: 11 }}><Stars rating={r.rating} size={10} /></div>
              </div>
            </div>
            <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>{r.text}</div>
          </div>
        ))}
      </div>

      {/* Fixed Bottom CTAs */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'rgba(10,10,24,0.98)', backdropFilter: 'blur(20px)', borderTop: '1px solid rgba(255,255,255,0.07)', padding: '12px 16px', display: 'flex', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.07)', borderRadius: 14, padding: '8px 12px' }}>
          <button onClick={() => setQty(q => Math.max(1, q - 1))} style={{ background: 'none', border: 'none', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' }}>−</button>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9', minWidth: 20, textAlign: 'center' }}>{qty}</span>
          <button onClick={() => setQty(q => q + 1)} style={{ background: 'none', border: 'none', color: '#f1f5f9', fontSize: 18, cursor: 'pointer' }}>+</button>
        </div>
        <button disabled={product.sold} onClick={addToCart} style={{ flex: 1, padding: '12px', borderRadius: 14, background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', color: '#818cf8', fontWeight: 700, fontSize: 14, cursor: product.sold ? 'not-allowed' : 'pointer', opacity: product.sold ? 0.5 : 1 }}><WireIcon name="cart" size={15} /> Cart</button>
        <button disabled={product.sold} onClick={buyNow} style={{ flex: 2, padding: '12px', borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#ec4899)', border: 'none', color: 'white', fontWeight: 800, fontSize: 14, cursor: product.sold ? 'not-allowed' : 'pointer', opacity: product.sold ? 0.5 : 1 }}>{product.sold ? 'Sold Out' : '⚡ Buy Now'}</button>
      </div>
    </div>
  );
}
