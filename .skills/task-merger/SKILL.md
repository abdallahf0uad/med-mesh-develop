---
name: task-merger
description: Resolve merge conflicts in tasks.jsonl by analyzing conflicts and generating verification/fix tasks.
---

# Task Merger

This skill handles merge conflicts in the task management system by converting conflicts into structured work items. Use this when you encounter merge conflicts in `tasks.jsonl` after merging branches.

## When to Use

Run this skill after a git merge when you have conflicts in the tasks file:

```bash
git merge feature-branch
# If conflicts in .tasks/tasks.jsonl...
./.skills/task-merger/scripts/merge.js --resolve
```

## Available Commands

**Resolve current conflicts:**
```bash
./scripts/merge.js --resolve [--source-branch <branch>]
```

**Analyze conflicts without resolving:**
```bash
./scripts/merge.js --analyze [--source-branch <branch>]
```

**Generate verification tasks:**
```bash
./scripts/merge.js --verify <feature-name> [--priority <level>]
```

## Workflow

1. **Standard Git Merge**:
   ```bash
   git merge feature-branch
   ```

2. **Detect Conflicts**: If `tasks.jsonl` has conflicts, continue...

3. **Run Conflict Resolver**:
   ```bash
   ./.skills/task-merger/scripts/merge.js --resolve --source-branch feature-branch
   ```

4. **Generated Tasks**: The script creates:
   - **Verification tasks**: `verify-<feature-name>-<timestamp>`
   - **Fix tasks**: `fix-<feature-name>-<issue>-<timestamp>`

5. **Complete Merge**:
   ```bash
   git add .tasks/tasks.jsonl
   git commit -m "Merge feature-branch and resolve task conflicts"
   ```

6. **Process Generated Tasks**:
   ```bash
   # Work on verification tasks first
   ./.skills/task-tracker/scripts/tasks.js list status=open type=verify
   # Then fix any issues found
   ./.skills/task-tracker/scripts/tasks.js list status=open type=fix
   ```

## Generated Task Types

### Verification Tasks
- **ID Format**: `verify-<feature-name>-<timestamp>`
- **Priority**: 1 (high)
- **Type**: `verify`
- **Purpose**: Verify that merged functionality works correctly

### Fix Tasks  
- **ID Format**: `fix-<feature-name>-<issue>-<timestamp>`
- **Priority**: 0 (critical) or 1 (high)
- **Type**: `fix`
- **Purpose**: Address specific issues discovered during verification

## Recursive Resolution

The merger supports recursive conflict resolution:

1. **Complete verification tasks** first
2. **Fix tasks** auto-generated as issues are discovered
3. **Process continues** until all verification tasks pass
4. **Each fix** can generate additional verification tasks
5. **Loop continues** until system stabilizes

## Conflict Analysis

The merger analyzes several types of conflicts:

- **Same task, different states** (e.g., open vs closed)
- **Modified fields** (priority, description, type)
- **Added vs deleted** tasks
- **Dependency changes** between tasks

## Configuration

Create `.tasks/merge-config.json` to customize behavior:

```json
{
  "default_priority": 1,
  "verification_timeout": "24h",
  "auto_archive_completed": true,
  "conflict_resolution_strategy": "preserve_both"
}
```

## Examples

```bash
# Simple resolution with auto-detection
./scripts/merge.js --resolve

# Specify source branch for better reporting
./scripts/merge.js --resolve --source-branch user-auth

# Just analyze without making changes
./scripts/merge.js --analyze --source-branch user-auth

# Generate verification tasks for a completed merge
./scripts/merge.js --verify user-auth --priority 0
```

## Integration with Task Tracker

The task-merger integrates seamlessly with the task-tracker:

- Uses the same task format and storage
- Generates tasks that appear in normal task listings
- Follows the same priority and status conventions
- Can be filtered by task type (verify, fix, etc.)

## Error Handling

The merger provides detailed error reporting:

- **Conflict details**: What exactly conflicted
- **Resolution suggestions**: Recommended actions
- **Task generation report**: What tasks were created
- **Merge status**: Success/failure with reasons

Run with `--verbose` for detailed debugging information.