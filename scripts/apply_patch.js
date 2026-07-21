const fs = require('fs');
const path = require('path');
const execSync = require('child_process').execSync;

const user = process.env.USERNAME;
const localAppData = process.env.LOCALAPPDATA || '';
const progFiles = process.env.ProgramFiles || '';
const progFilesx86 = process.env['ProgramFiles(x86)'] || '';

// 命令行指定的自定义路径优先
let customPath = process.argv[2];

// 全自动全盘检索常见 Windows 安装路径
const candidatePaths = [
  customPath,
  path.join(localAppData, 'Programs', 'WorkBuddy', 'resources', 'app.asar'),
  path.join(progFiles, 'WorkBuddy', 'resources', 'app.asar'),
  path.join(progFilesx86, 'WorkBuddy', 'resources', 'app.asar'),
  `C:/Users/${user}/AppData/Local/Programs/WorkBuddy/resources/app.asar`,
  `D:/Users/${user}/AppData/Local/Programs/WorkBuddy/resources/app.asar`,
  `E:/Users/${user}/AppData/Local/Programs/WorkBuddy/resources/app.asar`,
  'C:/Program Files/WorkBuddy/resources/app.asar',
  'D:/Program Files/WorkBuddy/resources/app.asar',
  'E:/Program Files/WorkBuddy/resources/app.asar',
  'D:/Software/WorkBuddy/resources/app.asar',
  'E:/Software/WorkBuddy/resources/app.asar',
  'C:/WorkBuddy/resources/app.asar',
  'D:/WorkBuddy/resources/app.asar',
  'E:/WorkBuddy/resources/app.asar',
];

let foundPath = null;
for (let p of candidatePaths) {
  if (p && fs.existsSync(p)) {
    foundPath = p;
    break;
  }
}

if (foundPath) {
  console.log('Found WorkBuddy app.asar at:', foundPath);
  try {
    execSync('taskkill /f /im WorkBuddy.exe', { stdio: 'ignore' });
  } catch (e) {}
  try {
    execSync(`node "${path.join(__dirname, 'patch.js')}" "${foundPath}"`, { stdio: 'inherit' });
  } catch (e) {
    console.error('Patch execution failed:', e.message);
    process.exit(1);
  }
} else {
  console.error('❌ WorkBuddy app.asar not found in standard paths.');
  console.error('Please make sure WorkBuddy is installed or specify custom path:');
  console.error('node scripts/apply_patch.js "C:/path/to/WorkBuddy/resources/app.asar"');
  process.exit(1);
}
