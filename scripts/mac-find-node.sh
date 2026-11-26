#!/bin/bash
set -e

is_node22() {
    local exe="$1"
    [ -n "$exe" ] && [ -x "$exe" ] || return 1
    local ok
    ok="$("$exe" -p "parseInt(process.versions.node, 10) >= 22 ? '1' : '0'" 2>/dev/null || true)"
    [ "$ok" = "1" ]
}

# 1. Check PATH & common Homebrew / system locations
for cand in \
    "$(command -v node 2>/dev/null || true)" \
    "/opt/homebrew/bin/node" \
    "/usr/local/bin/node" \
    "$HOME/.volta/bin/node"
do
    if is_node22 "$cand"; then
        printf '%s\n' "$cand"
        exit 0
    fi
done

# 2. Check WorkBuddy bundled Node 22 (~/.workbuddy/binaries/node/versions/*)
WB_NODE_ROOT="$HOME/.workbuddy/binaries/node/versions"
if [ -d "$WB_NODE_ROOT" ]; then
    while IFS= read -r dir; do
        [ -n "$dir" ] || continue
        for sub in "$dir/bin/node" "$dir/node"; do
            if is_node22 "$sub"; then
                printf '%s\n' "$sub"
                exit 0
            fi
        done
    done < <(ls -1d "$WB_NODE_ROOT"/* 2>/dev/null | sort -r)
fi

# 3. Check nvm / fnm installations
for pattern in \
    "$HOME/.nvm/versions/node/*/bin/node" \
    "$HOME/.fnm/node-versions/*/installation/bin/node"
do
    while IFS= read -r cand; do
        if is_node22 "$cand"; then
            printf '%s\n' "$cand"
            exit 0
        fi
    done < <(ls -1d $pattern 2>/dev/null | sort -r)
done

exit 1
