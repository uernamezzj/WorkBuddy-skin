#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LABEL="com.workbuddy.cdp-skin"
PLIST_DIR="$HOME/Library/LaunchAgents"
PLIST_PATH="$PLIST_DIR/$LABEL.plist"
LOG_DIR="$HOME/Library/Logs/WorkBuddy-CDP-Skin"

SILENT=0
DO_RESTART=0
for arg in "$@"; do
    case "$arg" in
        --silent) SILENT=1 ;;
        --restart) DO_RESTART=1 ;;
    esac
done

xattr -dr com.apple.quarantine "$REPO_DIR" 2>/dev/null || true
chmod +x "$REPO_DIR/scripts/mac-find-node.sh" "$REPO_DIR/scripts/mac-daemon.sh" \
         "$REPO_DIR/mac/install.command" "$REPO_DIR/mac/uninstall.command" "$REPO_DIR/mac/launch.command" 2>/dev/null || true

NODE_EXE="$("$REPO_DIR/scripts/mac-find-node.sh" 2>/dev/null || true)"
if [ -z "$NODE_EXE" ]; then
    echo "[WorkBuddy CDP Skin] 未检测到 Node.js 22+ 运行时。"
    echo "请先安装 Node.js 22+（如 brew install node），或确认已安装新版 WorkBuddy 5.11.x+。"
    if [ "$SILENT" -eq 0 ]; then
        read -r -p "按回车键退出..." _
    fi
    exit 1
fi

CDP_PORT="$("$NODE_EXE" -e "const fs=require('fs');try{const c=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(c.port||9342)}catch{console.log(9342)}" "$REPO_DIR/config.json" 2>/dev/null || echo 9342)"
case "$CDP_PORT" in
    ''|*[!0-9]*) CDP_PORT=9342 ;;
esac

echo "[1/4] 检测到可用 Node 22: $NODE_EXE"

echo "[2/4] 写入 macOS GUI 环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT=$CDP_PORT ..."
/bin/launchctl setenv WORKBUDDY_REMOTE_DEBUGGING_PORT "$CDP_PORT"

echo "[3/4] 注册登录静默自启 LaunchAgent ($PLIST_PATH) ..."
mkdir -p "$PLIST_DIR" "$LOG_DIR"

"$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --stop --port "$CDP_PORT" >/dev/null 2>&1 || true
UID_NUM="$(id -u)"
/bin/launchctl bootout "gui/$UID_NUM/$LABEL" >/dev/null 2>&1 || /bin/launchctl unload "$PLIST_PATH" >/dev/null 2>&1 || true

xml_escape() {
    printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'
}

DAEMON_SH_ESC="$(xml_escape "$REPO_DIR/scripts/mac-daemon.sh")"
REPO_DIR_ESC="$(xml_escape "$REPO_DIR")"
LOG_OUT_ESC="$(xml_escape "$LOG_DIR/launchd.log")"

cat > "$PLIST_PATH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$LABEL</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/bash</string>
        <string>$DAEMON_SH_ESC</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$REPO_DIR_ESC</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$LOG_OUT_ESC</string>
    <key>StandardErrorPath</key>
    <string>$LOG_OUT_ESC</string>
</dict>
</plist>
EOF

echo "[4/4] 启动后台 CDP 自动换肤守护进程..."
/bin/launchctl bootstrap "gui/$UID_NUM" "$PLIST_PATH" 2>/dev/null || /bin/launchctl load -w "$PLIST_PATH"
sleep 2

echo ""
echo "[状态检查]"
"$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --status --port "$CDP_PORT" || true

find_workbuddy_app() {
    for app in "/Applications/WorkBuddy.app" "$HOME/Applications/WorkBuddy.app" "/Applications/WorkBuddy AI.app" "$HOME/Applications/WorkBuddy AI.app"; do
        if [ -d "$app" ]; then
            printf '%s\n' "$app"
            return 0
        fi
    done
    return 1
}

if [ "$DO_RESTART" -eq 1 ]; then
    WB_APP="$(find_workbuddy_app || true)"
    if [ -n "$WB_APP" ]; then
        echo ""
        echo "[重启 WorkBuddy] 正在以 CDP 模式重启: $WB_APP"
        osascript -e 'tell application "WorkBuddy" to quit' >/dev/null 2>&1 || true
        sleep 2
        pkill -x "WorkBuddy" >/dev/null 2>&1 || true
        sleep 1
        open --env "WORKBUDDY_REMOTE_DEBUGGING_PORT=$CDP_PORT" -a "$WB_APP" 2>/dev/null || WORKBUDDY_REMOTE_DEBUGGING_PORT="$CDP_PORT" open -a "$WB_APP"
    fi
fi

echo ""
echo "========================================================================"
echo "macOS 安装完成！后续直接从程序坞/聚焦搜索打开官方 WorkBuddy 即可自动换肤："
echo "  - 不会修改 app.asar，官方更新后依然有效"
echo "  - 快捷键 Cmd+Shift+S 可随时打开皮肤与壁纸裁剪设置面板"
echo "  - 若安装前 WorkBuddy 已在运行，请彻底退出 (Cmd+Q) 后重新打开"
echo "========================================================================"
if [ "$SILENT" -eq 0 ]; then
    read -r -p "按回车键关闭窗口..." _
fi
exit 0
