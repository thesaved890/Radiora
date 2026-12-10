// Server-side authoritative pricing table — 100% Pi-denominated
// All Testnet amounts remain strictly < 1.0000 Pi.

const SUBSCRIPTION_PLANS = {
  plan_3m: {
    id: 'plan_3m',
    nameEn: '3-Month Pass',
    nameFr: 'Pass 3 Mois',
    durationDays: 90,
    isLifetime: false,
    pricePi: 0.00005
  },
  plan_6m: {
    id: 'plan_6m',
    nameEn: '6-Month Pass',
    nameFr: 'Pass 6 Mois',
    durationDays: 180,
    isLifetime: false,
    pricePi: 0.000086
  },
  plan_1y: {
    id: 'plan_1y',
    nameEn: '1-Year Pass',
    nameFr: 'Pass 1 An',
    durationDays: 365,
    isLifetime: false,
    pricePi: 0.00015
  },
  plan_vip: {
    id: 'plan_vip',
    nameEn: 'Lifetime VIP Pass',
    nameFr: 'Pass VIP à Vie',
    durationDays: 0,
    isLifetime: true,
    pricePi: 0.00050
  }
};

const SUPERCHAT_PRICE_PI = 0.00010;
const TRIAL_DURATION_SECONDS = 180; // 3-minute preview per premium station

function amountsMatch(a, b) {
  return Math.abs(Number(a) - Number(b)) < 1e-9;
}

module.exports = {
  SUBSCRIPTION_PLANS,
  SUPERCHAT_PRICE_PI,
  TRIAL_DURATION_SECONDS,
  amountsMatch
};
