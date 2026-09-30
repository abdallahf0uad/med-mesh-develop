---
name: task-tracker
description: Manage project tasks stored in .tasks/tasks.jsonl. List, filter, show details, export to markdown, and update task status.
---

# Task Tracker

This skill manages project tasks stored in `.tasks/tasks.jsonl` (JSON Lines format). Use this when you need to:
- List tasks with filtering by status, type, or priority
- Show detailed information about a specific task
- Export tasks to markdown format
- Check task statistics
- Update task status or other fields

## Branch Conflicts

When working across branches, you may encounter merge conflicts in `tasks.jsonl`. Use the `task-merger` skill to resolve these conflicts:

```bash
./.skills/task-merger/scripts/merge.js --resolve
```

The task-merger will analyze conflicts and generate verification/fix tasks as needed.

## Available Commands

**List tasks:**
```bash
./scripts/tasks.js list [status=open|closed] [type=bug|feature|task] [priority=0-4]
```

**Show task details:**
```bash
./scripts/tasks.js show <task-id>
```

**Export to markdown:**
```bash
./scripts/tasks.js export
```

**Show statistics:**
```bash
./scripts/tasks.js summary
```

## Examples

```bash
# Show all open high-priority tasks
./scripts/tasks.js list status=open priority=1

# Show details of a specific task
./scripts/tasks.js show task-123

# Export all tasks to markdown
./scripts/tasks.js export > TASKS.md

# Get a quick summary
./scripts/tasks.js summary
```

## Task Structure

Tasks are stored as JSON objects with:
- `id`: Unique identifier (e.g., `task-123`)
- `title`: Task title
- `description`: Detailed description (markdown)
- `status`: `open` or `closed`
- `priority`: `0` (critical) to `4` (backlog)
- `task_type`: `bug`, `feature`, `task`, `epic`, or `chore`
- `created_at`: ISO timestamp
- `updated_at`: ISO timestamp
- `closed_at`: ISO timestamp (when closed)
- `dependencies`: Array of dependency relationships
- `notes`: Additional notes (optional)

## Updating Tasks Programmatically

The script can also be used as a Node module:

```javascript
const { getTask, updateTask } = require('./scripts/tasks.js');

// Get a task
const task = getTask('task-123');

// Update a task
updateTask('task-123', { status: 'closed' });
```

## Workflow

1. **Check what's open**: `./scripts/tasks.js list status=open`
2. **Pick a task**: Note the task ID
3. **Show details**: `./scripts/tasks.js show <id>`
4. **Work on it**: Implement, test, document
5. **Update status**: Use the Node module API to update

## Data Location

- Tasks file: `.tasks/tasks.jsonl`
- Backups: `.tasks/sync/backups/`
- Sync log: `.tasks/sync/sync.log`
- Conflicts: `.tasks/sync/conflicts.json`
