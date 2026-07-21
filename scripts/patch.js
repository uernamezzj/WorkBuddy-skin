/**
 * WorkBuddy Skin Patch v2.0
 * Direct Inline CSS & JS Injection into renderer/index.html inside app.asar
 */
const asar = require('asar');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const ASAR_PATH = process.argv[2];
if (!ASAR_PATH || !fs.existsSync(ASAR_PATH)) {
  console.error('Usage: node patch.js <app.asar>');
  process.exit(1);
}

const PROJ_DIR = path.resolve(__dirname, '..');
const CSS_FILE = path.join(PROJ_DIR, 'config', 'skin.css');
const JS_FILE = path.join(PROJ_DIR, 'config', 'skin.js');

function log(msg) { console.log('  ' + msg); }

function minifyCss(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/[\r\n]+/g, '')
            .replace(/\s+/g, ' ')
            .replace(/\s*([{}:;,])\s*/g, '$1')
            .replace(/;}/g, '}')
            .trim();
}

function safeJs(js) {
  return js.replace(/\/\*[\s\S]*?\*\//g, '').trim();
}

async function main() {
  // ── 0. Restore from backup ──
  const bakPath = ASAR_PATH + '.wb-skin-bak';
  let asarBuf = fs.readFileSync(ASAR_PATH);
  if (fs.existsSync(bakPath)) {
    fs.copyFileSync(bakPath, ASAR_PATH);
    asarBuf = fs.readFileSync(ASAR_PATH);
    log('Restored from backup');
  } else {
    fs.copyFileSync(ASAR_PATH, bakPath);
    log('Backup created: ' + bakPath);
  }

  // ── 1. Read CSS & JS ──
  log('Reading skin.css and skin.js...');
  const skinCss = minifyCss(fs.readFileSync(CSS_FILE, 'utf8'));
  const skinJs = safeJs(fs.readFileSync(JS_FILE, 'utf8'));
  log(`skin.css: ${Buffer.byteLength(skinCss)} bytes, skin.js: ${Buffer.byteLength(skinJs)} bytes`);

  // ── 2. Get original file info via asar API ──
  const stat = asar.statFile(ASAR_PATH, 'renderer/index.html');
  const maxSize = stat.size;
  log(`Original index.html hash: ${stat.integrity.hash.substring(0, 16)}..., size limit: ${maxSize} bytes`);

  // ── 3. Find HTML data offset in binary ──
  const headerSizeField = asarBuf.readUInt32LE(4);
  const dataStart = 8 + headerSizeField;
  const fileOffset = dataStart + parseInt(stat.offset);

  // ── 4. Read & compress original HTML ──
  let html = asar.extractFile(ASAR_PATH, 'renderer/index.html').toString();
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
  html = html.replace(/<style>([\s\S]*?)<\/style>/gi, (m, code) => `<style>${minifyCss(code)}</style>`);
  // Compress attributes & spaces
  html = html.replace(/\s+/g, ' ').replace(/>\s+</g, '><');

  // ── 5. Inject CSS & JS inline ──
  const injection = `<style id="wb-skin-style">${skinCss}</style><script id="wb-skin-script">${skinJs}</script>`;
  if (!html.includes('</head>')) {
    throw new Error('Could not find </head> in renderer/index.html');
  }
  html = html.replace('</head>', injection + '</head>');
  const currentByteLength = Buffer.byteLength(html, 'utf8');
  log(`New HTML size (before padding): ${currentByteLength}B / Max limit: ${maxSize}B`);

  if (currentByteLength > maxSize) {
    throw new Error(`Injected HTML exceeds max byte size limit (${currentByteLength} > ${maxSize})`);
  }

  // ── 6. Pad with trailing spaces to match exact maxSize byte length ──
  const paddingBytes = maxSize - currentByteLength;
  html += ' '.repeat(paddingBytes);
  const htmlBuf = Buffer.from(html, 'utf8');

  if (htmlBuf.length !== maxSize) {
    throw new Error(`Buffer byte length mismatch: ${htmlBuf.length} vs ${maxSize}`);
  }

  // ── 7. Calculate new SHA256 ──
  const newHash = crypto.createHash('sha256').update(htmlBuf).digest('hex');
  const oldHash = stat.integrity.hash;
  log(`New SHA256: ${newHash.substring(0, 16)}...`);

  // ── 8. Overwrite HTML binary data ──
  htmlBuf.copy(asarBuf, fileOffset);

  // ── 9. Replace old hash with new hash in header JSON ──
  const oldHashBuf = Buffer.from(oldHash, 'utf8');
  const newHashBuf = Buffer.from(newHash, 'utf8');
  
  const hashIdx = asarBuf.indexOf(oldHashBuf);
  if (hashIdx < 0) {
    throw new Error('Old hash not found in asar header buffer');
  }
  log(`Main hash updated in header at offset ${hashIdx}`);
  newHashBuf.copy(asarBuf, hashIdx);

  // Replace block hashes if present
  let searchFrom = hashIdx + 64;
  while (true) {
    const idx = asarBuf.indexOf(oldHashBuf, searchFrom);
    if (idx < 0 || idx > dataStart) break;
    log(`Block hash updated at offset ${idx}`);
    newHashBuf.copy(asarBuf, idx);
    searchFrom = idx + 64;
  }

  // ── 10. Save updated app.asar ──
  fs.writeFileSync(ASAR_PATH, asarBuf);
  log('Successfully written updated app.asar to disk.');

  // ── 11. Verification ──
  asar.uncacheAll();
  const vStat = asar.statFile(ASAR_PATH, 'renderer/index.html');
  const vHtml = asar.extractFile(ASAR_PATH, 'renderer/index.html').toString();
  const vBuf = Buffer.from(vHtml, 'utf8');
  const vHash = crypto.createHash('sha256').update(vBuf).digest('hex');
  
  log(`Verification Hash: ${vHash.substring(0, 16)}... vs ASAR Header: ${vStat.integrity.hash.substring(0, 16)}...`);
  
  if (vHash === vStat.integrity.hash && vHtml.includes('wb-skin-style')) {
    log('✅ SUCCESS! Inline skin CSS and JS successfully injected and verified!');
  } else {
    throw new Error('Verification check failed! Hash mismatch or script not found.');
  }
}

main().catch(err => {
  console.error('❌ PATCH ERROR:', err.message);
  process.exit(1);
});
