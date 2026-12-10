// GET/POST /api/livechat — Real On-Air & Debates messages (zero fake/seeded messages)
const { getSessionFromRequest, setApiHeaders } = require('./_lib/pi');
const { isSupabaseConfigured, selectRows, insertRow, upsertRow } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    setApiHeaders(res, { cacheControl: 'no-store' });
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    setApiHeaders(res, { cacheControl: 'public, s-maxage=5, stale-while-revalidate=30' });
    if (!isSupabaseConfigured()) {
      return res.status(200).json({ ok: true, messages: [] });
    }

    const listRes = await selectRows(
      'radiora_livechat_messages',
      'order=created_at.desc&limit=50'
    );
    const rows = (listRes.ok && Array.isArray(listRes.data)) ? listRes.data.reverse() : [];
    return res.status(200).json({ ok: true, messages: rows });
  }

  if (req.method === 'POST') {
    setApiHeaders(res, { cacheControl: 'no-store' });
    const session = getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: 'Pi Sign-In required' });
    }

    const { text, stationName = '', flag = '🌍', country = 'Global' } = req.body || {};
    const cleanText = String(text || '').trim().slice(0, 280);
    if (!cleanText) {
      return res.status(400).json({ error: 'Message text is required' });
    }

    if (!isSupabaseConfigured()) {
      return res.status(201).json({
        ok: true,
        message: {
          id: `msg_${Date.now()}`,
          pioneer_uid: session.uid,
          username: `@${session.username}`,
          flag: String(flag).slice(0, 8),
          country: String(country).slice(0, 60),
          station_name: String(stationName).slice(0, 120),
          body: cleanText,
          is_superchat: false,
          created_at: new Date().toISOString()
        }
      });
    }

    // Server-side 60s anti-spam rate limit per pioneer_uid
    const recentRes = await selectRows(
      'radiora_livechat_messages',
      `pioneer_uid=eq.${encodeURIComponent(session.uid)}&is_superchat=eq.false&order=created_at.desc&limit=1`
    );
    if (recentRes.ok && Array.isArray(recentRes.data) && recentRes.data[0]) {
      const elapsedSec = Math.floor((Date.now() - new Date(recentRes.data[0].created_at).getTime()) / 1000);
      if (elapsedSec < 60) {
        return res.status(429).json({
          error: 'Rate limit active',
          retryAfterSeconds: 60 - elapsedSec
        });
      }
    }

    await upsertRow('radiora_users', {
      pioneer_uid: session.uid,
      username: session.username,
      updated_at: new Date().toISOString()
    }, 'pioneer_uid');

    const inserted = await insertRow('radiora_livechat_messages', {
      pioneer_uid: session.uid,
      username: `@${session.username}`,
      flag: String(flag).slice(0, 8),
      country: String(country).slice(0, 60),
      station_name: String(stationName).slice(0, 120),
      body: cleanText,
      is_superchat: false
    });

    if (!inserted.ok || !Array.isArray(inserted.data) || !inserted.data[0]) {
      return res.status(502).json({ error: 'Failed to publish message' });
    }

    return res.status(201).json({ ok: true, message: inserted.data[0] });
  }

  setApiHeaders(res, { cacheControl: 'no-store' });
  return res.status(405).json({ error: 'Method not allowed' });
};
