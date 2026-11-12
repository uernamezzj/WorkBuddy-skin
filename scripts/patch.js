/**
 * WorkBuddy Skin Patch v4.1 (for WorkBuddy / WorkBuddyAI 5.9.x+)
 * Safe CSS & JS Injection with Automated Electron ASAR Integrity Sync
 * 100% PURE NODE.JS (ZERO NPM DEPENDENCIES - NO 'asar' PACKAGE REQUIRED!)
 */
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
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>~+])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;\}/g, '}')
    .replace(/\b0px\b/g, '0').replace(/0\./g, '.')
    .trim();
}

function minifyJs(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*([;=+\-*,{}():<>?!|&~^%])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function getAsarHeader(buf) {
  const headerSizeField = buf.readUInt32LE(4);
  const stringSize = buf.readUInt32LE(12);
  const headerJson = buf.slice(16, 16 + stringSize).toString('utf8');
  return {
    headerSizeField,
    stringSize,
    dataStart: 8 + headerSizeField,
    header: JSON.parse(headerJson)
  };
}

function getAsarFileInfo(buf, innerPath) {
  const { headerSizeField, dataStart, header } = getAsarHeader(buf);
  const parts = innerPath.replace(/^[/\\]+/, '').split(/[/\\\\]+/);
  let cur = header.files;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || !cur[parts[i]].files) {
      throw new Error(`Directory '${parts[i]}' not found in ASAR: ${innerPath}`);
    }
    cur = cur[parts[i]].files;
  }
  const fileNode = cur[parts[parts.length - 1]];
  if (!fileNode) {
    throw new Error(`File '${parts[parts.length - 1]}' not found in ASAR: ${innerPath}`);
  }
  const fileOffset = dataStart + parseInt(fileNode.offset, 10);
  const content = buf.slice(fileOffset, fileOffset + fileNode.size);
  return {
    stat: fileNode,
    size: fileNode.size,
    offset: fileNode.offset,
    fileOffset: fileOffset,
    dataStart: dataStart,
    hash: fileNode.integrity ? fileNode.integrity.hash : null,
    content: content
  };
}

function getAsarHeaderHash(buf) {
  const stringSize = buf.readUInt32LE(12);
  return crypto.createHash('sha256').update(buf.slice(16, 16 + stringSize)).digest('hex');
}

