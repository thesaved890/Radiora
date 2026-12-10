// GET/POST/DELETE /api/livechat — Clean On-Air & Debates (100% free, zero links, WhatsApp replies, real online presence, permanent delete)
const {
  getSessionFromRequest,
  containsExternalLink,
  sendPiInAppNotification,
  setApiHeaders
} = require('./_lib/pi');
const { isSupabaseConfigured, selectRows, insertRow, upsertRow, deleteRows } = require('./_lib/supabase');

const ONLINE_WINDOW_MS = 3 * 60 * 1000; // 3 minutes

function sanitizeDbError(err) {
  return String(err || '')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/eyJ[A-Za-z0-9_.-]+/g, '[token]')
    .slice(0, 140);
}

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
    // Real-time debates: never serve a stale cached list (it would wipe freshly sent messages)
    setApiHeaders(res, { cacheControl: 'no-store' });
    if (!isSupabaseConfigured()) {
      return res.status(200).json({
        ok: true,
        storageOk: false,
        dbStatus: 503,
        dbError: 'Supabase not configured',
        messages: [],
        onlineCount: 0
      });
    }

    const stationId = (req.query && req.query.stationId) ? String(req.query.stationId).trim() : '';
    const country = (req.query && req.query.country) ? String(req.query.country).trim() : '';
    let filter = 'order=created_at.desc&limit=60';
    if (stationId) {
      filter = `station_id=eq.${encodeURIComponent(stationId)}&order=created_at.desc&limit=60`;
    } else if (country) {
      filter = `country=ilike.${encodeURIComponent(country)}&order=created_at.desc&limit=60`;
    }

    const cutoffIso = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();

    const [listRes, onlineUsersRes] = await Promise.all([
      selectRows('radiora_livechat_messages', filter),
      selectRows('radiora_users', `last_seen_at=gte.${encodeURIComponent(cutoffIso)}&select=pioneer_uid,avatar_data_url`)
    ]);

    const onlineSet = new Set();
    const avatarMap = new Map();
    if (onlineUsersRes.ok && Array.isArray(onlineUsersRes.data)) {
      for (const u of onlineUsersRes.data) {
        onlineSet.add(u.pioneer_uid);
        if (u.avatar_data_url) avatarMap.set(u.pioneer_uid, u.avatar_data_url);
      }
    }

    const rows = (listRes.ok && Array.isArray(listRes.data))
      ? listRes.data.reverse().map((m) => ({
        ...m,
        is_online: onlineSet.has(m.pioneer_uid),
        avatar_data_url: avatarMap.get(m.pioneer_uid) || null
      }))
      : [];

    const dbErrorRaw = (!listRes.ok && listRes.error) || (!onlineUsersRes.ok && onlineUsersRes.error) || '';
    return res.status(200).json({
      ok: true,
      storageOk: Boolean(listRes.ok && onlineUsersRes.ok),
      dbStatus: listRes.ok ? onlineUsersRes.status : listRes.status,
      dbError: dbErrorRaw ? sanitizeDbError(dbErrorRaw) : null,
      messages: rows,
      onlineCount: onlineSet.size
    });
  }

  if (req.method === 'DELETE' || (req.method === 'POST' && req.body && req.body.action === 'delete')) {
    setApiHeaders(res, { cacheControl: 'no-store' });
    const session = getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: 'Pi Sign-In required' });
    }

    const messageId = String((req.body && req.body.id) || (req.query && req.query.id) || '').trim();
    if (!messageId) {
      return res.status(400).json({ error: 'Message id is required' });
    }

    if (isSupabaseConfigured()) {
      // Strictly scoped to author's own pioneer_uid — impossible to delete another Pioneer's message
      const delRes = await deleteRows(
        'radiora_livechat_messages',
        `id=eq.${encodeURIComponent(messageId)}&pioneer_uid=eq.${encodeURIComponent(session.uid)}`
      );
      if (!delRes.ok) {
        return res.status(502).json({ error: 'Failed to delete message' });
      }
    }

    return res.status(200).json({ ok: true, deletedId: messageId });
  }

  if (req.method === 'POST') {
    setApiHeaders(res, { cacheControl: 'no-store' });
    const session = getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: 'Pi Sign-In required' });
    }

    const {
      text,
      stationId = '',
      stationName = '',
      flag = '🌍',
      country = 'Global',
      replyToId = null,
      replyToUser = null,
      replyToExcerpt = null
    } = req.body || {};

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

    const cleanStationId = String(stationId || '').trim().slice(0, 80);
    const cleanReplyUser = replyToUser ? String(replyToUser).trim().slice(0, 40) : null;
    const cleanReplyExcerpt = replyToExcerpt ? String(replyToExcerpt).trim().slice(0, 90) : null;
    const cleanReplyId = (replyToId && /^[0-9a-f-]{36}$/i.test(String(replyToId))) ? String(replyToId) : null;

    if (!isSupabaseConfigured()) {
      return res.status(503).json({
        error: 'Database is not configured on server',
        code: 'DB_NOT_CONFIGURED'
      });
    }

    try {
      // Server-side 10s anti-spam cooldown per pioneer_uid (smooth real-time debate cadence)
      const recentRes = await selectRows(
        'radiora_livechat_messages',
        `pioneer_uid=eq.${encodeURIComponent(session.uid)}&order=created_at.desc&limit=1`
      );
      if (recentRes.ok && Array.isArray(recentRes.data) && recentRes.data[0]) {
        const elapsedSec = Math.floor((Date.now() - new Date(recentRes.data[0].created_at).getTime()) / 1000);
        if (elapsedSec < 10) {
          return res.status(429).json({
            error: 'Rate limit active',
            retryAfterSeconds: 10 - elapsedSec
          });
        }
      }

      const nowIso = new Date().toISOString();
      const userUpsert = await upsertRow('radiora_users', {
        pioneer_uid: session.uid,
        username: session.username,
        last_seen_at: nowIso,
        updated_at: nowIso
      }, 'pioneer_uid');

      if (!userUpsert.ok) {
        const errText = String(userUpsert.error || '');
        const schemaOutdated = /column|schema cache|does not exist/i.test(errText);
        console.error('[Radiora LiveChat] User upsert failed:', userUpsert.status, errText);
        return res.status(502).json({
          error: 'Failed to update Pioneer profile',
          code: schemaOutdated ? 'SCHEMA_OUTDATED' : 'DB_USER_FAILED',
          status: userUpsert.status,
          detail: sanitizeDbError(errText)
        });
      }

      const inserted = await insertRow('radiora_livechat_messages', {
        pioneer_uid: session.uid,
        username: `@${session.username}`,
        flag: String(flag).slice(0, 8),
        country: String(country).slice(0, 60),
        station_id: cleanStationId,
        station_name: String(stationName).slice(0, 120),
        body: cleanText,
        reply_to_id: cleanReplyId,
        reply_to_user: cleanReplyUser,
        reply_to_excerpt: cleanReplyExcerpt,
        is_superchat: false
      });

      if (!inserted.ok || !Array.isArray(inserted.data) || !inserted.data[0]) {
        const errText = String(inserted.error || '');
        const schemaOutdated = /column|schema cache|does not exist/i.test(errText);
        console.error('[Radiora LiveChat] Insert failed:', inserted.status, errText);
        return res.status(502).json({
          error: 'Failed to publish message',
          code: schemaOutdated ? 'SCHEMA_OUTDATED' : 'DB_INSERT_FAILED',
          status: inserted.status,
          detail: sanitizeDbError(errText)
        });
      }

      // Pure-text Pi In-App Notifications for @mentions AND reply recipient (zero links, subroute "/")
      const notifyTargets = new Set(extractMentions(cleanText));
      if (cleanReplyUser) {
        notifyTargets.add(cleanReplyUser.replace(/^@+/, '').toLowerCase());
      }
      notifyTargets.delete(String(session.username || '').toLowerCase());

      for (const targetUsername of Array.from(notifyTargets).slice(0, 3)) {
        try {
          const userLookup = await selectRows(
            'radiora_users',
            `username=ilike.${encodeURIComponent(targetUsername)}&limit=1`
          );
          const recipient = userLookup.ok && Array.isArray(userLookup.data) && userLookup.data[0];
          if (!recipient || recipient.pioneer_uid === session.uid) continue;

          const isDirectReply = cleanReplyUser && cleanReplyUser.replace(/^@+/, '').toLowerCase() === targetUsername;
          const notifTitle = isDirectReply ? 'Radiora — New Reply' : 'Radiora — New Mention';
          const notifBody = isDirectReply
            ? `@${session.username} replied to your message in On-Air & Debates. Open Radiora in Pi Browser to continue the conversation.`
            : `@${session.username} mentioned you in On-Air & Debates. Open Radiora in Pi Browser to join the discussion.`;

          const piNotify = await sendPiInAppNotification({
            userUid: recipient.pioneer_uid,
            title: notifTitle,
            body: notifBody,
            subroute: '/'
          });

          await insertRow('radiora_notifications', {
            pioneer_uid: recipient.pioneer_uid,
            type: isDirectReply ? 'reply' : 'mention',
            title: notifTitle,
            body: notifBody,
            pi_notify_sent: Boolean(piNotify.delivered)
          });
        } catch {
          // Non-blocking best-effort delivery
        }
      }

      return res.status(201).json({
        ok: true,
        message: {
          ...inserted.data[0],
          is_online: true
        }
      });
    } catch (err) {
      console.error('[Radiora LiveChat] Unexpected POST error:', err.message);
      return res.status(500).json({
        error: 'Unexpected livechat server error',
        code: 'SERVER_ERROR',
        detail: sanitizeDbError(err.message)
      });
    }
  }

  setApiHeaders(res, { cacheControl: 'no-store' });
  return res.status(405).json({ error: 'Method not allowed' });
};
