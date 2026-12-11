// Radiora — Unified Production HTTP Server for Pi Desktop SoloHost & Docker
// Dedicated default port: 18302 (never conflicts with TaskZone 18300, Cinova 18301, or Pi Node testnet2)
// Zero external npm dependencies — shares the exact same API handlers as Vercel.

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 18302);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const MAX_BODY_BYTES = 512 * 1024; // 512 KB cap (supports 250 KB avatar uploads safely)

function isTestnetEnv() {
  const net = String(process.env.PI_NETWORK || '').trim().toLowerCase();
  const sb = String(process.env.PI_SANDBOX || '').trim().toLowerCase();
  if (net === 'mainnet' || sb === 'false') {
    return net === 'testnet';
  }
  return true;
}

function hasLocalSecrets() {
  return Boolean(
    (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    process.env.PI_API_KEY ||
    process.env.PI_NETWORK_API_KEY
  );
}

function getOfficialUpstreamBase() {
  const custom = (process.env.RADIORA_BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (custom) return custom;
  return isTestnetEnv()
    ? 'https://radiora-testnet.vercel.app'
    : 'https://radiora-mainnet.vercel.app';
}

// Reuse exact serverless API handlers
const handlers = {
  '/validation-key.txt': require('./api/validation-key'),
  '/api/validation-key': require('./api/validation-key'),
  '/api/pi/auth': require('./api/pi/auth'),
  '/api/pi/approve': require('./api/pi/approve'),
  '/api/approve': require('./api/pi/approve'),
  '/api/pi/complete': require('./api/pi/complete'),
  '/api/complete': require('./api/pi/complete'),
  '/api/stations': require('./api/stations'),
  '/api/stream-access': require('./api/stream-access'),
  '/api/profile': require('./api/profile'),
  '/api/notifications': require('./api/notifications'),
  '/api/livechat': require('./api/livechat'),
  '/api/ping': require('./api/ping'),
  '/api/presence': require('./api/presence')
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

// Pi Sandbox & Pi Browser embed-compliant security headers (agents.md)
function applySecurityHeaders(res) {
  res.setHeader(
    'Content-Security-Policy',
    "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com; connect-src 'self' https://socialchain.app https://api.minepi.com https://sdk.minepi.com https: http:;"
  );
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function enhanceResponse(res) {
  res.status = function status(code) {
    res.statusCode = code;
    return res;
  };
  res.json = function json(obj) {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  res.send = function send(payload) {
    if (Buffer.isBuffer(payload) || typeof payload === 'string') {
      res.end(payload);
    } else if (payload === undefined || payload === null) {
      res.end();
    } else {
      if (!res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify(payload));
    }
    return res;
  };
  return res;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      resolve(undefined);
      return;
    }

    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(req, res, pathname) {
  const staticRoot = fs.existsSync(PUBLIC_DIR) ? PUBLIC_DIR : ROOT_DIR;

  let relPath = pathname;
  if (relPath === '/' || relPath === '') relPath = '/index.html';
  else if (relPath === '/privacy') relPath = '/privacy.html';
  else if (relPath === '/terms') relPath = '/terms.html';

  // Block any hidden or server-only paths if falling back to ROOT_DIR
  if (
    relPath.startsWith('/api/') ||
    relPath.startsWith('/supabase/') ||
    relPath.startsWith('/scripts/') ||
    path.basename(relPath).startsWith('.')
  ) {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }

  const fullPath = path.resolve(staticRoot, '.' + decoded);
  if (!fullPath.startsWith(path.resolve(staticRoot))) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Not Found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');

    if (decoded.startsWith('/assets/logos/')) {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    } else if (decoded === '/sw.js') {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (ext === '.html') {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    }

    res.statusCode = 200;
    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(fullPath);
    stream.on('error', () => {
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    });
    stream.pipe(res);
  });
}

async function handleRequest(req, res) {
  applySecurityHeaders(res);
  enhanceResponse(res);

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    res.status(400).send('Bad Request');
    return;
  }

  const pathname = parsedUrl.pathname;

  // Dedicated SoloHost / Docker healthcheck endpoints (/health and /api/health)
  if (pathname === '/health' || pathname === '/api/health') {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      app: 'radiora',
      version: '1.0.0',
      mode: hasLocalSecrets() ? 'standalone' : 'solohost-bridge',
      network: isTestnetEnv() ? 'testnet' : 'mainnet',
      port: PORT
    });
    return;
  }

  const apiHandler = handlers[pathname];
  if (apiHandler) {
    // Zero-secret SoloHost mode (like Cinova): serve /api/stations locally at 0ms,
    // and securely relay stateful DB/Pi API calls to the official Radiora cloud backend.
    if (!hasLocalSecrets() && pathname !== '/api/stations') {
      if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.status(200).end();
        return;
      }
      try {
        const rawBody = (req.method === 'GET' || req.method === 'HEAD') ? undefined : await readJsonBody(req);
        const upstreamUrl = `${getOfficialUpstreamBase()}${pathname}${parsedUrl.search || ''}`;
        const fwdHeaders = { 'Content-Type': 'application/json' };
        if (req.headers && req.headers.authorization) {
          fwdHeaders.Authorization = req.headers.authorization;
        }
        const upstreamRes = await fetch(upstreamUrl, {
          method: req.method,
          headers: fwdHeaders,
          body: rawBody !== undefined ? JSON.stringify(rawBody) : undefined
        });
        const contentType = upstreamRes.headers.get('content-type') || 'application/json; charset=utf-8';
        const cacheControl = upstreamRes.headers.get('cache-control') || 'no-store';
        const text = await upstreamRes.text();
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', cacheControl);
        res.status(upstreamRes.status).send(text);
      } catch (err) {
        if (err && err.message === 'PAYLOAD_TOO_LARGE') {
          res.status(413).json({ error: 'Payload too large' });
          return;
        }
        console.error(`[Radiora SoloHost Bridge] Upstream error on ${pathname}:`, err.message);
        res.status(502).json({ error: 'Upstream Radiora backend temporarily unreachable' });
      }
      return;
    }
    req.query = Object.fromEntries(parsedUrl.searchParams.entries());
    try {
      req.body = await readJsonBody(req);
    } catch (err) {
      if (err.message === 'PAYLOAD_TOO_LARGE') {
        res.status(413).json({ error: 'Payload too large' });
        return;
      }
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }

    try {
      await apiHandler(req, res);
    } catch (err) {
      console.error(`[Radiora Server] Handler error on ${pathname}:`, err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  serveStaticFile(req, res, pathname);
}

const server = http.createServer(handleRequest);
let soloHostInternalServer = null;

server.listen(PORT, HOST, () => {
  console.log(`[Radiora] SoloHost server listening on http://${HOST}:${PORT}`);
});

// Pi Desktop SoloHost maps host port (e.g. 127.0.0.1:18302) -> container port 3000 by default.
// Bind internal port 3000 alongside 18302 inside containers so both mappings work seamlessly.
if (PORT !== 3000 && process.env.NODE_ENV === 'production') {
  soloHostInternalServer = http.createServer(handleRequest);
  soloHostInternalServer.on('error', (err) => {
    console.warn(`[Radiora] Secondary internal port 3000 skipped (${err.code || err.message})`);
    soloHostInternalServer = null;
  });
  soloHostInternalServer.listen(3000, HOST, () => {
    console.log(`[Radiora] SoloHost internal bridge port listening on http://${HOST}:3000`);
  });
}

function shutdown(signal) {
  console.log(`[Radiora] Received ${signal}, shutting down cleanly...`);
  const closePrimary = () => server.close(() => process.exit(0));
  if (soloHostInternalServer) {
    soloHostInternalServer.close(closePrimary);
  } else {
    closePrimary();
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
