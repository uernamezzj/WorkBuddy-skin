#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

NODE_EXE="$("$SCRIPT_DIR/mac-find-node.sh" 2>/dev/null || true)"
if [ -z "$NODE_EXE" ]; then
    exit 1
fi

CDP_PORT="$("$NODE_EXE" -e "const fs=require('fs');try{const c=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(c.port||9342)}catch{console.log(9342)}" "$REPO_DIR/config.json" 2>/dev/null || echo 9342)"
case "$CDP_PORT" in
    ''|*[!0-9]*) CDP_PORT=9342 ;;
esac

# Export CDP port to macOS GUI launchd session so launching WorkBuddy from Dock/Spotlight works seamlessly
/bin/launchctl setenv WORKBUDDY_REMOTE_DEBUGGING_PORT "$CDP_PORT" 2>/dev/null || true

exec "$NODE_EXE" "$REPO_DIR/src/cdp-daemon.mjs" --watch --port "$CDP_PORT"
