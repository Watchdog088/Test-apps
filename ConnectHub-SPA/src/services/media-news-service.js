/**
 * media-news-service.js — Live Multi-Source News Articles & Playable News Videos
 * Verified HTTPS + CORS sources: ok.surf CORS News Feed, ESPN Public Sports API, YouTube Data API v3.
 */

const OKSURF_URL = 'https://ok.surf/api/v1/cors/news-feed';
const ESPN_URLS = [
  { league: 'NFL', url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=8' },
  { league: 'NBA', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=8' },
  { league: 'Soccer', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=6' },
];
const YT_KEY = import.meta.env.VITE_YOUTUBE_API_KEY || '';
const CACHE_TTL_MS = 10 * 60 * 1000;

export const NEWS_DESKS = [
  { id: 'top',       label: 'Top Stories',    icon: '🔥', color: '#ec4899', ytQuery: 'breaking news today top headlines' },
  { id: 'world',     label: 'World News',     icon: '🌍', color: '#06b6d4', ytQuery: 'world news international report today' },
  { id: 'celebrity', label: 'Celebrity',      icon: '🌟', color: '#f59e0b', ytQuery: 'celebrity entertainment hollywood news today' },
  { id: 'sports',    label: 'Sports',         icon: '🏆', color: '#10b981', ytQuery: 'sports news highlights ESPN NBA NFL today' },
  { id: 'business',  label: 'Tech & Finance', icon: '💼', color: '#6366f1', ytQuery: 'technology business market news today' },
  { id: 'science',   label: 'Science & Life', icon: '🔬', color: '#a855f7', ytQuery: 'science space health discovery news' },
];

function readCache(key) {
  try {
    const p = JSON.parse(sessionStorage.getItem(key) || 'null');
    return p?.ts && Date.now() - p.ts < CACHE_TTL_MS ? p.data : null;
  } catch { return null; }
}
function writeCache(key, data) {
  try { sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data })); } catch {}
}

const normOk = (item, desk, deskLabel, i) => ({
  id: `ok_${desk}_${i}_${(item.link || item.title || '').slice(-16)}`,
  kind: 'article', title: item.title || 'Untitled Story', summary: '',
  url: item.link || '', image: item.og || '',
  source: item.source || 'News Desk', sourceIcon: item.source_icon || '',
  desk, deskLabel, publishedAt: '',
});

const normEspn = (item, league) => ({
  id: `espn_${league}_${item.dataSourceIdentifier || item.id || Math.random()}`,
  kind: 'article', title: item.headline || item.title || 'Sports Update',
  summary: item.description || '', url: item.links?.web?.href || 'https://www.espn.com',
  image: item.images?.[0]?.url || '', source: `ESPN ${league}`,
  sourceIcon: 'https://a.espncdn.com/favicon.ico', desk: 'sports', deskLabel: 'Sports',
  publishedAt: item.published || '',
});

const dedupe = (list) => {
  const seen = new Set();
  return list.filter((it) => {
    const k = (it.title || '').toLowerCase().slice(0, 60);
    if (!k || seen.has(k)) return false;
    seen.add(k); return true;
  });
};

export async function fetchAllNewsDesks(forceRefresh = false) {
  const key = 'lynk_media_news_v1';
  if (!forceRefresh) { const c = readCache(key); if (c) return c; }

  const [okRes, ...espnRes] = await Promise.all([
    fetch(OKSURF_URL).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ...ESPN_URLS.map((e) =>
      fetch(e.url).then((r) => (r.ok ? r.json() : {}))
        .then((j) => (j.articles || []).map((a) => normEspn(a, e.league))).catch(() => [])
    ),
  ]);

  const mapOk = (arr, desk, lbl, n) => (Array.isArray(arr) ? arr : [])
    .filter((x) => x?.title && x?.link).slice(0, n).map((x, i) => normOk(x, desk, lbl, i));

  const us = mapOk(okRes.US, 'world', 'US News', 16);
  const wld = mapOk(okRes.World, 'world', 'World News', 20);
  const celebrity = mapOk(okRes.Entertainment, 'celebrity', 'Celebrity & Pop', 24);
  const sports = [...espnRes.flat(), ...mapOk(okRes.Sports, 'sports', 'Sports', 18)];
  const business = [...mapOk(okRes.Technology, 'business', 'Tech', 14), ...mapOk(okRes.Business, 'business', 'Business', 14)];
  const science = [...mapOk(okRes.Science, 'science', 'Science', 12), ...mapOk(okRes.Health, 'science', 'Health', 12)];

  const top = [];
  const pools = [us, wld, celebrity, sports, business, science];
  for (let i = 0; i < 6; i++) for (const p of pools) if (p[i]) top.push(p[i]);

  const payload = {
    top: dedupe(top), world: dedupe([...wld, ...us]), celebrity: dedupe(celebrity),
    sports: dedupe(sports), business: dedupe(business), science: dedupe(science),
    fetchedAt: new Date().toISOString(),
  };
  if (payload.top.length) writeCache(key, payload);
  return payload;
}

const decodeEnt = (s) =>
  String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export async function fetchNewsVideos(deskId = 'top', customQuery = '', forceRefresh = false) {
  if (!YT_KEY) return [];
  const desk = NEWS_DESKS.find((d) => d.id === deskId) || NEWS_DESKS[0];
  const q = customQuery.trim() ? `${customQuery.trim()} news` : desk.ytQuery;
  const key = `lynk_media_yt_v1_${deskId}_${q.toLowerCase().slice(0, 32)}`;
  if (!forceRefresh) { const c = readCache(key); if (c) return c; }

  try {
    const u = new URL('https://www.googleapis.com/youtube/v3/search');
    u.searchParams.set('part', 'snippet'); u.searchParams.set('type', 'video');
    u.searchParams.set('q', q); u.searchParams.set('maxResults', '12');
    u.searchParams.set('order', customQuery ? 'relevance' : 'date');
    u.searchParams.set('safeSearch', 'moderate'); u.searchParams.set('relevanceLanguage', 'en');
    u.searchParams.set('key', YT_KEY);
    const r = await fetch(u.toString());
    if (!r.ok) return [];
    const data = await r.json();
    const videos = (data.items || []).filter((it) => it?.id?.videoId).map((it) => ({
      id: `yt_${it.id.videoId}`, videoId: it.id.videoId, kind: 'video',
      title: decodeEnt(it.snippet?.title || 'News Video'),
      summary: decodeEnt(it.snippet?.description || ''),
      image: it.snippet?.thumbnails?.high?.url || it.snippet?.thumbnails?.medium?.url || '',
      source: it.snippet?.channelTitle || 'News Channel',
      url: `https://www.youtube.com/watch?v=${it.id.videoId}`,
      desk: deskId, deskLabel: `${desk.label} Video`, publishedAt: it.snippet?.publishedAt || '',
    }));
    if (videos.length) writeCache(key, videos);
    return videos;
  } catch { return []; }
}

export function formatNewsTime(iso) {
  if (!iso) return 'Latest';
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return 'Latest';
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

const SAVED_KEY = 'lynk_saved_media_items_v1';
export const loadSavedMedia = () => { try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch { return []; } };
export const persistSavedMedia = (items) => { try { localStorage.setItem(SAVED_KEY, JSON.stringify(items.slice(0, 60))); } catch {} };
