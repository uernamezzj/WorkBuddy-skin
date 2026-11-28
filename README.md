# WorkBuddy Skin · v5.0 纯 CDP 无侵入换肤

<p align="center">
  <img src="./assets/preview.jpg" alt="WorkBuddy CDP Skin 效果预览" width="100%" />
</p>

> **不改 `app.asar` · 免 `npm install` · 官方更新后依然有效 · 一键实时还原 · Windows & macOS 通用**

---

## 快速上手（3 步生效）

### Windows 用户

1. 把本文件夹解压到一个**固定位置**（以后别随便移动或删除）。
2. 双击 **`install.bat`**（自动配好环境 + 无黑框后台守护）。
3. 彻底退出 WorkBuddy 再重新点开官方图标，**1–2 秒内自动换肤**。

> 以后每次开机和正常点击官方 WorkBuddy 图标都会自动带着壁纸。  
> **恢复原版**：双击 **`uninstall.bat`**，不用重启软件立刻变回官方原版。

### macOS（苹果电脑）用户

苹果对群里/网上下载的脚本会做安全拦截，直接双击可能提示“无权限”，按下面拖进终端运行最稳：

1. 解压到固定文件夹（如「文稿」下）。
2. 打开自带 **「终端」**（按 `⌘ + 空格` 搜 `终端` 回车）。
3. 输入 `bash `（注意后面有空格），把 **`mac/install.command`** 拖进终端后回车。
4. 按 **`⌘ + Q` 彻底退出 WorkBuddy**，重新从程序坞点开官方图标即可生效。

> **恢复原版**：打开终端输入 `bash `，把 **`mac/uninstall.command`** 拖进去回车，立刻恢复原版。

---

## 常用功能与快捷键

| 功能 | Windows | macOS |
| :--- | :--- | :--- |
| **打开换肤 / 壁纸裁剪面板** | `Ctrl + Shift + S`（或点左下角头像菜单） | `⌘ + Shift + S`（或点左下角头像菜单） |
| **放大 / 缩小聊天字体** | `Ctrl + 鼠标滚轮` | `⌘ + 鼠标滚轮` |
| **恢复默认字体大小** | `Ctrl + 0` | `⌘ + 0` |

- **自定义壁纸 + 裁剪器**：面板内选图片支持拖拽框选、滚轮缩放、双击复位，会自动压缩适配屏幕，不爆显存。
- **毛玻璃 & 遮罩透明度**：实时调节；把模糊拉到 `0px` 可避开高斯模糊 GPU 卷积计算。
- **5.11.x 专属修复**：修复侧边栏全高滚轮滚动与收起残留遮罩，并恢复历史 `workdir` 文件夹分组悬停 `+` 新建任务按钮。
- **改文件热更新**：修改 `skins/skin.css`、`skins/skin.js` 或替换 `assets/wallpaper.webp` 后约 2 秒自动生效。

---

## 极简目录结构

```text
WorkBuddy-skin/
├── install.bat                 # Windows 一键开启换肤
├── uninstall.bat               # Windows 一键实时还原卸载
├── mac/
│   ├── install.command         # macOS 一键开启换肤
│   └── uninstall.command       # macOS 一键实时还原卸载
├── assets/
│   ├── preview.jpg             # 效果预览图
│   └── wallpaper.webp          # 默认壁纸
├── skins/
│   ├── skin.css                # 样式表
│   └── skin.js                 # 前端交互脚本
├── src/
│   └── cdp-daemon.mjs          # 零依赖核心守护程序（复用 WorkBuddy 内置 Node 22）
└── README.md
```

---

## 常见问题

- **装完没看到壁纸？** 先彻底退出 WorkBuddy（Win 看右下角托盘右键退出，Mac 按 `⌘ + Q`）再重开一次。
- **挪动了文件夹位置？** 去新位置重新跑一遍 `install.bat`（Mac 跑 `mac/install.command`）即可。
- **安全说明**：仅通过本机回环 `127.0.0.1:9342`（`WORKBUDDY_REMOTE_DEBUGGING_PORT`）注入页面，不修改任何安装文件；运行卸载脚本即刻关闭端口。

**出了任何问题、报错或不会装，直接截图找群主！**  
开源协议：[MIT](./LICENSE)
