// POST /api/pi/complete — Complete Pi payment with 3x retry, grant server entitlement / publish SuperChat,
// store personal notification isolated by pioneer_uid, and send official Pi In-App Notification.
const {
  getPiApiKey,
  completePiPayment,
  sendPiInAppNotification,
  containsExternalLink,
  getAdminUid,
  getSessionFromRequest,
  setApiHeaders
} = require('../_lib/pi');
const { SUBSCRIPTION_PLANS, SUPERCHAT_PRICE_PI } = require('../_lib/plans');
const { isSupabaseConfigured, selectRows, upsertRow, insertRow } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { paymentId, txid, planId, type } = req.body || {};
  if (!paymentId || !txid) {
    return res.status(400).json({ error: 'paymentId and txid are required' });
  }

  if (!getPiApiKey()) {
    console.error('[Radiora Complete] PI_API_KEY is not configured');
    return res.status(500).json({ error: 'PI_API_KEY is not configured in server environment' });
  }

  try {
    // 1. Complete payment on Pi Network with 3x automatic retry
    const completion = await completePiPayment(paymentId, txid);
    if (!completion.ok) {
      return res.status(completion.status || 502).json({
        error: 'Pi Network payment completion failed',
        details: completion.data
      });
    }

    const piData = completion.data || {};
    const meta = piData.metadata || {};
    const session = getSessionFromRequest(req);
    const pioneerUid = String(piData.user_uid || (session && session.uid) || meta.user_uid || '').trim();
    const username = (session && session.username) || String(meta.username || 'Pioneer').replace(/^@/, '');
    const paymentType = (type === 'radiora_superchat' || meta.type === 'radiora_superchat')
      ? 'superchat'
      : 'subscription';
    const resolvedPlanId = planId || meta.plan_id || 'plan_1y';
    const amountPi = Number(piData.amount || (paymentType === 'superchat' ? SUPERCHAT_PRICE_PI : (SUBSCRIPTION_PLANS[resolvedPlanId] && SUBSCRIPTION_PLANS[resolvedPlanId].pricePi) || 0.00015));
    const network = (process.env.PI_NETWORK || 'testnet').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';

    let entitlement = null;
    let publishedMessage = null;
    let piNotifyDelivered = false;

    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    if (paymentType === 'subscription') {
      const plan = SUBSCRIPTION_PLANS[resolvedPlanId] || SUBSCRIPTION_PLANS.plan_1y;
      let existingExpiresMs = 0;

      if (isSupabaseConfigured() && pioneerUid) {
        const curEnt = await selectRows('radiora_entitlements', `pioneer_uid=eq.${encodeURIComponent(pioneerUid)}&limit=1`);
        if (curEnt.ok && Array.isArray(curEnt.data) && curEnt.data[0] && curEnt.data[0].expires_at) {
          existingExpiresMs = new Date(curEnt.data[0].expires_at).getTime();
        }
      }

      const baseMs = existingExpiresMs > now ? existingExpiresMs : now;
      const expiresAtMs = plan.isLifetime ? null : baseMs + plan.durationDays * 24 * 60 * 60 * 1000;
      const expiresAtIso = expiresAtMs ? new Date(expiresAtMs).toISOString() : null;

      entitlement = {
        active: true,
        planId: plan.id,
        isLifetime: plan.isLifetime,
        expiresAt: expiresAtMs,
        txid
      };

      const notifTitle = plan.isLifetime ? 'Radiora — Lifetime VIP Pass Activated' : `Radiora — ${plan.nameEn} Activated`;
      const notifBody = plan.isLifetime
        ? `Your Radiora Lifetime VIP Pass (${plan.pricePi} π) is active. Open Radiora in Pi Browser to enjoy unlimited stations.`
        : `Your Radiora ${plan.nameEn} (${plan.pricePi} π) is active for ${plan.durationDays} days. Open Radiora in Pi Browser to listen.`;

      if (pioneerUid) {
        const notifyRes = await sendPiInAppNotification({
          userUid: pioneerUid,
          title: notifTitle,
          body: notifBody,
          subroute: '/'
        });
        piNotifyDelivered = Boolean(notifyRes.delivered);
      }

      // Notify Radiora Admin in Pi App Notification Center when another Pioneer completes a payment
      const adminUid = getAdminUid();
      if (adminUid && adminUid !== pioneerUid) {
        const adminTitle = 'Radiora — New Pass Payment';
        const adminBody = `@${username} activated ${plan.nameEn} (${plan.pricePi} π) on Radiora.`;
        const adminNotify = await sendPiInAppNotification({
          userUid: adminUid,
          title: adminTitle,
          body: adminBody,
          subroute: '/'
        });
        if (isSupabaseConfigured()) {
          await insertRow('radiora_notifications', {
            pioneer_uid: adminUid,
            type: 'admin_payment',
            title: adminTitle,
            body: adminBody,
            pi_notify_sent: Boolean(adminNotify.delivered)
          });
        }
      }

      if (isSupabaseConfigured() && pioneerUid) {
        await upsertRow('radiora_users', {
          pioneer_uid: pioneerUid,
          username,
          updated_at: nowIso
        }, 'pioneer_uid');

        await upsertRow('radiora_payments', {
          payment_id: paymentId,
          pioneer_uid: pioneerUid,
          username,
          payment_type: 'subscription',
          plan_id: plan.id,
          amount_pi: amountPi,
          txid,
          status: 'completed',
          network,
          metadata: meta,
          completed_at: nowIso
        }, 'payment_id');

        await upsertRow('radiora_entitlements', {
          pioneer_uid: pioneerUid,
          plan_id: plan.id,
          is_lifetime: plan.isLifetime,
          expires_at: expiresAtIso,
          last_payment_id: paymentId,
          last_txid: txid,
          updated_at: nowIso
        }, 'pioneer_uid');

        await insertRow('radiora_notifications', {
          pioneer_uid: pioneerUid,
          type: 'pass_activated',
          title: notifTitle,
          body: notifBody,
          pi_notify_sent: piNotifyDelivered
        });
      }
    } else {
      // Verified On-Air Dedication (SuperChat — anti-scam link stripping + pure-text notification)
      const rawTextBody = String((req.body && req.body.text) || meta.text || '').trim().slice(0, 280);
      const textBody = containsExternalLink(rawTextBody) ? '' : rawTextBody;
      const stationName = String((req.body && req.body.stationName) || meta.station_name || 'Radiora Global').slice(0, 120);
      const flag = String((req.body && req.body.flag) || '🌍').slice(0, 8);
      const country = String((req.body && req.body.country) || meta.country || 'Global').slice(0, 60);

      const notifTitle = 'Radiora — On-Air Dedication Published';
      const notifBody = `Your verified On-Air Dedication (${SUPERCHAT_PRICE_PI} π) is live on Radiora. Open Radiora in Pi Browser to join the debate.`;

      if (pioneerUid) {
        const notifyRes = await sendPiInAppNotification({
          userUid: pioneerUid,
          title: notifTitle,
          body: notifBody,
          subroute: '/'
        });
        piNotifyDelivered = Boolean(notifyRes.delivered);
      }

      const adminUid = getAdminUid();
      if (adminUid && adminUid !== pioneerUid) {
        const adminTitle = 'Radiora — New On-Air Dedication';
        const adminBody = `@${username} published a verified On-Air Dedication (${SUPERCHAT_PRICE_PI} π) on Radiora.`;
        const adminNotify = await sendPiInAppNotification({
          userUid: adminUid,
          title: adminTitle,
          body: adminBody,
          subroute: '/'
        });
        if (isSupabaseConfigured()) {
          await insertRow('radiora_notifications', {
            pioneer_uid: adminUid,
            type: 'admin_payment',
            title: adminTitle,
            body: adminBody,
            pi_notify_sent: Boolean(adminNotify.delivered)
          });
        }
      }

      if (isSupabaseConfigured() && pioneerUid) {
        await upsertRow('radiora_users', {
          pioneer_uid: pioneerUid,
          username,
          updated_at: nowIso
        }, 'pioneer_uid');

        await upsertRow('radiora_payments', {
          payment_id: paymentId,
          pioneer_uid: pioneerUid,
          username,
          payment_type: 'superchat',
          plan_id: null,
          amount_pi: amountPi,
          txid,
          status: 'completed',
          network,
          metadata: meta,
          completed_at: nowIso
        }, 'payment_id');

        if (textBody) {
          const msgRes = await insertRow('radiora_livechat_messages', {
            pioneer_uid: pioneerUid,
            username: username.startsWith('@') ? username : `@${username}`,
            flag,
            country,
            station_name: stationName,
            body: textBody,
            is_superchat: true,
            amount_pi: SUPERCHAT_PRICE_PI,
            payment_id: paymentId,
            txid
          });
          if (msgRes.ok && Array.isArray(msgRes.data) && msgRes.data[0]) {
            publishedMessage = msgRes.data[0];
          }
        }

        await insertRow('radiora_notifications', {
          pioneer_uid: pioneerUid,
          type: 'dedication_published',
          title: notifTitle,
          body: notifBody,
          pi_notify_sent: piNotifyDelivered
        });
      }
    }

    return res.status(200).json({
      ok: true,
      paymentId,
      txid,
      status: 'completed',
      paymentType,
      entitlement,
      publishedMessage,
      piNotifyDelivered
    });
  } catch (err) {
    console.error('[Radiora Complete] Error:', err.message);
    return res.status(500).json({ error: 'Payment completion server error' });
  }
};
