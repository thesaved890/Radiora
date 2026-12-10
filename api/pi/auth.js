// POST /api/pi/auth — Verify Pi SDK accessToken with /v2/me, upsert radiora_users, return session + entitlements
const { verifyPiAccessToken, signSession, setApiHeaders } = require('../_lib/pi');
const { isSupabaseConfigured, upsertRow, selectRows } = require('../_lib/supabase');

function formatEntitlement(row) {
  if (!row) return null;
  const expiresAtMs = row.expires_at ? new Date(row.expires_at).getTime() : null;
  const active = Boolean(row.is_lifetime || (expiresAtMs && expiresAtMs > Date.now()));
  return {
    active,
    planId: row.plan_id,
    isLifetime: Boolean(row.is_lifetime),
    expiresAt: expiresAtMs,
    txid: row.last_txid || null
  };
}

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { accessToken, lang } = req.body || {};
  if (!accessToken) {
    return res.status(400).json({ error: 'accessToken is required' });
  }

  try {
    const verification = await verifyPiAccessToken(accessToken);
    if (!verification.ok) {
      return res.status(verification.status || 401).json({ error: verification.error });
    }

    const { uid, username } = verification.user;
    const preferredLang = lang === 'fr' ? 'fr' : 'en';

    let profile = {
      uid,
      username,
      avatarDataUrl: null,
      preferredLang
    };
    let entitlement = null;
    let trials = {};
    let unreadNotifications = 0;

    if (isSupabaseConfigured()) {
      const userRes = await upsertRow('radiora_users', {
        pioneer_uid: uid,
        username,
        preferred_lang: preferredLang,
        updated_at: new Date().toISOString()
      }, 'pioneer_uid');

      if (userRes.ok && Array.isArray(userRes.data) && userRes.data[0]) {
        profile.avatarDataUrl = userRes.data[0].avatar_data_url || null;
        profile.preferredLang = userRes.data[0].preferred_lang || preferredLang;
      }

      const [entRes, trialsRes, notifRes] = await Promise.all([
        selectRows('radiora_entitlements', `pioneer_uid=eq.${encodeURIComponent(uid)}&limit=1`),
        selectRows('radiora_station_trials', `pioneer_uid=eq.${encodeURIComponent(uid)}`),
        selectRows('radiora_notifications', `pioneer_uid=eq.${encodeURIComponent(uid)}&read_at=is.null&select=id`)
      ]);

      if (entRes.ok && Array.isArray(entRes.data) && entRes.data[0]) {
        entitlement = formatEntitlement(entRes.data[0]);
      }

      if (trialsRes.ok && Array.isArray(trialsRes.data)) {
        for (const row of trialsRes.data) {
          trials[row.station_id] = Math.max(0, 180 - Number(row.seconds_used || 0));
        }
      }

      if (notifRes.ok && Array.isArray(notifRes.data)) {
        unreadNotifications = notifRes.data.length;
      }
    }

    const sessionToken = signSession({ uid, username });
    return res.status(200).json({
      ok: true,
      sessionToken,
      user: profile,
      entitlement,
      trials,
      unreadNotifications,
      storageConnected: isSupabaseConfigured()
    });
  } catch (err) {
    console.error('[Radiora Auth] Unexpected error:', err.message);
    return res.status(500).json({ error: 'Authentication verification error' });
  }
};
