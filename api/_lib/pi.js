// Server-Only Pi Network API Client, Retry Engine, Session Signer & Avatar Magic-Bytes Validator
const crypto = require('crypto');

const PI_API_BASE = 'https://api.minepi.com/v2';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getPiApiKey() {
  return (process.env.PI_API_KEY || process.env.PI_NETWORK_API_KEY || '').trim();
}

function getSessionSecret() {
  const secret = (process.env.RADIORA_SESSION_SECRET || getPiApiKey() || '').trim();
  return secret;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options = {}, { maxAttempts = 3, timeoutMs = 9000 } = {}) {
  let lastError = null;
  let lastResponse = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      lastResponse = res;

      // Retry only on transient server/rate-limit errors (429 or 5xx)
      if (res.ok || (res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastError = new Error(`Upstream HTTP ${res.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }

    if (attempt < maxAttempts) {
      await sleep(350 * Math.pow(2, attempt - 1));
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError || new Error('Network request failed after retries');
}

async function safeJson(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

async function verifyPiAccessToken(accessToken) {
  if (!accessToken || typeof accessToken !== 'string') {
    return { ok: false, status: 400, error: 'Missing Pi accessToken' };
  }
  const res = await fetchWithRetry(`${PI_API_BASE}/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken.trim()}`,
      'Content-Type': 'application/json'
    }
  }, { maxAttempts: 3, timeoutMs: 8000 });

  const data = await safeJson(res);
  if (!res.ok || !data || !data.uid) {
    return { ok: false, status: res.status || 401, error: data.message || 'Pi authentication verification failed' };
  }
  return {
    ok: true,
    status: 200,
    user: {
      uid: String(data.uid),
      username: String(data.username || 'Pioneer')
    }
  };
}

async function getPiPayment(paymentId) {
  const apiKey = getPiApiKey();
  if (!apiKey) return { ok: false, status: 500, error: 'PI_API_KEY is not configured' };

  const res = await fetchWithRetry(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json'
    }
  }, { maxAttempts: 3, timeoutMs: 9000 });

  const data = await safeJson(res);
  return { ok: res.ok, status: res.status, data };
}

async function approvePiPayment(paymentId) {
  const apiKey = getPiApiKey();
  if (!apiKey) return { ok: false, status: 500, error: 'PI_API_KEY is not configured' };

  const res = await fetchWithRetry(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json'
    }
  }, { maxAttempts: 3, timeoutMs: 9000 });

  const data = await safeJson(res);
  return { ok: res.ok, status: res.status, data };
}

async function completePiPayment(paymentId, txid) {
  const apiKey = getPiApiKey();
  if (!apiKey) return { ok: false, status: 500, error: 'PI_API_KEY is not configured' };

  const res = await fetchWithRetry(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ txid })
  }, { maxAttempts: 3, timeoutMs: 9000 });

  const data = await safeJson(res);
  return { ok: res.ok, status: res.status, data };
}

async function cancelPiPayment(paymentId) {
  const apiKey = getPiApiKey();
  if (!apiKey) return { ok: false, status: 500, error: 'PI_API_KEY is not configured' };

  const res = await fetchWithRetry(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/cancel`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json'
    }
  }, { maxAttempts: 2, timeoutMs: 8000 });

  const data = await safeJson(res);
  return { ok: res.ok, status: res.status, data };
}

// Anti-scam / anti-phishing link detector (blocks external URLs in community messages & dedications)
function containsExternalLink(text) {
  if (!text || typeof text !== 'string') return false;
  return /(https?:\/\/|www\.|\bt\.me\/|\bwa\.me\/|\bbit\.ly\/|\btinyurl\.com\/|\bdiscord\.gg\/|\b[a-z0-9-]+\.(?:com|net|org|io|xyz|app|site|online|click|link|vip|top|cc|co|ru|cn|tk|ml|ga|cf)\b)/i.test(text);
}

// Official Pi App Notification Center API: POST /v2/in_app_notifications/notify
// Uses strictly pure text and root subroute "/" (zero external links)
async function sendPiInAppNotification({ userUid, title, body, subroute = '/' }) {
  const apiKey = getPiApiKey();
  if (!apiKey || !userUid) {
    return { ok: false, delivered: false, error: 'Missing API key or userUid' };
  }

  const safeSubroute = '/';
  try {
    const res = await fetchWithRetry(`${PI_API_BASE}/in_app_notifications/notify`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        notifications: [
          {
            title: String(title || 'Radiora').slice(0, 100),
            body: String(body || '').slice(0, 280),
            user_uid: String(userUid),
            subroute: safeSubroute
          }
        ]
      })
    }, { maxAttempts: 1, timeoutMs: 3000 });

    const data = await safeJson(res);
    const delivered = Boolean(
      res.ok &&
      Array.isArray(data.delivered_notifications) &&
      data.delivered_notifications.length > 0
    );
    return { ok: res.ok, delivered, status: res.status };
  } catch (err) {
    return { ok: false, delivered: false, error: err.message };
  }
}

function getAdminUid() {
  return (process.env.RADIORA_ADMIN_UID || '').trim();
}

// Signed stateless session token (HMAC-SHA256)
function signSession({ uid, username }) {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payload = {
    uid: String(uid),
    username: String(username || 'Pioneer'),
    exp: Date.now() + SESSION_TTL_MS
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;

  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload || !payload.uid || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return { uid: String(payload.uid), username: String(payload.username || 'Pioneer') };
  } catch {
    return null;
  }
}

function getSessionFromRequest(req) {
  const authHeader = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return verifySessionToken(token);
  }
  return null;
}

// Validate uploaded avatar data URL using Magic Bytes (PNG / JPEG / WEBP, <= 250 KB)
function validateAvatarDataUrl(dataUrl) {
  if (dataUrl === null || dataUrl === '') {
    return { ok: true, value: null };
  }
  if (typeof dataUrl !== 'string') {
    return { ok: false, error: 'Invalid avatar format' };
  }

  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, error: 'Only PNG, JPEG, or WebP images are supported' };
  }

  const mime = match[1];
  const raw = Buffer.from(match[2], 'base64');
  if (raw.length === 0 || raw.length > 250 * 1024) {
    return { ok: false, error: 'Avatar image must be smaller than 250 KB' };
  }

  // Verify Magic Bytes strictly
  const isPng = raw.length >= 8 && raw[0] === 0x89 && raw[1] === 0x50 && raw[2] === 0x4E && raw[3] === 0x47;
  const isJpeg = raw.length >= 3 && raw[0] === 0xFF && raw[1] === 0xD8 && raw[2] === 0xFF;
  const isWebp = raw.length >= 12 &&
    raw.subarray(0, 4).toString('ascii') === 'RIFF' &&
    raw.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'Image magic bytes do not match declared MIME type' };
  }

  return { ok: true, value: dataUrl };
}

function setApiHeaders(res, { cacheControl = 'no-store' } = {}) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', cacheControl);
  if (cacheControl.includes('no-store')) {
    res.setHeader('Pragma', 'no-cache');
  }
}

module.exports = {
  getPiApiKey,
  fetchWithRetry,
  verifyPiAccessToken,
  getPiPayment,
  approvePiPayment,
  completePiPayment,
  cancelPiPayment,
  sendPiInAppNotification,
  containsExternalLink,
  getAdminUid,
  signSession,
  verifySessionToken,
  getSessionFromRequest,
  validateAvatarDataUrl,
  setApiHeaders
};
