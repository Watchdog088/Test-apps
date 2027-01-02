import React, { useEffect } from 'react';
import WireIcon from '@components/common/WireIcon';
import { formatNewsTime } from '../../services/media-news-service';

export default function MediaArticleModal({
  article, isSaved, onClose, onToggleSave, onShareToSoapbox, onCopyLink,
}) {
  useEffect(() => {
    if (!article) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [article, onClose]);

  if (!article) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-label={article.title}
      style={{
        position: 'fixed', inset: 0, zIndex: 1200,
        background: 'rgba(2, 6, 23, 0.84)',
        backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto',
          background: 'rgba(15, 23, 42, 0.96)',
          border: '1px solid rgba(148, 163, 184, 0.22)',
          borderRadius: '22px', overflow: 'hidden',
          boxShadow: '0 26px 64px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: article.image ? '280px' : '110px', background: 'linear-gradient(135deg,#1e1b4b,#0f172a)' }}>
          {article.image && (
            <img src={article.image} alt={article.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          )}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,23,42,0.95), transparent 55%)' }} />
          <button onClick={onClose} aria-label="Close article preview" style={{
            position: 'absolute', top: '12px', right: '12px', width: '34px', height: '34px', borderRadius: '50%',
            background: 'rgba(2,6,23,0.72)', border: '1px solid rgba(255,255,255,0.18)', color: '#fff', fontSize: '16px', cursor: 'pointer',
          }}><WireIcon name="x" size={15} /></button>
          <div style={{ position: 'absolute', bottom: '12px', left: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {article.sourceIcon && (
              <img src={article.sourceIcon} alt="" style={{ width: '18px', height: '18px', borderRadius: '4px', background: '#fff' }} />
            )}
            <span style={{ fontSize: '12px', fontWeight: 800, color: '#e2e8f0' }}>{article.source}</span>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>• {article.deskLabel || 'News'} • {formatNewsTime(article.publishedAt)}</span>
          </div>
        </div>

        <div style={{ padding: '18px 22px 24px' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '21px', fontWeight: 800, color: '#f8fafc', lineHeight: 1.35 }}>
            {article.title}
          </h2>
          <p style={{ margin: '0 0 20px', fontSize: '14.5px', lineHeight: 1.65, color: '#cbd5e1' }}>
            {article.summary || `Read the full report from ${article.source}, or share this headline directly onto LynkApp Soapbox to start a live discussion.`}
          </p>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <a href={article.url} target="_blank" rel="noopener noreferrer" style={{
              flex: '1 1 180px', textAlign: 'center', padding: '12px 18px', borderRadius: '12px',
              background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff',
              fontWeight: 800, fontSize: '13.5px', textDecoration: 'none',
              boxShadow: '0 8px 22px rgba(99,102,241,0.35)',
            }}>📖 Read Full Article ↗</a>
            <button onClick={() => onShareToSoapbox(article)} style={{
              padding: '12px 16px', borderRadius: '12px', border: '1px solid rgba(129,140,248,0.45)',
              background: 'rgba(99,102,241,0.16)', color: '#e0e7ff', fontWeight: 700, fontSize: '13px', cursor: 'pointer',
            }}><WireIcon name="megaphone" size={15} /> Soapbox</button>
            <button onClick={() => onToggleSave(article)} style={{
              padding: '12px 14px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, fontSize: '13px',
              border: isSaved ? '1px solid #ec4899' : '1px solid rgba(148,163,184,0.22)',
              background: isSaved ? 'rgba(236,72,153,0.18)' : 'rgba(30,41,59,0.75)',
              color: isSaved ? '#f9a8d4' : '#e2e8f0',
            }}>{isSaved ? '🔖 Saved' : '🔖 Save'}</button>
            <button onClick={() => onCopyLink(article)} style={{
              padding: '12px 14px', borderRadius: '12px', border: '1px solid rgba(148,163,184,0.22)',
              background: 'rgba(30,41,59,0.75)', color: '#cbd5e1', fontWeight: 700, fontSize: '13px', cursor: 'pointer',
            }}><WireIcon name="link" size={15} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
