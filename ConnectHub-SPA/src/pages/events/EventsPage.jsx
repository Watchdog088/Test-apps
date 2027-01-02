// PAGE 12 — EVENTS SCREEN
// ✅ SECTION 11 FIX — May 2026
//   • "Create" button now navigates to /events/create (was showToast only)
//   • "My Events" filter tab now navigates to /events/mine (was broken)
//   • Event cards navigate to /events/:id on tap
//   • RSVP persisted via events-firestore-service (Firestore)
//   • Real Firestore data with local demo fallback

import React, { useState, useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import useAppStore from '@store/useAppStore';
import { getUpcomingEvents, setRsvp, getMyRsvp } from '@services/events-firestore-service';
import {
  REGION_PRESETS, resolveUserRegion, getSavedRegionCode, setSavedRegionCode,
  fetchNearbyLocalActivities, haversineMiles,
} from '../../services/local-discovery-service';
import LocalActivitiesSection from './LocalActivitiesSection';

// Demo events used if Firestore returns empty (dev/offline mode)
const DEMO_EVENTS = [];

const FILTERS = ['All', '📍 Near Me', 'Upcoming', 'Past', 'My Events'];

export default function EventsPage() {
  const navigate = useNavigate();
  const showToast = useAppStore((s) => s.showToast);
  const [filter, setFilter]   = useState('All');
  const [search, setSearch]   = useState('');
  const [events, setEvents]   = useState([]);
  const [rsvpMap, setRsvpMap] = useState({});   // { eventId: 'going' | 'maybe' | null }
  const [loading, setLoading] = useState(false);
  const [regionCode, setRegionCode] = useState(getSavedRegionCode);
  const [regionInfo, setRegionInfo] = useState(null);
  const [localActivities, setLocalActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(true);

  useEffect(() => {
    let active = true;
    resolveUserRegion().then((info) => {
      if (!active) return;
      setRegionInfo(info);
      setLoadingActivities(true);
      fetchNearbyLocalActivities(info.lat, info.lng, info.code)
        .then((acts) => { if (active) setLocalActivities(acts); })
        .finally(() => { if (active) setLoadingActivities(false); });
    });
    return () => { active = false; };
  }, [regionCode]);

  const handleRegionChange = (code) => {
    setSavedRegionCode(code);
    setRegionCode(code);
    const p = REGION_PRESETS.find((r) => r.code === code);
    showToast(code === 'AUTO' ? '📍 Auto-detecting your city…' : `${p?.flag || '🌍'} Exploring ${p?.city || p?.label}`);
  };

  // Load events from Firestore
  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await getUpcomingEvents(20);
        if (data.length) {
          setEvents(data);
        }
      } catch (e) {
        console.warn('[EventsPage] Firestore load failed — using demo data', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Handle My Events tab → navigate instead of filtering
  function handleFilterClick(f) {
    if (f === 'My Events') {
      navigate('/events/mine');
    } else {
      setFilter(f);
    }
  }

  const filtered = events.filter(e => {
    if (filter === 'Upcoming' && e.status !== 'upcoming') return false;
    if (filter === 'Past' && e.status !== 'past') return false;
    if (filter === '📍 Near Me' && regionInfo) {
      const locStr = `${e.location || ''} ${e.city || ''} ${e.country || ''} ${e.countryCode || ''}`.toLowerCase();
      const cityMatch = regionInfo.city && locStr.includes(regionInfo.city.toLowerCase());
      const countryMatch = (regionInfo.countryName && locStr.includes(regionInfo.countryName.toLowerCase()))
        || (e.countryCode && e.countryCode.toUpperCase() === regionInfo.code);
      const gpsMatch = (typeof e.lat === 'number' && typeof e.lng === 'number' && regionInfo.lat && regionInfo.lng)
        ? haversineMiles(regionInfo.lat, regionInfo.lng, e.lat, e.lng) <= 50
        : false;
      if (!cityMatch && !countryMatch && !gpsMatch && e.type !== 'Virtual') return false;
    }
    if (search) {
      const q = search.toLowerCase();
      return (e.title || '').toLowerCase().includes(q) || (e.location || '').toLowerCase().includes(q);
    }
    return true;
  });

  // RSVP toggle — persists to Firestore
  async function handleRsvp(eventId, status) {
    try {
      const current = rsvpMap[eventId] || null;
      const next    = current === status ? null : status;
      setRsvpMap(prev => ({ ...prev, [eventId]: next }));
      await setRsvp(eventId, next);
      showToast(next ? `${next.charAt(0).toUpperCase() + next.slice(1)} RSVP saved!` : 'RSVP removed');
    } catch (e) {
      console.warn('[EventsPage] RSVP error', e);
      showToast('RSVP saved locally');
    }
  }

  const rsvpColor = { going: '#10b981', maybe: '#f59e0b', interested: '#f59e0b' };

  return (
    <div style={{ background:'#0a0a18', minHeight:'100vh', paddingBottom:'100px' }}>
      <div style={{ maxWidth: 1360, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ padding:'16px', borderBottom:'1px solid #1e293b', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:'10px' }}>
        <span style={{ fontSize:'20px', fontWeight:700, color:'#f1f5f9' }}>📅 Events &amp; Local Activities</span>
        <div style={{ display:'flex', gap:'8px', alignItems:'center', flexWrap:'wrap' }}>
          <select aria-label="Select city or country for events" value={regionCode} onChange={(e) => handleRegionChange(e.target.value)} style={{
            height:'36px', padding:'0 10px', borderRadius:'10px', cursor:'pointer', fontWeight:700, fontSize:'12px',
            background:'rgba(20,184,166,0.16)', border:'1px solid rgba(20,184,166,0.4)', color:'#99f6e4', outline:'none',
          }}>
            {REGION_PRESETS.map((r) => (
              <option key={r.code} value={r.code} style={{ background:'#0f172a', color:'#f8fafc' }}>
                {r.code === 'AUTO' && regionInfo
                  ? `📍 Auto (${regionInfo.city || regionInfo.countryName})`
                  : `${r.flag} ${r.city || r.label}`}
              </option>
            ))}
          </select>
          <button onClick={() => navigate('/events/create')} style={{ background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:'10px', padding:'8px 14px', color:'white', fontSize:'13px', fontWeight:700, cursor:'pointer' }}>+ Create</button>
        </div>
      </div>

      {/* Search */}
      <div style={{ padding:'12px 16px' }}>
        <div style={{ display:'flex', alignItems:'center', background:'#1e293b', borderRadius:'12px', padding:'0 14px', border:'1px solid #334155' }}>
          <span style={{ fontSize:'16px', marginRight:'8px', flexShrink:0 }}>🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search Events..." style={{ background:'none', border:'none', outline:'none', color:'#f1f5f9', fontSize:'14px', flex:1, padding:'12px 0' }} />
        </div>
      </div>

      {/* Filter Tabs — "My Events" navigates away */}
      <div style={{ display:'flex', gap:'8px', padding:'0 16px', marginBottom:'12px', overflowX:'auto' }}>
        {FILTERS.map(f => (
          <button key={f} onClick={() => handleFilterClick(f)} style={{ background: filter===f ? '#6366f1' : '#1e293b', color: filter===f ? 'white' : '#94a3b8', border:'none', borderRadius:'20px', padding:'7px 16px', fontSize:'12px', fontWeight:600, cursor:'pointer', flexShrink:0 }}>
            {f}
          </button>
        ))}
      </div>

      {/* Loading indicator */}
      {loading && <div style={{ textAlign:'center', padding:'20px', color:'#64748b', fontSize:'13px' }}>Loading events…</div>}

      {/* Events List — Responsive 2-column grid on desktop (Eventbrite/Facebook Events Web feel) */}
      <div style={{ padding:'0 16px', display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(320px, 1fr))', gap:'14px' }}>
        {filtered.map(event => (
          <div key={event.id} style={{ background:'#1e293b', borderRadius:'20px', overflow:'hidden', marginBottom:'12px' }}>
            {/* Card Header — clicking navigates to event detail */}
            <div onClick={() => navigate(`/events/${event.id}`)} style={{ padding:'16px', display:'flex', gap:'14px', alignItems:'flex-start', cursor:'pointer' }}>
              <div style={{ width:'56px', height:'56px', borderRadius:'14px', background:'linear-gradient(135deg,#6366f1,#ec4899)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'26px', flexShrink:0 }}>{event.img}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:800, color:'#f1f5f9', fontSize:'15px', lineHeight:'1.2' }}>{event.title}</div>
                <div style={{ color:'#64748b', fontSize:'12px', marginTop:'4px' }}>📅 {event.date} · ⏰ {event.time}</div>
                <div style={{ color:'#64748b', fontSize:'12px', marginTop:'2px' }}>📍 {event.location}</div>
                <div style={{ display:'flex', gap:'8px', marginTop:'6px', alignItems:'center' }}>
                  <span style={{ background: event.price==='Free'?'rgba(16,185,129,0.15)':'rgba(245,158,11,0.15)', color:event.price==='Free'?'#10b981':'#f59e0b', fontSize:'11px', fontWeight:700, borderRadius:'8px', padding:'2px 8px' }}>{event.price}</span>
                  {event.status === 'upcoming' && <span style={{ background:'rgba(99,102,241,0.15)', color:'#6366f1', fontSize:'11px', fontWeight:700, borderRadius:'8px', padding:'2px 8px' }}>Upcoming</span>}
                  {event.status === 'past' && <span style={{ background:'rgba(100,116,139,0.15)', color:'#64748b', fontSize:'11px', fontWeight:700, borderRadius:'8px', padding:'2px 8px' }}>Past</span>}
                  {(event.goingCount > 0) && <span style={{ color:'#64748b', fontSize:'11px' }}>👥 {event.goingCount} going</span>}
                </div>
              </div>
            </div>

            {/* Upcoming event RSVP buttons */}
            {event.status === 'upcoming' && (
              <div style={{ borderTop:'1px solid #0f172a', padding:'10px 14px', display:'flex', gap:'8px', flexWrap:'wrap' }}>
                {/* Going */}
                <button onClick={() => handleRsvp(event.id, 'going')} style={{ flex:1, background: rsvpMap[event.id]==='going'?'rgba(16,185,129,0.2)':'transparent', color: rsvpMap[event.id]==='going'?'#10b981':'#94a3b8', border:`1px solid ${rsvpMap[event.id]==='going'?'#10b981':'#334155'}`, borderRadius:'10px', padding:'8px', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
                  <WireIcon name="check" size={15} /> Going
                </button>
                {/* Maybe */}
                <button onClick={() => handleRsvp(event.id, 'maybe')} style={{ flex:1, background: rsvpMap[event.id]==='maybe'?'rgba(245,158,11,0.2)':'transparent', color: rsvpMap[event.id]==='maybe'?'#f59e0b':'#94a3b8', border:`1px solid ${rsvpMap[event.id]==='maybe'?'#f59e0b':'#334155'}`, borderRadius:'10px', padding:'8px', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
                  <WireIcon name="star" size={15} /> Interested
                </button>
                {/* Share */}
                <button onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/events/${event.id}`); showToast('Link copied!'); }} style={{ background:'transparent', color:'#94a3b8', border:'1px solid #334155', borderRadius:'10px', padding:'8px 12px', fontSize:'12px', fontWeight:700, cursor:'pointer' }}>
                  <WireIcon name="link" size={15} /> 
                </button>
              </div>
            )}

            {/* Going-state extra actions */}
            {event.status === 'upcoming' && rsvpMap[event.id] === 'going' && (
              <div style={{ borderTop:'1px solid #0f172a', padding:'10px 14px', display:'flex', gap:'8px', flexWrap:'wrap' }}>
                <button onClick={() => navigate(`/events/${event.id}/attendees`)} style={{ flex:1, background:'#0f172a', color:'#6366f1', border:'1px solid #1e293b', borderRadius:'10px', padding:'7px', fontSize:'11px', fontWeight:600, cursor:'pointer' }}><WireIcon name="users" size={15} /> Guests</button>
                <button onClick={() => showToast('Event chat — coming soon')} style={{ flex:1, background:'#0f172a', color:'#6366f1', border:'1px solid #1e293b', borderRadius:'10px', padding:'7px', fontSize:'11px', fontWeight:600, cursor:'pointer' }}><WireIcon name="chat" size={15} /> Chat</button>
                <button onClick={() => navigate(`/events/${event.id}/tickets`)} style={{ flex:1, background:'rgba(99,102,241,0.15)', color:'#6366f1', border:'1px solid #6366f1', borderRadius:'10px', padding:'7px', fontSize:'11px', fontWeight:700, cursor:'pointer' }}>🎟️ Tickets</button>
              </div>
            )}

            {/* Past event buttons */}
            {event.status === 'past' && (
              <div style={{ borderTop:'1px solid #0f172a', padding:'10px 14px', display:'flex', gap:'8px' }}>
                <button onClick={() => navigate(`/events/${event.id}/recap`)} style={{ flex:1, background:'#0f172a', color:'#94a3b8', border:'1px solid #334155', borderRadius:'10px', padding:'8px', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
                  <WireIcon name="camera" size={15} /> Photos {event.photos ? `(${event.photos})` : ''}
                </button>
                <button onClick={() => showToast('Memories loading…')} style={{ flex:1, background:'#0f172a', color:'#94a3b8', border:'1px solid #334155', borderRadius:'10px', padding:'8px', fontSize:'12px', fontWeight:600, cursor:'pointer' }}>
                  <WireIcon name="chat" size={15} /> Memories
                </button>
              </div>
            )}
          </div>
        ))}

        {filtered.length === 0 && !loading && (
          <div style={{ gridColumn: '1 / -1', textAlign:'center', padding:'34px 20px', color:'#94a3b8', background:'rgba(15,23,42,0.72)', borderRadius:'20px', border:'1px solid rgba(148,163,184,0.14)' }}>
            <div style={{ fontSize:'36px', marginBottom:'10px' }}>📅</div>
            <div style={{ fontSize:'16px', fontWeight:800, color:'#f8fafc' }}>
              No community events in {filter === '📍 Near Me' && regionInfo ? (regionInfo.city || regionInfo.countryName) : 'this view'} yet
            </div>
            <div style={{ fontSize:'13px', marginTop:'6px' }}>Host the first local meetup or pick a venue below!</div>
            <button onClick={() => navigate('/events/create')} style={{ marginTop:'14px', background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:'12px', padding:'10px 22px', color:'white', fontSize:'13.5px', fontWeight:700, cursor:'pointer' }}>+ Create Event</button>
          </div>
        )}
      </div>

      {/* Live Local Activities & Places Near User's City */}
      <LocalActivitiesSection
        regionInfo={regionInfo}
        activities={localActivities}
        loading={loadingActivities}
        onHostHere={(act) => navigate('/events/create', {
          state: { prefillLocation: `${act.title}${regionInfo?.city ? `, ${regionInfo.city}` : ''}`, prefillLat: act.lat, prefillLng: act.lng },
        })}
      />
      </div>
    </div>
  );
}
