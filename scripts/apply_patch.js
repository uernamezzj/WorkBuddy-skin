const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const CFG_FILE = path.join(__dirname, '..', 'workbuddy_location.cfg');

function normalizeAsarPath(inputPath) {
  if (!inputPath) return null;
  let p = inputPath.trim().replace(/^["']|["']$/g, '');
  if (!p) return null;
  if (fs.existsSync(p)) {
    const stat = fs.statSync(p);
    if (stat.isFile()) {
      if (p.endsWith('app.asar')) return p;
      if (/WorkBuddy(AI)?\.exe$/i.test(p)) {
        const asar = path.join(path.dirname(p), 'resources', 'app.asar');
        if (fs.existsSync(asar)) return asar;
      }
    } else if (stat.isDirectory()) {
      const asarDirect = path.join(p, 'resources', 'app.asar');
      if (fs.existsSync(asarDirect)) return asarDirect;
      const asarSub = path.join(p, 'app.asar');
      if (fs.existsSync(asarSub)) return asarSub;
    }
  }
  return null;
}

function findFromConfig() {
  if (fs.existsSync(CFG_FILE)) {
    try {
      const saved = fs.readFileSync(CFG_FILE, 'utf8').trim();
      const check = normalizeAsarPath(saved);
      if (check) return [check];
    } catch (e) {}
  }
  return [];
}

function findFromRegistry() {
  const list = [];
  const regPaths = [
    'HKCU:\\Software\\Classes\\workbuddy\\shell\\open\\command',
    'HKCU:\\Software\\Classes\\workbuddyai\\shell\\open\\command',
    'HKCU:\\Software\\Classes\\Applications\\WorkBuddy.exe\\shell\\open\\command',
    'HKCU:\\Software\\Classes\\Applications\\WorkBuddyAI.exe\\shell\\open\\command'
  ];
  for (const rp of regPaths) {
    try {
      const psCmd = `powershell -Command "(Get-ItemProperty -Path '${rp}' -ErrorAction SilentlyContinue).'(default)'"`;
      const out = execSync(psCmd, { encoding: 'utf8' }).trim();
      if (out) {
        const m = out.match(/"([^"]+WorkBuddy(?:AI)?\.exe)"/i) || out.match(/([^\s"]+WorkBuddy(?:AI)?\.exe)/i);
        if (m && m[1]) {
          const check = normalizeAsarPath(m[1]);
          if (check && !list.includes(check)) list.push(check);
        }
      }
    } catch (e) {}
  }
  return list;
}

function findFromRunningProcess() {
  const list = [];
  try {
    const cmd = `powershell -Command "Get-Process -Name WorkBuddy,WorkBuddyAI -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Path"`;
    const out = execSync(cmd, { encoding: 'utf8' }).trim();
    if (out) {
      const lines = out.split(/[\r\n]+/);
      for (let l of lines) {
        const check = normalizeAsarPath(l);
        if (check && !list.includes(check)) list.push(check);
      }
    }
  } catch (e) {}
  return list;
}

function findFromShortcuts() {
  const list = [];
  try {
    const psCmd = `powershell -Command "$sh = New-Object -ComObject WScript.Shell; Get-ChildItem -Path '$env:APPDATA\\Microsoft\\Windows\\Start Menu', '$env:USERPROFILE\\Desktop', '$env:PUBLIC\\Desktop' -Filter '*WorkBuddy*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object { $sh.CreateShortcut($_.FullName).TargetPath }"`;
    const out = execSync(psCmd, { encoding: 'utf8' }).trim();
    if (out) {
      const lines = out.split(/[\r\n]+/);
      for (let l of lines) {
        const check = normalizeAsarPath(l);
        if (check && !list.includes(check)) list.push(check);
      }
    }
  } catch (e) {}
  return list;
}

