#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LABEL="com.workbuddy.cdp-skin"
PLIST_PATH="$HOME/Library/LaunchAgents/$LABEL.plist"
CDP_PORT=9342

SILENT=0
for arg in "$@"; do
    case "$arg" in
        --silent) SILENT=1 ;;
    esac
done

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
        if is_node22 "$cand"; then printf '%s\n' "$cand"; return 0; fi
    done

    for wb_dir in "$HOME/.workbuddy" "$HOME/.workbuddy-ai"; do
        local wb_root="$wb_dir/binaries/node/versions"
        if [ -d "$wb_root" ]; then
            while IFS= read -r dir; do
                [ -n "$dir" ] || continue
                for sub in "$dir/bin/node" "$dir/node"; do
                    if is_node22 "$sub"; then printf '%s\n' "$sub"; return 0; fi
                done
            done < <(ls -1d "$wb_root"/* 2>/dev/null | sort -r)
        fi
    done

    for pattern in \
        "$HOME/.nvm/versions/node/*/bin/node" \
        "$HOME/.fnm/node-versions/*/installation/bin/node"
    do
        while IFS= read -r cand; do
            if is_node22 "$cand"; then printf '%s\n' "$cand"; return 0; fi
        done < <(ls -1d $pattern 2>/dev/null | sort -r)
    done
    return 1
}

NODE_EXE="$(find_node22 || true)"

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

echo "[4/4] 清理 macOS GUI 环境变量..."
/bin/launchctl unsetenv WORKBUDDY_REMOTE_DEBUGGING_PORT 2>/dev/null || true

echo ""
echo "[完成] 已关闭换肤并实时恢复官方原版界面（未删除本地文件）。"
if [ "$SILENT" -eq 0 ]; then
    read -r -p "按回车键关闭窗口..." _
fi
exit 0
