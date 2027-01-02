// MapViewModal.jsx — v2 Interactive Leaflet + OpenStreetMap Map with GPS & Price-Bubble Markers
import React, { useState, useEffect, useRef } from 'react';
import WireIcon from '@components/common/WireIcon';
import { resolveUserRegion } from '../../services/local-discovery-service';

const CITY_COORDS = {
  brooklyn: [40.678, -73.944], nyc: [40.713, -74.006], 'new york': [40.713, -74.006],
  'los angeles': [34.052, -118.244], austin: [30.267, -97.743], portland: [45.523, -122.677],
  chicago: [41.878, -87.630], seattle: [47.608, -122.335], denver: [39.739, -104.990],
  nashville: [36.162, -86.781], boston: [42.361, -71.057], phoenix: [33.449, -112.074],
  'san diego': [32.716, -117.163], miami: [25.774, -80.194], atlanta: [33.749, -84.388],
  washington: [38.907, -77.037], dc: [38.907, -77.037], arlington: [38.881, -77.091],
  london: [51.507, -0.128], toronto: [43.653, -79.383], lagos: [6.524, 3.379],
  accra: [5.603, -0.187], johannesburg: [-26.204, 28.047], kingston: [18.018, -76.809],
  sydney: [-33.868, 151.209], paris: [48.857, 2.352], berlin: [52.520, 13.405],
  'sao paulo': [-23.550, -46.633], rio: [-22.907, -43.173], 'buenos aires': [-34.603, -58.381],
  bogota: [4.711, -74.072], lima: [-12.046, -77.043], santiago: [-33.449, -70.669],
};

function resolveCoords(item, idx) {
  if (typeof item.lat === 'number' && typeof item.lng === 'number') return [item.lat, item.lng];
  const loc = String(item.location || '').toLowerCase();
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    if (loc.includes(city)) {
      const jitter = ((idx % 7) - 3) * 0.008;
      return [coords[0] + jitter, coords[1] - jitter];
    }
  }
  const offset = ((idx % 9) - 4) * 0.015;
  return [38.907 + offset, -77.037 + offset * 0.8];
}

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((resolve, reject) => {
    if (!document.getElementById('leaflet-css-v2')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css-v2';
      link.rel = 'stylesheet';
      link.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const existing = document.getElementById('leaflet-js-v2');
    if (existing) { existing.addEventListener('load', () => resolve(window.L)); return; }
    const s = document.createElement('script');
    s.id = 'leaflet-js-v2';
    s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => resolve(window.L);
    s.onerror = () => reject(new Error('Failed to load Leaflet'));
    document.head.appendChild(s);
  });
}

