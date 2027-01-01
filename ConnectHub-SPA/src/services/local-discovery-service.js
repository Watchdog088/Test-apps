/**
 * local-discovery-service.js — Worldwide Region Selection, Local Newsrooms & Local Activities
 * Powers automatic localization for international users across Media Center, Events & Marketplace.
 */
import { getMyLocation } from './geolocation-service';

export const REGION_PRESETS = [
  { code: 'AUTO', label: 'Auto-Detect',      flag: '📍', lat: null,    lng: null,     city: '' },
  { code: 'US',   label: 'United States',    flag: '🇺🇸', lat: 38.907,  lng: -77.037,  city: 'Washington, DC' },
  { code: 'GB',   label: 'United Kingdom',   flag: '🇬🇧', lat: 51.507,  lng: -0.128,   city: 'London' },
  { code: 'CA',   label: 'Canada',           flag: '🇨🇦', lat: 43.653,  lng: -79.383,  city: 'Toronto' },
  { code: 'NG',   label: 'Nigeria',          flag: '🇳🇬', lat: 6.524,   lng: 3.379,    city: 'Lagos' },
  { code: 'GH',   label: 'Ghana',            flag: '🇬🇭', lat: 5.603,   lng: -0.187,   city: 'Accra' },
  { code: 'ZA',   label: 'South Africa',     flag: '🇿🇦', lat: -26.204, lng: 28.047,   city: 'Johannesburg' },
  { code: 'JM',   label: 'Jamaica & Carib.', flag: '🇯🇲', lat: 18.018,  lng: -76.809,  city: 'Kingston' },
  { code: 'BR',   label: 'Brazil',           flag: '🇧🇷', lat: -23.550, lng: -46.633,  city: 'São Paulo' },
  { code: 'AR',   label: 'Argentina',        flag: '🇦🇷', lat: -34.603, lng: -58.381,  city: 'Buenos Aires' },
  { code: 'CO',   label: 'Colombia',         flag: '🇨🇴', lat: 4.711,   lng: -74.072,  city: 'Bogotá' },
  { code: 'PE',   label: 'Peru',             flag: '🇵🇪', lat: -12.046, lng: -77.043,  city: 'Lima' },
  { code: 'AU',   label: 'Australia',        flag: '🇦🇺', lat: -33.868, lng: 151.209,  city: 'Sydney' },
];

