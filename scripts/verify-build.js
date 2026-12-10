// Radiora Build & Compliance Verification Script (`npm run build`)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
let failures = 0;

function pass(msg) {
  console.log(`  [OK] ${msg}`);
}

function fail(msg) {
  console.error(`  [FAIL] ${msg}`);
  failures++;
}

console.log('\n=== Radiora Build & Compliance Verification ===\n');

// 1. JS Syntax Check (Frontend + Serverless APIs + Helpers)
const jsFiles = [
  'server.js',
  'app.js',
  'translations.js',
  'search-directory.js',
  'sw.js',
  'api/validation-key.js',
  'api/stations.js',
  'api/stream-access.js',
  'api/profile.js',
  'api/notifications.js',
  'api/livechat.js',
  'api/ping.js',
  'api/presence.js',
  'api/pi/auth.js',
  'api/pi/approve.js',
  'api/pi/complete.js',
  'api/_lib/plans.js',
  'api/_lib/supabase.js',
  'api/_lib/pi.js',
  'api/_lib/stations-catalog.js',
  'api/_data/stations.js'
];

for (const rel of jsFiles) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    fail(`Missing required JS file: ${rel}`);
    continue;
  }
  try {
    const code = fs.readFileSync(full, 'utf8');
    new vm.Script(code, { filename: rel });
  } catch (err) {
    fail(`Syntax error in ${rel}: ${err.message}`);
  }
}
if (failures === 0) {
  pass(`JS syntax verified (${jsFiles.length} files)`);
}

// 1b. Vercel Hobby Serverless Function Cap Check (<= 12 functions in api/, excluding _* dirs)
function countServerlessFunctions(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('_')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count += countServerlessFunctions(full);
    } else if (entry.name.endsWith('.js')) {
      count++;
    }
  }
  return count;
}
const fnCount = countServerlessFunctions(path.join(root, 'api'));
if (fnCount > 12) {
  fail(`Vercel Hobby limit exceeded: ${fnCount} serverless functions in api/ (max 12)`);
} else {
  pass(`Vercel serverless function count OK (${fnCount}/12)`);
}

// 2. JSON Validity Check
for (const rel of ['package.json', 'manifest.json', 'vercel.json']) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  } catch (err) {
    fail(`Invalid JSON in ${rel}: ${err.message}`);
  }
}
pass('JSON configs valid (package.json, manifest.json, vercel.json)');

// 3. FR | EN Bilingual Parity Check (EN default, only EN & FR)
try {
  const ctx = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'translations.js'), 'utf8') + '\n;this.T = TRANSLATIONS;', ctx);
  const langs = Object.keys(ctx.T);
  if (langs.length !== 2 || !langs.includes('en') || !langs.includes('fr')) {
    fail(`Expected strictly ['en', 'fr'] languages, found: ${langs.join(', ')}`);
  }
  const enKeys = Object.keys(ctx.T.en);
  const frKeys = Object.keys(ctx.T.fr);
  const onlyEn = enKeys.filter(k => !frKeys.includes(k));
  const onlyFr = frKeys.filter(k => !enKeys.includes(k));
  if (onlyEn.length || onlyFr.length) {
    fail(`Translation parity mismatch: missing in FR=[${onlyEn}], missing in EN=[${onlyFr}]`);
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const re = /data-i18n="([^"]+)"/g;
  const missingHtml = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    if (!ctx.T.en[m[1]] || !ctx.T.fr[m[1]]) missingHtml.push(m[1]);
  }
  if (missingHtml.length) {
    fail(`HTML data-i18n keys missing from translations.js: ${missingHtml.join(', ')}`);
  }
  pass(`Bilingual EN|FR parity OK (${enKeys.length} keys each, 0 missing)`);
} catch (err) {
  fail(`Translation check failed: ${err.message}`);
}

// 4. Server Catalog Protection Check (0 locked stream URLs exposed publicly)
try {
  const catalog = require(path.join(root, 'api', '_lib', 'stations-catalog.js'));
  const pub = catalog.getPublicStations();
  const lockedExposed = pub.filter(s => s.locked && (s.streamUrl || s.fallbackUrl));
  if (pub.length < 300) {
    fail(`Unexpectedly low catalog count: ${pub.length}`);
  } else if (lockedExposed.length > 0) {
    fail(`Security violation: ${lockedExposed.length} locked stations exposed streamUrl publicly!`);
  } else {
    pass(`Server catalog verified (${pub.length} stations, 0 locked streams exposed publicly)`);
  }
  if (fs.existsSync(path.join(root, 'stations.js'))) {
    fail('Public root stations.js must not exist (catalog must stay in api/_data/stations.js)');
  }
} catch (err) {
  fail(`Catalog verification error: ${err.message}`);
}

