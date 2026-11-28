import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LOG_DIR =
    process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Logs', 'WorkBuddy-CDP-Skin')
        : path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'WorkBuddy-CDP-Skin');
const LOG_FILE = path.join(LOG_DIR, 'daemon.log');

const WALLPAPER_EXTS = [
    ['.webp', 'image/webp'],
    ['.png', 'image/png'],
    ['.jpg', 'image/jpeg'],
    ['.jpeg', 'image/jpeg'],
];

function loadConfigFile() {
    const cfgPath = path.join(ROOT_DIR, 'config.json');
    try {
        return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    } catch {
        return {};
    }
}

function parseArgs(argv) {
    const args = { mode: 'watch', port: null, skin: null, restart: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (
            a === '--watch' ||
            a === '--once' ||
            a === '--revert' ||
            a === '--status' ||
            a === '--stop' ||
            a === '--win-install' ||
            a === '--win-uninstall'
        ) {
            args.mode = a.slice(2);
        } else if (a === '--restart') {
            args.restart = true;
        } else if (a === '--port' && argv[i + 1]) {
            args.port = Number(argv[++i]);
        } else if (a === '--skin' && argv[i + 1]) {
            args.skin = argv[++i];
        } else if (a === '--help' || a === '-h') {
            args.mode = 'help';
        }
    }
    return args;
}

function resolvePort(argPort, fileCfg) {
    const raw =
        (Number.isInteger(argPort) && argPort > 0 && argPort) ||
        (/^\d+$/.test((process.env.WORKBUDDY_REMOTE_DEBUGGING_PORT || '').trim())
            ? Number(process.env.WORKBUDDY_REMOTE_DEBUGGING_PORT.trim())
            : 0) ||
        (Number.isInteger(fileCfg.port) && fileCfg.port > 0 && fileCfg.port) ||
        9342;
    return Math.max(1024, Math.min(65535, raw));
}

function getControlPort(cdpPort) {
    return cdpPort + 10000 <= 65535 ? cdpPort + 10000 : cdpPort - 10000;
}

function appendLog(msg) {
    const line = `[${new Date().toISOString()}] [pid:${process.pid}] ${msg}`;
    try {
        fs.mkdirSync(LOG_DIR, { recursive: true });
        if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 512 * 1024) {
            const tail = fs.readFileSync(LOG_FILE).subarray(-128 * 1024);
            fs.writeFileSync(LOG_FILE, tail);
        }
        fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
    } catch {}
    return line;
}

function logInfo(msg) {
    console.log(appendLog(msg));
}

function logWarn(msg) {
    console.warn(appendLog('WARN: ' + msg));
}

function findWallpaperFile() {
    const assetsDir = path.join(ROOT_DIR, 'assets');
    for (const [ext, mime] of WALLPAPER_EXTS) {
        const p = path.join(assetsDir, 'wallpaper' + ext);
        if (fs.existsSync(p)) {
            return { filePath: p, mime };
        }
    }
    return null;
}

function computeBundleSignature(skinName) {
    const flatDir = path.join(ROOT_DIR, 'skins');
    const subDir = path.join(ROOT_DIR, 'skins', skinName);
    const skinDir = fs.existsSync(path.join(flatDir, 'skin.css')) ? flatDir : subDir;
    const cssPath = path.join(skinDir, 'skin.css');
    const jsPath = path.join(skinDir, 'skin.js');
    const wp = findWallpaperFile();

    const parts = [cssPath, jsPath, wp ? wp.filePath : null].filter(Boolean);
    const stats = parts.map((p) => {
        try {
            const st = fs.statSync(p);
            return `${p}:${st.size}:${Math.trunc(st.mtimeMs)}`;
        } catch {
            return `${p}:missing`;
        }
    });
    return { sig: stats.join('|'), cssPath, jsPath, wp };
}

