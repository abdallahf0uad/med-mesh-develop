# Development & Issue Tracking

## Running Agent Harness

The agent harness runs pi and related processes as **systemd user units** with a shared port registry and optional Nix toolchain.

### Quick Start

```bash
make agent
```

### Examples

```bash
make agent                   # Interactive mode
make app                     # App server unit
make test                    # Run tests in transient unit
make logs                    # Tail logs
```

**Full documentation:** [docs/AGENT_SYSTEMD.md](docs/AGENT_SYSTEMD.md)

## Issue Tracking

This project uses a JSON Lines format (`.tasks/tasks.jsonl`) for issue tracking.

## Quick Reference

**List issues with filters:**
```bash
./.pi/skills/issues-tracker/scripts/issues.js list status=open priority=1
```

**Show issue details:**
```bash
./.pi/skills/issues-tracker/scripts/issues.js show pouchdb-18
```

**Export to markdown:**
```bash
./.pi/skills/issues-tracker/scripts/issues.js export > ISSUES.md
```

**Show statistics:**
```bash
./.pi/skills/issues-tracker/scripts/issues.js summary
```

## Issue Fields

- **id**: Unique identifier (e.g., `pouchdb-18`)
- **title**: Issue title
- **description**: Detailed description (markdown)
- **status**: `open` or `closed`
- **priority**: `0` (critical) to `4` (backlog)
- **issue_type**: `bug`, `feature`, `task`, `epic`, or `chore`
- **created_at/updated_at**: ISO timestamps

## Workflow

1. List open issues: `./.pi/skills/issues-tracker/scripts/issues.js list status=open`
2. Review details: `./.pi/skills/issues-tracker/scripts/issues.js show <id>`
3. Run agent: `make agent`
4. Work on issue
5. Update status programmatically via the Node module

## Data Location

- Tasks: `.tasks/tasks.jsonl`
- Backups: `.tasks/sync/backups/`
- Sync log: `.tasks/sync/sync.log`

## Documentation

- **[AGENT_SYSTEMD.md](docs/AGENT_SYSTEMD.md)** - systemd + nix agent harness
- **[QUICK_START.md](docs/QUICK_START.md)** - Quick reference
- **[README.md](README.md)** - Project overview

## Commit Format

Use a multiline commit format with agent identity and context on the last line.

Format:
```
<summary>

- <change 1>
- <change 2>

agent: <agent-name> | worktree: <path-under-.worktrees> | via: <direct|takopi|...>
```

Rules:
- First line is a short summary (imperative, <=72 chars)
- Optional bullet list of changes
- Last line must include `agent`, `worktree`, and `via`
- If a `ctx:` line exists in chat (e.g., `ctx: med-mesh @260202/infra`), use that worktree value and set `via: takopi`
