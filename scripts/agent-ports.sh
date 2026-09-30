#!/bin/bash
# Allocate a port from a shared registry with flock

set -euo pipefail

REGISTRY=""
WORKTREE_ID=""
NAME=""
DEFAULT_PORT=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --registry=*)
      REGISTRY="${1#--registry=}"
      shift
      ;;
    --worktree=*)
      WORKTREE_ID="${1#--worktree=}"
      shift
      ;;
    --name=*)
      NAME="${1#--name=}"
      shift
      ;;
    --default=*)
      DEFAULT_PORT="${1#--default=}"
      shift
      ;;
    *)
      echo "Usage: agent-ports.sh --registry=FILE --worktree=ID --name=NAME --default=PORT"
      exit 1
      ;;
  esac
done

if [[ -z "$REGISTRY" || -z "$WORKTREE_ID" || -z "$NAME" ]]; then
  echo "Error: missing required args"
  exit 1
fi

REGISTRY_DIR="$(dirname "$REGISTRY")"
mkdir -p "$REGISTRY_DIR"

touch "$REGISTRY"

lock_fd=9
exec {lock_fd}>"$REGISTRY.lock"
flock -x "$lock_fd"

port_free() {
  local port="$1"
  if command -v python3 >/dev/null 2>&1; then
    python3 - <<'PY' "$port"
import socket, sys
port = int(sys.argv[1])
s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
try:
    s.bind(("127.0.0.1", port))
    s.close()
    sys.exit(0)
except OSError:
    sys.exit(1)
PY
    return $?
  fi

  if command -v ss >/dev/null 2>&1; then
    if ss -ltn "sport = :$port" | tail -n +2 | grep -q .; then
      return 1
    fi
    return 0
  fi

  return 0
}

existing_port=""
if [[ -s "$REGISTRY" ]]; then
  existing_port=$(awk -v w="$WORKTREE_ID" -v n="$NAME" '$1==w && $2==n {print $3}' "$REGISTRY" | tail -n 1 || true)
fi

if [[ -n "$existing_port" ]]; then
  if port_free "$existing_port"; then
    echo "$existing_port"
    exit 0
  fi
fi

used_ports=""
if [[ -s "$REGISTRY" ]]; then
  used_ports=$(awk '{print $3}' "$REGISTRY" | sort -n | uniq)
fi

is_used() {
  local port="$1"
  if echo "$used_ports" | grep -qx "$port"; then
    return 0
  fi
  return 1
}

selected=""
if [[ -n "$DEFAULT_PORT" ]]; then
  if ! is_used "$DEFAULT_PORT" && port_free "$DEFAULT_PORT"; then
    selected="$DEFAULT_PORT"
  fi
fi

if [[ -z "$selected" ]]; then
  for port in $(seq 30000 39999); do
    if is_used "$port"; then
      continue
    fi
    if port_free "$port"; then
      selected="$port"
      break
    fi
  done
fi

if [[ -z "$selected" ]]; then
  echo "Error: no free ports available" >&2
  exit 1
fi

# rewrite registry without old entry, then append
TMP_FILE="${REGISTRY}.tmp"
if [[ -s "$REGISTRY" ]]; then
  awk -v w="$WORKTREE_ID" -v n="$NAME" '!( $1==w && $2==n )' "$REGISTRY" > "$TMP_FILE"
else
  : > "$TMP_FILE"
fi

echo "$WORKTREE_ID $NAME $selected" >> "$TMP_FILE"
mv "$TMP_FILE" "$REGISTRY"

echo "$selected"