function loadSkinBundle(skinName, cachedBundle) {
    const { sig, cssPath, jsPath, wp } = computeBundleSignature(skinName);
    if (cachedBundle && cachedBundle.sig === sig) {
        return cachedBundle;
    }

    if (!fs.existsSync(cssPath) || !fs.existsSync(jsPath)) {
        throw new Error(`Skin files missing in skins/${skinName}`);
    }

    const css = fs.readFileSync(cssPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');
    let defaultBg = '';
    if (wp) {
        const b64 = fs.readFileSync(wp.filePath).toString('base64');
        defaultBg = `data:${wp.mime};base64,${b64}`;
    }

    const hash = crypto
        .createHash('sha256')
        .update(css)
        .update('\0')
        .update(js)
        .update('\0')
        .update(defaultBg)
        .digest('hex')
        .slice(0, 16);

    const cfg = { version: '1.0.0', hash, css, defaultBg };
    // Avoid String.prototype.replace because skin.js contains "$'" patterns (e.g. __reactFiber$).
    const script = ['window.__WB_CDP_CONFIG__ = ' + JSON.stringify(cfg) + ';', js].join('\n');

    return { sig, hash, css, js, defaultBg, script };
}

async function fetchCdpTargets(port) {
    for (const endpoint of ['/json/list', '/json']) {
        try {
            const res = await fetch(`http://127.0.0.1:${port}${endpoint}`, {
                signal: AbortSignal.timeout(1500),
            });
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data)) return data;
            }
        } catch {}
    }
    return null;
}

function isWorkBuddyPageTarget(t) {
    if (!t || t.type !== 'page' || !t.webSocketDebuggerUrl) return false;
    const url = t.url || '';
    if (/^(devtools|chrome-extension|about|edge|chrome):/i.test(url)) return false;
    return /renderer\/index\.html/i.test(url) || /app\.asar/i.test(url);
}

class CdpSession {
    constructor(wsUrl) {
        this.wsUrl = wsUrl;
        this.ws = null;
        this.nextId = 1;
        this.pending = new Map();
        this.eventHandlers = new Map();
        this.closed = false;
    }

    connect(timeoutMs = 5000) {
        return new Promise((resolve, reject) => {
            const ws = new WebSocket(this.wsUrl);
            this.ws = ws;
            let settled = false;
            const timer = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    try { ws.close(); } catch {}
                    reject(new Error('WebSocket connect timeout'));
                }
            }, timeoutMs);

            ws.addEventListener('open', () => {
                if (!settled) {
                    settled = true;
                    clearTimeout(timer);
                    resolve();
                }
            });

            ws.addEventListener('message', (ev) => {
                let msg;
                try {
                    msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
                } catch {
                    return;
                }
                if (msg.id && this.pending.has(msg.id)) {
                    const entry = this.pending.get(msg.id);
                    this.pending.delete(msg.id);
                    clearTimeout(entry.timer);
                    if (msg.error) entry.reject(new Error(JSON.stringify(msg.error)));
                    else entry.resolve(msg.result);
                    return;
                }
                if (msg.method && this.eventHandlers.has(msg.method)) {
                    for (const fn of this.eventHandlers.get(msg.method)) {
                        try { fn(msg.params); } catch {}
                    }
                }
            });

            const onDrop = (reason) => {
                this.closed = true;
                clearTimeout(timer);
                if (!settled) {
                    settled = true;
                    reject(new Error(reason));
                }
                for (const [, entry] of this.pending) {
                    clearTimeout(entry.timer);
                    entry.reject(new Error(reason));
                }
                this.pending.clear();
                for (const fn of this.eventHandlers.get('__close') || []) {
                    try { fn(); } catch {}
                }
            };

            ws.addEventListener('close', () => onDrop('WebSocket closed'));
            ws.addEventListener('error', () => onDrop('WebSocket error'));
        });
    }

    on(method, handler) {
        if (!this.eventHandlers.has(method)) this.eventHandlers.set(method, []);
        this.eventHandlers.get(method).push(handler);
    }

    send(method, params = {}, timeoutMs = 8000) {
        if (this.closed || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
            return Promise.reject(new Error('CDP session not open'));
        }
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.pending.delete(id);
                reject(new Error(`CDP timeout: ${method}`));
            }, timeoutMs);
            this.pending.set(id, { resolve, reject, timer });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }

    close() {
        this.closed = true;
        try {
            if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
                this.ws.close();
            }
        } catch {}
    }
}