export const REGIONAL_NEWSROOMS = {
  GB: [
    { name: 'Byline Times', icon: 'https://bylinetimes.com/favicon.ico', url: 'https://bylinetimes.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Novara Media', icon: 'https://novaramedia.com/favicon.ico', url: 'https://novaramedia.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'The London Economic', icon: 'https://www.thelondoneconomic.com/favicon.ico', url: 'https://www.thelondoneconomic.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  ],
  CA: [
    { name: 'The Narwhal', icon: 'https://thenarwhal.ca/favicon.ico', url: 'https://thenarwhal.ca/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'NOW Toronto', icon: 'https://nowtoronto.com/favicon.ico', url: 'https://nowtoronto.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'The Breach', icon: 'https://breachmedia.ca/favicon.ico', url: 'https://breachmedia.ca/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Global News CA', icon: 'https://globalnews.ca/favicon.ico', url: 'https://globalnews.ca/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  ],
  NG: [
    { name: 'Premium Times NG', icon: 'https://www.premiumtimesng.com/favicon.ico', url: 'https://www.premiumtimesng.com/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
    { name: 'BellaNaija', icon: 'https://www.bellanaija.com/favicon.ico', url: 'https://www.bellanaija.com/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
  ],
  GH: [
    { name: 'MyJoyOnline GH', icon: 'https://www.myjoyonline.com/favicon.ico', url: 'https://www.myjoyonline.com/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
  ],
  ZA: [
    { name: 'The Citizen ZA', icon: 'https://www.citizen.co.za/favicon.ico', url: 'https://www.citizen.co.za/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
  ],
  JM: [
    { name: 'Caribbean Journal', icon: 'https://www.caribjournal.com/favicon.ico', url: 'https://www.caribjournal.com/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
    { name: 'DancehallMag', icon: 'https://www.dancehallmag.com/favicon.ico', url: 'https://www.dancehallmag.com/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
  ],
  BR: [
    { name: 'Brasil de Fato', icon: 'https://www.brasildefato.com.br/favicon.ico', url: 'https://www.brasildefato.com.br/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'The Rio Times', icon: 'https://www.riotimesonline.com/favicon.ico', url: 'https://www.riotimesonline.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Brasil Wire', icon: 'https://www.brasilwire.com/favicon.ico', url: 'https://www.brasilwire.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Latin America Reports', icon: 'https://latinamericareports.com/favicon.ico', url: 'https://latinamericareports.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  ],
  AR: [
    { name: 'Buenos Aires Herald', icon: 'https://buenosairesherald.com/favicon.ico', url: 'https://buenosairesherald.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Argentina Reports', icon: 'https://argentinareports.com/favicon.ico', url: 'https://argentinareports.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Latin America Reports', icon: 'https://latinamericareports.com/favicon.ico', url: 'https://latinamericareports.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  ],
  CO: [
    { name: 'Colombia Reports', icon: 'https://colombiareports.com/favicon.ico', url: 'https://colombiareports.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'City Paper Bogotá', icon: 'https://thecitypaperbogota.com/favicon.ico', url: 'https://thecitypaperbogota.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Latin America Reports', icon: 'https://latinamericareports.com/favicon.ico', url: 'https://latinamericareports.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  ],
  PE: [
    { name: 'Peru Reports', icon: 'https://perureports.com/favicon.ico', url: 'https://perureports.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Latin America Reports', icon: 'https://latinamericareports.com/favicon.ico', url: 'https://latinamericareports.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Americas Quarterly', icon: 'https://www.americasquarterly.org/favicon.ico', url: 'https://www.americasquarterly.org/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  ],
  SA: [
    { name: 'Latin America Reports', icon: 'https://latinamericareports.com/favicon.ico', url: 'https://latinamericareports.com/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'Americas Quarterly', icon: 'https://www.americasquarterly.org/favicon.ico', url: 'https://www.americasquarterly.org/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
    { name: 'NACLA', icon: 'https://nacla.org/favicon.ico', url: 'https://nacla.org/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
    { name: 'Buenos Aires Herald', icon: 'https://buenosairesherald.com/favicon.ico', url: 'https://buenosairesherald.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
    { name: 'Colombia Reports', icon: 'https://colombiareports.com/favicon.ico', url: 'https://colombiareports.com/wp-json/wp/v2/posts?per_page=6&_embed=wp:featuredmedia' },
  ],
  AU: [
    { name: 'Crikey AU', icon: 'https://www.crikey.com.au/favicon.ico', url: 'https://www.crikey.com.au/wp-json/wp/v2/posts?per_page=10&_embed=wp:featuredmedia' },
    { name: 'Michael West Media', icon: 'https://michaelwest.com.au/favicon.ico', url: 'https://michaelwest.com.au/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia' },
  ],
};

const CARIB_CODES = new Set(['JM', 'TT', 'BB', 'BS', 'GY', 'LC', 'GD', 'AG', 'DM', 'KN', 'VC', 'BZ', 'HT']);
const SA_OTHER_CODES = new Set(['CL', 'EC', 'UY', 'PY', 'BO', 'VE', 'SR', 'GF']);
const REGION_OVERRIDE_KEY = 'lynk_region_override_v1';

function resolveNewsKey(code) {
  if (CARIB_CODES.has(code)) return 'JM';
  if (SA_OTHER_CODES.has(code)) return 'SA';
  return code;
}

export const getSavedRegionCode = () => { try { return localStorage.getItem(REGION_OVERRIDE_KEY) || 'AUTO'; } catch { return 'AUTO'; } };
export const setSavedRegionCode = (code) => { try { localStorage.setItem(REGION_OVERRIDE_KEY, code || 'AUTO'); } catch {} };
export const usesMiles = (cc) => cc === 'US' || cc === 'GB';

export function formatDistance(miles, cc) {
  if (miles === null || miles === undefined || Number.isNaN(miles)) return '';
  if (usesMiles(cc)) return `${miles < 1 ? '<1' : miles.toFixed(1)} mi`;
  const km = miles * 1.60934;
  return `${km < 1 ? '<1' : km.toFixed(1)} km`;
}

export function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function resolveUserRegion() {
  const override = getSavedRegionCode();
  const detected = await getMyLocation().catch(() => null);
  const autoCode = (detected?.country_code || 'US').toUpperCase();

  if (override && override !== 'AUTO') {
    const preset = REGION_PRESETS.find((r) => r.code === override) || REGION_PRESETS[1];
    return {
      mode: 'manual', code: preset.code,
      newsKey: resolveNewsKey(preset.code),
      countryName: preset.label, city: preset.city, flag: preset.flag,
      lat: preset.lat, lng: preset.lng, usesMiles: usesMiles(preset.code),
    };
  }

  const preset = REGION_PRESETS.find((r) => r.code === autoCode || (CARIB_CODES.has(autoCode) && r.code === 'JM'));
  return {
    mode: 'auto', code: autoCode,
    newsKey: resolveNewsKey(autoCode),
    countryName: detected?.country_name || preset?.label || 'United States',
    city: detected?.city || preset?.city || '',
    flag: preset?.flag || '🌍',
    lat: detected?.latitude || preset?.lat || 38.907,
    lng: detected?.longitude || preset?.lng || -77.037,
    usesMiles: usesMiles(autoCode),
  };
}

export async function fetchNearbyLocalActivities(lat, lng, countryCode = 'US') {
  if (!lat || !lng) return [];
  const cacheKey = `lynk_local_act_${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
    if (cached?.ts && Date.now() - cached.ts < 30 * 60 * 1000) return cached.items;
  } catch {}

  try {
    const u = `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${encodeURIComponent(lat)}|${encodeURIComponent(lng)}&ggsradius=10000&ggslimit=12&prop=pageimages|extracts|info|coordinates&inprop=url&exintro=1&explaintext=1&exsentences=2&pithumbsize=520&format=json&origin=*`;
    const r = await fetch(u);
    if (!r.ok) return [];
    const data = await r.json();
    const items = Object.values(data?.query?.pages || {})
      .filter((p) => p?.title && p?.extract)
      .map((p) => {
        const plat = p.coordinates?.[0]?.lat;
        const plng = p.coordinates?.[0]?.lon;
        const distMi = (plat && plng) ? haversineMiles(lat, lng, plat, plng) : null;
        return {
          id: `wiki_${p.pageid}`, title: p.title, summary: p.extract,
          image: p.thumbnail?.source || '', url: p.fullurl || `https://en.wikipedia.org/?curid=${p.pageid}`,
          lat: plat, lng: plng, distanceLabel: distMi !== null ? formatDistance(distMi, countryCode) : '',
        };
      })
      .slice(0, 9);
    try { sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), items })); } catch {}
    return items;
  } catch { return []; }
}
