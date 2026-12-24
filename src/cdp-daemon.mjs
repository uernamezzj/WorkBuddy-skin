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

const DEFAULT_PORT = 9342;
const POLL_INTERVAL_MS = 2000;

const WALLPAPER_EXTS = [
    ['.webp', 'image/webp'],
    ['.png', 'image/png'],
    ['.jpg', 'image/jpeg'],
    ['.jpeg', 'image/jpeg'],
];

function parseArgs(argv) {
    const args = { mode: 'watch', port: null, ports: null, restart: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (
            a === '--watch' ||
            a === '--revert' ||
            a === '--stop' ||
            a === '--win-install' ||
            a === '--win-uninstall'
        ) {
            args.mode = a.slice(2);
        } else if (a === '--restart') {
            args.restart = true;
        } else if (a === '--port' && argv[i + 1]) {
            args.port = Number(argv[++i]);
        } else if (a === '--ports' && argv[i + 1]) {
            args.ports = String(argv[++i]);
        } else if (a === '--help' || a === '-h') {
            args.mode = 'help';
        }
    }
    return args;
}

function clampPort(num) {
    return Math.max(1024, Math.min(65535, Math.trunc(num)));
}

function resolvePort(argPort) {
    const raw =
        (Number.isInteger(argPort) && argPort > 0 && argPort) ||
        (/^\d+$/.test((process.env.WORKBUDDY_REMOTE_DEBUGGING_PORT || '').trim())
            ? Number(process.env.WORKBUDDY_REMOTE_DEBUGGING_PORT.trim())
            : 0) ||
        DEFAULT_PORT;
    return clampPort(raw);
}

