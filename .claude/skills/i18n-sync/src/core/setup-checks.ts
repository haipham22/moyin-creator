import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

export interface SetupValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export function validatePrerequisites(projectRoot: string): SetupValidation {
  const result: SetupValidation = {
    isValid: true,
    errors: [],
    warnings: []
  };

  // Check Node.js version
  try {
    const nodeVersion = process.version;
    const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0], 10);
    if (majorVersion < 18) {
      result.errors.push(`Node.js version ${nodeVersion} is too old. Required: >=18`);
      result.isValid = false;
    }
  } catch (error) {
    result.errors.push('Failed to detect Node.js version');
    result.isValid = false;
  }

  // Check if in git repository
  try {
    const gitRoot = execSync('git rev-parse --show-toplevel', {
      cwd: projectRoot,
      encoding: 'utf-8',
      stdio: 'pipe'
    }).trim();

    if (gitRoot !== projectRoot) {
      result.warnings.push(`Not in git repository root. Current: ${projectRoot}, Git root: ${gitRoot}`);
    }
  } catch (error) {
    result.errors.push('Not in a git repository. Required for snapshot/rollback features.');
    result.isValid = false;
  }

  // Check npm availability
  try {
    execSync('npm --version', { stdio: 'pipe' });
  } catch (error) {
    result.errors.push('npm not found. Required for dependency installation.');
    result.isValid = false;
  }

  return result;
}

export function ensureDirectories(projectRoot: string): void {
  const dirs = [
    join(projectRoot, '.claude/skills/i18n-sync/.cache'),
    join(projectRoot, '.claude/skills/i18n-sync/.state')
  ];

  for (const dir of dirs) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }
}

export function createDefaultConfig(projectRoot: string): void {
  const configPath = join(projectRoot, '.claude/skills/i18n-sync/config.json');

  if (existsSync(configPath)) {
    return;
  }

  const defaultConfig = {
    localesPath: 'src/locales',
    sourceLang: 'zh-CN',
    targetLangs: ['en', 'vi'],
    namespaces: ['common', 'script', 'characters', 'scenes', 'director', 'sclass', 'freedom', 'settings', 'errors'],
    excludePatterns: [
      '**/node_modules/**',
      '**/*.test.*',
      '**/*.spec.*',
      '**/dist/**',
      '**/out/**'
    ],
    componentExtensions: ['.tsx', '.jsx']
  };

  writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2));
}

export function checkSetupComplete(projectRoot: string): boolean {
  const stampFile = join(projectRoot, '.claude/skills/i18n-sync/.state/setup-complete');
  return existsSync(stampFile);
}

export function markSetupComplete(projectRoot: string): void {
  const stampFile = join(projectRoot, '.claude/skills/i18n-sync/.state/setup-complete');
  writeFileSync(stampFile, new Date().toISOString());
}