export default function MapViewModal({ open, onClose, products, onSelectItem }) {
  const [selected, setSelected] = useState(null);
  const [userPos, setUserPos] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const mapElRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const items = (products || []).slice(0, 40);

    Promise.all([loadLeaflet(), resolveUserRegion().catch(() => null)]).then(([L, reg]) => {
      if (cancelled || !mapElRef.current || !L) return;
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
      const defaultCenter = (reg?.lat && reg?.lng) ? [reg.lat, reg.lng] : [38.907, -77.037];
      const map = L.map(mapElRef.current, { zoomControl: true }).setView(defaultCenter, reg?.city ? 11 : 4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 18 }).addTo(map);
      const bounds = [];
      items.forEach((item, idx) => {
        const [lat, lng] = resolveCoords(item, idx);
        bounds.push([lat, lng]);
        const isBoosted = Boolean(item.boosted && (!item.boostedUntil || new Date(item.boostedUntil) > new Date()));
        const icon = L.divIcon({
          className: 'lynk-map-pin',
          html: `<div style="background:${isBoosted ? 'linear-gradient(135deg,#f59e0b,#ec4899)' : 'linear-gradient(135deg,#6366f1,#ec4899)'};color:#fff;font-weight:800;font-size:12px;padding:4px 9px;border-radius:14px;border:2px solid #0f172a;box-shadow:0 4px 12px rgba(0,0,0,0.45);white-space:nowrap;transform:translate(-50%,-50%);">${isBoosted ? '⚡ ' : ''}$${Number(item.price || 0).toFixed(0)}</div>`,
          iconSize: [0, 0],
        });
        L.marker([lat, lng], { icon }).addTo(map).on('click', () => setSelected(item));
      });
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
      else if (bounds.length === 1) map.setView(bounds[0], 12);
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition((pos) => {
          if (cancelled || !mapRef.current) return;
          const coords = [pos.coords.latitude, pos.coords.longitude];
          setUserPos(coords);
          L.circleMarker(coords, { radius: 8, color: '#38bdf8', fillColor: '#0ea5e9', fillOpacity: 0.9, weight: 3 }).addTo(mapRef.current).bindTooltip('You');
        }, () => {});
      }
      mapRef.current = map;
      setMapReady(true);
    }).catch(() => {});

    return () => {
      cancelled = true;
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
      setMapReady(false);
    };
  }, [open, products]);

  if (!open) return null;
  const items = (products || []).slice(0, 40);
  const handleClose = () => { setSelected(null); onClose(); };

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.93)', zIndex:300, display:'flex', flexDirection:'column' }}>
      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'14px 20px', background:'#1e293b', borderBottom:'1px solid #334155', flexShrink:0 }}>
        <div>
          <span style={{ fontWeight:700, fontSize:'16px', color:'#f1f5f9' }}>🗺️ Interactive Map</span>
          <span style={{ marginLeft:'10px', fontSize:'12px', color:'#94a3b8' }}>{items.length} listings</span>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {userPos && (
            <button onClick={() => mapRef.current?.setView(userPos, 11)} style={{ background:'rgba(56,189,248,0.18)', border:'1px solid #38bdf8', borderRadius:10, padding:'5px 10px', color:'#7dd3fc', fontSize:12, fontWeight:700, cursor:'pointer' }}><WireIcon name="pin" size={15} /> Near Me</button>
          )}
          <button style={{ background:'none', border:'none', color:'#94a3b8', fontSize:'20px', cursor:'pointer' }} onClick={handleClose}><WireIcon name="x" size={15} /></button>
        </div>
      </div>

      {/* Interactive Leaflet Map Container */}
      <div style={{ flex:1, position:'relative', overflow:'hidden', minHeight:0 }}>
        <div ref={mapElRef} style={{ width:'100%', height:'100%' }} />
        {!mapReady && (
          <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', color:'#94a3b8', background:'#0f172a' }}>
            ⏳ Loading interactive OpenStreetMap…
          </div>
        )}
      </div>

      {/* Bottom panel */}
      {selected ? (
        <div style={{ background:'#1e293b', borderTop:'1px solid #334155', padding:'14px 16px', display:'flex', alignItems:'center', gap:'12px', flexShrink:0 }}>
          <div style={{ width:'52px', height:'52px', borderRadius:'12px', background:'#0f172a', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'24px', flexShrink:0, border:'1px solid #334155' }}>
            {selected.emoji || '📦'}
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontWeight:700, fontSize:'14px', color:'#f1f5f9', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
              {selected.title}
            </div>
            <div style={{ display:'flex', gap:'10px', alignItems:'center', marginTop:'4px' }}>
              <span style={{ color:'#10b981', fontWeight:800, fontSize:'16px' }}>{'$' + selected.price}</span>
              <span style={{ color:'#64748b', fontSize:'11px' }}>{'📍 ' + (selected.distance || '< 2 mi away')}</span>
              <span style={{ color:'#64748b', fontSize:'11px' }}>{selected.seller}</span>
            </div>
          </div>
          <button
            onClick={() => { handleClose(); if (onSelectItem) onSelectItem(selected); }}
            style={{ background:'linear-gradient(135deg,#6366f1,#ec4899)', border:'none', borderRadius:'10px', padding:'10px 16px', color:'white', fontWeight:700, fontSize:'12px', cursor:'pointer', flexShrink:0 }}>
            View →
          </button>
        </div>
      ) : (
        <div style={{ background:'#1e293b', borderTop:'1px solid #334155', padding:'12px 16px', flexShrink:0 }}>
          {/* Horizontal scroll of nearby listings */}
          <div style={{ fontSize:'11px', color:'#64748b', marginBottom:'10px', fontWeight:600 }}>TAP A PIN TO VIEW DETAILS</div>
          <div style={{ display:'flex', gap:'10px', overflowX:'auto', paddingBottom:'4px' }}>
            {items.map((item) => (
              <div key={item.id} onClick={() => setSelected(item)}
                style={{ flexShrink:0, background:'#0f172a', borderRadius:'12px', padding:'10px 12px', border:'1px solid #1e293b', cursor:'pointer', minWidth:'120px', textAlign:'center' }}>
                <div style={{ fontSize:'22px', marginBottom:'4px' }}>{item.emoji || '📦'}</div>
                <div style={{ fontSize:'11px', color:'#94a3b8', marginBottom:'2px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'100px' }}>{item.title}</div>
                <div style={{ color:'#10b981', fontWeight:800, fontSize:'13px' }}>{'$' + item.price}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