function sendControlCommand(controlPort, cmd, timeoutMs = 1500) {
    return new Promise((resolve) => {
        const sock = net.createConnection({ host: '127.0.0.1', port: controlPort });
        let data = '';
        let done = false;
        const finish = (res) => {
            if (done) return;
            done = true;
            try { sock.destroy(); } catch {}
            resolve(res);
        };
        const timer = setTimeout(() => finish(null), timeoutMs);
        sock.on('connect', () => sock.write(cmd + '\n'));
        sock.on('data', (chunk) => {
            data += chunk.toString('utf8');
            if (data.includes('\n')) {
                clearTimeout(timer);
                finish(data.trim());
            }
        });
        sock.on('error', () => {
            clearTimeout(timer);
            finish(null);
        });
    });
}

async function runOnce(port, skinName) {
    const bundle = loadSkinBundle(skinName, null);
    const list = await fetchCdpTargets(port);
    if (!list) {
        console.error(`CDP port ${port} is not reachable. Start WorkBuddy with WORKBUDDY_REMOTE_DEBUGGING_PORT=${port}.`);
        process.exit(1);
    }
    const targets = list.filter(isWorkBuddyPageTarget);
    if (targets.length === 0) {
        console.error(`No matching WorkBuddy page targets found on port ${port}.`);
        process.exit(1);
    }

    let injected = 0;
    for (const t of targets) {
        const session = new CdpSession(t.webSocketDebuggerUrl);
        try {
            await session.connect();
            const res = await session.send('Runtime.evaluate', {
                expression: bundle.script,
                returnByValue: true,
            });
            if (res?.exceptionDetails) {
                console.error(`Target ${t.id} exception:`, JSON.stringify(res.exceptionDetails));
            } else {
                injected++;
                console.log(`Injected target ${t.id} (${res?.result?.value || 'ok'})`);
            }
        } finally {
            session.close();
        }
    }
    if (injected === 0) process.exit(1);
}

async function runRevert(port) {
    const list = await fetchCdpTargets(port);
    if (!list) {
        console.log(`CDP port ${port} not active; nothing to revert cleanly.`);
        return;
    }
    const targets = list.filter(isWorkBuddyPageTarget);
    let reverted = 0;
    for (const t of targets) {
        const session = new CdpSession(t.webSocketDebuggerUrl);
        try {
            await session.connect();
            const res = await session.send('Runtime.evaluate', {
                expression: 'typeof window.__wbSkinRemove === "function" ? window.__wbSkinRemove() : "not-mounted"',
                returnByValue: true,
            });
            reverted++;
            console.log(`Reverted target ${t.id}: ${res?.result?.value || 'ok'}`);
        } catch (err) {
            console.warn(`Failed reverting target ${t.id}: ${err.message}`);
        } finally {
            session.close();
        }
    }
    console.log(`Revert finished across ${reverted}/${targets.length} target(s).`);
}

async function runStatus(port, skinName) {
    const controlPort = getControlPort(port);
    const ctrl = await sendControlCommand(controlPort, 'STATUS');
    let daemonInfo = null;
    if (ctrl) {
        try { daemonInfo = JSON.parse(ctrl); } catch {}
    }

    const targets = await fetchCdpTargets(port);
    const pages = targets ? targets.filter(isWorkBuddyPageTarget) : [];

    let mountedCount = 0;
    for (const t of pages) {
        const session = new CdpSession(t.webSocketDebuggerUrl);
        try {
            await session.connect(1500);
            const r = await session.send(
                'Runtime.evaluate',
                {
                    expression: 'Boolean(window.__WB_CDP_SKIN_READY__ && document.getElementById("wb-skin-style"))',
                    returnByValue: true,
                },
                1500
            );
            if (r?.result?.value === true) mountedCount++;
        } catch {} finally {
            session.close();
        }
    }

    const bundle = loadSkinBundle(skinName, null);
    console.log(
        JSON.stringify(
            {
                port,
                controlPort,
                skin: skinName,
                bundleHash: bundle.hash,
                daemonRunning: Boolean(daemonInfo),
                daemonPid: daemonInfo?.pid || null,
                cdpReachable: targets !== null,
                pageTargets: pages.length,
                mountedTargets: mountedCount,
            },
            null,
            2
        )
    );
}

