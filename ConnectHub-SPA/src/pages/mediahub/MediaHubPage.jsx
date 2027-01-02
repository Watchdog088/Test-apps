// MediaHubPage.jsx — LynkApp Media Center (World News, Celebrity, Sports, Articles & Live Videos)
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import WireIcon from '@components/common/WireIcon';
import { useNavigate } from 'react-router-dom';
import useAppStore from '@store/useAppStore';
import {
  NEWS_DESKS, fetchAllNewsDesks, fetchNewsVideos,
  loadSavedMedia, persistSavedMedia,
} from '../../services/media-news-service';
import {
  REGION_PRESETS, resolveUserRegion, getSavedRegionCode, setSavedRegionCode,
} from '../../services/local-discovery-service';
import MediaCenterSidebar from './MediaCenterSidebar';
import MediaHeroLeadCard from './MediaHeroLeadCard';
import MediaNewsCard from './MediaNewsCard';
import MediaVideoPlayerModal from './MediaVideoPlayerModal';
import MediaArticleModal from './MediaArticleModal';

export default function MediaHubPage() {
  const navigate = useNavigate();
  const showToast = useAppStore((s) => s.showToast);

  const [winW, setWinW] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  useEffect(() => {
    const onR = () => setWinW(window.innerWidth);
    window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  }, []);
  const isDesktop = winW >= 1080;

  const [desk, setDesk] = useState('top');
  const [format, setFormat] = useState('all'); // 'all' | 'articles' | 'videos' | 'saved'
  const [regionCode, setRegionCode] = useState(getSavedRegionCode);
  const [regionInfo, setRegionInfo] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [desksData, setDesksData] = useState({
    top: [], local: [], politics: [], world: [], gaming: [], fitness: [], celebrity: [], sports: [], business: [], science: [],
  });
  const [videos, setVideos] = useState([]);
  const [loadingNews, setLoadingNews] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [savedItems, setSavedItems] = useState(loadSavedMedia);
  const [activeVideo, setActiveVideo] = useState(null);
  const [activeArticle, setActiveArticle] = useState(null);
  const [visibleArticles, setVisibleArticles] = useState(12);

  useEffect(() => {
    let active = true;
    resolveUserRegion().then((info) => { if (active) setRegionInfo(info); });
    return () => { active = false; };
  }, [regionCode]);

  const handleRegionChange = (nextCode) => {
    setSavedRegionCode(nextCode);
    setRegionCode(nextCode);
    const preset = REGION_PRESETS.find((r) => r.code === nextCode);
    showToast?.(nextCode === 'AUTO' ? '📍 Auto-detecting your region…' : `${preset?.flag || '🌍'} Switched to ${preset?.label || nextCode}`);
  };

  const [lastUpdated, setLastUpdated] = useState(null);

  const loadArticles = useCallback(async (force = false, reg = regionInfo, silent = false) => {
    if (!silent) setLoadingNews(true);
    try {
      const data = await fetchAllNewsDesks(force, reg);
      setDesksData(data);
      setLastUpdated(data?.fetchedAt ? new Date(data.fetchedAt) : new Date());
    } finally {
      if (!silent) setLoadingNews(false);
    }
  }, [regionInfo]);

  const loadVideos = useCallback(async (deskId, q = '', force = false, reg = regionInfo) => {
    setLoadingVideos(true);
    try {
      const vids = await fetchNewsVideos(deskId, q, force, reg);
      setVideos(vids);
    } finally {
      setLoadingVideos(false);
    }
  }, [regionInfo]);

  useEffect(() => { if (regionInfo) loadArticles(false, regionInfo, false); }, [regionInfo, loadArticles]);
  useEffect(() => { if (regionInfo) loadVideos(desk, searchQuery, false, regionInfo); setVisibleArticles(12); }, [desk, searchQuery, regionInfo, loadVideos]);

  // Quiet $0 background refresh for news articles every 15 min (only when tab is visible; YouTube stays cached)
  useEffect(() => {
    if (!regionInfo) return undefined;
    const id = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        loadArticles(true, regionInfo, true);
      }
    }, 15 * 60 * 1000);
    return () => clearInterval(id);
  }, [regionInfo, loadArticles]);

  const savedIds = useMemo(() => new Set(savedItems.map((i) => i.id)), [savedItems]);
  const activeDeskMeta = NEWS_DESKS.find((d) => d.id === desk) || NEWS_DESKS[0];

  const filteredArticles = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    const list = q
      ? Object.values(desksData).filter(Array.isArray).flat()
      : (desksData[desk] || []);
    const seen = new Set();
    return list.filter((it) => {
      if (!it?.id || seen.has(it.id)) return false;
      seen.add(it.id);
      if (!q) return true;
      return (it.title || '').toLowerCase().includes(q)
        || (it.source || '').toLowerCase().includes(q)
        || (it.summary || '').toLowerCase().includes(q)
        || (it.deskLabel || '').toLowerCase().includes(q);
    });
  }, [desksData, desk, searchInput]);

  const countsByDesk = useMemo(() => {
    const out = {};
    for (const d of NEWS_DESKS) out[d.id] = (desksData[d.id] || []).length;
    return out;
  }, [desksData]);

  const toggleSave = (item) => {
    setSavedItems((prev) => {
      const exists = prev.some((x) => x.id === item.id);
      const next = exists ? prev.filter((x) => x.id !== item.id) : [item, ...prev];
      persistSavedMedia(next);
      showToast?.(exists ? 'Removed from Saved' : '🔖 Saved to Media Center');
      return next;
    });
  };

  const handleOpenItem = (item) => {
    if (item.kind === 'video') setActiveVideo(item);
    else setActiveArticle(item);
  };

  const handleShareToSoapbox = (item) => {
    const tagMap = { sports: '#Sports', fitness: '#Fitness', celebrity: '#Entertainment', world: '#WorldNews', gaming: '#GamingNews', politics: '#Politics' };
    const tag = tagMap[item.desk] || '#News';
    const prefill = `${item.title} — via ${item.source} ${tag}\n${item.url}`;
    setActiveArticle(null);
    setActiveVideo(null);
    navigate('/soapbox', { state: { prefill } });
  };

  const handleCopyLink = (item) => {
    navigator.clipboard?.writeText(item.url || '').then(() => showToast?.('🔗 Link copied!')).catch(() => {});
  };

  const handleRefresh = () => {
    loadArticles(true, regionInfo);
    loadVideos(desk, searchQuery, true, regionInfo);
    showToast?.('🔄 Refreshing live news & videos…');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
  };

  const leadStory = filteredArticles[0] || null;
  const gridArticles = format === 'all' && leadStory && !searchInput.trim()
    ? filteredArticles.slice(1, visibleArticles + 1)
    : filteredArticles.slice(0, visibleArticles);

  const skeletons = (n = 6) => Array.from({ length: n }, (_, i) => (
    <div key={i} style={{ background: 'rgba(15,23,42,0.72)', borderRadius: '18px', overflow: 'hidden', border: '1px solid rgba(148,163,184,0.12)', opacity: 0.5 }}>
      <div style={{ width: '100%', aspectRatio: '16 / 10', background: 'rgba(51,65,85,0.6)' }} />
      <div style={{ padding: '14px' }}>
        <div style={{ height: '12px', width: '40%', background: 'rgba(51,65,85,0.7)', borderRadius: '6px', marginBottom: '10px' }} />
        <div style={{ height: '14px', width: '90%', background: 'rgba(51,65,85,0.7)', borderRadius: '6px', marginBottom: '8px' }} />
        <div style={{ height: '12px', width: '65%', background: 'rgba(51,65,85,0.5)', borderRadius: '6px' }} />
      </div>
    </div>
  ));

  return (
    <div style={{ background: 'var(--bg, #0b1120)', minHeight: '100%', paddingBottom: 'calc(90px + env(safe-area-inset-bottom, 0px))', color: '#f1f5f9' }}>
      {/* Sticky Frosted Command Bar */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 20, padding: '12px 18px',
        background: 'rgba(11, 17, 32, 0.86)', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
      }}>
        <div style={{ maxWidth: '1480px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              fontSize: '20px', fontWeight: 900, letterSpacing: '-0.02em',
              background: 'linear-gradient(135deg,#818cf8,#ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
            }}>🎬 Media Center</span>
            <span style={{
              fontSize: '10.5px', fontWeight: 800, color: '#fca5a5', padding: '3px 9px', borderRadius: '999px',
              background: 'rgba(239,68,68,0.16)', border: '1px solid rgba(239,68,68,0.35)',
            }}>🔴 LIVE NEWS & VIDEO</span>
            {isDesktop && (
              <span style={{
                fontSize: '10.5px', fontWeight: 700, color: '#6ee7b7', padding: '3px 9px', borderRadius: '999px',
                background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.3)',
              }}>✓ Real Newsrooms{lastUpdated ? ` · Updated ${lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}</span>
            )}
          </div>

          <form onSubmit={handleSearchSubmit} style={{
            flex: '1 1 260px', maxWidth: '520px', display: 'flex', alignItems: 'center', gap: '8px',
            background: 'rgba(15,23,42,0.82)', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '999px', padding: '7px 12px',
          }}>
            <span style={{ fontSize: '14px', color: '#64748b' }}>🔍</span>
            <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search politics, gaming, world news, celebrity, sports, videos…" aria-label="Search news and videos"
              style={{ flex: 1, background: 'none', border: 'none', color: '#f8fafc', fontSize: '13.5px', outline: 'none' }} />
            {searchInput && (
              <button type="button" onClick={() => { setSearchInput(''); setSearchQuery(''); }}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '14px' }}><WireIcon name="x" size={15} /></button>
            )}
            <button type="submit" style={{
              padding: '5px 12px', borderRadius: '999px', border: 'none', cursor: 'pointer',
              background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: '11.5px', fontWeight: 700,
            }}>Go</button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <select
              aria-label="Select news country or region"
              value={regionCode}
              onChange={(e) => handleRegionChange(e.target.value)}
              style={{
                height: '38px', padding: '0 10px', borderRadius: '11px', cursor: 'pointer', fontWeight: 700, fontSize: '12px',
                background: 'rgba(20,184,166,0.16)', border: '1px solid rgba(20,184,166,0.4)', color: '#99f6e4', outline: 'none',
              }}
            >
              {REGION_PRESETS.map((r) => (
                <option key={r.code} value={r.code} style={{ background: '#0f172a', color: '#f8fafc' }}>
                  {r.code === 'AUTO' && regionInfo
                    ? `📍 Auto (${regionInfo.city ? `${regionInfo.city}, ` : ''}${regionInfo.code})`
                    : `${r.flag} ${r.label}`}
                </option>
              ))}
            </select>
            <button onClick={handleRefresh} title="Refresh news & videos" style={{
              height: '38px', padding: '0 12px', borderRadius: '11px', cursor: 'pointer', fontWeight: 700, fontSize: '12px',
              background: 'rgba(30,41,59,0.75)', border: '1px solid rgba(148,163,184,0.18)', color: '#e2e8f0',
            }}><WireIcon name="refresh" size={15} /> Refresh</button>
            <button onClick={() => setFormat(format === 'saved' ? 'all' : 'saved')} style={{
              height: '38px', padding: '0 12px', borderRadius: '11px', cursor: 'pointer', fontWeight: 700, fontSize: '12px',
              background: format === 'saved' ? 'rgba(236,72,153,0.24)' : 'rgba(30,41,59,0.75)',
              border: format === 'saved' ? '1px solid #ec4899' : '1px solid rgba(148,163,184,0.18)', color: '#f8fafc',
            }}><WireIcon name="bookmark" size={15} /> Saved{savedItems.length > 0 ? ` (${savedItems.length})` : ''}</button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Desktop / Single-Column Mobile Shell */}
      <div style={{
        maxWidth: '1480px', margin: '0 auto',
        padding: isDesktop ? '20px 24px 0' : '14px 14px 0',
        display: isDesktop ? 'flex' : 'block', gap: isDesktop ? '24px' : '0', alignItems: 'flex-start',
      }}>
        {isDesktop && (
          <MediaCenterSidebar
            desk={desk} setDesk={setDesk} format={format} setFormat={setFormat}
            savedCount={savedItems.length} countsByDesk={countsByDesk} regionInfo={regionInfo}
          />
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Mobile / Tablet Desk Chips */}
          {!isDesktop && (
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: '10px' }}>
              {NEWS_DESKS.map((d) => {
                const on = desk === d.id && format !== 'saved';
                return (
                  <button key={d.id} onClick={() => { setDesk(d.id); if (format === 'saved') setFormat('all'); }} style={{
                    flex: '0 0 auto', padding: '7px 13px', borderRadius: '999px', fontSize: '12px', fontWeight: on ? 800 : 600,
                    cursor: 'pointer', color: on ? '#fff' : '#cbd5e1',
                    background: on ? `linear-gradient(135deg,${d.color},#6366f1)` : 'rgba(15,23,42,0.78)',
                    border: on ? '1px solid transparent' : '1px solid rgba(148,163,184,0.18)',
                  }}>{d.icon} {d.label}</button>
                );
              })}
            </div>
          )}

          {/* Format Switcher Pills */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {[
                ['all', '✨ All Media'],
                ['articles', `📰 Articles (${filteredArticles.length})`],
                ['videos', `🎬 Videos (${videos.length})`],
                ['saved', `🔖 Saved (${savedItems.length})`],
              ].map(([id, lbl]) => {
                const on = format === id;
                return (
                  <button key={id} onClick={() => setFormat(id)} style={{
                    padding: '7px 14px', borderRadius: '999px', fontSize: '12px', fontWeight: on ? 800 : 600, cursor: 'pointer',
                    background: on ? 'linear-gradient(135deg,#6366f1,#ec4899)' : 'rgba(15,23,42,0.75)',
                    border: on ? '1px solid transparent' : '1px solid rgba(148,163,184,0.18)',
                    color: on ? '#fff' : '#cbd5e1',
                  }}>{lbl}</button>
                );
              })}
            </div>
            {searchQuery && <span style={{ fontSize: '12px', color: '#a5b4fc', fontWeight: 600 }}>Showing results for “{searchQuery}”</span>}
          </div>

          {/* Breaking Headlines Wire Strip */}
          {format !== 'saved' && filteredArticles.length > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '10px', overflowX: 'auto', scrollbarWidth: 'none',
              padding: '9px 14px', marginBottom: '16px', borderRadius: '14px',
              background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(239,68,68,0.28)',
            }}>
              <span style={{
                flexShrink: 0, fontSize: '10px', fontWeight: 900, letterSpacing: '0.06em',
                background: 'rgba(239,68,68,0.2)', color: '#fca5a5', padding: '3px 8px', borderRadius: '6px',
              }}>BREAKING WIRE</span>
              {filteredArticles.slice(0, 6).map((a) => (
                <button key={a.id} onClick={() => handleOpenItem(a)} style={{
                  flex: '0 0 auto', background: 'none', border: 'none', cursor: 'pointer',
                  color: '#e2e8f0', fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap',
                }}>• {a.title.slice(0, 64)}{a.title.length > 64 ? '…' : ''}</button>
              ))}
            </div>
          )}

          {/* SAVED VIEW */}
          {format === 'saved' && (
            savedItems.length === 0 ? (
              <div style={{ padding: '54px 20px', textAlign: 'center', borderRadius: '22px', background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(148,163,184,0.16)' }}>
                <div style={{ fontSize: '42px', marginBottom: '10px' }}>🔖</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#f8fafc', marginBottom: '6px' }}>No saved stories or videos yet</div>
                <div style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '16px' }}>Tap the bookmark icon on any news article or video to save it here.</div>
                <button onClick={() => setFormat('all')} style={{
                  padding: '10px 20px', borderRadius: '12px', border: 'none', cursor: 'pointer', fontWeight: 800,
                  background: 'linear-gradient(135deg,#6366f1,#ec4899)', color: '#fff', fontSize: '13px',
                }}>Browse Live News</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '16px' }}>
                {savedItems.map((it) => (
                  <MediaNewsCard key={it.id} item={it} isSaved={true} accentColor={activeDeskMeta.color}
                    onOpen={handleOpenItem} onToggleSave={toggleSave} onShareToSoapbox={handleShareToSoapbox} />
                ))}
              </div>
            )
          )}

          {/* ALL, ARTICLES & VIDEOS VIEWS */}
          {format !== 'saved' && (
            <>
              {format === 'all' && leadStory && !searchInput.trim() && (
                <div style={{ marginBottom: '20px' }}>
                  <MediaHeroLeadCard item={leadStory} isSaved={savedIds.has(leadStory.id)}
                    onOpen={handleOpenItem} onToggleSave={toggleSave} onShareToSoapbox={handleShareToSoapbox} />
                </div>
              )}

              {(format === 'all' || format === 'videos') && (
                <section style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#f8fafc' }}>🎬 {activeDeskMeta.label} Videos</h3>
                    {format === 'all' && videos.length > 4 && (
                      <button onClick={() => setFormat('videos')} style={{ background: 'none', border: 'none', color: '#818cf8', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}>
                        See all {videos.length} videos →
                      </button>
                    )}
                  </div>
                  {loadingVideos ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>{skeletons(4)}</div>
                  ) : videos.length === 0 ? (
                    <div style={{ padding: '24px', borderRadius: '16px', textAlign: 'center', background: 'rgba(15,23,42,0.65)', border: '1px solid rgba(148,163,184,0.14)', color: '#94a3b8', fontSize: '13px' }}>
                      No video reports matched right now — try another topic or click Refresh.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
                      {(format === 'videos' ? videos : videos.slice(0, 4)).map((v) => (
                        <MediaNewsCard key={v.id} item={v} isSaved={savedIds.has(v.id)} accentColor="#ef4444"
                          onOpen={handleOpenItem} onToggleSave={toggleSave} onShareToSoapbox={handleShareToSoapbox} />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {(format === 'all' || format === 'articles') && (
                <section style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#f8fafc' }}>{activeDeskMeta.icon} {activeDeskMeta.label} Articles</h3>
                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>{filteredArticles.length} stories</span>
                  </div>
                  {loadingNews ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '16px' }}>{skeletons(6)}</div>
                  ) : gridArticles.length === 0 ? (
                    <div style={{ padding: '36px 20px', borderRadius: '18px', textAlign: 'center', background: 'rgba(15,23,42,0.7)', border: '1px solid rgba(148,163,184,0.14)', color: '#94a3b8' }}>
                      No matching articles found. Try clearing your search or refreshing live desks.
                    </div>
                  ) : (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '16px' }}>
                        {gridArticles.map((art) => (
                          <MediaNewsCard key={art.id} item={art} isSaved={savedIds.has(art.id)} accentColor={activeDeskMeta.color}
                            onOpen={handleOpenItem} onToggleSave={toggleSave} onShareToSoapbox={handleShareToSoapbox} />
                        ))}
                      </div>
                      {filteredArticles.length > visibleArticles + 1 && (
                        <div style={{ textAlign: 'center', marginTop: '18px' }}>
                          <button onClick={() => setVisibleArticles((n) => n + 12)} style={{
                            padding: '11px 26px', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, fontSize: '13px',
                            background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(148,163,184,0.22)', color: '#f1f5f9',
                          }}>Load More Articles ({filteredArticles.length - visibleArticles} more)</button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>

      <MediaVideoPlayerModal
        video={activeVideo} isSaved={activeVideo ? savedIds.has(activeVideo.id) : false}
        onClose={() => setActiveVideo(null)} onToggleSave={toggleSave}
        onShareToSoapbox={handleShareToSoapbox} onCopyLink={handleCopyLink}
      />
      <MediaArticleModal
        article={activeArticle} isSaved={activeArticle ? savedIds.has(activeArticle.id) : false}
        onClose={() => setActiveArticle(null)} onToggleSave={toggleSave}
        onShareToSoapbox={handleShareToSoapbox} onCopyLink={handleCopyLink}
      />
    </div>
  );
}