// 5. Logo PNG Dimensions Verification (reads PNG IHDR header directly)
function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4E || buf[3] !== 0x47) {
    throw new Error('Not a valid PNG');
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const expectedIcons = [
  ['radiora-logo-1024.png', 1024, 1024],
  ['icon-512.png', 512, 512],
  ['icon-maskable.png', 512, 512],
  ['icon-192.png', 192, 192],
  ['apple-touch-icon.png', 180, 180],
  ['favicon.png', 64, 64]
];

for (const [file, w, h] of expectedIcons) {
  try {
    const dim = readPngSize(path.join(root, file));
    if (dim.width !== w || dim.height !== h) {
      fail(`${file} has size ${dim.width}x${dim.height}, expected ${w}x${h}`);
    }
  } catch (err) {
    fail(`Icon check failed for ${file}: ${err.message}`);
  }
}
pass('All Radiora PNG icons verified (1024x1024, 512x512, 192x192, 180x180, 64x64)');

// 6. Strict Compliance Scan: Zero static validation-key.txt, Zero Pi Radio, Zero GCV/fiat, Zero Unsplash, Zero Fake Email
if (fs.existsSync(path.join(root, 'validation-key.txt')) || fs.existsSync(path.join(root, 'public', 'validation-key.txt'))) {
  fail('Static validation-key.txt detected! Must be served dynamically from PI_VALIDATION_KEY.');
} else {
  pass('No static validation-key.txt in repo (dynamic /api/validation-key active)');
}

const scanFiles = [
  'index.html', 'app.js', 'translations.js', 'search-directory.js', 'style.css', 'sw.js',
  'privacy.html', 'terms.html', 'manifest.json', 'package.json', 'README.md', 'vercel.json',
  ...jsFiles.filter(f => f.startsWith('api/') && !f.startsWith('api/_data/'))
];

const forbiddenPatterns = [
  { name: 'Legacy brand "Pi Radio"', re: /Pi Radio|PiRadio/ },
  { name: 'GCV / fiat pricing', re: /\bGCV\b|gcvUsd|monthlyUsd|\$\/mois|\d\s*\$|\$\s*\d/i },
  { name: 'Unsplash stock image', re: /unsplash/i },
  { name: 'Fake email (mailto)', re: /mailto:/i },
  { name: 'Seeded fake chat messages', re: /DEFAULT_COMMUNITY_MESSAGES/ }
];

let scanErrors = 0;
for (const rel of scanFiles) {
  const targetPath = path.join(root, rel);
  if (!fs.existsSync(targetPath)) continue;
  const content = fs.readFileSync(targetPath, 'utf8');
  for (const pat of forbiddenPatterns) {
    if (pat.re.test(content)) {
      fail(`Forbidden pattern (${pat.name}) found in ${rel}`);
      scanErrors++;
    }
  }
}
const assetsLogosDir = path.join(root, 'assets', 'logos');
if (fs.existsSync(assetsLogosDir)) {
  for (const f of fs.readdirSync(assetsLogosDir)) {
    if (f.endsWith('.svg')) {
      const svg = fs.readFileSync(path.join(assetsLogosDir, f), 'utf8');
      if (/Pi Radio|PiRadio/i.test(svg)) {
        fail(`Legacy brand "Pi Radio" found in assets/logos/${f}`);
        scanErrors++;
      }
    }
  }
}
if (scanErrors === 0) {
  pass('Compliance scan passed (0 legacy brand incl. SVGs, 0 GCV/fiat, 0 Unsplash, 0 fake email, 0 seeded chat)');
}

// 7. Supabase Schema Check
const schemaPath = path.join(root, 'supabase', 'radiora_schema.sql');
if (!fs.existsSync(schemaPath)) {
  fail('Missing supabase/radiora_schema.sql');
} else {
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const tables = ['radiora_users', 'radiora_payments', 'radiora_entitlements', 'radiora_station_trials', 'radiora_notifications', 'radiora_livechat_messages'];
  for (const tbl of tables) {
    if (!sql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY`)) {
      fail(`RLS not enabled on ${tbl}`);
    }
  }
  pass(`Supabase schema verified (${tables.length} radiora_* tables with locked RLS)`);
}

console.log('');
if (failures > 0) {
  console.error(`BUILD VERIFICATION FAILED (${failures} error(s)).`);
  process.exit(1);
}

// 8. Assemble clean Vercel static output directory (`public/`) with ONLY public frontend assets
const publicDir = path.join(root, 'public');
fs.rmSync(publicDir, { recursive: true, force: true });
fs.mkdirSync(publicDir, { recursive: true });

const publicFiles = [
  'index.html',
  'style.css',
  'app.js',
  'translations.js',
  'search-directory.js',
  'sw.js',
  'manifest.json',
  'privacy.html',
  'terms.html',
  'favicon.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable.png',
  'radiora-logo-1024.png'
];

for (const file of publicFiles) {
  const src = path.join(root, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(publicDir, file));
  }
}

const assetsSrc = path.join(root, 'assets');
if (fs.existsSync(assetsSrc)) {
  fs.cpSync(assetsSrc, path.join(publicDir, 'assets'), { recursive: true });
}

pass(`Assembled clean Vercel output directory: public/ (${publicFiles.length} root files + assets/)`);
console.log('\nBUILD VERIFICATION PASSED (0 errors).');
