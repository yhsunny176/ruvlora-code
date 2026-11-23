#!/usr/bin/env node

import { execSync } from 'node:child_process';
import process from 'node:process';

const ALLOWED_TYPES = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'docs',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
  'style',
];

const ALLOWED_SCOPES = [
  'web',
  'admin',
  'api',
  'db',
  'shared',
  'infra',
  'deps',
  'seo',
];

function run(command, options = {}) {
  try {
    return execSync(command, { stdio: 'inherit', ...options });
  } catch (err) {
    console.error(`\x1b[31m[CI/CD ERROR] Command failed: ${command}\x1b[0m`);
    process.exit(1);
  }
}

function runSilent(command) {
  try {
    return execSync(command, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch {
    return '';
  }
}

// 1. Check Git Status
const status = runSilent('git status --porcelain');
if (!status) {
  console.log('\x1b[33m[GIT] Working tree is clean. Nothing to commit or push.\x1b[0m');
  process.exit(0);
}

// 2. Parse CLI arguments: node scripts/commit-and-push.mjs <type> <scope> <subject> [body]
const args = process.argv.slice(2);
let [type, scope, subject, body] = args;

if (!type || !scope || !subject) {
  console.log(`
\x1b[36m=== Automated Conventional Commit & Push Tool ===\x1b[0m

Usage:
  pnpm run ship <type> <scope> "<subject>" "[body]"

Examples:
  pnpm run ship feat db "add initial drizzle schema for orders and catalog"
  pnpm run ship fix api "prevent negative inventory stock decrement"
  pnpm run ship chore infra "setup github actions ci and dependabot"

Allowed Types:
  ${ALLOWED_TYPES.join(', ')}

Allowed Scopes:
  ${ALLOWED_SCOPES.join(', ')}
`);
  process.exit(1);
}

type = type.toLowerCase().trim();
scope = scope.toLowerCase().trim();
subject = subject.trim();

// 3. Validate Type & Scope
if (!ALLOWED_TYPES.includes(type)) {
  console.error(`\x1b[31m[ERROR] Invalid type: "${type}". Must be one of: ${ALLOWED_TYPES.join(', ')}\x1b[0m`);
  process.exit(1);
}

if (!ALLOWED_SCOPES.includes(scope)) {
  console.error(`\x1b[31m[ERROR] Invalid scope: "${scope}". Must be one of: ${ALLOWED_SCOPES.join(', ')}\x1b[0m`);
  process.exit(1);
}

if (subject.endsWith('.')) {
  console.error('\x1b[31m[ERROR] Subject must not end with a period.\x1b[0m');
  process.exit(1);
}

if (subject.length > 72) {
  console.error(`\x1b[31m[ERROR] Subject is too long (${subject.length} chars). Max is 72 chars.\x1b[0m`);
  process.exit(1);
}

const header = `${type}(${scope}): ${subject}`;
let commitMessage = header;
if (body) {
  commitMessage += `\n\n${body.trim()}`;
}

console.log('\n\x1b[34m[1/4] Running Quality Gates (Lint, Typecheck & Tests)...\x1b[0m');
// 4. Pre-commit Quality Verification Gate
try {
  run('pnpm turbo run lint typecheck test');
} catch {
  console.error('\x1b[31m[ABORT] Quality gate checks failed. Fix errors before pushing.\x1b[0m');
  process.exit(1);
}

console.log('\n\x1b[34m[2/4] Staging changes...\x1b[0m');
run('git add -A');

console.log(`\n\x1b[34m[3/4] Committing with Conventional Commit message:\x1b[0m\n\x1b[32m${commitMessage}\x1b[0m\n`);
try {
  run(`git commit -m "${commitMessage.replace(/"/g, '\\"')}"`);
} catch (e) {
  console.error('\x1b[31m[ERROR] Commit failed.\x1b[0m');
  process.exit(1);
}

console.log('\n\x1b[34m[4/4] Pushing to remote repository...\x1b[0m');
const currentBranch = runSilent('git branch --show-current') || 'main';
run(`git push origin ${currentBranch}`);

console.log('\n\x1b[32m✔ Successfully committed and pushed to GitHub with Senior Engineer quality gates!\x1b[0m\n');
