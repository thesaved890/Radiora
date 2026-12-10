// GET/POST /api/livechat — Real On-Air & Debates messages (zero fake messages, anti-scam link filter, @mention Pi Notifications)
const {
  getSessionFromRequest,
  containsExternalLink,
  sendPiInAppNotification,
  setApiHeaders
} = require('./_lib/pi');
const { isSupabaseConfigured, selectRows, insertRow, upsertRow } = require('./_lib/supabase');

function extractMentions(text) {
  const matches = text.match(/@([a-zA-Z0-9_.-]{2,32})/g) || [];
  const unique = new Set();
  for (const m of matches) {
    unique.add(m.slice(1).toLowerCase());
    if (unique.size >= 3) break;
  }
  return Array.from(unique);
}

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

    // Strict anti-scam filter: block any external URL in community debates
    if (containsExternalLink(cleanText)) {
      return res.status(400).json({
        error: 'External links are not allowed for Pioneer safety.',
        code: 'LINK_BLOCKED'
      });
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

    // Pure-text Pi In-App Notifications for @mentions (zero links, subroute "/")
    const mentionedUsernames = extractMentions(cleanText).filter(
      (u) => u !== String(session.username || '').toLowerCase()
    );
    if (mentionedUsernames.length > 0) {
      for (const targetUsername of mentionedUsernames) {
        try {
          const userLookup = await selectRows(
            'radiora_users',
            `username=ilike.${encodeURIComponent(targetUsername)}&limit=1`
          );
          const recipient = userLookup.ok && Array.isArray(userLookup.data) && userLookup.data[0];
          if (!recipient || recipient.pioneer_uid === session.uid) continue;

          const notifTitle = 'Radiora — New Mention';
          const notifBody = `@${session.username} mentioned you in On-Air & Debates. Open Radiora in Pi Browser to join the discussion.`;
          const piNotify = await sendPiInAppNotification({
            userUid: recipient.pioneer_uid,
            title: notifTitle,
            body: notifBody,
            subroute: '/'
          });

          await insertRow('radiora_notifications', {
            pioneer_uid: recipient.pioneer_uid,
            type: 'mention',
            title: notifTitle,
            body: notifBody,
            pi_notify_sent: Boolean(piNotify.delivered)
          });
        } catch {
          // Non-blocking best-effort delivery
        }
      }
    }

    return res.status(201).json({ ok: true, message: inserted.data[0] });
  }

  setApiHeaders(res, { cacheControl: 'no-store' });
  return res.status(405).json({ error: 'Method not allowed' });
};
