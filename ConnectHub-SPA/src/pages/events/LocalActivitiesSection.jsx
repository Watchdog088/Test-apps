import React from 'react';

export default function LocalActivitiesSection({ regionInfo, activities, loading, onHostHere }) {
  const placeLabel = regionInfo?.city || regionInfo?.countryName || 'You';
  return (
    <section style={{ padding: '22px 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#f8fafc' }}>
            🗺️ Explore Local Activities &amp; Places Near {placeLabel}
          </h3>
          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
            Real nearby cultural venues, parks &amp; landmarks — tap any spot to get directions or host a community meetup.
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '14px' }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ borderRadius: '18px', overflow: 'hidden', background: 'rgba(15,23,42,0.72)', border: '1px solid rgba(148,163,184,0.14)', opacity: 0.5 }}>
              <div style={{ aspectRatio: '16 / 9', background: 'rgba(51,65,85,0.6)' }} />
              <div style={{ padding: '12px' }}>
                <div style={{ height: '14px', width: '70%', background: 'rgba(51,65,85,0.7)', borderRadius: '6px', marginBottom: '8px' }} />
                <div style={{ height: '11px', width: '90%', background: 'rgba(51,65,85,0.5)', borderRadius: '6px' }} />
              </div>
            </div>
          ))}
        </div>
      ) : activities.length === 0 ? null : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '14px' }}>
          {activities.map((act) => (
            <div key={act.id} style={{
              background: 'rgba(15,23,42,0.8)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
              border: '1px solid rgba(148,163,184,0.14)', borderRadius: '18px', overflow: 'hidden',
              display: 'flex', flexDirection: 'column',
            }}>
              <div style={{
                position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden',
                background: 'linear-gradient(135deg,#1e1b4b,#0b1120)', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {act.image
                  ? <img src={act.image} alt={act.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  : <span style={{ fontSize: '36px' }}>📍</span>}
                {act.distanceLabel && (
                  <span style={{
                    position: 'absolute', top: '9px', right: '9px', background: 'rgba(2,6,23,0.8)',
                    border: '1px solid rgba(255,255,255,0.14)', borderRadius: '8px', padding: '3px 8px',
                    fontSize: '10.5px', fontWeight: 700, color: '#6ee7b7',
                  }}>📍 {act.distanceLabel}</span>
                )}
              </div>
              <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '14.5px', color: '#f8fafc', marginBottom: '5px' }}>{act.title}</div>
                <p style={{
                  margin: '0 0 12px', fontSize: '12px', color: '#94a3b8', lineHeight: 1.5,
                  overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
                }}>{act.summary}</p>
                <div style={{ marginTop: 'auto', display: 'flex', gap: '8px' }}>
                  <button onClick={() => onHostHere(act)} style={{
                    flex: 1, padding: '8px 10px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                    background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: '11.5px', fontWeight: 700,
                  }}>+ Host Meetup Here</button>
                  <a href={act.lat && act.lng ? `https://www.google.com/maps/search/?api=1&query=${act.lat},${act.lng}` : act.url}
                    target="_blank" rel="noopener noreferrer" style={{
                      padding: '8px 11px', borderRadius: '10px', border: '1px solid rgba(148,163,184,0.22)',
                      background: 'rgba(30,41,59,0.7)', color: '#cbd5e1', fontSize: '11.5px', fontWeight: 700, textDecoration: 'none',
                    }}>Map ↗</a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
