// PAGE 20 — PREMIUM PROFILE SCREEN (34 buttons per layout reference)
import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '@hooks/useAuth';
import useAppStore from '@store/useAppStore';
import { isNativeIos } from '../../utils/platformBilling';

const PREMIUM_FEATURES = [
  { icon: '☁️', label: 'Cloud Backup', desc: 'Expanded cloud storage for media' },
  { icon: '🚫', label: 'Ad-Free', desc: 'Reduced ads across LynkApp' },
  { icon: '🎖️', label: 'Verified Badge', desc: 'Verified tick on your profile' },
  { icon: '🎨', label: 'Custom Themes', desc: 'Saved accent themes' },
  { icon: '📊', label: 'Advanced Analytics', desc: 'Live post & audience insights' },
  { icon: '⬇️', label: 'Offline Mode', desc: 'PWA offline caching' },
  { icon: '🔒', label: 'Enhanced Privacy', desc: 'Incognito & privacy tools' },
  { icon: '⚡', label: 'Priority Support', desc: 'Fast-track support tickets' },
];

export default function PremiumPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const showToast = useAppStore((s) => s.showToast);
  const [incognito, setIncognito] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState('purple');
  const [activeTab, setActiveTab] = useState('Features');
  const [isPremium, setIsPremium] = useState(false);
  const [planName, setPlanName] = useState('Free');
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) { setLoading(false); return; }
    let ok = true;
    (async () => {
      try {
        const [uSnap, sSnap, pSnap] = await Promise.all([
          getDoc(doc(db, 'users', user.uid)),
          getDoc(doc(db, 'userSettings', user.uid)),
          getDocs(query(collection(db, 'posts'), where('userId', '==', user.uid))),
        ]);
        if (!ok) return;
        const u = uSnap.exists() ? uSnap.data() : {};
        const s = sSnap.exists() ? sSnap.data() : {};
        const pro = Boolean(u.isPremium || u.plan === 'pro' || u.subscriptionTier === 'pro');
        setIsPremium(pro);
        setPlanName(u.plan || u.subscriptionTier || (pro ? 'LynkApp Pro' : 'Free'));
        setIncognito(Boolean(s.incognitoMode));
        setSelectedTheme(s.profileTheme || 'purple');
        const followers = Number(u.followersCount || (Array.isArray(u.followers) ? u.followers.length : 0));
        setBadges([
          { icon: '⭐', name: 'Beta Pioneer', unlocked: true },
          { icon: '📝', name: 'First Post', unlocked: pSnap.size >= 1 },
          { icon: '🔥', name: 'Active Creator', unlocked: pSnap.size >= 5 },
          { icon: '🤝', name: 'Builder', unlocked: followers >= 5 },
          { icon: '✅', name: 'Verified', unlocked: Boolean(u.isVerified || user.emailVerified) },
          { icon: '💎', name: 'LynkApp Pro', unlocked: pro },
        ]);
      } catch (e) { console.warn('[PremiumPage]', e?.message); }
      finally { if (ok) setLoading(false); }
    })();
    return () => { ok = false; };
  }, [user?.uid, user?.emailVerified]);

  const toggleIncognito = async () => {
    const next = !incognito;
    setIncognito(next);
    if (!user?.uid) return;
    try {
      await setDoc(doc(db, 'userSettings', user.uid), { incognitoMode: next, updatedAt: serverTimestamp() }, { merge: true });
      showToast(next ? 'Incognito enabled' : 'Incognito disabled', 'success');
    } catch { setIncognito(!next); showToast('Could not save setting', 'error'); }
  };

  const applyTheme = async (t) => {
    setSelectedTheme(t.id);
    if (!user?.uid) return;
    try {
      await setDoc(doc(db, 'userSettings', user.uid), { profileTheme: t.id, updatedAt: serverTimestamp() }, { merge: true });
      showToast(`${t.label} theme saved!`, 'success');
    } catch { showToast('Could not save theme', 'error'); }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/profile/${user?.uid || ''}`;
    try {
      if (navigator.share) await navigator.share({ title: 'LynkApp', url });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); showToast('Profile link copied!', 'success'); }
    } catch { /* cancelled */ }
  };

  const PRIVACY_ITEMS = [
    { icon: '👁️', label: 'Account Privacy', desc: 'Control profile visibility', onClick: () => navigate('/settings') },
    { icon: '💾', label: 'Data Control', desc: 'Export & manage your data', onClick: () => navigate('/settings/data-privacy') },
    { icon: '🚫', label: 'Blocked Accounts', desc: 'Manage blocked users', onClick: () => navigate('/settings/blocked-users') },
    { icon: '🕵️', label: 'Incognito Mode', desc: 'Saved to your account settings', isToggle: true },
  ];

  const THEMES = [
    { id:'purple', color:'#6366f1', label:'Indigo' },
    { id:'pink', color:'#ec4899', label:'Rose' },
    { id:'blue', color:'#3b82f6', label:'Ocean' },
    { id:'green', color:'#10b981', label:'Emerald' },
    { id:'orange', color:'#f59e0b', label:'Amber' },
    { id:'red', color:'#ef4444', label:'Crimson' },
  ];

  return (
    <div style={{ background:'#0f172a', minHeight:'100vh', paddingBottom:'100px' }}>
      <div style={{ padding:'16px', borderBottom:'1px solid #1e293b', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <span style={{ fontSize:'20px', fontWeight:700, color:'#f1f5f9' }}>✨ Premium</span>
        <button onClick={handleShare} style={{ background:'none', border:'none', fontSize:'20px', cursor:'pointer' }}><WireIcon name="share" size={15} /></button>
      </div>

      {/* Hero Upgrade Banner */}
      <div style={{ margin:'16px', background:'linear-gradient(135deg,#f59e0b,#ec4899,#6366f1)', borderRadius:'24px', padding:'28px 20px', textAlign:'center', position:'relative', overflow:'hidden' }}>
        <div style={{ fontSize:'48px', marginBottom:'8px' }}>✨</div>
        <div style={{ fontWeight:900, color:'white', fontSize:'24px' }}>LynkApp Pro</div>
        <div style={{ color:'rgba(255,255,255,0.9)', fontSize:'14px', marginTop:'4px' }}>
          {loading ? 'Checking plan...' : isPremium ? `Active Plan: ${planName}` : isNativeIos() ? 'Current Plan: Free · Membership syncs with your account' : 'Current Plan: Free · Upgrade for Pro tools'}
        </div>
        <div style={{ marginTop:'20px', display:'flex', gap:'12px', justifyContent:'center', flexWrap:'wrap' }}>
          {(!isNativeIos() || isPremium) && (
            <button onClick={() => navigate(isPremium ? '/premium/manage' : '/premium/checkout')} style={{ background:'white', color:'#6366f1', border:'none', borderRadius:'20px', padding:'12px 28px', fontWeight:800, fontSize:'15px', cursor:'pointer' }}>
              {isPremium ? '⚙️ Manage Plan' : '⬆️ Upgrade Now'}
            </button>
          )}
          <button onClick={handleShare} style={{ background:'rgba(255,255,255,0.2)', color:'white', border:'1px solid rgba(255,255,255,0.4)', borderRadius:'20px', padding:'12px 20px', fontWeight:600, fontSize:'14px', cursor:'pointer' }}>
            <WireIcon name="share" size={15} /> Share
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', borderBottom:'1px solid #1e293b', margin:'0 0 4px' }}>
        {['Features','Privacy','Themes','Badges'].map(t => (
          <div key={t} style={{ flex:1, padding:'12px', textAlign:'center', fontSize:'13px', fontWeight:activeTab===t?700:500, color:activeTab===t?'#f59e0b':'#64748b', borderBottom:activeTab===t?'2px solid #f59e0b':'2px solid transparent', cursor:'pointer' }} onClick={() => setActiveTab(t)}>{t}</div>
        ))}
      </div>

      <div style={{ padding:'16px' }}>
        {/* Features Tab */}
        {activeTab === 'Features' && (
          <>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px', marginBottom:'16px' }}>
              {PREMIUM_FEATURES.map(f => (
                <div key={f.label} style={{ background:'#1e293b', borderRadius:'16px', padding:'14px' }}>
                  <div style={{ fontSize:'24px', marginBottom:'6px' }}>{f.icon}</div>
                  <div style={{ fontWeight:700, color:'#f1f5f9', fontSize:'13px' }}>{f.label}</div>
                  <div style={{ color:'#64748b', fontSize:'11px', marginTop:'4px', lineHeight:'1.3' }}>{f.desc}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop:'16px', background:'#1e293b', borderRadius:'16px', padding:'16px' }}>
              <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:'12px' }}>🎧 Priority Support</div>
              <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
                <button onClick={() => navigate('/help/ticket')} style={{ background:'#0f172a', color:'#e2e8f0', border:'1px solid #334155', borderRadius:'20px', padding:'8px 14px', fontSize:'12px', cursor:'pointer' }}>🎫 Submit Support Ticket</button>
                <button onClick={() => navigate('/help')} style={{ background:'#0f172a', color:'#e2e8f0', border:'1px solid #334155', borderRadius:'20px', padding:'8px 14px', fontSize:'12px', cursor:'pointer' }}>📚 Help Center</button>
                <button onClick={() => navigate('/feedback')} style={{ background:'#0f172a', color:'#e2e8f0', border:'1px solid #334155', borderRadius:'20px', padding:'8px 14px', fontSize:'12px', cursor:'pointer' }}><WireIcon name="bulb" size={15} /> Feedback</button>
              </div>
            </div>
          </>
        )}

        {/* Privacy Tab */}
        {activeTab === 'Privacy' && (
          <>
            {PRIVACY_ITEMS.map((item) => (
              <div key={item.label} style={{ display:'flex', alignItems:'center', gap:'14px', padding:'14px', background:'#1e293b', borderRadius:'14px', marginBottom:'8px', cursor:'pointer' }} onClick={item.isToggle ? toggleIncognito : item.onClick}>
                <div style={{ width:'44px', height:'44px', borderRadius:'12px', background:'rgba(99,102,241,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'20px' }}>{item.icon}</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:700, color:'#f1f5f9', fontSize:'14px' }}>{item.label}</div>
                  <div style={{ color:'#64748b', fontSize:'12px', marginTop:'2px' }}>{item.desc}</div>
                </div>
                {item.isToggle ? (
                  <div style={{ width:'44px', height:'24px', borderRadius:'12px', background:incognito?'#6366f1':'#334155', position:'relative', transition:'background 0.2s', flexShrink:0 }}>
                    <div style={{ position:'absolute', top:'3px', left:incognito?'22px':'3px', width:'18px', height:'18px', borderRadius:'50%', background:'white', transition:'left 0.2s' }} />
                  </div>
                ) : (
                  <span style={{ color:'#475569', fontSize:'18px' }}>›</span>
                )}
              </div>
            ))}
          </>
        )}

        {/* Themes Tab */}
        {activeTab === 'Themes' && (
          <>
            <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:'12px' }}>🎨 Profile Themes (Synced)</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px', marginBottom:'16px' }}>
              {THEMES.map(t => (
                <div key={t.id} onClick={() => applyTheme(t)} style={{ background: selectedTheme===t.id ? t.color+'33' : '#1e293b', borderRadius:'14px', padding:'16px', display:'flex', flexDirection:'column', alignItems:'center', gap:'8px', cursor:'pointer', border: selectedTheme===t.id ? `2px solid ${t.color}` : '2px solid transparent' }}>
                  <div style={{ width:'36px', height:'36px', borderRadius:'50%', background:t.color }} />
                  <div style={{ color: selectedTheme===t.id ? t.color : '#94a3b8', fontSize:'12px', fontWeight:600 }}>{t.label}</div>
                  {selectedTheme===t.id && <div style={{ fontSize:'14px', color:'#f1f5f9' }}>✓</div>}
                </div>
              ))}
            </div>
          </>
        )}

        {/* Badges Tab */}
        {activeTab === 'Badges' && (
          <>
            <div style={{ fontWeight:700, color:'#f1f5f9', marginBottom:'12px' }}>🎖️ Your Badges ({badges.filter(b => b.unlocked).length}/{badges.length} earned)</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
              {badges.map((b) => (
                <div key={b.name} style={{ background:'#1e293b', borderRadius:'14px', padding:'14px', textAlign:'center', opacity: b.unlocked ? 1 : 0.45 }}>
                  <div style={{ fontSize:'28px' }}>{b.icon}</div>
                  <div style={{ color:b.unlocked?'#f1f5f9':'#64748b', fontSize:'11px', marginTop:'6px', fontWeight:600 }}>{b.name}</div>
                  <div style={{ color:b.unlocked?'#10b981':'#64748b', fontSize:'10px', marginTop:'2px' }}>{b.unlocked ? 'Earned' : 'Locked'}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Quick Tools */}
        <div style={{ marginTop:'16px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px' }}>
          <button onClick={() => navigate('/creator/analytics')} style={{ background:'#1e293b', color:'#e2e8f0', border:'1px solid #334155', borderRadius:'14px', padding:'12px', fontSize:'13px', fontWeight:600, cursor:'pointer' }}><WireIcon name="chart" size={15} /> Creator Analytics</button>
          <button onClick={() => navigate('/wallet')} style={{ background:'#1e293b', color:'#e2e8f0', border:'1px solid #334155', borderRadius:'14px', padding:'12px', fontSize:'13px', fontWeight:600, cursor:'pointer' }}><WireIcon name="dollar" size={15} /> Wallet & Coins</button>
        </div>
      </div>
    </div>
  );
}