async function runStop(port, { quiet = false } = {}) {
    const controlPort = getControlPort(port);
    const reply = await sendControlCommand(controlPort, 'STOP', 2500);
    if (!reply) {
        if (!quiet) console.log('Daemon is not running.');
        return;
    }
    for (let i = 0; i < 20; i++) {
        const ping = await sendControlCommand(controlPort, 'PING', 300);
        if (!ping) break;
        await new Promise((r) => setTimeout(r, 100));
    }
    if (!quiet) console.log('Daemon stopped.');
}

async function runWatch(port, skinName, pollIntervalMs) {
    if (process.platform === 'darwin') {
        try {
            execFileSync('/bin/launchctl', ['setenv', 'WORKBUDDY_REMOTE_DEBUGGING_PORT', String(port)], {
                stdio: 'ignore',
            });
        } catch {}
    }
    const controlPort = getControlPort(port);
    let currentBundle = loadSkinBundle(skinName, null);
    const attached = new Map(); // targetId -> { session, docScriptId, bundleHash }
    let shuttingDown = false;
    let pollTimer = null;

    const server = net.createServer((sock) => {
        let buf = '';
        sock.on('data', async (chunk) => {
            buf += chunk.toString('utf8');
            if (!buf.includes('\n')) return;
            const cmd = buf.trim().toUpperCase();
            if (cmd === 'PING') {
                sock.end(`PONG ${process.pid} ${port} ${attached.size}\n`);
            } else if (cmd === 'STATUS') {
                sock.end(
                    JSON.stringify({
                        pid: process.pid,
                        port,
                        skin: skinName,
                        bundleHash: currentBundle.hash,
                        attachedCount: attached.size,
                    }) + '\n'
                );
            } else if (cmd === 'STOP') {
                sock.end('BYE\n');
                await shutdown();
            } else {
                sock.end('ERR\n');
            }
        });
        sock.on('error', () => {});
    });

    await new Promise((resolve, reject) => {
        server.once('error', async (err) => {
            if (err.code === 'EADDRINUSE') {
                const ping = await sendControlCommand(controlPort, 'PING', 1000);
                if (ping) {
                    console.log(`Daemon already running (${ping}).`);
                    process.exit(0);
                }
            }
            reject(err);
        });
        server.listen(controlPort, '127.0.0.1', resolve);
    });

    logInfo(`Daemon started: cdpPort=${port}, controlPort=${controlPort}, skin=${skinName}, hash=${currentBundle.hash}`);

    async function attachTarget(t) {
        const session = new CdpSession(t.webSocketDebuggerUrl);
        try {
            await session.connect(4000);
        } catch (err) {
            logWarn(`Failed connecting target ${t.id}: ${err.message}`);
            return;
        }

        const entry = { session, docScriptId: null, bundleHash: currentBundle.hash, busy: false };
        attached.set(t.id, entry);

        session.on('__close', () => {
            if (attached.get(t.id) === entry) {
                attached.delete(t.id);
                logInfo(`Target detached: ${t.id}`);
            }
        });

        try {
            await session.send('Page.enable');
            const docRes = await session.send('Page.addScriptToEvaluateOnNewDocument', {
                source: currentBundle.script,
            });
            entry.docScriptId = docRes?.identifier || null;

            const evalRes = await session.send('Runtime.evaluate', {
                expression: currentBundle.script,
                returnByValue: true,
            });
            if (evalRes?.exceptionDetails) {
                logWarn(`Eval exception on ${t.id}: ${JSON.stringify(evalRes.exceptionDetails)}`);
            } else {
                logInfo(`Injected target ${t.id} (${evalRes?.result?.value || 'ok'})`);
            }

            session.on('Page.loadEventFired', () => {
                setTimeout(async () => {
                    if (shuttingDown || attached.get(t.id) !== entry) return;
                    try {
                        const chk = await session.send('Runtime.evaluate', {
                            expression: 'Boolean(window.__WB_CDP_SKIN_READY__ && document.getElementById("wb-skin-style"))',
                            returnByValue: true,
                        });
                        if (chk?.result?.value !== true) {
                            await session.send('Runtime.evaluate', {
                                expression: currentBundle.script,
                                returnByValue: true,
                            });
                            logInfo(`Re-injected after loadEventFired on ${t.id}`);
                        }
                    } catch {}
                }, 200);
            });
        } catch (err) {
            logWarn(`Attach setup error on ${t.id}: ${err.message}`);
            session.close();
            attached.delete(t.id);
        }
    }

    async function hotReloadTarget(targetId, entry) {
        try {
            if (entry.docScriptId) {
                await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', {
                    identifier: entry.docScriptId,
                }).catch(() => {});
            }
            const docRes = await entry.session.send('Page.addScriptToEvaluateOnNewDocument', {
                source: currentBundle.script,
            });
            entry.docScriptId = docRes?.identifier || null;
            entry.bundleHash = currentBundle.hash;

            const evalRes = await entry.session.send('Runtime.evaluate', {
                expression: currentBundle.script,
                returnByValue: true,
            });
            logInfo(`Hot-reloaded ${targetId} -> hash=${currentBundle.hash} (${evalRes?.result?.value || 'ok'})`);
        } catch (err) {
            logWarn(`Hot-reload failed on ${targetId}: ${err.message}`);
            entry.session.close();
            attached.delete(targetId);
        }
    }

    let ticking = false;
    async function tick() {
        if (shuttingDown || ticking) return;
        ticking = true;
        try {
            try {
                const nextBundle = loadSkinBundle(skinName, currentBundle);
                if (nextBundle.hash !== currentBundle.hash) {
                    logInfo(`Skin bundle updated: ${currentBundle.hash} -> ${nextBundle.hash}`);
                }
                currentBundle = nextBundle;
            } catch (err) {
                logWarn(`Bundle load error: ${err.message}`);
            }

            const list = await fetchCdpTargets(port);
            if (!list) {
                if (attached.size > 0) {
                    for (const [, entry] of attached) entry.session.close();
                    attached.clear();
                    logInfo(`CDP port ${port} offline; waiting for WorkBuddy.`);
                }
                return;
            }

            const pages = list.filter(isWorkBuddyPageTarget);
            const activeIds = new Set(pages.map((p) => p.id));

            for (const [id, entry] of attached) {
                if (!activeIds.has(id)) {
                    entry.session.close();
                    attached.delete(id);
                }
            }

            for (const t of pages) {
                const entry = attached.get(t.id);
                if (!entry) {
                    await attachTarget(t);
                    continue;
                }
                if (entry.bundleHash !== currentBundle.hash) {
                    await hotReloadTarget(t.id, entry);
                    continue;
                }
                // Lightweight self-heal check in case page cleared injected style without reloading
                try {
                    const chk = await entry.session.send(
                        'Runtime.evaluate',
                        {
                            expression: 'Boolean(window.__WB_CDP_SKIN_READY__ && document.getElementById("wb-skin-style"))',
                            returnByValue: true,
                        },
                        2000
                    );
                    if (chk?.result?.value !== true) {
                        await entry.session.send('Runtime.evaluate', {
                            expression: currentBundle.script,
                            returnByValue: true,
                        });
                        logInfo(`Self-healed skin on ${t.id}`);
                    }
                } catch {
                    entry.session.close();
                    attached.delete(t.id);
                }
            }
        } finally {
            ticking = false;
        }
    }

    async function shutdown() {
        if (shuttingDown) return;
        shuttingDown = true;
        if (pollTimer) clearInterval(pollTimer);
        logInfo('Daemon shutting down...');
        await Promise.allSettled(
            [...attached.values()].map(async (entry) => {
                if (entry.docScriptId) {
                    await entry.session
                        .send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.docScriptId }, 800)
                        .catch(() => {});
                }
                entry.session.close();
            })
        );
        attached.clear();
        try { server.close(); } catch {}
        process.exit(0);
    }

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

    await tick();
    pollTimer = setInterval(tick, pollIntervalMs);
}

