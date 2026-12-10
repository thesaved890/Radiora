// GET/POST /api/notifications — Personal notifications strictly isolated by pioneer_uid
const { getSessionFromRequest, setApiHeaders } = require('./_lib/pi');
const { isSupabaseConfigured, selectRows, updateRows } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();

  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const uidFilter = `pioneer_uid=eq.${encodeURIComponent(session.uid)}`;

  if (req.method === 'GET') {
    if (!isSupabaseConfigured()) {
      return res.status(200).json({ ok: true, notifications: [], unreadCount: 0 });
    }

    const listRes = await selectRows(
      'radiora_notifications',
      `${uidFilter}&order=created_at.desc&limit=30`
    );
    const items = (listRes.ok && Array.isArray(listRes.data)) ? listRes.data : [];
    const unreadCount = items.filter((n) => !n.read_at).length;

    return res.status(200).json({
      ok: true,
      notifications: items,
      unreadCount
    });
  }

  if (req.method === 'POST') {
    const { action, id } = req.body || {};
    if (action !== 'mark_read') {
      return res.status(400).json({ error: 'Unsupported action' });
    }

    if (isSupabaseConfigured()) {
      const nowIso = new Date().toISOString();
      const query = id
        ? `${uidFilter}&id=eq.${encodeURIComponent(String(id))}&read_at=is.null`
        : `${uidFilter}&read_at=is.null`;
      await updateRows('radiora_notifications', query, { read_at: nowIso });
    }

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
