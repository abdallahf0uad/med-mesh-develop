# Work Summary - Systemd + Nix Agent Harness

## Summary

Replaced the container-based pi workflow with a systemd user-unit harness and Makefile entrypoint. The new approach is dynamic, per-worktree, and integrates Nix for reproducible toolchains.

## Key Changes

- Removed container scripts and documentation
- Added systemd-based harness: `scripts/agentctl.sh`
- Added port registry with locking: `scripts/agent-ports.sh`
- Added Makefile entrypoint targets
- Updated docs to reflect systemd + nix flow

## Usage

```bash
make agent
make app
make test
make logs
```

## Notes

- Ports are allocated via a shared registry (`~/.local/state/medmesh/agent/port-registry.tsv`).
- Units are named per worktree and command name.
