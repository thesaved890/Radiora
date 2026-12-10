// GET /api/stations — Public global radio catalog with Edge CDN caching
// Public: Cache-Control: public, s-maxage=15, stale-while-revalidate=120
// Admin/Private (?admin=1): Cache-Control: no-store
const { setApiHeaders } = require('./_lib/pi');
const { getPublicStations } = require('./_lib/stations-catalog');

module.exports = function handler(req, res) {
  const isAdminQuery = Boolean(
    (req.query && (req.query.admin === '1' || req.query.admin === 'true')) ||
    (req.headers && req.headers['x-radiora-admin'])
  );

  setApiHeaders(res, {
    cacheControl: isAdminQuery
      ? 'no-store, no-cache, must-revalidate'
      : 'public, s-maxage=15, stale-while-revalidate=120'
  });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const stations = getPublicStations();
    return res.status(200).json({
      ok: true,
      count: stations.length,
      pinetSubdomain: (process.env.RADIORA_PINET_SUBDOMAIN || 'radiora').trim(),
      network: (process.env.PI_NETWORK || 'testnet').trim().toLowerCase(),
      stations
    });
  } catch (err) {
    console.error('[Radiora Stations] Failed to load catalog:', err.message);
    return res.status(500).json({ error: 'Unable to load station catalog' });
  }
};
