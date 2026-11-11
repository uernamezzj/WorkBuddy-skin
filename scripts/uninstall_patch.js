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
      if (p.endsWith('WorkBuddy.exe')) {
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
      if (check) return check;
    } catch (e) {}
  }
  return null;
}

function findFromRegistry() {
  try {
    const psCmd = `powershell -Command "(Get-ItemProperty -Path 'HKCU:\\Software\\Classes\\workbuddy\\shell\\open\\command' -ErrorAction SilentlyContinue).'(default)'"`;
    const out = execSync(psCmd, { encoding: 'utf8' }).trim();
    if (out) {
      const m = out.match(/"([^"]+WorkBuddy\.exe)"/i) || out.match(/([^\s"]+WorkBuddy\.exe)/i);
      if (m && m[1]) {
        const check = normalizeAsarPath(m[1]);
        if (check) return check;
      }
    }
  } catch (e) {}
  return null;
}

function findFromRunningProcess() {
  try {
    const cmd = `powershell -Command "Get-Process WorkBuddy -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Path"`;
    const out = execSync(cmd, { encoding: 'utf8' }).trim();
    if (out) {
      const lines = out.split(/[\r\n]+/);
      for (let l of lines) {
        const check = normalizeAsarPath(l);
        if (check) return check;
      }
    }
  } catch (e) {}
  return null;
}

function findFromShortcuts() {
  try {
    const psCmd = `powershell -Command "$sh = New-Object -ComObject WScript.Shell; Get-ChildItem -Path '$env:APPDATA\\Microsoft\\Windows\\Start Menu', '$env:USERPROFILE\\Desktop', '$env:PUBLIC\\Desktop' -Filter '*WorkBuddy*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object { $sh.CreateShortcut($_.FullName).TargetPath }"`;
    const out = execSync(psCmd, { encoding: 'utf8' }).trim();
    if (out) {
      const lines = out.split(/[\r\n]+/);
      for (let l of lines) {
        const check = normalizeAsarPath(l);
        if (check) return check;
      }
    }
  } catch (e) {}
  return null;
}

function findFromCommonPaths() {
  const user = process.env.USERNAME || '';
  const localAppData = process.env.LOCALAPPDATA || '';
  const progFiles = process.env.ProgramFiles || '';
  const progFilesx86 = process.env['ProgramFiles(x86)'] || '';

  const drives = ['C', 'D', 'E', 'F', 'G'];
  const folderNames = [
    'APP/WorkBuddy',
    'App/WorkBuddy',
    'Apps/WorkBuddy',
    'Software/WorkBuddy',
    'Softwares/WorkBuddy',
    'Tools/WorkBuddy',
    'Applications/WorkBuddy',
    'Program Files/WorkBuddy',
    'Program Files (x86)/WorkBuddy',
    'WorkBuddy',
    'RuanJian/WorkBuddy',
  ];

  let list = [
    path.join(localAppData, 'Programs', 'WorkBuddy', 'resources', 'app.asar'),
    path.join(progFiles, 'WorkBuddy', 'resources', 'app.asar'),
    path.join(progFilesx86, 'WorkBuddy', 'resources', 'app.asar'),
  ];

  for (let d of drives) {
    list.push(`${d}:/Users/${user}/AppData/Local/Programs/WorkBuddy/resources/app.asar`);
    for (let f of folderNames) {
      list.push(`${d}:/${f}/resources/app.asar`);
    }
  }

  for (let item of list) {
    const check = normalizeAsarPath(item);
    if (check) return check;
  }
  return null;
}

function askUserViaFileDialog() {
  try {
    console.log('\n🔍 Opening file picker for you to select WorkBuddy.exe or app.asar...');
    const psCmd = `powershell -Command "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.OpenFileDialog; $f.Title = 'Select WorkBuddy.exe or app.asar'; $f.Filter = 'WorkBuddy Executable or ASAR (WorkBuddy.exe;app.asar)|WorkBuddy.exe;app.asar|All Files (*.*)|*.*'; if ($f.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $f.FileName }"`;
    const selected = execSync(psCmd, { encoding: 'utf8' }).trim();
    if (selected) {
      return normalizeAsarPath(selected);
    }
  } catch (e) {}
  return null;
}

function main() {
  let targetAsar = null;

  if (process.argv[2]) {
    targetAsar = normalizeAsarPath(process.argv[2]);
  }
  if (!targetAsar) targetAsar = findFromConfig();
  if (!targetAsar) targetAsar = findFromRegistry();
  if (!targetAsar) targetAsar = findFromRunningProcess();
  if (!targetAsar) targetAsar = findFromShortcuts();
  if (!targetAsar) targetAsar = findFromCommonPaths();
  if (!targetAsar) targetAsar = askUserViaFileDialog();

  if (!targetAsar) {
    console.error('\n❌ Could not locate WorkBuddy app.asar for uninstallation.');
    process.exit(1);
  }

  console.log('\nFound WorkBuddy app.asar at:', targetAsar);

  try {
    execSync('taskkill /f /im WorkBuddy.exe', { stdio: 'ignore' });
  } catch (e) {}

  let restoredCount = 0;

  // 1. Restore app.asar
  const asarBak = targetAsar + '.wb-skin-bak';
  if (fs.existsSync(asarBak)) {
    fs.copyFileSync(asarBak, targetAsar);
    fs.unlinkSync(asarBak);
    console.log('✅ Restored original app.asar from backup.');
    restoredCount++;
  } else {
    console.log('ℹ️ app.asar backup not found or already restored.');
  }

  // 2. Restore WorkBuddy.exe
  const exePath = path.resolve(path.dirname(targetAsar), '..', 'WorkBuddy.exe');
  const exeBak = exePath + '.wb-skin-bak';
  if (fs.existsSync(exeBak)) {
    fs.copyFileSync(exeBak, exePath);
    fs.unlinkSync(exeBak);
    console.log('✅ Restored original WorkBuddy.exe from backup.');
    restoredCount++;
  } else {
    console.log('ℹ️ WorkBuddy.exe backup not found or already restored.');
  }

  if (restoredCount > 0) {
    console.log('\n🎉 Successfully restored WorkBuddy to official clean state!');
  } else {
    console.log('\n⚠️ No backups were found. WorkBuddy may already be in official clean state.');
  }
}

main();