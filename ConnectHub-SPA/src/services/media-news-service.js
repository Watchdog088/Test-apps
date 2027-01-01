/**
 * media-news-service.js — Live Multi-Source News Articles & Playable News Videos
 * Verified HTTPS + CORS sources: ok.surf CORS News Feed, ESPN Public Sports API, YouTube Data API v3.
 */

import { REGIONAL_NEWSROOMS } from './local-discovery-service';

const OKSURF_URL = 'https://ok.surf/api/v1/cors/news-feed';
const ESPN_URLS = [
  { league: 'NFL', url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=8' },
  { league: 'NBA', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=8' },
  { league: 'Soccer', url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=6' },
];
const WP_POLITICS = [
  { name: 'Mother Jones', icon: 'https://www.motherjones.com/favicon.ico', url: 'https://www.motherjones.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'The Intercept', icon: 'https://theintercept.com/favicon.ico', url: 'https://theintercept.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Talking Points Memo', icon: 'https://talkingpointsmemo.com/favicon.ico', url: 'https://talkingpointsmemo.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'The American Prospect', icon: 'https://prospect.org/favicon.ico', url: 'https://prospect.org/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Capital B News', icon: 'https://capitalbnews.org/favicon.ico', url: 'https://capitalbnews.org/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'BlackPressUSA', icon: 'https://blackpressusa.com/favicon.ico', url: 'https://blackpressusa.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
];
const WP_BLACK_NEWS = [
  { name: 'Atlanta Black Star', icon: 'https://atlantablackstar.com/favicon.ico', url: 'https://atlantablackstar.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'theGrio', icon: 'https://thegrio.com/favicon.ico', url: 'https://thegrio.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'The Root', icon: 'https://www.theroot.com/favicon.ico', url: 'https://www.theroot.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'NewsOne', icon: 'https://newsone.com/favicon.ico', url: 'https://newsone.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Black Enterprise', icon: 'https://www.blackenterprise.com/favicon.ico', url: 'https://www.blackenterprise.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Word In Black', icon: 'https://wordinblack.com/favicon.ico', url: 'https://wordinblack.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'NY Amsterdam News', icon: 'https://amsterdamnews.com/favicon.ico', url: 'https://amsterdamnews.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Chicago Defender', icon: 'https://chicagodefender.com/favicon.ico', url: 'https://chicagodefender.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
];
const WP_GAMING = [
  { name: 'PCGamesN', icon: 'https://www.pcgamesn.com/favicon.ico', url: 'https://www.pcgamesn.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Gematsu', icon: 'https://www.gematsu.com/favicon.ico', url: 'https://www.gematsu.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'MP1st', icon: 'https://mp1st.com/favicon.ico', url: 'https://mp1st.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'GamingBolt', icon: 'https://gamingbolt.com/favicon.ico', url: 'https://gamingbolt.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
];
const WP_FITNESS = [
  { name: 'Muscle & Fitness', icon: 'https://www.muscleandfitness.com/favicon.ico', url: 'https://www.muscleandfitness.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Athletech News', icon: 'https://athletechnews.com/favicon.ico', url: 'https://athletechnews.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Fitness Volt', icon: 'https://fitnessvolt.com/favicon.ico', url: 'https://fitnessvolt.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Breaking Muscle', icon: 'https://breakingmuscle.com/favicon.ico', url: 'https://breakingmuscle.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  { name: 'Triathlete', icon: 'https://www.triathlete.com/favicon.ico', url: 'https://www.triathlete.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Outside Online', icon: 'https://www.outsideonline.com/favicon.ico', url: 'https://www.outsideonline.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
];
const WP_CELEB = [
  { name: 'Essence', icon: 'https://www.essence.com/favicon.ico', url: 'https://www.essence.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Ebony', icon: 'https://www.ebony.com/favicon.ico', url: 'https://www.ebony.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Vibe', icon: 'https://www.vibe.com/favicon.ico', url: 'https://www.vibe.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'The Shade Room', icon: 'https://theshaderoom.com/favicon.ico', url: 'https://theshaderoom.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Bossip', icon: 'https://bossip.com/favicon.ico', url: 'https://bossip.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Variety', icon: 'https://variety.com/favicon.ico', url: 'https://variety.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  { name: 'Rolling Stone', icon: 'https://www.rollingstone.com/favicon.ico', url: 'https://www.rollingstone.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
];
const YT_KEY = import.meta.env.VITE_YOUTUBE_API_KEY || '';
const CACHE_TTL_MS = 10 * 60 * 1000;

export const NEWS_DESKS = [
  { id: 'top',       label: 'News',           icon: '📰', color: '#ec4899', ytQuery: 'theGrio PBS NewsHour MSNBC breaking news today' },
  { id: 'local',     label: 'Local News',     icon: '📍', color: '#14b8a6', ytQuery: 'local breaking news today' },
  { id: 'politics',  label: 'Politics',       icon: '🏛️', color: '#3b82f6', ytQuery: 'PBS NewsHour MSNBC Democracy Now political news today' },
  { id: 'world',     label: 'World News',     icon: '🌍', color: '#06b6d4', ytQuery: 'BBC News PBS NewsHour world news international report today' },
  { id: 'gaming',    label: 'Gaming News',    icon: '🎮', color: '#8b5cf6', ytQuery: 'IGN GameSpot gaming news trailers PlayStation Xbox Nintendo today' },
  { id: 'celebrity', label: 'Celebrity',      icon: '🌟', color: '#e879f9', ytQuery: 'Essence theGrio Variety celebrity entertainment news today' },
  { id: 'sports',    label: 'Sports',         icon: '🏆', color: '#10b981', ytQuery: 'ESPN sports news highlights NBA NFL today' },
  { id: 'fitness',   label: 'Fitness',        icon: '💪', color: '#22c55e', ytQuery: 'fitness news strength training workout nutrition science today' },
  { id: 'business',  label: 'Tech & Finance', icon: '💼', color: '#6366f1', ytQuery: 'Black Enterprise CNBC technology economy news today' },
  { id: 'science',   label: 'Science & Life', icon: '🔬', color: '#a855f7', ytQuery: 'NOVA NASA science climate health news today' },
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

const decodeHtml = (s) => String(s || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

const normWp = (p, src, desk, deskLabel) => {
  const m = p?._embedded?.['wp:featuredmedia']?.[0];
  const img = m?.media_details?.sizes?.medium_large?.source_url || m?.media_details?.sizes?.large?.source_url || m?.source_url || p?.jetpack_featured_media_url || p?.yoast_head_json?.og_image?.[0]?.url || '';
  return {
    id: `wp_${desk}_${src.name.replace(/\W+/g, '')}_${p.id}`,
    kind: 'article', title: decodeHtml(p?.title?.rendered || ''),
    summary: decodeHtml(p?.excerpt?.rendered || '').slice(0, 220),
    url: p?.link || '', image: img, source: src.name, sourceIcon: src.icon,
    desk, deskLabel, publishedAt: p?.date_gmt ? `${p.date_gmt}Z` : (p?.date || ''),
  };
};

const fetchWpGroup = (sources, desk, deskLabel) => Promise.all(
  sources.map((src) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    return fetch(src.url, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((arr) => (Array.isArray(arr) ? arr : []).map((p) => normWp(p, src, desk, deskLabel)).filter((x) => x.title && x.url))
      .catch(() => [])
      .finally(() => clearTimeout(timer));
  })
);

const interleave = (groups) => {
  const out = [];
  const max = Math.max(0, ...groups.map((g) => g.length));
  for (let i = 0; i < max; i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
};

export async function fetchAllNewsDesks(forceRefresh = false, region = null) {
  const newsKey = region?.newsKey || 'US';
  const regionLabel = region?.countryName || 'Local';
  const key = `lynk_media_news_v7_${newsKey}`;
  if (!forceRefresh) { const c = readCache(key); if (c) return c; }

  const localSources = REGIONAL_NEWSROOMS[newsKey] || [];

  const [okRes, espnGroups, newsGroups, localGroups, saWorldGroups, polGroups, gameGroups, fitGroups, celebGroups] = await Promise.all([
    fetch(OKSURF_URL).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    Promise.all(ESPN_URLS.map((e) =>
      fetch(e.url).then((r) => (r.ok ? r.json() : {}))
        .then((j) => (j.articles || []).map((a) => normEspn(a, e.league))).catch(() => [])
    )),
    fetchWpGroup(WP_BLACK_NEWS, 'top', 'News'),
    localSources.length ? fetchWpGroup(localSources, 'local', `${regionLabel} News`) : Promise.resolve([]),
    fetchWpGroup(REGIONAL_NEWSROOMS.SA.slice(0, 3), 'world', 'South America'),
    fetchWpGroup(WP_POLITICS, 'politics', 'Politics'),
    fetchWpGroup(WP_GAMING, 'gaming', 'Gaming News'),
    fetchWpGroup(WP_FITNESS, 'fitness', 'Fitness'),
    fetchWpGroup(WP_CELEB, 'celebrity', 'Celebrity & Culture'),
  ]);

  const mapOk = (arr, desk, lbl, n) => (Array.isArray(arr) ? arr : [])
    .filter((x) => x?.title && x?.link).slice(0, n).map((x, i) => normOk(x, desk, lbl, i));

  const flatNews = newsGroups.flat();
  const beStories = flatNews.filter((x) => x.source === 'Black Enterprise');
  const grioNewsOne = flatNews.filter((x) => x.source === 'theGrio' || x.source === 'NewsOne');
  const communityWorld = flatNews.filter((x) => ['Atlanta Black Star', 'NY Amsterdam News', 'Chicago Defender', 'Word In Black'].includes(x.source));

  const us = mapOk(okRes.US, 'world', 'US News', 16);
  const wld = mapOk(okRes.World, 'world', 'World News', 20);

  // Localized desk: regional newsrooms for international users; US + community reporting for US users; World fallback for any other region
  const local = localGroups.length
    ? dedupe(interleave([...localGroups, wld.slice(0, 6)]))
    : newsKey === 'US'
      ? dedupe(interleave([us, ...newsGroups.slice(0, 4), ...polGroups.slice(0, 2)]))
      : dedupe(interleave([wld, us]));

  // Strict 1-for-1 round-robin interleaving across all newsrooms in every desk
  const politics = dedupe(interleave([...polGroups, grioNewsOne]));
  const world = dedupe(interleave([wld, ...saWorldGroups, us, communityWorld]));
  const gaming = dedupe(interleave(gameGroups));
  const fitness = dedupe(interleave(fitGroups));
  const celebrity = dedupe(interleave([...celebGroups, mapOk(okRes.Entertainment, 'celebrity', 'Celebrity & Pop', 16)]));
  const sports = dedupe(interleave([...espnGroups, mapOk(okRes.Sports, 'sports', 'Sports', 18)]));
  const business = dedupe(interleave([beStories, mapOk(okRes.Technology, 'business', 'Tech', 14), mapOk(okRes.Business, 'business', 'Business', 14)]));
  const science = dedupe(interleave([mapOk(okRes.Science, 'science', 'Science', 12), mapOk(okRes.Health, 'science', 'Health', 12)]));

  // Unified main News feed: includes local regional newsrooms 1-for-1 when user is outside US!
  const top = dedupe(interleave([
    ...(localGroups.length ? localGroups.slice(0, 3) : []),
    ...newsGroups,
    ...polGroups,
    wld,
    us,
    ...celebGroups.slice(0, 3),
    ...espnGroups.slice(0, 2),
    ...gameGroups.slice(0, 2),
    ...fitGroups.slice(0, 2),
  ]));

  const payload = {
    top, local, politics, world, gaming, fitness, celebrity, sports, business, science,
    fetchedAt: new Date().toISOString(),
  };
  if (payload.top.length || payload.local.length || payload.politics.length) writeCache(key, payload);
  return payload;
}

const decodeEnt = (s) =>
  String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export async function fetchNewsVideos(deskId = 'top', customQuery = '', forceRefresh = false, region = null) {
  if (!YT_KEY) return [];
  const desk = NEWS_DESKS.find((d) => d.id === deskId) || NEWS_DESKS[0];
  const cc = region?.code || 'US';
  const locTerm = region?.city || region?.countryName || '';
  const q = customQuery.trim()
    ? `${customQuery.trim()} news`
    : deskId === 'local' && locTerm
      ? `${locTerm} local breaking news today`
      : desk.ytQuery;
  const key = `lynk_media_yt_v2_${cc}_${deskId}_${q.toLowerCase().slice(0, 32)}`;
  if (!forceRefresh) { const c = readCache(key); if (c) return c; }

  try {
    const u = new URL('https://www.googleapis.com/youtube/v3/search');
    u.searchParams.set('part', 'snippet'); u.searchParams.set('type', 'video');
    u.searchParams.set('q', q); u.searchParams.set('maxResults', '12');
    u.searchParams.set('order', customQuery ? 'relevance' : 'date');
    u.searchParams.set('safeSearch', 'moderate');
    if (cc && cc.length === 2) u.searchParams.set('regionCode', cc);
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