function runPowerShellEncoded(script) {
    const wrapped = `$ProgressPreference = 'SilentlyContinue'\n${script}`;
    const encoded = Buffer.from(wrapped, 'utf16le').toString('base64');
    return execFileSync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
}

function setWindowsUserEnv(portValue) {
    const ps = [
        portValue !== null
            ? `[Environment]::SetEnvironmentVariable('WORKBUDDY_REMOTE_DEBUGGING_PORT', '${portValue}', 'User')`
            : `[Environment]::SetEnvironmentVariable('WORKBUDDY_REMOTE_DEBUGGING_PORT', $null, 'User')`,
        `Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition '[DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam, uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);'`,
        `$r = [UIntPtr]::Zero`,
        `[Win32.NativeMethods]::SendMessageTimeout([IntPtr]0xffff, 0x001A, [UIntPtr]::Zero, 'Environment', 0x0002, 5000, [ref]$r) | Out-Null`,
    ].join('\n');
    runPowerShellEncoded(ps);
}

function findWindowsWorkBuddyExe() {
    const ps = [
        `$ErrorActionPreference = 'SilentlyContinue'`,
        `$p = (Get-Process -Name WorkBuddy | Where-Object { $_.Path -and (Test-Path -LiteralPath $_.Path) } | Select-Object -First 1).Path`,
        `if ($p) { Write-Output $p; exit 0 }`,
        `foreach ($rp in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*')) {`,
        `  foreach ($it in (Get-ItemProperty $rp | Where-Object { $_.DisplayName -like '*WorkBuddy*' })) {`,
        `    if ($it.InstallLocation) { $e = Join-Path $it.InstallLocation 'WorkBuddy.exe'; if (Test-Path -LiteralPath $e) { Write-Output $e; exit 0 } }`,
        `    if ($it.DisplayIcon) { $i = ($it.DisplayIcon -split ',')[0].Trim('"'); if ($i -like '*WorkBuddy.exe' -and (Test-Path -LiteralPath $i)) { Write-Output $i; exit 0 } }`,
        `  }`,
        `}`,
        `foreach ($fb in @((Join-Path $env:LOCALAPPDATA 'Programs\\WorkBuddy\\WorkBuddy.exe'), (Join-Path $env:ProgramFiles 'WorkBuddy\\WorkBuddy.exe'), (Join-Path \${env:ProgramFiles(x86)} 'WorkBuddy\\WorkBuddy.exe'))) {`,
        `  if ($fb -and (Test-Path -LiteralPath $fb)) { Write-Output $fb; exit 0 }`,
        `}`,
    ].join('\n');
    try {
        return runPowerShellEncoded(ps) || '';
    } catch {
        return '';
    }
}

