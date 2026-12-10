// GET/POST /api/profile — Authenticated Pioneer profile & Magic-Bytes validated avatar upload
const { getSessionFromRequest, validateAvatarDataUrl, setApiHeaders } = require('./_lib/pi');
const { isSupabaseConfigured, selectRows, upsertRow } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();

  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (req.method === 'GET') {
    let avatarDataUrl = null;
    let preferredLang = 'en';

    if (isSupabaseConfigured()) {
      const userRes = await selectRows('radiora_users', `pioneer_uid=eq.${encodeURIComponent(session.uid)}&limit=1`);
      if (userRes.ok && Array.isArray(userRes.data) && userRes.data[0]) {
        avatarDataUrl = userRes.data[0].avatar_data_url || null;
        preferredLang = userRes.data[0].preferred_lang || 'en';
      }
    }

    return res.status(200).json({
      ok: true,
      user: {
        uid: session.uid,
        username: session.username,
        avatarDataUrl,
        preferredLang
      }
    });
  }

  if (req.method === 'POST') {
    const { avatarDataUrl, preferredLang } = req.body || {};
    const updatePayload = {
      pioneer_uid: session.uid,
      username: session.username,
      updated_at: new Date().toISOString()
    };

    if (avatarDataUrl !== undefined) {
      const check = validateAvatarDataUrl(avatarDataUrl);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      updatePayload.avatar_data_url = check.value;
    }

    if (preferredLang === 'en' || preferredLang === 'fr') {
      updatePayload.preferred_lang = preferredLang;
    }

    if (isSupabaseConfigured()) {
      const saved = await upsertRow('radiora_users', updatePayload, 'pioneer_uid');
      if (!saved.ok) {
        return res.status(502).json({ error: 'Failed to save profile' });
      }
    }

    return res.status(200).json({
      ok: true,
      user: {
        uid: session.uid,
        username: session.username,
        avatarDataUrl: updatePayload.avatar_data_url !== undefined ? updatePayload.avatar_data_url : undefined,
        preferredLang: updatePayload.preferred_lang || undefined
      }
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
