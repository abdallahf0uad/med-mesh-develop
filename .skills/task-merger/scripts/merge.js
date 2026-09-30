#!/usr/bin/env node

/**
 * Task Merger - Resolves merge conflicts in tasks.jsonl
 * Converts conflicts into structured verification and fix tasks
 */

const fs = require('fs');
const path = require('path');

// Import task tracker functions
const taskTrackerPath = path.join(__dirname, '../../task-tracker/scripts/tasks.js');
const { loadTasks, saveTasks, addTask, updateTask } = require(taskTrackerPath);

// Find the .tasks directory
let currentDir = __dirname;
while (currentDir !== path.parse(currentDir).root) {
  // Try .tasks first, then fallback to .tasks for migration
  const tasksDir = path.join(currentDir, '.tasks');
  const legacyDir = path.join(currentDir, '.tasks');
  
  if (fs.existsSync(tasksDir)) {
    var TASKS_DIR = tasksDir;
    break;
  } else if (fs.existsSync(tasksDir)) {
    var TASKS_DIR = tasksDir;
    break;
  }
  currentDir = path.dirname(currentDir);
}

const TASKS_FILE = path.join(TASKS_DIR, 'tasks.jsonl');

function detectGitConflicts(filePath) {
  if (!fs.existsSync(filePath)) return false;
  
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.includes('<<<<<<<') || 
         content.includes('=======') || 
         content.includes('>>>>>>>');
}

function parseConflictMarkers(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const conflicts = [];
  let currentConflict = null;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.startsWith('<<<<<<<')) {
      currentConflict = {
        start: i,
        leftBranch: line.replace('<<<<<<< ', '').trim() || 'HEAD',
        leftLines: [],
        rightLines: [],
        end: null
      };
    } else if (line === '=======') {
      if (currentConflict) {
        currentConflict.separator = i;
      }
    } else if (line.startsWith('>>>>>>>')) {
      if (currentConflict) {
        currentConflict.end = i;
        currentConflict.rightBranch = line.replace('>>>>>>> ', '').trim();
        conflicts.push(currentConflict);
        currentConflict = null;
      }
    } else if (currentConflict) {
      if (currentConflict.separator) {
        currentConflict.rightLines.push(line);
      } else {
        currentConflict.leftLines.push(line);
      }
    }
  }
  
  return conflicts;
}

function parseTaskLine(line) {
  if (!line.trim()) return null;
  try {
    return JSON.parse(line);
  } catch (e) {
    console.warn(`Invalid task line: ${line}`);
    return null;
  }
}

function analyzeTaskConflicts(conflicts, sourceBranch) {
  const analysis = {
    conflicts: [],
    modifiedTasks: [],
    deletedTasks: [],
    addedTasks: [],
    complexConflicts: []
  };
  
  for (const conflict of conflicts) {
    const leftTasks = conflict.leftLines
      .map(line => parseTaskLine(line))
      .filter(task => task !== null);
    
    const rightTasks = conflict.rightLines
      .map(line => parseTaskLine(line))
      .filter(task => task !== null);
    
    const leftTaskMap = new Map(leftTasks.map(t => [t.id, t]));
    const rightTaskMap = new Map(rightTasks.map(t => [t.id, t]));
    
    // Find conflicts on same tasks
    for (const [id, leftTask] of leftTaskMap) {
      if (rightTaskMap.has(id)) {
        const rightTask = rightTaskMap.get(id);
        
        if (JSON.stringify(leftTask) !== JSON.stringify(rightTask)) {
          analysis.conflicts.push({
            taskId: id,
            leftTask,
            rightTask,
            leftBranch: conflict.leftBranch,
            rightBranch: conflict.rightBranch || sourceBranch,
            changes: detectTaskChanges(leftTask, rightTask)
          });
        }
      } else {
        // Task deleted in right branch
        analysis.deletedTasks.push({
          taskId: id,
          task: leftTask,
          deletedIn: conflict.rightBranch || sourceBranch
        });
      }
    }
    
    // Find tasks added in right branch
    for (const [id, rightTask] of rightTaskMap) {
      if (!leftTaskMap.has(id)) {
        analysis.addedTasks.push({
          taskId: id,
          task: rightTask,
          addedIn: conflict.rightBranch || sourceBranch
        });
      }
    }
  }
  
  return analysis;
}

