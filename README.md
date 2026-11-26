# WorkBuddy Skin · v5.0 纯 CDP 无侵入换肤架构

<p align="center">
  <img src="./assets/preview.jpg" alt="WorkBuddy CDP Skin 效果预览" width="100%" />
</p>

<p align="center">
  <b>零侵入（不动 app.asar） · 零依赖（免 npm install） · 抗官方更新 · Windows & macOS 双平台通用</b>
</p>

---

## v5.0 架构大更新：告别 `app.asar` 静态补丁

从 **v5.0** 开始，本项目彻底重构为 **纯本地 Chrome DevTools Protocol (CDP) 运行时注入架构**：

| 维度 | 旧版 v4.x（ASAR 静态补丁） | 新版 v5.0（纯 CDP 无侵入架构） |
| :--- | :--- | :--- |
| **是否修改 `app.asar` / 主程序** | 修改 `app.asar` 并重写完整性哈希 | **零修改**，安装包与签名保持 100% 原版 |
| **WorkBuddy 官方更新后** | 补丁被覆盖，需重新修补或拦截更新 | **直接生效**，无需重打补丁 |
| **启动体验** | 依赖第三方自愈启动器 `.exe` | 一次安装后，**直接点官方图标 1–2 秒自动生效** |
| **卸载与还原** | 需关闭软件并还原备份文件 | **无需重启 WorkBuddy**，一键实时剥离恢复原版 |
| **平台支持** | 仅 Windows | **Windows + macOS** 双平台原生支持 |
| **开发自定义体验** | 改样式需重新压缩注入，受字节上限限制 | 改 `skin.css` / `skin.js` / 壁纸后 **2 秒自动热更新** |

---

## 核心特性

- **彻底零依赖（Zero Dependencies）**：仓库无 `node_modules`，无需 `npm install`；仅依赖 Node.js 22+ 原生 `WebSocket` 与 `fetch`，并自动回退复用 WorkBuddy 5.11.x 客户端内置的 Node 22 运行时。
- **点官方图标无感生效**：
  - **Windows**：持久化 `WORKBUDDY_REMOTE_DEBUGGING_PORT=9342` 用户环境变量 + 零黑框登录自启守护进程（`HKCU\...\Run`）。
  - **macOS**：通过 `launchctl setenv` + `~/Library/LaunchAgents/com.workbuddy.cdp-skin.plist` 登录自启守护，从程序坞（Dock）或聚焦搜索直接打开官方 WorkBuddy 即可自动换肤。
- **完整外观与交互增强（针对 WorkBuddy 5.11.x 实测打磨）**：
  - **自定义壁纸 + 内置比例裁剪器**：支持鼠标拖拽裁切、滚轮缩放、双击复位，自动适配屏幕压缩存储，避免高分辨率原图爆显存。
  - **遮罩透明度 & 毛玻璃模糊实时调节**：自动适配深色 / 浅色模式；模糊调为 `0px` 可避开高斯模糊 GPU 卷积开销。
  - **全局对话字体缩放**：`Ctrl + 滚轮`（macOS：`⌘ + 滚轮`）在 `70%–180%` 间无级缩放，`Ctrl + 0`（`⌘ + 0`）一键复位。
  - **5.11.x 侧边栏修复**：修复侧边栏全高滚轮滚动与收起侧边栏时的 `245px` 残留遮罩。
  - **历史 `workdir` 分组 `+` 按钮恢复**：悬停老版本普通文件夹分组时自动浮现 `+` 新建任务按钮，点击后正确绑定本地工作目录。
- **防闪烁 & 刷新保活 & 热更新**：守护进程通过 `Page.addScriptToEvaluateOnNewDocument` 在文档加载前预注样式，按 `Ctrl+R` / `⌘+R` 刷新不丢皮肤，样式意外丢失自动自愈。

---

## 快速开始

> 群友 / 新手也可直接查看仓库内的极简版指南：[使用说明.md](./使用说明.md)

### Windows 用户

1. 将本仓库下载/解压到一个固定目录（安装后请勿随意移动该目录）。
2. 双击运行 **`install.bat`**（或在终端执行 `install.bat --restart` 自动重启 WorkBuddy）。
3. 彻底退出并重新点开官方 WorkBuddy 图标，1–2 秒内自动生效；以后每次开机与日常点击官方图标都会自动带着壁纸。
4. **临时体验（不写环境变量与开机自启）**：直接双击 **`launch.bat`**。
5. **一键无重启还原**：双击 **`uninstall.bat`**，无需重启 WorkBuddy 立刻恢复官方原版界面并清理自启项。

### macOS 用户

为避免 macOS 对下载的 `.command` 脚本触发“无权限 / 无法打开”安全拦截，推荐一步到位的终端方式：

