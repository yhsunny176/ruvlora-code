import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SCAN_ROOTS = ['frontend', 'packages/shared'];
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', '.vercel', 'coverage', '.turbo', '.git']);
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json']);
const FORBIDDEN_SECRET_PARTS = [
  'SECRET',
  'SERVICE_ROLE',
  'DATABASE_URL',
  'PRIVATE_KEY',
  'ACCESS_KEY',
  'PASSWORD',
  'R2_ACCOUNT',
  'R2_BUCKET',
  'R2_ACCESS',
  'R2_SECRET',
];

function getTrackedEnvViolations(repoRoot) {
  const output = execFileSync('git', ['ls-files'], {
    cwd: repoRoot,
    encoding: 'utf8',
  });

  const violations = [];
  for (const rawLine of output.split(/\r?\n/)) {
    const file = rawLine.trim();
    if (!file) {
      continue;
    }

    const base = path.posix.basename(file);
    const isDotEnv = base === '.env' || base.startsWith('.env.');
    const isEnvSuffix = base.endsWith('.env');
    if ((isDotEnv || isEnvSuffix) && base !== '.env.example') {
      violations.push(file);
    }
  }
  return violations;
}

function collectScannableFiles(dirPath, collected = []) {
  if (!fs.existsSync(dirPath)) {
    return collected;
  }

  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        collectScannableFiles(path.join(dirPath, entry.name), collected);
      }
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (SCAN_EXTENSIONS.has(ext) || entry.name === '.env.example') {
      collected.push(path.join(dirPath, entry.name));
    }
  }

  return collected;
}

export function scanPublicEnvLeaks(repoRoot = process.cwd()) {
  const trackedEnvFiles = getTrackedEnvViolations(repoRoot);
  const publicSecretMatches = [];

  for (const relativeRoot of SCAN_ROOTS) {
    const absRoot = path.join(repoRoot, relativeRoot);
    const files = collectScannableFiles(absRoot);

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');
      const matches = content.matchAll(/\b(NEXT_PUBLIC_[A-Z0-9_]+)\b/g);
      const seenInFile = new Set();

      for (const match of matches) {
        const varName = match[1];
        if (seenInFile.has(varName)) {
          continue;
        }
        seenInFile.add(varName);

        if (FORBIDDEN_SECRET_PARTS.some((part) => varName.includes(part))) {
          publicSecretMatches.push({
            file: path.relative(repoRoot, filePath).replaceAll('\\', '/'),
            varName,
          });
        }
      }
    }
  }

  return { trackedEnvFiles, publicSecretMatches };
}

function main() {
  const { trackedEnvFiles, publicSecretMatches } = scanPublicEnvLeaks(process.cwd());

  if (trackedEnvFiles.length > 0 || publicSecretMatches.length > 0) {
    if (trackedEnvFiles.length > 0) {
      console.error('Tracked .env files detected (only .env.example may be tracked):');
      for (const file of trackedEnvFiles) {
        console.error(`  - ${file}`);
      }
    }
    if (publicSecretMatches.length > 0) {
      console.error('Forbidden secret-like NEXT_PUBLIC_* variable references detected:');
      for (const finding of publicSecretMatches) {
        console.error(`  - ${finding.file}: ${finding.varName}`);
      }
    }
    process.exitCode = 1;
    return;
  }

  console.log('Public env leak check passed: zero tracked .env files and zero forbidden NEXT_PUBLIC_* secret names.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
