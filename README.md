# 🎨 WorkBuddy 定制美化与防更新系统 (WorkBuddy-skin v4.1 零依赖原生版)

一套专为 **WorkBuddy AI 桌面客户端 (Windows)** 打造的高颜值、可交互皮肤定制、字体排版无级微调、应用图标重置与防更新自愈系统。  
**全网首创零依赖架构 (0 npm dependencies)**：纯原生 Node.js 内置库驱动，彻底告别 `npm install` 和 `node_modules`，离线解压即用，100% 零报错。完美适配 **WorkBuddy 5.9.x+** 及最新版本。

---

## 📸 效果预览

![WorkBuddy 全屏透视与毛玻璃效果](preview.jpg)

<p align="center">
  <img src="preview_menu.png" alt="外观设置菜单与头像效果" width="380" />
</p>

---

## ✨ 核心特性亮点

### 1. 🚀 彻底摆脱 npm 依赖（全网首创 0 依赖纯净架构）
- **自主实现 ASAR Header 二进制切片器**：使用 Node.js 标准库 (`fs` + `crypto` + `JSON.parse`) 直接解析官方 ASAR 头部，完全移除了历史版本对外部 npm `asar` 库与网络安装的依赖。
- **免安装开箱即用**：从 GitHub 下载 ZIP 压缩包或 Clone 后，无需网络、无需 `npm i`，双击批处理即可瞬间完成注入。

### 2. 🔠 聊天区字号无级缩放 (Ctrl + 滚轮)，外框 100% 满屏锁死
- **右侧大框绝对稳固**：主内容视窗 (`[data-view-id="main-content"]`) 永久锁定 100% 满屏撑满，彻底告别了旧版因 CSS `zoom` 挂在外框导致“放大过左边界、缩小留 20% 黑边悬空”的顽疾！
- **字体与排版平滑调节**：
  - **`Ctrl + 滚轮上/下`**：细腻调整正文字号、行高与代码块缩放。
  - **`Ctrl + 0`**：瞬间复位至 1.0x 标准字号。
- **背景通透满屏**：无论如何缩放字体，磨砂毛玻璃背景始终 100% 紧贴窗口四壁，无任何黑边断层。

### 3. 🎨 全屏暗色通透毛玻璃与自定义壁纸
- **全局视窗穿透**：打通主页、会话页、工作区与右侧主视窗，呈现通透温润的暗色半透明磨砂玻璃质感。
- **自适应视网膜裁剪器**：内置基于 Canvas 的交互式选框裁剪，自动以屏幕宽高比导出黄金分辨率（封顶 2560px，体积仅 ~350KB），彻底杜绝爆显存与卡顿。
- **动态外观面板**：按 `Ctrl + Shift + S` 快捷呼出外观面板，支持 0%~100% 界面遮罩不透明度滑块调节与平滑过渡动画。
- **圆角头像美化**：左下角账户面板自动升级为高清圆形头像。

### 4. 📐 左侧边栏锁定标准曲度 (100% 杜绝叠字)
- 针对左侧虚拟滚动列表做了严格隔离，锁定在最自然的原生 1.0 比例。
- 会话标题省略号截断与右侧相对时间保持工整自然间距，**100% 杜绝文字与日期重叠（叠字）**。

### 5. ⚡ 永久解锁独显 GPU 硬件加速 (60FPS+ 丝滑)
- 攻克了官方客户端在被关闭时误将独显永久锁死的“GPU Death Spiral”Bug。
- 补丁自动解除 GPU 熔断锁定并施加只读锁，**强制开启 RTX 独显 GPU 硬件加速与合成**，即便在 4K 巨屏下也流畅不掉帧。

### 6. 🛡️ 智能拦截静默更新与毫秒级自愈启动器 (`WorkBuddy-Launcher.exe`)
- **自动清理更新包**：启动前自动扫描并清理 `%LOCALAPPDATA%\workbuddy-updater` 等待更新缓存，阻断后台静默更新包的执行覆盖。
- **毫秒级自愈加载**：每次启动时读取 ASAR Header；若检测到被官方安装包覆盖重置，启动器在后台毫秒级自动补全换肤注入与 PE 哈希同步，**换肤效果永远不丢**。

