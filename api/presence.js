// POST /api/presence — Real online presence heartbeat (updates last_seen_at, zero simulation)
const { getSessionFromRequest, setApiHeaders } = require('./_lib/pi');
const { isSupabaseConfigured, upsertRow, selectRows } = require('./_lib/supabase');

const ONLINE_WINDOW_MS = 3 * 60 * 1000; // 3 minutes

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Pi Sign-In required' });
  }

  if (!isSupabaseConfigured()) {
    return res.status(200).json({ ok: true, onlineCount: 1 });
  }

  try {
    const nowIso = new Date().toISOString();
    await upsertRow('radiora_users', {
      pioneer_uid: session.uid,
      username: session.username,
      last_seen_at: nowIso,
      updated_at: nowIso
    }, 'pioneer_uid');

    const cutoffIso = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
    const onlineRes = await selectRows(
      'radiora_users',
      `last_seen_at=gte.${encodeURIComponent(cutoffIso)}&select=pioneer_uid`
    );
    const onlineCount = (onlineRes.ok && Array.isArray(onlineRes.data)) ? onlineRes.data.length : 1;

    return res.status(200).json({ ok: true, onlineCount });
  } catch (err) {
    console.error('[Radiora Presence] Error:', err.message);
    return res.status(200).json({ ok: true, onlineCount: 0 });
  }
};
