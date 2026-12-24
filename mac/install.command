#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LABEL="com.workbuddy.cdp-skin"
PLIST_DIR="$HOME/Library/LaunchAgents"
PLIST_PATH="$PLIST_DIR/$LABEL.plist"
LOG_DIR="$HOME/Library/Logs/WorkBuddy-CDP-Skin"
CDP_PORT=9342

SILENT=0
DO_RESTART=0
for arg in "$@"; do
    case "$arg" in
        --silent) SILENT=1 ;;
        --restart) DO_RESTART=1 ;;
    esac
done

xattr -dr com.apple.quarantine "$REPO_DIR" 2>/dev/null || true
chmod +x "$REPO_DIR/mac/install.command" "$REPO_DIR/mac/uninstall.command" 2>/dev/null || true

is_node22() {
    local exe="$1"
    [ -n "$exe" ] && [ -x "$exe" ] || return 1
    local ok
    ok="$("$exe" -p "parseInt(process.versions.node, 10) >= 22 ? '1' : '0'" 2>/dev/null || true)"
    [ "$ok" = "1" ]
}

find_node22() {
    for cand in \
        "$(command -v node 2>/dev/null || true)" \
        "/opt/homebrew/bin/node" \
        "/usr/local/bin/node" \
        "$HOME/.volta/bin/node"
    do
        if is_node22 "$cand"; then
            printf '%s\n' "$cand"
            return 0
        fi
    done

    for wb_dir in "$HOME/.workbuddy" "$HOME/.workbuddy-ai"; do
        local wb_root="$wb_dir/binaries/node/versions"
        if [ -d "$wb_root" ]; then
            while IFS= read -r dir; do
                [ -n "$dir" ] || continue
                for sub in "$dir/bin/node" "$dir/node"; do
                    if is_node22 "$sub"; then
                        printf '%s\n' "$sub"
                        return 0
                    fi
                done
            done < <(ls -1d "$wb_root"/* 2>/dev/null | sort -r)
        fi
    done

    for pattern in \
        "$HOME/.nvm/versions/node/*/bin/node" \
        "$HOME/.fnm/node-versions/*/installation/bin/node"
    do
        while IFS= read -r cand; do
            if is_node22 "$cand"; then
                printf '%s\n' "$cand"
                return 0
            fi
        done < <(ls -1d $pattern 2>/dev/null | sort -r)
    done
    return 1
}

NODE_EXE="$(find_node22 || true)"
if [ -z "$NODE_EXE" ]; then
    echo "[WorkBuddy Skin] 未检测到 Node.js 22+ 运行时。"
    echo "请先安装 Node.js 22+（如 brew install node），或确认已安装新版 WorkBuddy 5.11.x+。"
    if [ "$SILENT" -eq 0 ]; then
        read -r -p "按回车键退出..." _
    fi
    exit 1
fi

echo "[1/4] 检测到可用 Node 22: $NODE_EXE"
echo "[2/4] 设置 macOS GUI 环境变量 WORKBUDDY_REMOTE_DEBUGGING_PORT=$CDP_PORT ..."
/bin/launchctl setenv WORKBUDDY_REMOTE_DEBUGGING_PORT "$CDP_PORT"

echo "[3/4] 注册登录静默自启 LaunchAgent ($PLIST_PATH) ..."
mkdir -p "$PLIST_DIR" "$LOG_DIR"

"$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --stop --port "$CDP_PORT" >/dev/null 2>&1 || true
UID_NUM="$(id -u)"
/bin/launchctl bootout "gui/$UID_NUM/$LABEL" >/dev/null 2>&1 || /bin/launchctl unload "$PLIST_PATH" >/dev/null 2>&1 || true

xml_escape() {
    printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'
}

NODE_ESC="$(xml_escape "$NODE_EXE")"
DAEMON_ESC="$(xml_escape "$REPO_DIR/src/cdp-daemon.mjs")"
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
        <string>$NODE_ESC</string>
        <string>$DAEMON_ESC</string>
        <string>--watch</string>
        <string>--port</string>
        <string>$CDP_PORT</string>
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
sleep 1

if [ "$DO_RESTART" -eq 1 ]; then
    for app in "/Applications/WorkBuddy.app" "$HOME/Applications/WorkBuddy.app" "/Applications/WorkBuddy AI.app" "$HOME/Applications/WorkBuddy AI.app"; do
        if [ -d "$app" ]; then
            osascript -e 'tell application "WorkBuddy" to quit' >/dev/null 2>&1 || true
            sleep 2
            pkill -x "WorkBuddy" >/dev/null 2>&1 || true
            sleep 1
            open --env "WORKBUDDY_REMOTE_DEBUGGING_PORT=$CDP_PORT" -a "$app" 2>/dev/null || WORKBUDDY_REMOTE_DEBUGGING_PORT="$CDP_PORT" open -a "$app"
            break
        fi
    done
fi

echo ""
echo "========================================================================"
echo "macOS 安装完成！请彻底退出 WorkBuddy (Cmd+Q) 并重新打开官方图标："
echo "  - 不会修改 app.asar，官方更新后依然有效"
echo "  - 快捷键 Cmd+Shift+S 可随时打开皮肤与壁纸裁剪面板"
echo "========================================================================"
if [ "$SILENT" -eq 0 ]; then
    read -r -p "按回车键关闭窗口..." _
fi
exit 0
