// SellerProfilePage.jsx — Live Firestore Seller Profile Page
// Route: /marketplace/seller/:name (supports either seller UID or displayName)
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, getDocs, collection, query, where, limit } from 'firebase/firestore';
import { db } from '@fb/config';
import VerifiedBadge from '../../components/common/VerifiedBadge';
import {
  getMyListingsFromFirestore,
  sendChatMessage,
  submitReportToModeration,
} from '../../services/marketplace-backend-service.js';

const COND_COLOR = { New:'#10b981','Like New':'#6366f1',Good:'#f59e0b',Fair:'#ef4444',Poor:'#64748b' };

export default function SellerProfilePage() {
  const { name } = useParams();
  const navigate = useNavigate();
  const identifier = decodeURIComponent(name || '');

  const [seller, setSeller] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [messageOpen, setMessageOpen] = useState(false);
  const [msgText, setMsgText] = useState('');
  const [msgSent, setMsgSent] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        let userDoc = null;
        if (db && identifier) {
          // 1. Try direct UID lookup
          const byId = await getDoc(doc(db, 'users', identifier)).catch(() => null);
          if (byId?.exists?.()) {
            userDoc = { uid: byId.id, ...byId.data() };
          } else {
            // 2. Fallback: lookup by displayName
            const byName = await getDocs(query(collection(db, 'users'), where('displayName', '==', identifier), limit(1))).catch(() => null);
            if (byName && !byName.empty) {
              userDoc = { uid: byName.docs[0].id, ...byName.docs[0].data() };
            }
          }
        }
        // Load seller listings by UID or seller name
        let sellerListings = [];
        if (userDoc?.uid) {
          sellerListings = await getMyListingsFromFirestore(userDoc.uid);
        } else if (db && identifier) {
          const snap = await getDocs(query(collection(db, 'marketplace_listings'), where('seller', '==', identifier), limit(30))).catch(() => null);
          sellerListings = snap ? snap.docs.map(d => ({ id: d.id, ...d.data() })) : [];
        }
        if (cancelled) return;
        const activeList = (sellerListings || []).filter(l => !l.sold);
        setListings(activeList);
        if (userDoc || activeList.length > 0) {
          const displayName = userDoc?.displayName || activeList[0]?.seller || identifier;
          setSeller({
            uid: userDoc?.uid || activeList[0]?.sellerId || '',
            name: displayName,
            photoURL: userDoc?.photoURL || null,
            bio: userDoc?.bio || 'Active LynkApp Marketplace seller.',
            location: userDoc?.location || activeList[0]?.location || 'LynkApp Community',
            verified: Boolean(userDoc?.id_verified || userDoc?.isVerified),
            sales: Number(userDoc?.marketplaceSalesCount || 0),
            rating: Number(userDoc?.sellerRating || 5.0),
            reviews: Number(userDoc?.sellerReviewsCount || 0),
            memberSince: userDoc?.createdAt?.toDate ? userDoc.createdAt.toDate().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Member',
            badges: [
              ...(userDoc?.id_verified || userDoc?.isVerified ? ['✅ Verified'] : []),
              '🛍️ LynkApp Seller',
            ],
          });
        } else {
          setSeller(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [identifier]);

  const S = {
    page: { minHeight:'100dvh', background:'#0a0a18', color:'#f1f5f9', overflowY:'auto' },
    hdr: { position:'sticky', top:0, zIndex:50, background:'rgba(10,10,24,0.95)', backdropFilter:'blur(16px)', padding:'14px 20px', borderBottom:'1px solid #1e293b', display:'flex', alignItems:'center', gap:'12px' },
    back: { background:'none', border:'none', color:'#6366f1', fontSize:'20px', cursor:'pointer', padding:'4px' },
    card: { background:'#1e293b', borderRadius:'16px', padding:'20px', margin:'16px', border:'1px solid #334155' },
    row: { display:'flex', alignItems:'center', gap:'12px' },
    btn: (c='#6366f1') => ({ background:`rgba(${c==='#6366f1'?'99,102,241':'16,185,129'},0.15)`, border:`1px solid ${c}`, borderRadius:'12px', padding:'10px 18px', color:c, fontWeight:700, fontSize:'13px', cursor:'pointer' }),
    modal: { position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', zIndex:200, display:'flex', alignItems:'flex-end', justifyContent:'center' },
    box: { background:'#1e293b', borderRadius:'20px 20px 0 0', padding:'24px', width:'100%', maxWidth:'480px', maxHeight:'70vh', overflowY:'auto' },
    input: { width:'100%', background:'#0f172a', border:'1px solid #334155', borderRadius:'12px', padding:'12px 14px', color:'#f1f5f9', fontSize:'14px', outline:'none', boxSizing:'border-box', marginTop:'8px', resize:'vertical' },
    listCard: { background:'#0f172a', borderRadius:'14px', padding:'14px', marginBottom:'10px', display:'flex', alignItems:'center', gap:'14px', cursor:'pointer', border:'1px solid #1e293b' },
  };

  if (loading) {
    return (
      <div style={S.page}>
        <div style={S.hdr}>
          <button style={S.back} onClick={() => navigate(-1)}>←</button>
          <span style={{ fontWeight:700, fontSize:'16px' }}>Seller Profile</span>
        </div>
        <div style={{ textAlign:'center', padding:'60px 24px', color:'#64748b' }}>⏳ Loading seller profile…</div>
      </div>
    );
  }

  if (!seller) {
    return (
      <div style={S.page}>
        <div style={S.hdr}>
          <button style={S.back} onClick={() => navigate(-1)}>←</button>
          <span style={{ fontWeight:700, fontSize:'16px' }}>Seller Profile</span>
        </div>
        <div style={{ textAlign:'center', padding:'60px 24px' }}>
          <div style={{ fontSize:'48px', marginBottom:'16px' }}>🔍</div>
          <div style={{ fontWeight:700, fontSize:'18px', color:'#f1f5f9', marginBottom:'8px' }}>Seller not found</div>
          <div style={{ color:'#64748b', fontSize:'14px', marginBottom:'24px' }}>This seller profile doesn't exist or has no active listings yet.</div>
          <button style={{ ...S.btn(), padding:'12px 24px' }} onClick={() => navigate('/marketplace')}>← Back to Marketplace</button>
        </div>
      </div>
    );
  }

  const sellerName = seller.name;

  return (
    <div style={S.page}>
      {/* Header */}
      <div style={S.hdr}>
        <button style={S.back} onClick={() => navigate(-1)}>←</button>
        <span style={{ fontWeight:700, fontSize:'16px' }}>Seller Profile</span>
      </div>

      {/* Hero card */}
      <div style={S.card}>
        <div style={S.row}>
          {seller.photoURL ? (
            <img src={seller.photoURL} alt={sellerName} style={{ width:'72px', height:'72px', borderRadius:'50%', objectFit:'cover', flexShrink:0 }} />
          ) : (
            <div style={{ width:'72px', height:'72px', borderRadius:'50%', background:'linear-gradient(135deg,#6366f1,#ec4899)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'30px', fontWeight:800, color:'#fff', flexShrink:0 }}>
              {sellerName.charAt(0).toUpperCase()}
            </div>
          )}
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap' }}>
              <span style={{ fontWeight:800, fontSize:'18px', color:'#f1f5f9' }}>{sellerName}</span>
              {seller.verified && <VerifiedBadge variant="marketplace" size="sm" style={{ marginLeft: 2 }} />}
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:'4px', marginTop:'4px' }}>
              {'⭐'.repeat(5).split('').map((s,i) => <span key={i} style={{ color: i < Math.round(seller.rating) ? '#fbbf24' : '#334155', fontSize:'13px' }}>{s}</span>)}
              <span style={{ color:'#94a3b8', fontSize:'13px', marginLeft:'4px' }}>{seller.rating} ({seller.reviews} reviews)</span>
            </div>
            <div style={{ color:'#64748b', fontSize:'12px', marginTop:'4px' }}>📍 {seller.location} · Member since {seller.memberSince}</div>
          </div>
        </div>

        {/* Badges */}
        <div style={{ display:'flex', flexWrap:'wrap', gap:'6px', marginTop:'14px' }}>
          {seller.badges.map((b,i) => {
            // Replace the plain text '✅ Verified' badge with the branded purple SVG badge
            if (b === '✅ Verified') {
              return (
                <span key={i} style={{ background:'rgba(168,85,247,0.12)', border:'1px solid rgba(168,85,247,0.35)', borderRadius:'10px', padding:'4px 10px', fontSize:'11px', color:'#d8b4fe', fontWeight:700, display:'inline-flex', alignItems:'center', gap:4 }}>
                  <VerifiedBadge variant="marketplace" size="xs" /> Verified Seller
                </span>
              );
            }
            return (
              <span key={i} style={{ background:'#0f172a', border:'1px solid #334155', borderRadius:'10px', padding:'4px 10px', fontSize:'11px', color:'#94a3b8', fontWeight:600 }}>{b}</span>
            );
          })}
        </div>

        {/* Bio */}
        <p style={{ color:'#94a3b8', fontSize:'13px', lineHeight:'1.6', margin:'14px 0 0' }}>{seller.bio}</p>

        {/* Stats row */}
        <div style={{ display:'flex', gap:'8px', marginTop:'16px' }}>
          {[
            { label:'Sales', val:seller.sales },
            { label:'Rating', val:`${seller.rating}/5` },
            { label:'Reviews', val:seller.reviews },
            { label:'Response', val:seller.responseTime },
          ].map((s,i) => (
            <div key={i} style={{ flex:1, background:'#0f172a', borderRadius:'10px', padding:'10px 6px', textAlign:'center', border:'1px solid #1e293b' }}>
              <div style={{ fontWeight:800, fontSize:'15px', color:'#f1f5f9' }}>{s.val}</div>
              <div style={{ fontSize:'10px', color:'#64748b', marginTop:'2px' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div style={{ display:'flex', gap:'10px', marginTop:'16px' }}>
          <button style={{ ...S.btn('#6366f1'), flex:1 }} onClick={() => setMessageOpen(true)}><WireIcon name="chat" size={15} /> Message</button>
          <button style={{ background:'rgba(239,68,68,0.1)', border:'1px solid #ef4444', borderRadius:'12px', padding:'10px 16px', color:'#fca5a5', fontWeight:700, fontSize:'13px', cursor:'pointer' }} onClick={() => setReportOpen(true)}>🚩 Report</button>
        </div>
      </div>

      {/* Listings */}
      <div style={{ padding:'0 16px' }}>
        <div style={{ fontWeight:800, fontSize:'16px', color:'#f1f5f9', marginBottom:'14px' }}>
          🛍️ Listings ({listings.length})
        </div>
        {listings.length === 0 ? (
          <div style={{ textAlign:'center', padding:'40px', background:'#1e293b', borderRadius:'16px', border:'1px solid #334155' }}>
            <div style={{ fontSize:'40px', marginBottom:'12px' }}>📦</div>
            <div style={{ color:'#64748b', fontSize:'14px' }}>No active listings from this seller.</div>
          </div>
        ) : listings.map(item => (
          <div key={item.id} style={S.listCard} onClick={() => navigate(`/marketplace/product/${item.id}`)}>
            {item.photoUrl || item.images?.[0] ? (
              <img src={item.photoUrl || item.images[0]} alt={item.title} style={{ width:'56px', height:'56px', borderRadius:'12px', objectFit:'cover', flexShrink:0 }} />
            ) : (
              <div style={{ width:'56px', height:'56px', borderRadius:'12px', background:'linear-gradient(135deg,#1e293b,#334155)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'28px', flexShrink:0 }}>
                {item.emoji || '🛍️'}
              </div>
            )}
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontWeight:700, fontSize:'14px', color:'#f1f5f9', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{item.title}</div>
              <div style={{ display:'flex', alignItems:'center', gap:'8px', marginTop:'4px' }}>
                <span style={{ color:'#10b981', fontWeight:800, fontSize:'16px' }}>${Number(item.price || 0).toFixed(2)}</span>
                <span style={{ background:`${COND_COLOR[item.condition] || '#6366f1'}22`, border:`1px solid ${COND_COLOR[item.condition] || '#6366f1'}44`, borderRadius:'6px', padding:'1px 7px', fontSize:'10px', color:COND_COLOR[item.condition] || '#818cf8', fontWeight:700 }}>{item.condition || 'Good'}</span>
              </div>
              <div style={{ fontSize:'11px', color:'#475569', marginTop:'3px' }}>👁 {item.views || item.viewCount || 0} views</div>
            </div>
            <div style={{ color:'#6366f1', fontSize:'18px' }}>›</div>
          </div>
        ))}
      </div>

      <div style={{ height:'32px' }} />

      {/* Message Modal */}
      {messageOpen && (
        <div style={S.modal} onClick={() => { setMessageOpen(false); setMsgText(''); setMsgSent(false); }}>
          <div style={S.box} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' }}>
              <span style={{ fontWeight:700, fontSize:'16px' }}>💬 Message {sellerName}</span>
              <button style={{ background:'none', border:'none', color:'#94a3b8', fontSize:'20px', cursor:'pointer' }} onClick={() => { setMessageOpen(false); setMsgText(''); setMsgSent(false); }}><WireIcon name="x" size={15} /></button>
            </div>
            {msgSent ? (
              <div style={{ textAlign:'center', padding:'24px' }}>
                <div style={{ fontSize:'40px', marginBottom:'12px' }}>✅</div>
                <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:'6px' }}>Message sent!</div>
                <div style={{ fontSize:'13px', color:'#64748b' }}>Check your Inbox for the reply.</div>
              </div>
            ) : (
              <>
                <textarea placeholder={`Hi ${sellerName.split(' ')[0]}, I'm interested in...`} value={msgText} onChange={e => setMsgText(e.target.value)} rows={4} style={S.input} />
                <button style={{ ...S.btn(), width:'100%', marginTop:'14px', padding:'14px' }} onClick={async () => {
                  if (!msgText.trim()) return;
                  try {
                    await sendChatMessage(`seller_${seller.uid || sellerName}`, msgText.trim(), 'buyer');
                  } catch {}
                  setMsgSent(true);
                }}>
                  Send Message
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div style={S.modal} onClick={() => { setReportOpen(false); setReportSent(false); setReportReason(''); }}>
          <div style={S.box} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px' }}>
              <span style={{ fontWeight:700, fontSize:'16px' }}>🚩 Report Seller</span>
              <button style={{ background:'none', border:'none', color:'#94a3b8', fontSize:'20px', cursor:'pointer' }} onClick={() => { setReportOpen(false); setReportSent(false); setReportReason(''); }}><WireIcon name="x" size={15} /></button>
            </div>
            {reportSent ? (
              <div style={{ textAlign:'center', padding:'24px' }}>
                <div style={{ fontSize:'40px', marginBottom:'12px' }}>✅</div>
                <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:'6px' }}>Report submitted</div>
                <div style={{ fontSize:'13px', color:'#64748b' }}>Our team will review this seller within 24 hours.</div>
              </div>
            ) : (
              <>
                <div style={{ color:'#94a3b8', fontSize:'13px', marginBottom:'14px' }}>Select a reason for reporting this seller:</div>
                {['Fraudulent listings','Counterfeit items','Harassment / threats','Spam / fake account','Price gouging','Other'].map(r => (
                  <div key={r} onClick={() => setReportReason(r)} style={{ padding:'12px 16px', borderRadius:'10px', marginBottom:'8px', cursor:'pointer', display:'flex', alignItems:'center', gap:'10px', background:reportReason===r?'rgba(99,102,241,0.15)':'#0f172a', border:`1px solid ${reportReason===r?'#6366f1':'#1e293b'}` }}>
                    <div style={{ width:'18px', height:'18px', borderRadius:'50%', border:`2px solid ${reportReason===r?'#6366f1':'#475569'}`, background:reportReason===r?'#6366f1':'transparent', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      {reportReason===r && <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:'white' }} />}
                    </div>
                    <span style={{ color:'#f1f5f9', fontSize:'14px' }}>{r}</span>
                  </div>
                ))}
                <button style={{ background:'rgba(239,68,68,0.15)', border:'1px solid #ef4444', borderRadius:'12px', padding:'14px', width:'100%', color:'#fca5a5', fontWeight:700, fontSize:'14px', cursor:'pointer', marginTop:'8px', opacity:reportReason?1:0.5 }}
                  onClick={async () => {
                    if (!reportReason) return;
                    await submitReportToModeration({ listingId: `seller_${seller.uid || sellerName}`, title: `Seller: ${sellerName}`, description: reportReason, reason: reportReason }).catch(() => {});
                    setReportSent(true);
                  }}>
                  Submit Report
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
