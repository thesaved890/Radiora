// Server-side Station Catalog Loader
// Requires api/_data/stations.js directly so Vercel bundles it privately with serverless functions
// and NEVER exposes locked premium stream URLs as a static file.
const CURATED_STATIONS = require('../_data/stations');

let cachedById = null;
let cachedPublicList = null;

function initCatalog() {
  if (cachedPublicList) return;

  cachedById = new Map();
  cachedPublicList = [];

  for (const st of CURATED_STATIONS) {
    if (!st || !st.id) continue;
    cachedById.set(st.id, st);

    const isLocked = st.locked === true;
    const publicItem = {
      id: st.id,
      name: st.name,
      country: st.country,
      city: st.city || '',
      state: st.state || '',
      code: st.code || '🌐',
      continent: st.continent || 'africa',
      category: st.category || 'news',
      frequency: st.frequency || '',
      band: st.band || 'FM',
      language: st.language || '',
      genre: st.genre || '',
      logo: st.logo || '',
      featured: Boolean(st.featured),
      locked: isLocked
    };

    // Free stations include direct stream URLs for instant playback;
    // Premium locked stations resolve streams via /api/stream-access after server verification.
    if (!isLocked) {
      publicItem.streamUrl = st.streamUrl;
      publicItem.fallbackUrl = st.fallbackUrl || st.streamUrl;
    }

    cachedPublicList.push(publicItem);
  }
}

function getPublicStations() {
  initCatalog();
  return cachedPublicList;
}

function getStationById(id) {
  initCatalog();
  return cachedById.get(String(id)) || null;
}

module.exports = {
  getPublicStations,
  getStationById
};