function detectTaskChanges(leftTask, rightTask) {
  const changes = {};
  const allKeys = new Set([...Object.keys(leftTask), ...Object.keys(rightTask)]);
  
  for (const key of allKeys) {
    const leftValue = leftTask[key];
    const rightValue = rightTask[key];
    
    if (JSON.stringify(leftValue) !== JSON.stringify(rightValue)) {
      changes[key] = {
        left: leftValue,
        right: rightValue,
        type: typeof leftValue === 'object' ? 'object' : 'primitive'
      };
    }
  }
  
  return changes;
}

function generateVerificationTasks(analysis, sourceBranch) {
  const timestamp = Date.now();
  const featureName = sourceBranch.replace(/^[^\/]+\//, '').replace(/[^a-zA-Z0-9]/g, '-');
  
  const verificationTask = {
    id: `verify-${featureName}-${timestamp}`,
    title: `Verify functionality after merge: ${featureName}`,
    description: generateVerificationDescription(analysis, sourceBranch),
    status: 'open',
    priority: 1,
    task_type: 'verify',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    metadata: {
      sourceBranch,
      conflictAnalysis: analysis,
      verificationType: 'merge'
    }
  };
  
  return [verificationTask];
}

function generateFixTasks(analysis, sourceBranch) {
  const timestamp = Date.now();
  const featureName = sourceBranch.replace(/^[^\/]+\//, '').replace(/[^a-zA-Z0-9]/g, '-');
  const fixTasks = [];
  
  // Generate fix tasks for each conflict
  for (const conflict of analysis.conflicts) {
    const priority = determineFixPriority(conflict.changes);
    const issueType = determineIssueType(conflict.changes);
    
    fixTasks.push({
      id: `fix-${featureName}-${conflict.taskId}-${timestamp}`,
      title: `Fix conflict in task ${conflict.taskId}: ${conflict.leftTask.title}`,
      description: generateFixDescription(conflict),
      status: 'open',
      priority,
      task_type: issueType,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      metadata: {
        sourceBranch,
        conflictId: conflict.taskId,
        originalTask: conflict.leftTask,
        conflictingTask: conflict.rightTask,
        changes: conflict.changes
      }
    });
  }
  
  return fixTasks;
}

function determineFixPriority(changes) {
  const criticalFields = ['status', 'priority'];
  const hasCriticalChange = Object.keys(changes).some(key => criticalFields.includes(key));
  
  if (hasCriticalChange) return 0; // Critical
  if (Object.keys(changes).length > 3) return 0; // Complex change
  
  return 1; // High but not critical
}

function determineIssueType(changes) {
  if (changes.status) return 'bug';
  if (changes.description && Object.keys(changes).length === 1) return 'task';
  return 'feature';
}

function generateVerificationDescription(analysis, sourceBranch) {
  let description = `## Merge Verification: ${sourceBranch}\n\n`;
  description += `This task was automatically generated to verify that the merge from \`${sourceBranch}\` works correctly.\n\n`;
  
  if (analysis.conflicts.length > 0) {
    description += `### Task Conflicts Resolved\n\n`;
    description += `The following task conflicts were resolved:\n\n`;
    for (const conflict of analysis.conflicts) {
      description += `- **${conflict.taskId}**: ${conflict.leftTask.title}\n`;
      description += `  - Status: ${conflict.leftTask.status} → ${conflict.rightTask.status}\n`;
      description += `  - Changes: ${Object.keys(conflict.changes).join(', ')}\n\n`;
    }
  }
  
  if (analysis.addedTasks.length > 0) {
    description += `### New Tasks Added\n\n`;
    description += `${analysis.addedTasks.length} new task(s) were added:\n\n`;
    for (const added of analysis.addedTasks) {
      description += `- **${added.taskId}**: ${added.task.title}\n`;
    }
    description += '\n';
  }
  
  if (analysis.deletedTasks.length > 0) {
    description += `### Tasks Removed\n\n`;
    description += `${analysis.deletedTasks.length} task(s) were removed:\n\n`;
    for (const deleted of analysis.deletedTasks) {
      description += `- **${deleted.taskId}**: ${deleted.task.title}\n`;
    }
    description += '\n';
  }
  
  description += `### Verification Checklist\n\n`;
  description += `- [ ] All new tasks are correctly formatted\n`;
  description += `- [ ] No task data is corrupted\n`;
  description += `- [ ] Task dependencies are still valid\n`;
  description += `- [ ] No duplicate tasks were created\n`;
  description += `- [ ] Task priorities are consistent\n`;
  description += `- [ ] Task statuses are appropriate\n\n`;
  
  description += `### How to Complete\n\n`;
  description += `1. Review all changes mentioned above\n`;
  description += `2. Test any affected functionality\n`;
  description += `3. Fix any issues found (create fix tasks if needed)\n`;
  description += `4. Mark this task as complete when verification passes\n\n`;
  
  description += `### Related Fix Tasks\n\n`;
  description += `Use \`./.skills/task-tracker/scripts/tasks.js list type=fix\` to see any fix tasks generated for this merge.\n\n`;
  
  return description;
}

function generateFixDescription(conflict) {
  let description = `## Task Conflict Resolution Required\n\n`;
  description += `**Task ID:** ${conflict.taskId}\n`;
  description += `**Title:** ${conflict.leftTask.title}\n\n`;
  
  description += `### Conflict Details\n\n`;
  description += `The same task has different versions between branches:\n\n`;
  
  description += `**Left Branch (${conflict.leftBranch}):**\n`;
  description += `- Status: ${conflict.leftTask.status}\n`;
  description += `- Priority: ${conflict.leftTask.priority}\n`;
  description += `- Type: ${conflict.leftTask.task_type}\n\n`;
  
  description += `**Right Branch (${conflict.rightBranch}):**\n`;
  description += `- Status: ${conflict.rightTask.status}\n`;
  description += `- Priority: ${conflict.rightTask.priority}\n`;
  description += `- Type: ${conflict.rightTask.task_type}\n\n`;
  
  description += `### Field Changes\n\n`;
  for (const [field, change] of Object.entries(conflict.changes)) {
    description += `**${field}:**\n`;
    description += `- Before: ${JSON.stringify(change.left)}\n`;
    description += `- After: ${JSON.stringify(change.right)}\n\n`;
  }
  
  description += `### Resolution Steps\n\n`;
  description += `1. Determine which version is correct or if both should be merged\n`;
  description += `2. Update the task in \`tasks.jsonl\` with the correct information\n`;
  description += `3. Verify the changes don't break functionality\n`;
  description += `4. Complete this fix task\n\n`;
  
  return description;
}

function resolveConflicts(options = {}) {
  const { sourceBranch = 'unknown', dryRun = false } = options;
  
  if (!detectGitConflicts(TASKS_FILE)) {
    console.log('No conflicts detected in tasks.jsonl');
    return { success: true, message: 'No conflicts found' };
  }
  
  console.log('Analyzing conflicts in tasks.jsonl...');
  
  const conflicts = parseConflictMarkers(TASKS_FILE);
  const analysis = analyzeTaskConflicts(conflicts, sourceBranch);
  
  console.log(`Found ${analysis.conflicts.length} task conflicts`);
  console.log(`${analysis.addedTasks.length} tasks added`);
  console.log(`${analysis.deletedTasks.length} tasks deleted`);
  
  // Generate tasks
  const verificationTasks = generateVerificationTasks(analysis, sourceBranch);
  const fixTasks = generateFixTasks(analysis, sourceBranch);
  
  console.log(`\nGenerated ${verificationTasks.length} verification task(s)`);
  console.log(`Generated ${fixTasks.length} fix task(s)`);
  
  if (dryRun) {
    console.log('\n=== DRY RUN - No changes made ===');
    return {
      success: true,
      analysis,
      generatedTasks: [...verificationTasks, ...fixTasks],
      dryRun: true
    };
  }
  
  // Load existing tasks and add new ones
  const existingTasks = loadTasks();
  
  // Remove conflict markers and clean up the file
  const content = fs.readFileSync(TASKS_FILE, 'utf-8');
  const cleanLines = content.split('\n')
    .filter(line => !line.startsWith('<<<<<<<') && 
                   line !== '======= ' && 
                   !line.startsWith('>>>>>>>'))
    .filter(line => line.trim());
  
  // Keep only non-conflict lines (the current resolution)
  const cleanTasks = cleanLines
    .map(line => parseTaskLine(line))
    .filter(task => task !== null);
  
  const allTasks = [...cleanTasks, ...verificationTasks, ...fixTasks];
  
  // Save the resolved file
  const cleanContent = allTasks.map(task => JSON.stringify(task)).join('\n');
  fs.writeFileSync(TASKS_FILE, cleanContent);
  
  console.log('\nConflicts resolved and tasks generated successfully!');
  console.log(`\nNext steps:`);
  console.log(`1. Review generated tasks: ./.skills/task-tracker/scripts/tasks.js list type=verify`);
  console.log(`2. Fix any issues: ./.skills/task-tracker/scripts/tasks.js list type=fix`);
  console.log(`3. Complete the merge: git add .tasks/tasks.jsonl && git commit`);
  
  return {
    success: true,
    analysis,
    generatedTasks: [...verificationTasks, ...fixTasks],
    resolvedTasks: cleanTasks.length
  };
}

function analyzeConflicts(sourceBranch) {
  if (!detectGitConflicts(TASKS_FILE)) {
    console.log('No conflicts detected in tasks.jsonl');
    return { success: true, message: 'No conflicts found' };
  }
  
  const conflicts = parseConflictMarkers(TASKS_FILE);
  const analysis = analyzeTaskConflicts(conflicts, sourceBranch);
  
  console.log('Conflict Analysis:');
  console.log(JSON.stringify(analysis, null, 2));
  
  return { success: true, analysis };
}

function createVerificationTasks(featureName, priority = 1) {
  const timestamp = Date.now();
  const cleanFeatureName = featureName.replace(/[^a-zA-Z0-9]/g, '-');
  
  const verificationTask = {
    id: `verify-${cleanFeatureName}-${timestamp}`,
    title: `Verify functionality: ${featureName}`,
    description: `Manual verification task for ${featureName}`,
    status: 'open',
    priority,
    task_type: 'verify',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  
  addTask(verificationTask);
  console.log(`Created verification task: ${verificationTask.id}`);
  
  return verificationTask;
}

// CLI interface
if (require.main === module) {
  const args = process.argv.slice(2);
  let sourceBranch = 'unknown';
  let verbose = false;
  
  // Parse arguments
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--source-branch' && i + 1 < args.length) {
      sourceBranch = args[i + 1];
      i++;
    } else if (args[i] === '--verbose') {
      verbose = true;
    }
  }
  
  const command = args.find(arg => arg.startsWith('--'))?.replace('--', '') || 'help';
  
  try {
    switch (command) {
      case 'resolve':
        const result = resolveConflicts({ sourceBranch, verbose });
        if (verbose) {
          console.log('\nDetailed result:', JSON.stringify(result, null, 2));
        }
        break;
        
      case 'analyze':
        analyzeConflicts(sourceBranch);
        break;
        
      case 'verify':
        const featureName = args.find(arg => !arg.startsWith('--')) || 'unknown';
        const priorityArg = args.find(arg => arg.startsWith('--priority=')) || '--priority=1';
        const priority = parseInt(priorityArg.split('=')[1]);
        createVerificationTasks(featureName, priority);
        break;
        
      default:
        console.log(`
Task Merger - Resolve merge conflicts in tasks.jsonl

Usage: node merge.js <command> [options]

Commands:
  resolve                 Resolve conflicts and generate tasks
  analyze                 Analyze conflicts without resolving
  verify <feature-name>   Create verification tasks

Options:
  --source-branch <name>  Specify the source branch name
  --priority <0-4>        Set task priority (for verify command)
  --verbose               Show detailed output

Examples:
  node merge.js resolve --source-branch user-auth
  node merge.js analyze --source-branch feature-xyz
  node merge.js verify user-auth --priority 1
        `);
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    if (verbose) console.error(error.stack);
    process.exit(1);
  }
}

module.exports = {
  detectGitConflicts,
  parseConflictMarkers,
  analyzeTaskConflicts,
  resolveConflicts,
  analyzeConflicts,
  generateVerificationTasks,
  generateFixTasks
};