function findFromCommonPaths() {
  const list = [];
  const user = process.env.USERNAME || '';
  const localAppData = process.env.LOCALAPPDATA || '';
  const progFiles = process.env.ProgramFiles || '';
  const progFilesx86 = process.env['ProgramFiles(x86)'] || '';

  const drives = ['C', 'D', 'E', 'F', 'G'];
  const folderNames = [
    'WorkBuddy',
    'WorkBuddyAI',
    'APP/WorkBuddy',
    'APP/WorkBuddyAI',
    'Programs/WorkBuddy',
    'Programs/WorkBuddyAI',
  ];

  for (let f of ['WorkBuddy', 'WorkBuddyAI']) {
    const p1 = path.join(localAppData, 'Programs', f, 'resources', 'app.asar');
    const p2 = path.join(progFiles, f, 'resources', 'app.asar');
    const p3 = path.join(progFilesx86, f, 'resources', 'app.asar');
    for (let p of [p1, p2, p3]) {
      const c = normalizeAsarPath(p);
      if (c && !list.includes(c)) list.push(c);
    }
  }

  for (let d of drives) {
    for (let f of ['WorkBuddy', 'WorkBuddyAI']) {
      const p = `${d}:/Users/${user}/AppData/Local/Programs/${f}/resources/app.asar`;
      const c = normalizeAsarPath(p);
      if (c && !list.includes(c)) list.push(c);
    }
    for (let fn of folderNames) {
      const p = `${d}:/${fn}/resources/app.asar`;
      const c = normalizeAsarPath(p);
      if (c && !list.includes(c)) list.push(c);
    }
  }

  return list;
}

function askUserViaFileDialog() {
  try {
    console.log('\n🔍 Opening file picker for you to select WorkBuddy.exe / WorkBuddyAI.exe or app.asar...');
    const psCmd = `powershell -Command "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.OpenFileDialog; $f.Title = 'Select WorkBuddy.exe or app.asar'; $f.Filter = 'WorkBuddy Executable or ASAR (*WorkBuddy*.exe;app.asar)|*WorkBuddy*.exe;app.asar|All Files (*.*)|*.*'; if ($f.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $f.FileName }"`;
    const selected = execSync(psCmd, { encoding: 'utf8' }).trim();
    if (selected) {
      const c = normalizeAsarPath(selected);
      if (c) return [c];
    }
  } catch (e) {}
  return [];
}

function main() {
  let targets = [];

  if (process.argv[2]) {
    const p = normalizeAsarPath(process.argv[2]);
    if (p) targets.push(p);
  }

  if (targets.length === 0) targets.push(...findFromRunningProcess());
  if (targets.length === 0) targets.push(...findFromShortcuts());
  if (targets.length === 0) targets.push(...findFromRegistry());
  if (targets.length === 0) targets.push(...findFromConfig());
  targets.push(...findFromCommonPaths());

  // 去重
  targets = Array.from(new Set(targets));

  if (targets.length === 0) {
    targets.push(...askUserViaFileDialog());
  }

  if (targets.length === 0) {
    console.error('\n❌ Could not locate WorkBuddy or WorkBuddyAI app.asar.');
    console.error('Please specify the path manually: node scripts/apply_patch.js "path/to/WorkBuddy/resources/app.asar"');
    process.exit(1);
  }

  console.log('\nFound WorkBuddy target(s):');
  for (const t of targets) console.log('  ->', t);

  // 记录最主要的一个到配置
  try {
    const firstDir = path.dirname(targets[0]);
    let mainExe = path.join(firstDir, '..', 'WorkBuddy.exe');
    if (!fs.existsSync(mainExe)) {
      mainExe = path.join(firstDir, '..', 'WorkBuddyAI.exe');
    }
    if (fs.existsSync(mainExe)) {
      fs.writeFileSync(CFG_FILE, mainExe, 'utf8');
    }
  } catch (e) {}

  // 关闭相关进程
  try {
    execSync('taskkill /f /im WorkBuddy.exe >nul 2>&1', { stdio: 'ignore' });
    execSync('taskkill /f /im WorkBuddyAI.exe >nul 2>&1', { stdio: 'ignore' });
  } catch (e) {}

  for (const targetAsar of targets) {
    console.log('\n📦 Patching target:', targetAsar);
    try {
      execSync(`node "${path.join(__dirname, 'patch.js')}" "${targetAsar}"`, { stdio: 'inherit' });
      console.log('✅ Patch successfully executed for:', targetAsar);
    } catch (e) {
      console.error('❌ Patch execution failed for:', targetAsar, e.message);
    }

    // 更新图标
    try {
      const iconScript = path.join(__dirname, 'update_all_icons.py');
      const targetExe = path.join(path.dirname(targetAsar), '..', fs.existsSync(path.join(path.dirname(targetAsar), '..', 'WorkBuddyAI.exe')) ? 'WorkBuddyAI.exe' : 'WorkBuddy.exe');
      if (fs.existsSync(iconScript) && fs.existsSync(targetExe)) {
        console.log('🎨 Updating application & taskbar icons for:', targetExe);
        execSync(`python "${iconScript}" "${targetExe}"`, { stdio: 'inherit' });
      }
    } catch (e) {
      console.warn('⚠️ Icon asset update warning:', e.message);
    }
  }

  console.log('\n🎉 All target WorkBuddy instances patched successfully!');
}

main();