async function runWinInstall(port, restart) {
    if (process.platform !== 'win32') {
        throw new Error('--win-install is only supported on Windows.');
    }
    const daemonScript = path.join(ROOT_DIR, 'src', 'cdp-daemon.mjs');
    const vbsPath = path.join(LOG_DIR, 'run-hidden.vbs');
    fs.mkdirSync(LOG_DIR, { recursive: true });

    console.log(`[1/4] 检测到可用 Node 22: "${process.execPath}"`);
    console.log(`[2/4] 设置用户环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT=${port} ...`);
    setWindowsUserEnv(String(port));

    // Write UTF-16LE with BOM so wscript.exe handles non-ASCII paths cleanly on any Windows locale.
    const q = (s) => s.replace(/"/g, '""');
    const vbsBody = `CreateObject("WScript.Shell").Run """${q(process.execPath)}"" ""${q(daemonScript)}"" --watch --port ${port}", 0, False\r\n`;
    fs.writeFileSync(vbsPath, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(vbsBody, 'utf16le')]));

    console.log('[3/4] 注册登录静默自启守护进程（零控制台黑框）...');
    execFileSync(
        'reg.exe',
        [
            'add',
            'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
            '/v',
            'WorkBuddyCDPSkin',
            '/t',
            'REG_SZ',
            '/d',
            `wscript.exe //B "${vbsPath}"`,
            '/f',
        ],
        { stdio: 'ignore' }
    );

    console.log('[4/4] 启动后台 CDP 自动换肤守护进程...');
    await runStop(port, { quiet: true });
    try {
        const child = spawn('wscript.exe', ['//B', vbsPath], { detached: true, stdio: 'ignore' });
        child.unref();
    } catch {
        execFileSync('wscript.exe', ['//B', vbsPath], { stdio: 'ignore' });
    }

    if (restart) {
        const wbExe = findWindowsWorkBuddyExe();
        if (wbExe) {
            console.log('[重启] 正在以 CDP 模式重启 WorkBuddy...');
            try { execFileSync('taskkill.exe', ['/f', '/im', 'WorkBuddy.exe', '/t'], { stdio: 'ignore' }); } catch {}
            await new Promise((r) => setTimeout(r, 2000));
            const child = spawn(wbExe, [], {
                detached: true,
                stdio: 'ignore',
                env: { ...process.env, WORKBUDDY_REMOTE_DEBUGGING_PORT: String(port) },
            });
            child.unref();
        }
    }
}

