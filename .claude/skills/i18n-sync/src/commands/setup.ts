import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { log } from '../utils/logger.js';
import {
  validatePrerequisites,
  ensureDirectories,
  createDefaultConfig,
  checkSetupComplete,
  markSetupComplete
} from '../core/setup-checks.js';

export async function setup(): Promise<void> {
  const projectRoot = process.cwd();

  log.info('=== i18n-sync Skill Setup ===');
  log.divider();

  // Check if already set up
  if (checkSetupComplete(projectRoot)) {
    log.warn('Setup already completed. Run again to reconfigure?');
    log.info('To force re-setup, remove: .claude/skills/i18n-sync/.state/setup-complete');
    return;
  }

  // Step 1: Validate prerequisites
  log.step(1, 'Validating prerequisites...');
  const validation = validatePrerequisites(projectRoot);

  if (validation.errors.length > 0) {
    log.error('Setup failed: Missing prerequisites');
    for (const err of validation.errors) {
      log.error(`  • ${err}`);
    }
    process.exit(1);
  }

  log.success('Prerequisites OK');
  if (validation.warnings.length > 0) {
    for (const warn of validation.warnings) {
      log.warn(`  • ${warn}`);
    }
  }

  // Step 2: Create directories
  log.step(2, 'Creating directories...');
  ensureDirectories(projectRoot);
  log.success('Directories ready');

  // Step 3: Create default config
  log.step(3, 'Creating configuration...');
  createDefaultConfig(projectRoot);
  log.success('Config created: .claude/skills/i18n-sync/config.json');

  // Step 4: Install dependencies
  log.step(4, 'Installing skill dependencies...');
  const skillDir = join(projectRoot, '.claude/skills/i18n-sync');
  try {
    execSync('npm ci', { cwd: skillDir, stdio: 'inherit' });
    log.success('Dependencies installed');
  } catch (error) {
    log.error('Failed to install dependencies');
    process.exit(1);
  }

  // Step 5: Build skill
  log.step(5, 'Building skill...');
  try {
    execSync('npm run build', {
      cwd: skillDir,
      stdio: 'inherit'
    });
    log.success('Skill built successfully');
  } catch (error) {
    log.error('Build failed');
    process.exit(1);
  }

  // Step 6: Usage notes
  log.step(6, 'Usage notes...');
  log.info('When running as a skill:');
  console.log('  • Use --skip-translate flag');
  console.log('  • Claude will handle translations in-context');
  console.log('');
  log.info('For standalone usage:');
  console.log('  • Set ANTHROPIC_API_KEY for AI translation');
  console.log('  • Or use --skip-translate for manual translation');

  // Complete setup
  markSetupComplete(projectRoot);

  log.divider();
  log.success('Setup complete!');
  console.log('');
  log.info('Quick start:');
  console.log('  node .claude/skills/i18n-sync/dist/index.js sync-all --dry-run');
  console.log('');
  log.info('See docs: .claude/skills/i18n-sync/USAGE.md');
}
