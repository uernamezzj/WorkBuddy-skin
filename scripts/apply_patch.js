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

  // 1. 命令行参数优先
  if (process.argv[2]) {
    targetAsar = normalizeAsarPath(process.argv[2]);
  }

  // 2. 本地缓存配置
  if (!targetAsar) {
    targetAsar = findFromConfig();
  }

  // 3. Windows 注册表快速命中
  if (!targetAsar) {
    targetAsar = findFromRegistry();
  }

  // 4. 检查运行中进程
  if (!targetAsar) {
    targetAsar = findFromRunningProcess();
  }

  // 5. 检查快捷方式
  if (!targetAsar) {
    targetAsar = findFromShortcuts();
  }

  // 6. 常见路径全盘穷举
  if (!targetAsar) {
    targetAsar = findFromCommonPaths();
  }

  // 7. 若均未找到，自动弹出 Windows 原生文件选择对话框
  if (!targetAsar) {
    targetAsar = askUserViaFileDialog();
  }

  if (!targetAsar) {
    console.error('\n❌ Could not locate WorkBuddy app.asar.');
    console.error('Please specify the path manually: node scripts/apply_patch.js "path/to/WorkBuddy/resources/app.asar"');
    process.exit(1);
  }

  console.log('\nFound WorkBuddy app.asar at:', targetAsar);

  // 写入配置供 Launcher 和批处理秒读
  try {
    const wbExe = path.join(path.dirname(targetAsar), '..', 'WorkBuddy.exe');
    if (fs.existsSync(wbExe)) {
      fs.writeFileSync(CFG_FILE, wbExe, 'utf8');
    }
  } catch (e) {}

  // 确保注入前结束 WorkBuddy 进程
  try {
    execSync('taskkill /f /im WorkBuddy.exe', { stdio: 'ignore' });
  } catch (e) {}

  try {
    execSync(`node "${path.join(__dirname, 'patch.js')}" "${targetAsar}"`, { stdio: 'inherit' });
    console.log('\n✅ Patch successfully executed for:', targetAsar);
  } catch (e) {
    console.error('\n❌ Patch execution failed:', e.message);
    process.exit(1);
  }

  // 同步更新应用程序图标（Assets、resources 与 PE 图标）
  try {
    const iconScript = path.join(__dirname, 'update_all_icons.py');
    if (fs.existsSync(iconScript)) {
      console.log('\n🎨 Updating application & taskbar icons...');
      execSync(`python "${iconScript}"`, { stdio: 'inherit' });
    }
  } catch (e) {
    console.warn('⚠️ Icon asset update warning:', e.message);
  }
}

main();