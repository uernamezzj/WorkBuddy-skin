#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LABEL="com.workbuddy.cdp-skin"
PLIST_PATH="$HOME/Library/LaunchAgents/$LABEL.plist"

SILENT=0
for arg in "$@"; do
    case "$arg" in
        --silent) SILENT=1 ;;
    esac
done

NODE_EXE="$("$REPO_DIR/scripts/mac-find-node.sh" 2>/dev/null || true)"
CDP_PORT=9342
if [ -n "$NODE_EXE" ]; then
    CDP_PORT="$("$NODE_EXE" -e "const fs=require('fs');try{const c=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(c.port||9342)}catch{console.log(9342)}" "$REPO_DIR/config.json" 2>/dev/null || echo 9342)"
fi
case "$CDP_PORT" in
    ''|*[!0-9]*) CDP_PORT=9342 ;;
esac

echo "[1/4] 卸载登录自启 LaunchAgent..."
UID_NUM="$(id -u)"
/bin/launchctl bootout "gui/$UID_NUM/$LABEL" >/dev/null 2>&1 || /bin/launchctl unload "$PLIST_PATH" >/dev/null 2>&1 || true
if [ -f "$PLIST_PATH" ]; then
    rm -f "$PLIST_PATH"
fi

echo "[2/4] 停止后台 CDP 守护进程..."
if [ -n "$NODE_EXE" ]; then
    "$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --stop --port "$CDP_PORT" || true
fi

echo "[3/4] 实时还原正在运行窗口的官方原版外观..."
if [ -n "$NODE_EXE" ]; then
    "$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --revert --port "$CDP_PORT" || true
fi

echo "[4/4] 清理 macOS GUI 环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT..."
/bin/launchctl unsetenv WORKBUDDY_REMOTE_DEBUGGING_PORT 2>/dev/null || true

echo ""
echo "[完成] 已关闭 CDP 换肤模式并还原为原版界面（未删除本地项目文件）。"
if [ "$SILENT" -eq 0 ]; then
    read -r -p "按回车键关闭窗口..." _
fi
exit 0
