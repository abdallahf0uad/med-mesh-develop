#!/usr/bin/env node

/**
 * Simple script to extract and work with project tasks.
 * Tasks are stored in .tasks/tasks.jsonl as JSON Lines format.
 */

const fs = require('fs');
const path = require('path');

// Find the tasks directory by walking up from the skill location
let currentDir = __dirname;
while (currentDir !== path.parse(currentDir).root) {
  // Find the tasks directory
  const tasksDir = path.join(currentDir, '.tasks');
  
  if (fs.existsSync(tasksDir)) {
    var TASKS_FILE = path.join(tasksDir, 'tasks.jsonl');
    break;
  } else if (fs.existsSync(tasksDir)) {
    var TASKS_FILE = path.join(tasksDir, 'tasks.jsonl');
    break;
  }
  currentDir = path.dirname(currentDir);
}

if (!TASKS_FILE) {
  console.error('Could not find .tasks directory');
  process.exit(1);
}

function loadTasks() {
  const content = fs.readFileSync(TASKS_FILE, 'utf-8');
  const lines = content.trim().split('\n').filter(line => line.trim());
  return lines.map(line => JSON.parse(line));
}

function saveTasks(tasks) {
  const content = tasks.map(task => JSON.stringify(task)).join('\n');
  fs.writeFileSync(TASKS_FILE, content);
}

function listTasks(filter = {}) {
  const tasks = loadTasks();

  let filtered = tasks;
  if (filter.status) {
    filtered = filtered.filter(i => i.status === filter.status);
  }
  if (filter.type) {
    filtered = filtered.filter(i => i.task_type === filter.type);
  }
  if (filter.priority !== undefined) {
    filtered = filtered.filter(i => i.priority === filter.priority);
  }

  return filtered.sort((a, b) => b.priority - a.priority);
}

function getTask(id) {
  const tasks = loadTasks();
  return tasks.find(i => i.id === id);
}

function addTask(task) {
  const tasks = loadTasks();
  const newTask = {
    id: task.id || `task-${Date.now()}`,
    title: task.title,
    description: task.description || '',
    status: task.status || 'open',
    priority: task.priority ?? 2,
    task_type: task.task_type || 'task',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    dependencies: task.dependencies || [],
  };
  tasks.push(newTask);
  saveTasks(tasks);
  return newTask;
}

function updateTask(id, updates) {
  const tasks = loadTasks();
  const index = tasks.findIndex(i => i.id === id);
  if (index === -1) {
    throw new Error(`Task ${id} not found`);
  }
  tasks[index] = {
    ...tasks[index],
    ...updates,
    id: tasks[index].id, // Preserve original ID
    created_at: tasks[index].created_at, // Preserve created_at
    updated_at: new Date().toISOString(),
  };
  if (updates.status === 'closed' && !tasks[index].closed_at) {
    tasks[index].closed_at = new Date().toISOString();
  }
  saveTasks(tasks);
  return tasks[index];
}

function deleteTask(id) {
  const tasks = loadTasks();
  const index = tasks.findIndex(i => i.id === id);
  if (index === -1) {
    throw new Error(`Task ${id} not found`);
  }
  tasks.splice(index, 1);
  saveTasks(tasks);
}

function exportToMarkdown() {
  const tasks = loadTasks();
  const grouped = {
    open: tasks.filter(i => i.status === 'open'),
    closed: tasks.filter(i => i.status === 'closed'),
  };

  let md = '# Tasks\n\n';

  for (const [status, statusIssues] of Object.entries(grouped)) {
    if (statusIssues.length === 0) continue;

    md += `## ${status.charAt(0).toUpperCase() + status.slice(1)} (${statusIssues.length})\n\n`;

    const sorted = statusIssues.sort((a, b) => b.priority - a.priority);
    for (const task of sorted) {
      const priorityEmoji = ['🔴', '🟠', '🟡', '🟢', '⚪'][task.priority] || '⚪';
      const typeEmoji = { bug: '🐛', feature: '✨', task: '📋', epic: '📁', chore: '🔧' }[task.task_type] || '📋';

      md += `### ${typeEmoji} ${task.title}\n`;
      md += `**ID:** \`${task.id}\` | **Priority:** ${priorityEmoji} ${task.priority} | **Type:** ${task.task_type}\n\n`;
      if (task.description) {
        md += `${task.description}\n\n`;
      }
      md += `*Created: ${new Date(task.created_at).toLocaleDateString()}*\n\n`;
    }
  }

  return md;
}

// CLI interface
if (require.main === module) {
  const command = process.argv[2];
  const args = process.argv.slice(3);

  try {
    switch (command) {
      case 'list':
        const filter = {};
        args.forEach(arg => {
          if (arg.startsWith('status=')) filter.status = arg.split('=')[1];
          if (arg.startsWith('type=')) filter.type = arg.split('=')[1];
          if (arg.startsWith('priority=')) filter.priority = parseInt(arg.split('=')[1]);
        });

        const tasks = listTasks(filter);
        console.log(`Found ${tasks.length} task(s):\n`);
        tasks.forEach(task => {
          const priorityEmoji = ['🔴', '🟠', '🟡', '🟢', '⚪'][task.priority] || '⚪';
          const typeEmoji = { bug: '🐛', feature: '✨', task: '📋', epic: '📁', chore: '🔧' }[task.task_type] || '📋';
          console.log(`  ${typeEmoji} ${priorityEmoji} ${task.id}: ${task.title} [${task.status}]`);
        });
        break;

      case 'show':
        const task = getTask(args[0]);
        if (!task) {
          console.error(`Task ${args[0]} not found`);
          process.exit(1);
        }
        console.log(JSON.stringify(task, null, 2));
        break;

      case 'export':
        console.log(exportToMarkdown());
        break;

      case 'summary':
        const all = loadTasks();
        const summary = {
          total: all.length,
          open: all.filter(i => i.status === 'open').length,
          closed: all.filter(i => i.status === 'closed').length,
          by_type: {},
          by_priority: {},
        };
        all.forEach(i => {
          summary.by_type[i.task_type] = (summary.by_type[i.task_type] || 0) + 1;
          summary.by_priority[i.priority] = (summary.by_priority[i.priority] || 0) + 1;
        });
        console.log(JSON.stringify(summary, null, 2));
        break;

      default:
        console.log(`
Usage: node tasks.js <command> [args]

Commands:
  list [status=open|closed] [type=bug|feature|task] [priority=0-4]
    List tasks with optional filters

  show <id>
    Show full details of a task

  export
    Export all tasks to Markdown format

  summary
    Show task statistics

Examples:
  node tasks.js list status=open priority=1
  node tasks.js show task-123
  node tasks.js export > TASKS.md
  node tasks.js summary
        `);
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

module.exports = { loadTasks, saveTasks, listTasks, getTask, addTask, updateTask, deleteTask, exportToMarkdown };
