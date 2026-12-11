// POST /api/pi/complete — Complete a Pi payment, grant the Pass entitlement FIRST (fast, < 3s),
// then send non-blocking Pi In-App Notifications. Also handles:
//  - already-completed payments (idempotent recovery: never lose a debited payment)
//  - action "cancel" for stuck incomplete payments that have no txid (unblocks new payments)
const {
  getPiApiKey,
  getPiPayment,
  completePiPayment,
  cancelPiPayment,
  sendPiInAppNotification,
  getAdminUid,
  getSessionFromRequest,
  setApiHeaders
} = require('../_lib/pi');
const { SUBSCRIPTION_PLANS } = require('../_lib/plans');
const { isSupabaseConfigured, selectRows, upsertRow, insertRow } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { paymentId, txid, planId, type, action } = req.body || {};

  if (!getPiApiKey()) {
    console.error('[Radiora Complete] PI_API_KEY is not configured');
    return res.status(500).json({ error: 'PI_API_KEY is not configured in server environment', code: 'PI_API_KEY_MISSING' });
  }

  // --- Cancel a stuck incomplete payment (no txid yet) so a new payment can start ---
  if (action === 'cancel') {
    if (!paymentId) return res.status(400).json({ error: 'paymentId is required' });
    const session = getSessionFromRequest(req);
    if (!session) return res.status(401).json({ error: 'Pi Sign-In required' });
    try {
      const lookup = await getPiPayment(paymentId);
      if (!lookup.ok || !lookup.data) {
        return res.status(lookup.status || 502).json({ error: 'Unable to fetch payment', code: 'PAYMENT_LOOKUP_FAILED' });
      }
      if (String(lookup.data.user_uid || '') !== session.uid) {
        return res.status(403).json({ error: 'Payment does not belong to this Pioneer' });
      }
      const cancelled = await cancelPiPayment(paymentId);
      return res.status(cancelled.ok ? 200 : (cancelled.status || 502)).json({
        ok: cancelled.ok,
        status: 'cancelled',
        details: cancelled.ok ? undefined : cancelled.data
      });
    } catch (err) {
      console.error('[Radiora Complete] Cancel error:', err.message);
      return res.status(500).json({ error: 'Payment cancel server error' });
    }
  }

  if (!paymentId || !txid) {
    return res.status(400).json({ error: 'paymentId and txid are required' });
  }

  if (type === 'radiora_superchat') {
    return res.status(410).json({ error: 'On-Air Dedications are no longer offered. Debates are 100% free.' });
  }

  try {
    // 1. Complete payment on Pi Network (3x retry). If it was already completed, recover idempotently.
    let piData = null;
    const completion = await completePiPayment(paymentId, txid);
    if (completion.ok) {
      piData = completion.data || {};
    } else {
      const lookup = await getPiPayment(paymentId);
      const st = lookup.ok && lookup.data && lookup.data.status;
      if (st && st.developer_completed && st.transaction_verified) {
        piData = lookup.data; // already completed earlier -> grant the Pass now, never lose a debited payment
      } else {
        return res.status(completion.status || 502).json({
          error: 'Pi Network payment completion failed',
          code: 'PI_COMPLETE_FAILED',
          details: completion.data
        });
      }
    }

    const meta = piData.metadata || {};
    const session = getSessionFromRequest(req);
    const pioneerUid = String(piData.user_uid || (session && session.uid) || meta.user_uid || '').trim();
    const username = (session && session.username) || String(meta.username || 'Pioneer').replace(/^@/, '');
    const resolvedPlanId = planId || meta.plan_id || 'plan_1y';
    const plan = SUBSCRIPTION_PLANS[resolvedPlanId] || SUBSCRIPTION_PLANS.plan_1y;
    const amountPi = Number(piData.amount || plan.pricePi);
    const network = (process.env.PI_NETWORK || 'testnet').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';

    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    // 2. Compute entitlement (cumulative renewal: never lose remaining days)
    let existingExpiresMs = 0;
    if (isSupabaseConfigured() && pioneerUid) {
      const curEnt = await selectRows('radiora_entitlements', `pioneer_uid=eq.${encodeURIComponent(pioneerUid)}&limit=1`);
      if (curEnt.ok && Array.isArray(curEnt.data) && curEnt.data[0] && curEnt.data[0].expires_at) {
        existingExpiresMs = new Date(curEnt.data[0].expires_at).getTime();
      }
    }

    const baseMs = existingExpiresMs > now ? existingExpiresMs : now;
    const expiresAtMs = plan.isLifetime ? null : baseMs + plan.durationDays * 24 * 60 * 60 * 1000;
    const entitlement = {
      active: true,
      planId: plan.id,
      isLifetime: plan.isLifetime,
      expiresAt: expiresAtMs,
      txid
    };

    // 3. Persist FIRST (users -> payments -> entitlements, FK order) so the unlock is never lost
    let persisted = !isSupabaseConfigured();
    if (isSupabaseConfigured() && pioneerUid) {
      const userRes = await upsertRow('radiora_users', {
        pioneer_uid: pioneerUid,
        username,
        updated_at: nowIso
      }, 'pioneer_uid');

      const payRes = await upsertRow('radiora_payments', {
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

      const entRes = await upsertRow('radiora_entitlements', {
        pioneer_uid: pioneerUid,
        plan_id: plan.id,
        is_lifetime: plan.isLifetime,
        expires_at: expiresAtMs ? new Date(expiresAtMs).toISOString() : null,
        last_payment_id: paymentId,
        last_txid: txid,
        updated_at: nowIso
      }, 'pioneer_uid');

      persisted = Boolean(userRes.ok && payRes.ok && entRes.ok);
      if (!persisted) {
        console.error('[Radiora Complete] Persist failed:', userRes.status, payRes.status, entRes.status);
      }
    }

    // 4. Notifications AFTER the unlock is saved (bounded to ~3s each, in parallel, never blocking the Pass)
    const notifTitle = plan.isLifetime ? 'Radiora — Lifetime VIP Pass Activated' : `Radiora — ${plan.nameEn} Activated`;
    const notifBody = plan.isLifetime
      ? `Your Radiora Lifetime VIP Pass (${plan.pricePi} π) is active. Open Radiora in Pi Browser to enjoy unlimited stations.`
      : `Your Radiora ${plan.nameEn} (${plan.pricePi} π) is active for ${plan.durationDays} days. Open Radiora in Pi Browser to listen.`;

    const adminUid = getAdminUid();
    const [userNotify, adminNotify] = await Promise.all([
      pioneerUid
        ? sendPiInAppNotification({ userUid: pioneerUid, title: notifTitle, body: notifBody, subroute: '/' })
        : Promise.resolve({ delivered: false }),
      (adminUid && adminUid !== pioneerUid)
        ? sendPiInAppNotification({
          userUid: adminUid,
          title: 'Radiora — New Pass Payment',
          body: `@${username} activated ${plan.nameEn} (${plan.pricePi} π) on Radiora.`,
          subroute: '/'
        })
        : Promise.resolve({ delivered: false })
    ]);

    if (isSupabaseConfigured()) {
      const rows = [];
      if (pioneerUid) {
        rows.push(insertRow('radiora_notifications', {
          pioneer_uid: pioneerUid,
          type: 'pass_activated',
          title: notifTitle,
          body: notifBody,
          pi_notify_sent: Boolean(userNotify.delivered)
        }));
      }
      if (adminUid && adminUid !== pioneerUid) {
        rows.push(insertRow('radiora_notifications', {
          pioneer_uid: adminUid,
          type: 'admin_payment',
          title: 'Radiora — New Pass Payment',
          body: `@${username} activated ${plan.nameEn} (${plan.pricePi} π) on Radiora.`,
          pi_notify_sent: Boolean(adminNotify.delivered)
        }));
      }
      await Promise.allSettled(rows);
    }

    return res.status(200).json({
      ok: true,
      paymentId,
      txid,
      status: 'completed',
      paymentType: 'subscription',
      persisted,
      entitlement,
      piNotifyDelivered: Boolean(userNotify.delivered)
    });
  } catch (err) {
    console.error('[Radiora Complete] Error:', err.message);
    return res.status(500).json({ error: 'Payment completion server error' });
  }
};
