#!/bin/bash
# Dynamic agent/process runner using systemd user units

set -euo pipefail

ACTION="start"
NAME="agent"
CMD=""
ENV_ARGS=()
PORTS=()
USE_PTY=false
USE_NIX=false
NIX_CMD=""
WAIT=false

if [[ $# -gt 0 && "$1" != --* ]]; then
  ACTION="$1"
  shift
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --name=*)
      NAME="${1#--name=}"
      shift
      ;;
    --cmd=*)
      CMD="${1#--cmd=}"
      shift
      ;;
    --env=*)
      ENV_ARGS+=("${1#--env=}")
      shift
      ;;
    --port=*)
      PORTS+=("${1#--port=}")
      shift
      ;;
    --pty)
      USE_PTY=true
      shift
      ;;
    --nix)
      USE_NIX=true
      shift
      ;;
    --nix-shell=*)
      USE_NIX=true
      NIX_CMD="${1#--nix-shell=}"
      shift
      ;;
    --wait)
      WAIT=true
      shift
      ;;
    --)
      shift
      CMD="$*"
      break
      ;;
    *)
      if [[ -z "$CMD" ]]; then
        CMD="$1"
      else
        CMD="$CMD $1"
      fi
      shift
      ;;
  esac
done

if ! command -v systemd-run >/dev/null 2>&1; then
  echo "Error: systemd-run not found. This harness requires a systemd user session." >&2
  exit 1
fi

PROJECT_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
PROJECT_ROOT="$(cd "$PROJECT_ROOT" && pwd -P)"
HASH_CMD="sha1sum"
if ! command -v sha1sum >/dev/null 2>&1; then
  HASH_CMD="shasum"
fi
WORKTREE_ID="$(printf '%s' "$PROJECT_ROOT" | $HASH_CMD | awk '{print $1}' | cut -c1-8)"
UID_NUM="$(id -u)"

STATE_BASE="${XDG_STATE_HOME:-$HOME/.local/state}/medmesh/agent"
REGISTRY_FILE="$STATE_BASE/port-registry.tsv"
mkdir -p "$STATE_BASE"

RUNTIME_DIR="/run/user/${UID_NUM}/medmesh-agent-${WORKTREE_ID}"
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/medmesh-agent-${WORKTREE_ID}"
mkdir -p "$RUNTIME_DIR" "$STATE_DIR"

UNIT_NAME="agent-${WORKTREE_ID}-${NAME}"
ENV_FILE="$STATE_DIR/${NAME}.env"

if [[ -z "$CMD" ]]; then
  CMD="pi"
fi

if [[ "$USE_NIX" = true ]]; then
  if [[ -z "$NIX_CMD" ]]; then
    NIX_CMD="nix develop --command"
  fi
  CMD="${NIX_CMD} ${CMD}"
fi

# base env
cat > "$ENV_FILE" <<EOF_ENV
AGENT_WORKTREE_ID=$WORKTREE_ID
AGENT_STATE_DIR=$STATE_DIR
AGENT_WORKTREE_ROOT=$PROJECT_ROOT
XDG_CACHE_HOME=$STATE_DIR/cache
XDG_CONFIG_HOME=$STATE_DIR/config
XDG_DATA_HOME=$STATE_DIR/data
NPM_CONFIG_CACHE=$STATE_DIR/npm-cache
EXPO_HOME=$STATE_DIR/expo
EOF_ENV

for env_kv in "${ENV_ARGS[@]}"; do
  echo "$env_kv" >> "$ENV_FILE"
done

if [[ ${#PORTS[@]} -gt 0 ]]; then
  for entry in "${PORTS[@]}"; do
    if [[ "$entry" != *:* ]]; then
      echo "Error: --port expects NAME:DEFAULT (got '$entry')" >&2
      exit 1
    fi
    PORT_NAME="${entry%%:*}"
    PORT_DEFAULT="${entry#*:}"
    PORT_VALUE=$("$PROJECT_ROOT/scripts/agent-ports.sh" --registry="$REGISTRY_FILE" --worktree="$WORKTREE_ID" --name="$PORT_NAME" --default="$PORT_DEFAULT")
    echo "${PORT_NAME}_PORT=${PORT_VALUE}" >> "$ENV_FILE"
  done
fi

SYSTEMD_ARGS=(
  --user
  --unit="$UNIT_NAME"
  --property=WorkingDirectory="$PROJECT_ROOT"
  --property=RuntimeDirectory="medmesh-agent-${WORKTREE_ID}"
  --property=RuntimeDirectoryMode=0700
  --property=StateDirectory="medmesh-agent-${WORKTREE_ID}"
  --property=StateDirectoryMode=0700
  --property=PrivateTmp=yes
  --property=NoNewPrivileges=yes
  --property=ProtectSystem=full
  --property=KillMode=process
  --property=TimeoutStopSec=10
  --collect
  --property=EnvironmentFile="$ENV_FILE"
)

case "$ACTION" in
  start)
    echo "Starting unit: $UNIT_NAME"
    if [[ "$USE_PTY" = true ]]; then
      exec systemd-run "${SYSTEMD_ARGS[@]}" --pty bash -lc "$CMD"
    fi
    if [[ "$WAIT" = true ]]; then
      exec systemd-run "${SYSTEMD_ARGS[@]}" --wait bash -lc "$CMD"
    fi
    systemd-run "${SYSTEMD_ARGS[@]}" bash -lc "$CMD"
    ;;
  run)
    if [[ "$USE_PTY" = true ]]; then
      exec systemd-run "${SYSTEMD_ARGS[@]}" --pty --wait bash -lc "$CMD"
    fi
    exec systemd-run "${SYSTEMD_ARGS[@]}" --wait bash -lc "$CMD"
    ;;
  stop)
    systemctl --user stop "$UNIT_NAME"
    ;;
  status)
    systemctl --user status "$UNIT_NAME"
    ;;
  logs)
    journalctl --user -u "$UNIT_NAME" -f
    ;;
  *)
    echo "Usage: agentctl.sh [start|run|stop|status|logs] [--name=NAME] [--cmd=CMD] [--env=K=V] [--port=NAME:DEFAULT] [--pty] [--nix|--nix-shell=CMD] [--wait] [-- CMD...]" >&2
    exit 1
    ;;
  esac
