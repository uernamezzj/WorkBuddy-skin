<div align="center">

# 🎨 WorkBuddy 皮肤与背景美化系统

**为 WorkBuddy AI 桌面客户端打造的高颜值、可交互皮肤美化与自定义背景壁纸系统。**

[![Platform](https://img.shields.io/badge/Platform-Windows-0078D6?logo=windows&logoColor=white)](https://github.com/uernamezzj/WorkBuddy-skin)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/uernamezzj/WorkBuddy-skin?style=social)](https://github.com/uernamezzj/WorkBuddy-skin/stargazers)

> 一键安装 · 自由调节 · 一键还原
> 透明遮罩 · 毛玻璃 · 自定义壁纸 · 全局圆角

</div>

---

## 📸 效果预览

### 🔆 0% 透明度 · 壁纸全透展示

<p align="center">
  <img src="2-1.png" alt="WorkBuddy 0% 透明度效果" width="100%">
</p>

> 滑块拉到最低，壁纸与界面深度融合，沉浸感拉满。左侧任务栏自带 1.5× 遮罩保护，长时间阅读不晃眼。

### 🪟 弹窗实色 + 背景透出

<p align="center">
  <img src="2-2.png" alt="WorkBuddy 弹窗实色效果" width="100%">
</p>

> 设置、数据管理、专家/技能/连接器等密集卡片页保持 WorkBuddy 原生实色，弹窗框外依然优雅透出你设置的背景壁纸。

---

## ✨ 核心功能亮点

| # | 功能 | 说明 |
|---|------|------|
| 1 | **自定义背景壁纸** | 支持任意本地高清图片的加载与实时更换，高保真呈现在软件底层 |
| 2 | **0%~100% 动态遮罩** | 拖动滑块，0%（极致通透呈现壁纸）到 100%（还原原生界面）平滑过渡 |
| 3 | **1.5× 任务历史遮罩** | 左侧历史任务栏拥有 1.5 倍防干扰遮罩，确保任何不透明度下文字都清晰锐利 |
| 4 | **专属不透光页面保护** | 专家 / 技能 / 连接器三个密集卡片页保持 WorkBuddy 原生纯色背景，阅读流畅不晃眼 |
| 5 | **系统弹窗实色保护** | 设置界面与帮助/反馈弹窗保持原生实色，弹窗外依然优雅透出背景壁纸 |
| 6 | **全局圆角 + 毛玻璃** | 支持全局 UI 控件圆角与毛玻璃 Blur 模糊度自由调节 |
| 7 | **一键注入 / 一键还原** | 提供纯净的安装与卸载批处理文件，支持一键分享给他人使用 |

---

## 🚀 一键安装（Windows）

### 前置要求

- ✅ **Windows 10 / 11**（64-bit）
- ✅ 已安装 [WorkBuddy](https://workbuddy.cn) 桌面客户端
- ✅ 系统已安装 [Node.js](https://nodejs.org/) 14 或更高版本（安装脚本依赖）

### 安装步骤

#### 方式一：下载 ZIP（推荐，适合大多数人）

1. 点击本页面右上角绿色 `Code` 按钮 → `Download ZIP`
2. 解压到任意目录（**路径不要包含中文**，避免 Node.js 兼容问题）
3. **完全关闭 WorkBuddy 客户端**（右键任务栏图标 → 退出）
4. 双击运行根目录下的 **`install.bat`**
5. 看到 `[SUCCESS] WorkBuddy skin patch applied successfully!` 即成功
6. 重新打开 WorkBuddy，享受美化界面 🎉

> 注入成功后，**不需要保留任何后台服务**，以后直接打开 WorkBuddy 即可使用。

#### 方式二：使用 Git 克隆

```powershell
git clone https://github.com/uernamezzj/WorkBuddy-skin.git
cd WorkBuddy-skin
# 完全关闭 WorkBuddy 后：
.\install.bat
```

#### 自定义 WorkBuddy 安装路径

如果 WorkBuddy 没装在默认位置，命令行传入路径：

```powershell
node scripts\apply_patch.js "D:\Software\WorkBuddy\resources\app.asar"
```

---

## 🎯 使用方法

启动 WorkBuddy 后，有两种方式打开**外观与壁纸设置面板**：

- **方法 A**：点击左下角头像/菜单 → **`🎨 外观与壁纸设置`**
- **方法 B**：按下快捷键 **`Ctrl + Shift + S`**

设置面板支持实时调节：

| 控件 | 作用 | 范围 |
|------|------|------|
| 界面遮罩不透明度 | 控制壁纸透出程度 | 0% ~ 100% |
| 毛玻璃模糊度 | 全局毛玻璃 Blur 强度 | 0px ~ 40px |
| 背景壁纸 | 选择/移除自定义背景 | 任意本地图片 |
| 全局圆角 | UI 控件圆角半径 | 0px ~ 24px |
| 平滑过渡 | 切换界面时启用过渡动画 | 开关 |
| 恢复默认设置 | 一键清除所有自定义 | — |

> 所有设置自动保存在浏览器 localStorage，重启 WorkBuddy 后依然保留。

---

## ↩️ 一键卸载 / 还原

如果想恢复 WorkBuddy 到未修改的原厂状态：

1. **完全关闭 WorkBuddy**
2. 双击运行根目录下的 **`uninstall.bat`**
3. 自动从备份恢复原版 `app.asar`

> 安装脚本会**自动备份**原版文件到 `app.asar.wb-skin-bak`，卸载时从备份还原。WorkBuddy 官方升级后备份会被自动复用，无需担心。

---

## 📁 项目目录结构

```text
WorkBuddy-skin/
├── 2-1.png                   # 📸 效果截图 ①：0% 透明度壁纸全透
├── 2-2.png                   # 📸 效果截图 ②：弹窗实色 + 背景透出
├── install.bat               # 🚀 一键安装 / 补丁注入脚本
├── uninstall.bat             # ↩️ 一键卸载 / 恢复 WorkBuddy 原厂备份
├── package.json              # npm 依赖声明
├── package-lock.json         # 依赖版本锁
├── config/                   # 🎨 核心皮肤定义
│   ├── skin.css              # 皮肤 CSS 规则（背景、遮罩、毛玻璃、圆角）
│   ├── skin.js               # 面板交互 & 壁纸注入 & localStorage 持久化
│   ├── custom.css            # 备用：可选的自定义配色方案
│   ├── custom.js             # 备用：可选的自定义行为钩子
│   └── bootstrap.js          # 备用：可选的启动钩子
├── scripts/                  # 🛠️ 补丁注入器
│   ├── apply_patch.js        # 自动定位 app.asar 并调用 patch.js
│   └── patch.js              # 二进制 asar 哈希重算与字节级补丁器
└── README.md                 # 本文件
```

---

## ⚙️ 工作原理（给好奇的你）

1. `install.bat` 调用 `scripts/apply_patch.js`
2. `apply_patch.js` 自动在 `C:\Users\<you>\AppData\Local\Programs\WorkBuddy\resources\` 等常见路径下查找 `app.asar`
3. `patch.js` 解包 `app.asar` → 找到 `renderer/index.html` → 在 `</head>` 前注入 `<style>` + `<script>` → 重新计算 SHA256 完整性哈希 → 写回 asar 字节流
4. 注入的 `skin.js` 在 WorkBuddy 启动后接管 DOM：注入菜单项、绑定快捷键、加载用户设置、挂载设置面板

整个过程**不修改 WorkBuddy 主程序以外的任何系统文件**，卸载时**自动从备份还原**。

---

## ⚠️ 免责声明 & 常见问题

### 安全说明

- 本工具通过**字节级修改 `app.asar`** 实现，安装前**会自动备份原版**到同目录的 `app.asar.wb-skin-bak`
- 卸载脚本**一键还原**备份，不会留下任何痕迹
- 本工具**不联网、不收集任何用户数据**，所有设置仅保存在本地 `localStorage`

### 常见问题

<details>
<summary><b>Q：升级 WorkBuddy 后皮肤会失效吗？</b></summary>

A：官方升级会覆盖 `app.asar`，皮肤会自动失效。重新运行 `install.bat` 即可恢复，无需手动卸载（脚本会复用原备份并自动重建）。
</details>

<details>
<summary><b>Q：运行 install.bat 报 "WorkBuddy app.asar not found"？</b></summary>

A：说明你的 WorkBuddy 装在非标准路径。手动指定路径：

```powershell
node scripts\apply_patch.js "你的WorkBuddy安装路径\resources\app.asar"
```
</details>

<details>
<summary><b>Q：想完全卸载并清理所有本地数据？</b></summary>

A：先运行 `uninstall.bat`，再打开 WorkBuddy → DevTools（Ctrl+Shift+I）→ Console 执行：

```javascript
localStorage.removeItem('wb_skin_v1')
```

然后清除 `localStorage` 中所有 `wb_` 开头的键。
</details>

<details>
<summary><b>Q：会不会触发杀毒软件误报？</b></summary>

A：脚本会修改 `app.asar` 二进制，部分杀软（如 360、Windows Defender）可能误报。已在主流环境实测通过，**请确认从本仓库 Release 页面下载**，避免第三方篡改。
</details>

---

## 🍎 macOS / Linux 版本招募

> **本项目当前仅支持 Windows。** 欢迎社区开发者贡献 macOS（Apple Silicon & Intel）和 Linux 版本！

### 实现思路（供参考）

| 平台 | WorkBuddy 安装路径 | 备注 |
|------|--------------------|------|
| **macOS** | `/Applications/WorkBuddy.app/Contents/Resources/app.asar` | 需处理 `app.asar` 签名 / 公证（codesign --remove-signature 临时方案） |
| **Linux** | `~/.local/share/WorkBuddy/resources/app.asar` | 与 Windows 流程几乎一致，仅替换路径与 .bat 为 .sh |

### 你需要做的事

1. Fork 本仓库
2. 复用 `config/skin.css` + `config/skin.js`（已完全跨平台，依赖的 Web API 都是标准的）
3. 改写 `scripts/apply_patch.js` 的路径搜索逻辑为对应平台
4. 把 `install.bat` / `uninstall.bat` 改写为 `install.sh` / `uninstall.sh`
5. 提交 PR，标题前缀 `[macOS]` 或 `[Linux]`

💡 **核心 CSS / JS 不需要改动**，所有改动集中在平台相关的脚本与路径上。预估工作量 1~2 天。

> ⚠️ **法律提醒**：本项目是个人美化工具，与 WorkBuddy 官方无关，使用前请确保遵守 WorkBuddy 用户协议。

---

## 🛠️ 给开发者

### 二次开发快速上手

- **`config/skin.css`** 中的 CSS 变量就是你的调参入口：
  - `--g`：界面遮罩不透明度（0 ~ 1）
  - `--b`：毛玻璃 Blur 强度（0px ~ 40px）
  - `--r10`：全局圆角（0px ~ 24px）
- **`config/skin.js`** 中的 `init()` 是注入主流程，`showPanel()` 是设置面板渲染入口
- 修改后**无需重新打包**，在 WorkBuddy 已运行时面板会自动热更新（`initHotReload()` 通过 `ws://localhost:45173` 监听）

### 本地热重载

启动一个最小 WebSocket 服务，把 `config/skin.css` 推送到客户端即可热更新面板（详见 `config/skin.js` 中的 `initHotReload()`）。

---

## 🤝 贡献指南

欢迎提交 PR！建议流程：

1. Fork 本仓库
2. 新建 feature 分支：`git checkout -b feature/your-feature`
3. 提交改动：`git commit -m "feat: your feature"`
4. 推送分支：`git push origin feature/your-feature`
5. 在 GitHub 上发起 Pull Request

**特别欢迎**：
- 🐛 修复 WorkBuddy 新版本兼容性
- 🍎 macOS / Linux 移植
- 🌐 多语言 README
- 🎨 新的预设配色 / 壁纸方案

---

## 📜 License

本项目基于 [MIT License](LICENSE) 开源。

---

## 🙏 致谢

- 感谢所有 Star ⭐、Fork、提交 Issue 和 PR 的朋友
- 本项目与 WorkBuddy 官方无关，WorkBuddy 是腾讯公司的产品

---

<div align="center">

**如果这个项目对你有帮助，欢迎 Star ⭐ 让更多人看到！**

[⬆ 回到顶部](#-workbuddy-皮肤与背景美化系统)

</div>