### 7. 🔒 Windows 终端与 GBK/CRLF 铁律加固
- 全套批处理文件（`install.bat`、`uninstall.bat`、`WorkBuddy-Tool.bat`、`Launch-DevTools.bat`）严格采用 **GBK (CP936) 编码 + Windows CRLF (`\\r\\n`) 换行**。
- 内置自动解除下载文件网络锁定 (`Unblock-File`)，智能探测跨盘符 Node.js 安装路径，彻底根除“不是内部或外部命令”与系统安全警告弹窗。

---

## 🎮 快捷键速查表

| 快捷键 | 功能描述 |
| :--- | :--- |
| **`Ctrl + Shift + S`** | 随时呼出 / 隐藏【外观设置】悬浮面板 |
| **`Ctrl + 滚轮`** | 实时放大 / 缩小主聊天正文字号与行高 |
| **`Ctrl + 0`** | 瞬间复位聊天区字号到标准大小 |

---

## 🚀 用户日常使用入口（仅需 2 个文件）

日常使用无需接触任何底层代码，根目录提供两个面向用户的核心文件：

### 1. 日常启动：[`WorkBuddy-Launcher.exe`](WorkBuddy-Launcher.exe)
- **用途**：平时打开 WorkBuddy 请直接双击运行它。
- **功能**：自动拦截官方静默更新覆盖，带换肤自愈加载守护，启动无任何黑框。

### 2. 定制与管理：[`WorkBuddy-Tool.bat`](WorkBuddy-Tool.bat)（或 [`install.bat`](install.bat)）
- **用途**：换肤安装、改图标、开发者调试或卸载还原时的可视化菜单工具。
- **编码**：纯正 GBK (CP936) 编码与 CRLF 换行，支持原生 Windows CMD 交互。
- **菜单选项**：
  - `[1] 编译自愈启动器`：重新编译生成 WorkBuddy-Launcher.exe；
  - `[2] 注入皮肤补丁`：一键完整注入全屏毛玻璃、壁纸裁剪、字体缩放、哈希同步与图标全套功能；
  - `[3] 卸载换肤补丁`：完全还原为官方纯净未修改状态，无任何残留；
  - `[4] 开发者调试启动`：开放 9222 端口，允许 Chrome/Edge 通过 `chrome://inspect` 连接调试；
  - `[5] 退出`。

---

## 📁 核心目录结构

```text
WorkBuddy-skin/
├── WorkBuddy-Launcher.exe    # [日常双击] 自动守护自愈启动器
├── WorkBuddy-Tool.bat        # [配置管理] 菜单式一键管理工具 (GBK/CRLF)
├── install.bat               # 换肤一键快捷入口 (GBK/CRLF)
├── uninstall.bat             # 卸载还原快捷入口 (GBK/CRLF)
├── Launch-DevTools.bat       # 开发者 9222 调试启动器 (GBK/CRLF)
├── preview.jpg               # 全屏效果预览图
├── preview_menu.png          # 外观菜单效果预览图
├── icon.png                  # 高清替换图标原图
├── launcher_icon.ico         # 启动器专用高清图标
├── config/
│   ├── skin.css              # 核心精简全屏透视样式 (100% 外框锁死 + 字体缩放)
│   └── skin.js               # 裁剪器/外观面板/字体缩放控制/头像内联脚本
└── scripts/
    ├── apply_patch.js        # 自动化注入主调度器
    ├── patch.js              # ASAR 注入与 PE 哈希对齐引擎 (纯原生 0 依赖)
    ├── uninstall_patch.js    # 官方原装还原脚本
    ├── Launcher.cs           # 自愈启动器源码 (.NET C# 源码)
    └── build_launcher.bat    # 启动器编译脚本 (GBK/CRLF)
```
