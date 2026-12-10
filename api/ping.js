// POST /api/ping — Pure-text "Tune-In Ping" Pi In-App Notification by @username (ZERO links / ZERO URLs)
const { getSessionFromRequest, sendPiInAppNotification, setApiHeaders } = require('./_lib/pi');
const { isSupabaseConfigured, selectRows, insertRow } = require('./_lib/supabase');

// Lightweight per-instance sender cooldown fallback (120 seconds)
const senderCooldown = new Map();

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const session = getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Pi Sign-In required' });
  }

  const { targetUsername, stationName } = req.body || {};
  const cleanTarget = String(targetUsername || '').trim().replace(/^@+/, '');
  const cleanStation = String(stationName || '').trim().slice(0, 100);

  if (!cleanTarget || !/^[a-zA-Z0-9_.-]{2,32}$/.test(cleanTarget)) {
    return res.status(400).json({ error: 'Valid Pioneer username is required', code: 'INVALID_USERNAME' });
  }
  if (!cleanStation) {
    return res.status(400).json({ error: 'Select a radio station first', code: 'NO_STATION' });
  }
  if (cleanTarget.toLowerCase() === String(session.username || '').toLowerCase()) {
    return res.status(400).json({ error: 'Cannot ping yourself', code: 'SELF_PING' });
  }

  // Enforce 120s cooldown per sender
  const now = Date.now();
  const lastSent = senderCooldown.get(session.uid) || 0;
  if (now - lastSent < 120000) {
    return res.status(429).json({
      error: 'Please wait before sending another Tune-In Ping.',
      code: 'RATE_LIMIT',
      retryAfterSeconds: Math.ceil((120000 - (now - lastSent)) / 1000)
    });
  }

  if (!isSupabaseConfigured()) {
    return res.status(503).json({ error: 'User directory unavailable', code: 'STORAGE_UNAVAILABLE' });
  }

  try {
    const userRes = await selectRows(
      'radiora_users',
      `username=ilike.${encodeURIComponent(cleanTarget)}&limit=1`
    );
    const recipient = userRes.ok && Array.isArray(userRes.data) && userRes.data[0];
    if (!recipient) {
      return res.status(404).json({
        error: 'Pioneer not found on Radiora yet.',
        code: 'USER_NOT_FOUND'
      });
    }

    // Protect recipient from spam (max 5 Tune-In Pings received per hour)
    const oneHourAgoIso = new Date(now - 60 * 60 * 1000).toISOString();
    const recentRecipientPings = await selectRows(
      'radiora_notifications',
      `pioneer_uid=eq.${encodeURIComponent(recipient.pioneer_uid)}&type=eq.tune_in_ping&created_at=gte.${encodeURIComponent(oneHourAgoIso)}&select=id`
    );
    if (recentRecipientPings.ok && Array.isArray(recentRecipientPings.data) && recentRecipientPings.data.length >= 5) {
      return res.status(429).json({
        error: 'Recipient notification limit reached for this hour.',
        code: 'RATE_LIMIT',
        retryAfterSeconds: 300
      });
    }

    const notifTitle = 'Radiora — Live Radio Invite';
    const notifBody = `@${session.username} invites you to listen to ${cleanStation} live on Radiora. Open Radiora in Pi Browser to tune in.`;

    const piNotify = await sendPiInAppNotification({
      userUid: recipient.pioneer_uid,
      title: notifTitle,
      body: notifBody,
      subroute: '/'
    });

    await insertRow('radiora_notifications', {
      pioneer_uid: recipient.pioneer_uid,
      type: 'tune_in_ping',
      title: notifTitle,
      body: notifBody,
      pi_notify_sent: Boolean(piNotify.delivered)
    });

    senderCooldown.set(session.uid, now);

    return res.status(200).json({
      ok: true,
      recipient: `@${recipient.username}`,
      piNotifyDelivered: Boolean(piNotify.delivered)
    });
  } catch (err) {
    console.error('[Radiora Ping] Error:', err.message);
    return res.status(500).json({ error: 'Unable to send Tune-In Ping' });
  }
};