function resolvePorts(args) {
    if (args.ports) {
        const parsed = [...new Set(
            args.ports
                .split(',')
                .map((s) => Number(s.trim()))
                .filter((n) => Number.isInteger(n) && n >= 1024 && n <= 65535)
        )];
        if (parsed.length > 0) return parsed;
    }
    const primary = resolvePort(args.port);
    if (Number.isInteger(args.port) && args.port > 0 && primary !== DEFAULT_PORT) {
        return [primary];
    }
    return primary + 1 <= 65535 ? [primary, primary + 1] : [primary];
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

function computeBundleSignature() {
    const flatDir = path.join(ROOT_DIR, 'skins');
    const subDir = path.join(ROOT_DIR, 'skins', 'default');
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

function loadSkinBundle(cachedBundle) {
    const { sig, cssPath, jsPath, wp } = computeBundleSignature();
    if (cachedBundle && cachedBundle.sig === sig) {
        return cachedBundle;
    }

    if (!fs.existsSync(cssPath) || !fs.existsSync(jsPath)) {
        throw new Error(`Skin files missing in ${path.dirname(cssPath)}`);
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

async function runRevert(portOrPorts, { quiet = false } = {}) {
    const ports = Array.isArray(portOrPorts) ? portOrPorts : [portOrPorts];
    const snapshots = await Promise.all(
        ports.map(async (p) => ({ port: p, list: await fetchCdpTargets(p) }))
    );
    const activeSnapshots = snapshots.filter((s) => Array.isArray(s.list));
    if (activeSnapshots.length === 0) {
        if (!quiet) console.log(`CDP port(s) ${ports.join(', ')} not active; nothing to revert cleanly.`);
        return;
    }
    let totalTargets = 0;
    let reverted = 0;
    for (const { port: p, list } of activeSnapshots) {
        const targets = list.filter(isWorkBuddyPageTarget);
        totalTargets += targets.length;
        for (const t of targets) {
            const session = new CdpSession(t.webSocketDebuggerUrl);
            try {
                await session.connect();
                const res = await session.send('Runtime.evaluate', {
                    expression: 'typeof window.__wbSkinRemove === "function" ? window.__wbSkinRemove() : "not-mounted"',
                    returnByValue: true,
                });
                reverted++;
                if (!quiet) console.log(`Reverted target ${p}:${t.id}: ${res?.result?.value || 'ok'}`);
            } catch (err) {
                if (!quiet) console.warn(`Failed reverting target ${p}:${t.id}: ${err.message}`);
            } finally {
                session.close();
            }
        }
    }
    if (!quiet) console.log(`Revert finished across ${reverted}/${totalTargets} target(s).`);
}

async function runStop(portOrPorts, { quiet = false } = {}) {
    const primaryPort = Array.isArray(portOrPorts) ? portOrPorts[0] : portOrPorts;
    const controlPort = getControlPort(primaryPort);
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

async function runWatch(portOrPorts, pollIntervalMs) {
    const ports = Array.isArray(portOrPorts) ? portOrPorts : [portOrPorts];
    const primaryPort = ports[0];
    if (process.platform === 'darwin') {
        try {
            execFileSync('/bin/launchctl', ['setenv', 'WORKBUDDY_REMOTE_DEBUGGING_PORT', String(primaryPort)], {
                stdio: 'ignore',
            });
        } catch {}
    }
    const controlPort = getControlPort(primaryPort);
    let currentBundle = loadSkinBundle(null);
    const attached = new Map(); // "${port}:${targetId}" -> { port, session, docScriptId, bundleHash }
    let shuttingDown = false;
    let pollTimer = null;

    const server = net.createServer((sock) => {
        let buf = '';
        sock.on('data', async (chunk) => {
            buf += chunk.toString('utf8');
            if (!buf.includes('\n')) return;
            const cmd = buf.trim().toUpperCase();
            if (cmd === 'PING') {
                sock.end(`PONG ${process.pid} ${ports.join(',')} ${attached.size}\n`);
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

    logInfo(`Daemon started: cdpPorts=${ports.join(',')}, controlPort=${controlPort}, hash=${currentBundle.hash}`);

    async function attachTarget(key, portNum, t) {
        const session = new CdpSession(t.webSocketDebuggerUrl);
        try {
            await session.connect(4000);
        } catch (err) {
            logWarn(`Failed connecting target ${key}: ${err.message}`);
            return;
        }

        const entry = { port: portNum, session, docScriptId: null, bundleHash: currentBundle.hash, busy: false };
        attached.set(key, entry);

        session.on('__close', () => {
            if (attached.get(key) === entry) {
                attached.delete(key);
                logInfo(`Target detached: ${key}`);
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
                logWarn(`Eval exception on ${key}: ${JSON.stringify(evalRes.exceptionDetails)}`);
            } else {
                logInfo(`Injected target ${key} (${evalRes?.result?.value || 'ok'})`);
            }

            session.on('Page.loadEventFired', () => {
                setTimeout(async () => {
                    if (shuttingDown || attached.get(key) !== entry) return;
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
                            logInfo(`Re-injected after loadEventFired on ${key}`);
                        }
                    } catch {}
                }, 200);
            });
        } catch (err) {
            logWarn(`Attach setup error on ${key}: ${err.message}`);
            session.close();
            attached.delete(key);
        }
    }

    async function hotReloadTarget(key, entry) {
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
            logInfo(`Hot-reloaded ${key} -> hash=${currentBundle.hash} (${evalRes?.result?.value || 'ok'})`);
        } catch (err) {
            logWarn(`Hot-reload failed on ${key}: ${err.message}`);
            entry.session.close();
            attached.delete(key);
        }
    }

    let ticking = false;
    async function tick() {
        if (shuttingDown || ticking) return;
        ticking = true;
        try {
            try {
                const nextBundle = loadSkinBundle(currentBundle);
                if (nextBundle.hash !== currentBundle.hash) {
                    logInfo(`Skin bundle updated: ${currentBundle.hash} -> ${nextBundle.hash}`);
                }
                currentBundle = nextBundle;
            } catch (err) {
                logWarn(`Bundle load error: ${err.message}`);
            }

            const snapshots = await Promise.all(
                ports.map(async (p) => ({ port: p, list: await fetchCdpTargets(p) }))
            );
            const activeKeys = new Set();
            const activeTargets = [];

            for (const { port: p, list } of snapshots) {
                if (!list) {
                    let hadPortTargets = false;
                    for (const [k, entry] of attached) {
                        if (entry.port === p) {
                            entry.session.close();
                            attached.delete(k);
                            hadPortTargets = true;
                        }
                    }
                    if (hadPortTargets) {
                        logInfo(`CDP port ${p} offline; waiting for WorkBuddy.`);
                    }
                    continue;
                }
                for (const t of list) {
                    if (!isWorkBuddyPageTarget(t)) continue;
                    const key = `${p}:${t.id}`;
                    activeKeys.add(key);
                    activeTargets.push({ key, port: p, target: t });
                }
            }

            for (const [key, entry] of attached) {
                if (!activeKeys.has(key)) {
                    entry.session.close();
                    attached.delete(key);
                }
            }

            for (const { key, port: p, target: t } of activeTargets) {
                const entry = attached.get(key);
                if (!entry) {
                    await attachTarget(key, p, t);
                    continue;
                }
                if (entry.bundleHash !== currentBundle.hash) {
                    await hotReloadTarget(key, entry);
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
                        logInfo(`Self-healed skin on ${key}`);
                    }
                } catch {
                    entry.session.close();
                    attached.delete(key);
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

function findWindowsWorkBuddyApps() {
    const ps = [
        `$ErrorActionPreference = 'SilentlyContinue'`,
        `function Resolve-RootLauncher([string]$exePath) {`,
        `  if (-not $exePath -or -not (Test-Path -LiteralPath $exePath)) { return $null }`,
        `  $leaf = Split-Path -Leaf $exePath`,
        `  if ($leaf -match '^(WorkBuddy|WorkBuddyAI)-app\\.exe$') {`,
        `    $rootExeName = $Matches[1] + '.exe'`,
        `    $verDir = Split-Path -Parent $exePath`,
        `    $versionsDir = Split-Path -Parent $verDir`,
        `    if ((Split-Path -Leaf $versionsDir) -eq 'versions') {`,
        `      $appRoot = Split-Path -Parent $versionsDir`,
        `      $candidate = Join-Path $appRoot $rootExeName`,
        `      if (Test-Path -LiteralPath $candidate) { return $candidate }`,
        `    }`,
        `  }`,
        `  return $exePath`,
        `}`,
        `$byKind = @{}`,
        `$addApp = { param([string]$exe, [bool]$isRunning)`,
        `  $resolved = Resolve-RootLauncher $exe`,
        `  if (-not $resolved) { return }`,
        `  $leaf = Split-Path -Leaf $resolved`,
        `  $kind = if ($leaf -like 'WorkBuddyAI*' -or $resolved -match '\\\\WorkBuddyAI\\\\') { 'ai' } else { 'cn' }`,
        `  if (-not $byKind.ContainsKey($kind)) {`,
        `    $byKind[$kind] = [ordered]@{ kind = $kind; exe = $resolved; running = $isRunning }`,
        `  } elseif ($isRunning) {`,
        `    $byKind[$kind].running = $true`,
        `  }`,
        `}`,
        `foreach ($proc in (Get-Process -Name WorkBuddy,WorkBuddy-app,WorkBuddyAI,WorkBuddyAI-app -ErrorAction SilentlyContinue)) {`,
        `  if ($proc.Path) { & $addApp $proc.Path $true }`,
        `}`,
        `foreach ($rp in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*')) {`,
        `  foreach ($it in (Get-ItemProperty $rp -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '*WorkBuddy*' })) {`,
        `    if ($it.InstallLocation) {`,
        `      foreach ($nm in @('WorkBuddy.exe','WorkBuddyAI.exe','WorkBuddy-app.exe','WorkBuddyAI-app.exe')) {`,
        `        $e = Join-Path $it.InstallLocation $nm`,
        `        if (Test-Path -LiteralPath $e) { & $addApp $e $false }`,
        `      }`,
        `    }`,
        `    if ($it.DisplayIcon) {`,
        `      $i = ($it.DisplayIcon -split ',')[0].Trim('"')`,
        `      if ($i -match 'WorkBuddy(AI)?(-app)?\\.exe$' -and (Test-Path -LiteralPath $i)) { & $addApp $i $false }`,
        `    }`,
        `  }`,
        `}`,
        `foreach ($fb in @(`,
        `  (Join-Path $env:LOCALAPPDATA 'Programs\\WorkBuddy\\WorkBuddy.exe'),`,
        `  (Join-Path $env:ProgramFiles 'WorkBuddy\\WorkBuddy.exe'),`,
        `  (Join-Path \${env:ProgramFiles(x86)} 'WorkBuddy\\WorkBuddy.exe'),`,
        `  (Join-Path $env:LOCALAPPDATA 'Programs\\WorkBuddyAI\\WorkBuddyAI.exe'),`,
        `  (Join-Path $env:ProgramFiles 'WorkBuddyAI\\WorkBuddyAI.exe'),`,
        `  (Join-Path \${env:ProgramFiles(x86)} 'WorkBuddyAI\\WorkBuddyAI.exe')`,
        `)) {`,
        `  if ($fb -and (Test-Path -LiteralPath $fb)) { & $addApp $fb $false }`,
        `}`,
        `$out = @()`,
        `foreach ($k in @('cn','ai')) { if ($byKind.ContainsKey($k)) { $out += [pscustomobject]$byKind[$k] } }`,
        `if ($out.Count -gt 0) { ConvertTo-Json -InputObject @($out) -Compress }`,
        `exit 0`,
    ].join('\n');
    try {
        const raw = runPowerShellEncoded(ps);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
        return [];
    }
}

async function runWinInstall(portOrPorts, restart) {
    if (process.platform !== 'win32') {
        throw new Error('--win-install is only supported on Windows.');
    }
    const ports = Array.isArray(portOrPorts) ? portOrPorts : [portOrPorts];
    const primaryPort = ports[0];
    const daemonScript = path.join(ROOT_DIR, 'src', 'cdp-daemon.mjs');
    const vbsPath = path.join(LOG_DIR, 'run-hidden.vbs');
    fs.mkdirSync(LOG_DIR, { recursive: true });

    console.log(`[1/4] 检测到可用 Node 22: "${process.execPath}"`);
    console.log(`[2/4] 设置用户环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT=${primaryPort} ...`);
    setWindowsUserEnv(String(primaryPort));

    // Write UTF-16LE with BOM so wscript.exe handles non-ASCII paths cleanly on any Windows locale.
    const q = (s) => s.replace(/"/g, '""');
    const vbsBody = `CreateObject("WScript.Shell").Run """${q(process.execPath)}"" ""${q(daemonScript)}"" --watch --ports ${ports.join(',')}", 0, False\r\n`;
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

    console.log(`[4/4] 启动后台 CDP 自动换肤守护进程（监听端口 ${ports.join(', ')}）...`);
    await runStop(ports, { quiet: true });
    try {
        const child = spawn('wscript.exe', ['//B', vbsPath], { detached: true, stdio: 'ignore' });
        child.unref();
    } catch {
        execFileSync('wscript.exe', ['//B', vbsPath], { stdio: 'ignore' });
    }

    if (restart) {
        const apps = findWindowsWorkBuddyApps();
        const runningApps = apps.filter((a) => a.running);
        const targets = runningApps.length > 0 ? runningApps : apps.slice(0, 1);
        if (targets.length > 0) {
            console.log('[重启] 正在以 CDP 模式重启 WorkBuddy...');
            const killImages = new Set();
            for (const app of targets) {
                if (app.kind === 'ai') {
                    killImages.add('WorkBuddyAI.exe');
                    killImages.add('WorkBuddyAI-app.exe');
                } else {
                    killImages.add('WorkBuddy.exe');
                    killImages.add('WorkBuddy-app.exe');
                }
            }
            for (const img of killImages) {
                try { execFileSync('taskkill.exe', ['/f', '/im', img, '/t'], { stdio: 'ignore' }); } catch {}
            }
            await new Promise((r) => setTimeout(r, 2000));
            for (let idx = 0; idx < targets.length; idx++) {
                const app = targets[idx];
                const appPort = ports[idx] ?? primaryPort;
                const label = app.kind === 'ai' ? 'WorkBuddyAI' : 'WorkBuddy';
                console.log(`[重启] 启动 ${label}（CDP 端口 ${appPort}）...`);
                const child = spawn(app.exe, [], {
                    detached: true,
                    stdio: 'ignore',
                    env: { ...process.env, WORKBUDDY_REMOTE_DEBUGGING_PORT: String(appPort) },
                });
                child.unref();
                if (idx + 1 < targets.length) {
                    await new Promise((r) => setTimeout(r, 1200));
                }
            }
        }
    }
}

async function runWinUninstall(portOrPorts) {
    if (process.platform !== 'win32') {
        throw new Error('--win-uninstall is only supported on Windows.');
    }
    const ports = Array.isArray(portOrPorts) ? portOrPorts : [portOrPorts];
    console.log('[1/4] 停止后台 CDP 守护进程...');
    await runStop(ports, { quiet: true });

    console.log('[2/4] 实时还原正在运行窗口的官方原版外观...');
    await runRevert(ports, { quiet: true });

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
            '  node src/cdp-daemon.mjs [--watch | --revert | --stop | --win-install | --win-uninstall] [--port <num> | --ports <p1,p2>]',
        ].join('\n')
    );
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    if (args.mode === 'help') {
        printHelp();
        return;
    }

    const ports = resolvePorts(args);

    switch (args.mode) {
        case 'revert':
            await runRevert(ports);
            break;
        case 'stop':
            await runStop(ports);
            break;
        case 'win-install':
            await runWinInstall(ports, args.restart);
            break;
        case 'win-uninstall':
            await runWinUninstall(ports);
            break;
        case 'watch':
        default:
            await runWatch(ports, POLL_INTERVAL_MS);
            break;
    }
}

main().catch((err) => {
    logWarn(err?.stack || err?.message || String(err));
    process.exit(1);
});
