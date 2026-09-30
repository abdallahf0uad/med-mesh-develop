# Agent Harness (systemd + nix)

This project uses systemd user units to run agents and related processes per worktree. This avoids containers while still providing isolation, lifecycle management, and logs. Nix provides a reproducible toolchain.

## Key Ideas

- One systemd user unit per process, scoped to a worktree
- Dynamic units (no predefined services)
- Shared port registry with file locking
- Optional Nix integration via `nix develop --command`

## Make Targets

```bash
make agent        # Interactive pi session
make app          # App server unit
make test         # Tests in transient unit
make playwright   # Playwright tests
make logs         # Tail logs for app unit
make stop         # Stop app unit
NIX=0 make agent  # Disable nix wrapper
```

## Direct Harness Usage

```bash
./scripts/agentctl.sh start -- --pty --nix
./scripts/agentctl.sh start -- --name=app --cmd="npm start" --port=EXPO:19000 --nix
./scripts/agentctl.sh run   -- --name=test --cmd="npm test" --nix
./scripts/agentctl.sh logs  -- --name=app
```

## Port Registry

Ports are assigned using a shared registry with `flock` locking. Each requested port name gets a stable allocation until it is reused.

- Registry location: `~/.local/state/medmesh/agent/port-registry.tsv`
- Format: `worktree_id name port`

## Environment

The harness sets:

- `AGENT_WORKTREE_ID`
- `AGENT_STATE_DIR`
- `AGENT_WORKTREE_ROOT`
- `XDG_CACHE_HOME`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`
- `NPM_CONFIG_CACHE`, `EXPO_HOME`

## Notes

- Requires an active systemd user session (`systemd-run --user`)
- Uses `nix develop` by default for Make targets
- `direnv` can auto-load `flake.nix` or `shell.nix` via `.envrc` (with `nix-direnv`)