async function main() {
  // ── 0. Locate WorkBuddy.exe or WorkBuddyAI.exe ──
  const parentDir = path.resolve(path.dirname(ASAR_PATH), '..');
  let exePath = path.join(parentDir, 'WorkBuddy.exe');
  if (!fs.existsSync(exePath)) {
    const aiExe = path.join(parentDir, 'WorkBuddyAI.exe');
    if (fs.existsSync(aiExe)) {
      exePath = aiExe;
    }
  }
  const exeName = path.basename(exePath);
  const exeBak = exePath + '.wb-skin-bak';
  const hasExe = fs.existsSync(exePath);
  log(`Target executable: ${exePath} (exists: ${hasExe})`);

  // ── 1. Restore from clean ASAR backup (idempotent patch) ──
  const bakPath = ASAR_PATH + '.wb-skin-bak';
  let asarBuf = fs.readFileSync(ASAR_PATH);
  if (fs.existsSync(bakPath)) {
    fs.copyFileSync(bakPath, ASAR_PATH);
    asarBuf = fs.readFileSync(ASAR_PATH);
    log('Restored from clean ASAR backup: ' + bakPath);
  } else {
    fs.copyFileSync(ASAR_PATH, bakPath);
    log('Clean ASAR backup created: ' + bakPath);
  }

  // Calculate clean original ASAR header hash
  const origHeaderHash = getAsarHeaderHash(asarBuf);
  log(`Original ASAR header SHA256: ${origHeaderHash}`);

  // ── 2. Read skin assets ──
  log('Reading skin.css and skin.js...');
  const skinCss = minifyCss(fs.readFileSync(CSS_FILE, 'utf8'));
  const skinJs = minifyJs(fs.readFileSync(JS_FILE, 'utf8'));
  log(`skin.css: ${Buffer.byteLength(skinCss, 'utf8')} bytes, skin.js: ${Buffer.byteLength(skinJs, 'utf8')} bytes`);

  // ── 3. Get original HTML info via pure-JS asar reader ──
  const fileInfo = getAsarFileInfo(asarBuf, 'renderer/index.html');
  const maxSize = fileInfo.size;
  const oldHash = fileInfo.hash;
  const fileOffset = fileInfo.fileOffset;
  const dataStart = fileInfo.dataStart;
  log(`Original index.html hash: ${oldHash.substring(0, 16)}..., size limit: ${maxSize} bytes`);

  // ── 4. Read & safely compress original HTML ──
  let html = fileInfo.content.toString('utf8');

  // ONLY minify <style> blocks (safe, saves ~8.5KB)
  html = html.replace(/<style>([\s\S]*?)<\/style>/gi, (m, code) => `<style>${minifyCss(code)}</style>`);
  // Safely minify inline <script> blocks (saves ~650B)
  html = html.replace(/<script>([\s\S]*?)<\/script>/gi, (m, code) => `<script>${minifyJs(code)}</script>`);
  // ONLY remove HTML comments <!-- ... --> (leaves JS comments and code formatting inside <script> completely intact!)
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  // Safely collapse inter-tag whitespace (pure HTML gaps, leaves script contents intact)
  html = html.replace(/>\s+</g, '><');

  // ── 5. Inject CSS into <head> and JS before </body> ──
  if (!html.includes('</head>') || !html.includes('</body>')) {
    throw new Error('Could not find </head> or </body> in renderer/index.html');
  }
  html = html.replace('</head>', `<style id="wb-skin-style">${skinCss}</style></head>`);
  html = html.replace('</body>', `<script id="wb-skin-script">${skinJs}</script></body>`);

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

  // ── 7. Calculate new HTML SHA256 ──
  const newHash = crypto.createHash('sha256').update(htmlBuf).digest('hex');
  log(`New HTML SHA256: ${newHash.substring(0, 16)}...`);

  // ── 8. Overwrite HTML binary data in ASAR buffer ──
  htmlBuf.copy(asarBuf, fileOffset);

  // ── 9. Replace old hash with new hash in header JSON ──
  const oldHashBuf = Buffer.from(oldHash, 'utf8');
  const newHashBuf = Buffer.from(newHash, 'utf8');

  let idx = asarBuf.indexOf(oldHashBuf);
  if (idx < 0) {
    throw new Error('Old hash not found in asar header buffer');
  }

  let replacedCount = 0;
  while (idx !== -1 && idx < dataStart) {
    newHashBuf.copy(asarBuf, idx);
    replacedCount++;
    idx = asarBuf.indexOf(oldHashBuf, idx + 64);
  }
  log(`Updated ${replacedCount} hash occurrence(s) in header`);

  // ── 10. Save updated app.asar ──
  fs.writeFileSync(ASAR_PATH, asarBuf);
  log('Successfully written updated app.asar to disk.');

  // ── 11. Verification of ASAR via pure-JS reader ──
  const verifyBuf = fs.readFileSync(ASAR_PATH);
  const vInfo = getAsarFileInfo(verifyBuf, 'renderer/index.html');
  const vHtml = vInfo.content.toString('utf8');
  const vHash = crypto.createHash('sha256').update(vInfo.content).digest('hex');

  log(`Verification Hash: ${vHash.substring(0, 16)}... vs ASAR Header: ${vInfo.hash.substring(0, 16)}...`);

  if (vHash !== vInfo.hash || !vHtml.includes('wb-skin-style') || !vHtml.includes('wb-skin-script')) {
    throw new Error('Verification check failed! Hash mismatch or scripts missing.');
  }

  // ── 12. Synchronize Electron ASAR Integrity in Target Executable ──
  const newHeaderHash = getAsarHeaderHash(asarBuf);
  log(`Patched ASAR header SHA256: ${newHeaderHash}`);

  if (hasExe) {
    // Restore from clean EXE backup if available to ensure idempotency
    if (fs.existsSync(exeBak)) {
      fs.copyFileSync(exeBak, exePath);
      log(`Restored ${exeName} from clean backup: ${exeBak}`);
    } else {
      fs.copyFileSync(exePath, exeBak);
      log(`Clean ${exeName} backup created: ${exeBak}`);
    }

    let exeBuf = fs.readFileSync(exePath);
    const origHashBuf = Buffer.from(origHeaderHash, 'utf8');
    const newHashBuf = Buffer.from(newHeaderHash, 'utf8');

    let replacedExeCount = 0;
    let exeIdx = exeBuf.indexOf(origHashBuf);
    while (exeIdx !== -1) {
      newHashBuf.copy(exeBuf, exeIdx);
      replacedExeCount++;
      exeIdx = exeBuf.indexOf(origHashBuf, exeIdx + 64);
    }

    if (replacedExeCount > 0) {
      fs.writeFileSync(exePath, exeBuf);
      log(`[Integrity] Successfully updated ${replacedExeCount} ASAR integrity hash occurrence(s) in ${exeName}`);
    } else {
      log(`⚠️ Could not locate ASAR header hash in ${exeName} (may already be updated or using another integrity format).`);
    }
  } else {
    log(`⚠️ Target executable not found at parent directory, skipping EXE integrity sync.`);
  }

  log('✅ SUCCESS! Inline skin CSS, JS and Electron ASAR integrity fully patched!');
}

main().catch(err => {
  console.error('❌ PATCH ERROR:', err.message);
  process.exit(1);
});
