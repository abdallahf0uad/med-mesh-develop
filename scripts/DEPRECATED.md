# Deprecated Scripts

This directory contains scripts that were used for legacy GitHub synchronization. These scripts are **deprecated** and should not be used.

## Deprecated Scripts

- `sync_github_task.sh` - GitHub sync orchestrator
- `lib/task_sync.sh` - Sync utilities
- `reset-project.js` - Project reset utility (may still be useful)

## New Workflow

Use the **issues-tracker** skill to manage issues:

```bash
/skill:issues-tracker
```

Or directly via the script:
```bash
.pi/skills/issues-tracker/scripts/issues.js list status=open
```

## Migration

Issues are now stored in `.tasks/tasks.jsonl` in JSON Lines format. This is a simple, git-friendly format that doesn't require any external tools or daemons.
