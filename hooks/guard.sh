#!/bin/sh
input=$(cat)

if [ -z "$CLAUDE_PLUGIN_DATA" ]; then
  echo "agent-company: CLAUDE_PLUGIN_DATA is not set, so the guard cannot work. Update Claude Code or disable the plugin." >&2
  exit 2
fi

sessions="$CLAUDE_PLUGIN_DATA/sessions"
session=$(printf '%s' "$input" | grep -oE '"session_id" *: *"[A-Za-z0-9_-]+"' | head -n 1 | sed 's/.*"\([^"]*\)"$/\1/')

if [ "$1" = "open" ]; then
  mkdir -p "$sessions" && find "$sessions" -type f -mtime +30 -delete && touch "$sessions/$session"
  exit
fi

if [ ! -f "$sessions/$session" ]; then
  printf '%s' "$input" | grep -qE '"agent_type" *: *"agent-company:' || exit 0
fi

if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)' 2>/dev/null; then
  echo "agent-company needs Node 22.18 or newer on PATH for its safety guard. Install it, or disable the plugin." >&2
  exit 2
fi

printf '%s' "$input" | node "$(dirname "$0")/../src/guard/main.ts"
