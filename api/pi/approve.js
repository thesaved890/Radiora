// POST /api/pi/approve — Verify payment amount/plan, approve with 3x retry, log in radiora_payments
const {
  getPiApiKey,
  getPiPayment,
  approvePiPayment,
  getSessionFromRequest,
  setApiHeaders
} = require('../_lib/pi');
const { SUBSCRIPTION_PLANS, SUPERCHAT_PRICE_PI, amountsMatch } = require('../_lib/plans');
const { isSupabaseConfigured, upsertRow } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  setApiHeaders(res, { cacheControl: 'no-store' });

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { paymentId, planId, type } = req.body || {};
  if (!paymentId || typeof paymentId !== 'string') {
    return res.status(400).json({ error: 'paymentId is required' });
  }

  if (!getPiApiKey()) {
    console.error('[Radiora Approve] PI_API_KEY is not configured');
    return res.status(500).json({ error: 'PI_API_KEY is not configured in server environment' });
  }

  try {
    // 1. Fetch authoritative payment record from Pi Network API (3x retry)
    const paymentLookup = await getPiPayment(paymentId);
    if (!paymentLookup.ok || !paymentLookup.data) {
      return res.status(paymentLookup.status || 502).json({
        error: 'Unable to fetch payment from Pi Network',
        details: paymentLookup.data
      });
    }

    const piPayment = paymentLookup.data;
    const amountPi = Number(piPayment.amount);
    const meta = piPayment.metadata || {};
    const paymentType = (type === 'radiora_superchat' || meta.type === 'radiora_superchat')
      ? 'superchat'
      : 'subscription';
    const resolvedPlanId = planId || meta.plan_id || null;

    // 2. Enforce strict server-side micro-Pi amount validation (< 1.0000 Pi ceiling on Testnet)
    if (!Number.isFinite(amountPi) || amountPi <= 0) {
      return res.status(400).json({ error: 'Invalid payment amount' });
    }

    const network = (process.env.PI_NETWORK || 'testnet').toLowerCase() === 'mainnet' ? 'mainnet' : 'testnet';
    if (network === 'testnet' && amountPi >= 1.0) {
      return res.status(400).json({ error: 'Testnet amount exceeds allowed micro-Pi ceiling (< 1.0000 Pi)' });
    }

    if (paymentType === 'superchat') {
      if (!amountsMatch(amountPi, SUPERCHAT_PRICE_PI)) {
        return res.status(400).json({ error: 'SuperChat amount mismatch' });
      }
    } else {
      const plan = SUBSCRIPTION_PLANS[resolvedPlanId];
      if (!plan || !amountsMatch(amountPi, plan.pricePi)) {
        return res.status(400).json({ error: 'Subscription plan or amount mismatch' });
      }
    }

    // 3. Approve payment with Pi Network (3x automatic retry)
    const approval = await approvePiPayment(paymentId);
    if (!approval.ok) {
      return res.status(approval.status || 502).json({
        error: 'Pi Network payment approval failed',
        details: approval.data
      });
    }

    // 4. Record approved payment server-side in Supabase (if configured)
    const session = getSessionFromRequest(req);
    const pioneerUid = (piPayment.user_uid || (session && session.uid) || meta.user_uid || '').trim();
    const username = (session && session.username) || String(meta.username || 'Pioneer').replace(/^@/, '');

    if (isSupabaseConfigured() && pioneerUid) {
      await upsertRow('radiora_users', {
        pioneer_uid: pioneerUid,
        username,
        updated_at: new Date().toISOString()
      }, 'pioneer_uid');

      await upsertRow('radiora_payments', {
        payment_id: paymentId,
        pioneer_uid: pioneerUid,
        username,
        payment_type: paymentType,
        plan_id: resolvedPlanId,
        amount_pi: amountPi,
        status: 'approved',
        network,
        metadata: meta
      }, 'payment_id');
    }

    return res.status(200).json({
      ok: true,
      paymentId,
      status: 'approved',
      paymentType,
      planId: resolvedPlanId
    });
  } catch (err) {
    console.error('[Radiora Approve] Error:', err.message);
    return res.status(500).json({ error: 'Payment approval server error' });
  }
};
