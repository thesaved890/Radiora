// POST /api/stream-access — Server-side verification of premium station entitlements & 3-min trial
const { getSessionFromRequest, setApiHeaders } = require('./_lib/pi');
const { getStationById } = require('./_lib/stations-catalog');
const { TRIAL_DURATION_SECONDS } = require('./_lib/plans');
const { isSupabaseConfigured, selectRows, upsertRow } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { stationId, action = 'resolve', elapsedSeconds = 0, externalStreamUrl } = req.body || {};
  if (!stationId || typeof stationId !== 'string') {
    return res.status(400).json({ error: 'stationId is required' });
  }

  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ allowed: false, code: 'AUTH_REQUIRED', error: 'Pi Sign-In required' });
  }

  const station = getStationById(stationId);
  const isDynamicExternal = !station && stationId.startsWith('rb_');

  if (!station && !isDynamicExternal) {
    return res.status(404).json({ allowed: false, code: 'NOT_FOUND', error: 'Station not found' });
  }

  const isLocked = isDynamicExternal || station.locked === true;

  // Free stations are always accessible to signed-in Pioneers
  if (!isLocked) {
    return res.status(200).json({
      allowed: true,
      mode: 'free',
      streamUrl: station.streamUrl,
      fallbackUrl: station.fallbackUrl || station.streamUrl
    });
  }

  // Premium / locked station: verify active server-side entitlement first
  let entitlement = null;
  let secondsUsed = 0;

  if (isSupabaseConfigured()) {
    const entRes = await selectRows(
      'radiora_entitlements',
      `pioneer_uid=eq.${encodeURIComponent(session.uid)}&limit=1`
    );
    if (entRes.ok && Array.isArray(entRes.data) && entRes.data[0]) {
      const row = entRes.data[0];
      const expiresAtMs = row.expires_at ? new Date(row.expires_at).getTime() : null;
      const active = Boolean(row.is_lifetime || (expiresAtMs && expiresAtMs > Date.now()));
      if (active) {
        entitlement = {
          active: true,
          planId: row.plan_id,
          isLifetime: Boolean(row.is_lifetime),
          expiresAt: expiresAtMs
        };
      }
    }

    if (entitlement && entitlement.active) {
      return res.status(200).json({
        allowed: true,
        mode: 'premium',
        entitlement,
        streamUrl: station ? station.streamUrl : externalStreamUrl,
        fallbackUrl: station ? (station.fallbackUrl || station.streamUrl) : externalStreamUrl
      });
    }

    // No active pass -> check or update 3-minute (180s) server-tracked preview
    const trialRes = await selectRows(
      'radiora_station_trials',
      `pioneer_uid=eq.${encodeURIComponent(session.uid)}&station_id=eq.${encodeURIComponent(stationId)}&limit=1`
    );
    if (trialRes.ok && Array.isArray(trialRes.data) && trialRes.data[0]) {
      secondsUsed = Number(trialRes.data[0].seconds_used || 0);
    }

    if (action === 'heartbeat') {
      const delta = Math.max(0, Math.min(30, Math.floor(Number(elapsedSeconds) || 0)));
      secondsUsed = Math.min(TRIAL_DURATION_SECONDS, secondsUsed + delta);
      await upsertRow('radiora_station_trials', {
        pioneer_uid: session.uid,
        station_id: stationId,
        seconds_used: secondsUsed,
        updated_at: new Date().toISOString()
      }, 'pioneer_uid,station_id');
    }

    const remainingSeconds = Math.max(0, TRIAL_DURATION_SECONDS - secondsUsed);
    if (remainingSeconds <= 0) {
      return res.status(403).json({
        allowed: false,
        code: 'PASS_REQUIRED',
        remainingSeconds: 0,
        error: '3-minute preview ended. Activate a Radiora Pi Pass for unlimited listening.'
      });
    }

    return res.status(200).json({
      allowed: true,
      mode: 'trial',
      remainingSeconds,
      streamUrl: station ? station.streamUrl : externalStreamUrl,
      fallbackUrl: station ? (station.fallbackUrl || station.streamUrl) : externalStreamUrl
    });
  }

  // Fallback when Supabase is not yet configured in local dev: allow 3-min preview transparently
  return res.status(200).json({
    allowed: true,
    mode: 'trial',
    remainingSeconds: TRIAL_DURATION_SECONDS,
    streamUrl: station ? station.streamUrl : externalStreamUrl,
    fallbackUrl: station ? (station.fallbackUrl || station.streamUrl) : externalStreamUrl
  });
};
