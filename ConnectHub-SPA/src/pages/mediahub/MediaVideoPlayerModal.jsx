import React, { useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { formatNewsTime } from '../../services/media-news-service';

export default function MediaVideoPlayerModal({
  video, isSaved, onClose, onToggleSave, onShareToSoapbox, onCopyLink,
}) {
  useEffect(() => {
    if (!video) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [video, onClose]);

  if (!video) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-label={video.title}
      style={{
        position: 'fixed', inset: 0, zIndex: 1200,
        background: 'rgba(2, 6, 23, 0.86)',
        backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '900px', maxHeight: '92vh', overflowY: 'auto',
          background: 'rgba(15, 23, 42, 0.96)',
          border: '1px solid rgba(129, 140, 248, 0.3)',
          borderRadius: '22px', overflow: 'hidden',
          boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65)',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
          padding: '12px 16px', borderBottom: '1px solid rgba(148,163,184,0.14)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <span style={{
              background: 'linear-gradient(135deg,#ef4444,#ec4899)', color: '#fff',
              fontSize: '10px', fontWeight: 800, padding: '3px 8px', borderRadius: '999px', flexShrink: 0,
            }}>▶ NEWS VIDEO</span>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {video.source}
            </span>
          </div>
          <button onClick={onClose} aria-label="Close video player" style={{
            width: '32px', height: '32px', borderRadius: '50%', border: '1px solid rgba(148,163,184,0.2)',
            background: 'rgba(30,41,59,0.8)', color: '#f1f5f9', fontSize: '16px', cursor: 'pointer',
          }}><WireIcon name="x" size={15} /></button>
        </div>

        <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', background: '#000' }}>
          <iframe
            title={video.title}
            src={`https://www.youtube.com/embed/${video.videoId}?autoplay=1&rel=0`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
          />
        </div>

        <div style={{ padding: '18px 20px 20px' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '19px', fontWeight: 800, color: '#f8fafc', lineHeight: 1.35 }}>
            {video.title}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#94a3b8', marginBottom: '12px' }}>
            <span style={{ fontWeight: 700, color: '#c7d2fe' }}>{video.source}</span>
            <span>•</span>
            <span>{formatNewsTime(video.publishedAt)}</span>
          </div>
          {video.summary && (
            <p style={{ margin: '0 0 16px', fontSize: '13.5px', lineHeight: 1.6, color: '#94a3b8' }}>
              {video.summary}
            </p>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={() => onShareToSoapbox(video)} style={{
              padding: '10px 16px', borderRadius: '12px', border: 'none', cursor: 'pointer',
              background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontWeight: 800, fontSize: '13px',
            }}><WireIcon name="megaphone" size={15} /> Discuss on Soapbox</button>
            <button onClick={() => onToggleSave(video)} style={{
              padding: '10px 14px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, fontSize: '13px',
              border: isSaved ? '1px solid #ec4899' : '1px solid rgba(148,163,184,0.22)',
              background: isSaved ? 'rgba(236,72,153,0.18)' : 'rgba(30,41,59,0.75)',
              color: isSaved ? '#f9a8d4' : '#e2e8f0',
            }}>{isSaved ? '🔖 Saved' : '🔖 Save Video'}</button>
            <button onClick={() => onCopyLink(video)} style={{
              padding: '10px 14px', borderRadius: '12px', border: '1px solid rgba(148,163,184,0.22)',
              background: 'rgba(30,41,59,0.75)', color: '#cbd5e1', fontWeight: 700, fontSize: '13px', cursor: 'pointer',
            }}><WireIcon name="link" size={15} /> Copy Link</button>
            <a href={video.url} target="_blank" rel="noopener noreferrer" style={{
              padding: '10px 14px', borderRadius: '12px', border: '1px solid rgba(148,163,184,0.22)',
              background: 'rgba(15,23,42,0.75)', color: '#94a3b8', fontWeight: 700, fontSize: '13px', textDecoration: 'none',
            }}>↗ YouTube</a>
          </div>
        </div>
      </div>
    </div>
  );
}
