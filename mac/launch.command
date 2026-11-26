#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LOG_DIR="$HOME/Library/Logs/WorkBuddy-CDP-Skin"

xattr -dr com.apple.quarantine "$REPO_DIR" 2>/dev/null || true
chmod +x "$REPO_DIR/scripts/mac-find-node.sh" "$REPO_DIR/scripts/mac-daemon.sh" \
         "$REPO_DIR/mac/install.command" "$REPO_DIR/mac/uninstall.command" "$REPO_DIR/mac/launch.command" 2>/dev/null || true

NODE_EXE="$("$REPO_DIR/scripts/mac-find-node.sh" 2>/dev/null || true)"
if [ -z "$NODE_EXE" ]; then
    echo "[错误] 未检测到 Node.js 22+ 运行时。"
    read -r -p "按回车键退出..." _
    exit 1
fi

CDP_PORT="$("$NODE_EXE" -e "const fs=require('fs');try{const c=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(c.port||9342)}catch{console.log(9342)}" "$REPO_DIR/config.json" 2>/dev/null || echo 9342)"
case "$CDP_PORT" in
    ''|*[!0-9]*) CDP_PORT=9342 ;;
esac

WB_APP=""
for app in "/Applications/WorkBuddy.app" "$HOME/Applications/WorkBuddy.app" "/Applications/WorkBuddy AI.app" "$HOME/Applications/WorkBuddy AI.app"; do
    if [ -d "$app" ]; then
        WB_APP="$app"
        break
    fi
done

if [ -z "$WB_APP" ]; then
    echo "[错误] 未在 /Applications 或 ~/Applications 中找到 WorkBuddy.app。"
    read -r -p "按回车键退出..." _
    exit 1
fi

echo "[1/2] 确保后台 CDP 守护进程运行中..."
mkdir -p "$LOG_DIR"
nohup "$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --watch --port "$CDP_PORT" >>"$LOG_DIR/launchd.log" 2>&1 </dev/null &

echo "[2/2] 以 CDP 调试端口 $CDP_PORT 启动 WorkBuddy..."
/bin/launchctl setenv WORKBUDDY_REMOTE_DEBUGGING_PORT "$CDP_PORT" 2>/dev/null || true
open --env "WORKBUDDY_REMOTE_DEBUGGING_PORT=$CDP_PORT" -a "$WB_APP" 2>/dev/null || WORKBUDDY_REMOTE_DEBUGGING_PORT="$CDP_PORT" open -a "$WB_APP"
exit 0