async function runWinUninstall(port) {
    if (process.platform !== 'win32') {
        throw new Error('--win-uninstall is only supported on Windows.');
    }
    console.log('[1/4] 停止后台 CDP 守护进程...');
    await runStop(port, { quiet: true });

    console.log('[2/4] 实时还原正在运行窗口的官方原版外观...');
    await runRevert(port);

    console.log('[3/4] 移除登录自启注册表项...');
    try {
        execFileSync(
            'reg.exe',
            ['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'WorkBuddyCDPSkin', '/f'],
            { stdio: 'ignore' }
        );
    } catch {}

    console.log('[4/4] 清理用户环境变量与本地启动脚本...');
    setWindowsUserEnv(null);
    const vbsPath = path.join(LOG_DIR, 'run-hidden.vbs');
    if (fs.existsSync(vbsPath)) {
        try { fs.unlinkSync(vbsPath); } catch {}
    }
}

function printHelp() {
    console.log(
        [
            'WorkBuddy CDP Skin Injector (Zero-Dependency, Node 22+)',
            '',
            'Usage:',
            '  node src/cdp-daemon.mjs [--watch | --once | --revert | --status | --stop | --win-install | --win-uninstall] [--port <num>]',
        ].join('\n')
    );
}

async function main() {
    const fileCfg = loadConfigFile();
    const args = parseArgs(process.argv.slice(2));
    if (args.mode === 'help') {
        printHelp();
        return;
    }

    const port = resolvePort(args.port, fileCfg);
    const skinName = args.skin || fileCfg.skin || 'default';
    const pollIntervalMs = Math.max(500, Number(fileCfg.pollIntervalMs) || 2000);

    switch (args.mode) {
        case 'once':
            await runOnce(port, skinName);
            break;
        case 'revert':
            await runRevert(port);
            break;
        case 'status':
            await runStatus(port, skinName);
            break;
        case 'stop':
            await runStop(port);
            break;
        case 'win-install':
            await runWinInstall(port, args.restart);
            break;
        case 'win-uninstall':
            await runWinUninstall(port);
            break;
        case 'watch':
        default:
            await runWatch(port, skinName, pollIntervalMs);
            break;
    }
}

main().catch((err) => {
    logWarn(err?.stack || err?.message || String(err));
    process.exit(1);
});