1. 将仓库解压到固定文件夹（如「文稿」下）。
2. 打开苹果自带 **「终端」**（`⌘ + 空格` 搜索 `终端`）。
3. 输入 `bash `（注意末尾有个空格），把 **`mac/install.command`** 拖进终端窗口并回车（脚本会自动清理下载隔离属性 `com.apple.quarantine` 并补齐所有脚本 `+x` 权限）。
4. 按 **`⌘ + Q` 彻底退出 WorkBuddy**，重新从程序坞打开官方图标即可自动生效。
5. **临时体验（免自启）**：终端执行 `bash ` 拖入 **`mac/launch.command`**。
6. **一键无重启还原**：终端执行 `bash ` 拖入 **`mac/uninstall.command`**，立即恢复原版外观并卸载 LaunchAgent 与环境变量。

---

## 常用快捷键

| 功能 | Windows | macOS |
| :--- | :--- | :--- |
| **打开 / 关闭外观与壁纸裁剪面板** | `Ctrl + Shift + S`（或左下角头像菜单） | `⌘ + Shift + S`（或左下角头像菜单） |
| **放大 / 缩小对话区字体** | `Ctrl + 鼠标滚轮` | `⌘ + 鼠标滚轮` |
| **重置字体大小为 `100%`** | `Ctrl + 0` | `⌘ + 0` |

---

## 仓库目录结构

```text
WorkBuddy-skin/
├── install.bat                 # [Windows] 一键安装（环境变量 + 零黑框开机自启）
├── uninstall.bat               # [Windows] 一键实时还原 + 清理自启与环境变量
├── launch.bat                  # [Windows] 免自启临时手动启动器
├── mac/
│   ├── install.command         # [macOS] 一键安装（launchctl + LaunchAgent 自启）
│   ├── uninstall.command       # [macOS] 一键实时还原 + 卸载 LaunchAgent 与环境变量
│   └── launch.command          # [macOS] 免自启临时手动启动器
├── config.json                 # 默认 CDP 端口（9342）、皮肤名与轮询间隔
├── assets/
│   ├── preview.jpg             # README 效果预览图
│   └── wallpaper.webp          # 默认本地极光壁纸（支持替换为 .webp / .png / .jpg）
├── skins/default/
│   ├── skin.css                # 主题与 5.11.x 布局修复样式（保存后 2s 自动热更新）
│   └── skin.js                 # CDP 皮肤运行时（面板、裁剪器、字体缩放、热重载与卸载钩子）
├── scripts/
│   ├── run-hidden.vbs          # [Windows] 零黑框静默启动脚本
│   ├── find-node.ps1           # [Windows] 探测系统或 WorkBuddy 内置 Node 22+
│   ├── find-workbuddy.ps1      # [Windows] 自动定位 WorkBuddy.exe
│   ├── env-setup.ps1           # [Windows] 写入/清理环境变量并广播 WM_SETTINGCHANGE
│   ├── mac-find-node.sh        # [macOS] 探测 PATH / Homebrew / nvm / WorkBuddy 内置 Node 22+
│   └── mac-daemon.sh           # [macOS] LaunchAgent 入口脚本
├── src/
│   └── cdp-daemon.mjs          # 跨平台零依赖核心守护与 CLI 引擎
├── 使用说明.md                  # 面向小白用户的极简上手指南
└── LICENSE                     # MIT License
```

---

## 开发者 CLI 命令

```bash
node src/cdp-daemon.mjs --watch   # 启动单实例后台监控、自愈与热更新守护（默认）
node src/cdp-daemon.mjs --once    # 仅向当前打开的 WorkBuddy 窗口注入一次并退出
node src/cdp-daemon.mjs --revert  # 从当前窗口实时剥离皮肤（无需重启客户端）
node src/cdp-daemon.mjs --status  # 输出守护进程与 CDP 注入状态 JSON
node src/cdp-daemon.mjs --stop    # 优雅停止后台守护并移除新文档预注入脚本
```

---

## 工作原理与本地安全说明

1. WorkBuddy 启动时原生读取环境变量 `WORKBUDDY_REMOTE_DEBUGGING_PORT`（纯数字），自动启用 `--remote-debugging-port=<port>` 并将允许来源限定在本地回环（`http://127.0.0.1` / `http://localhost`）。
2. 默认端口 `9342` 仅绑定本机回环 `127.0.0.1`，不对外网暴露；同时避开常规浏览器占用端口 `9222`。
3. 开启本地调试端口意味着本机其它进程理论上也能访问 `127.0.0.1:9342`。若在公共/受限环境使用或不再需要换肤，随时运行对应平台的卸载脚本即可彻底关闭该端口。

---

## 开源协议

[MIT License](./LICENSE)
