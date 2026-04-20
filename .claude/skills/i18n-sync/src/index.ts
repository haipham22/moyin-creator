#!/usr/bin/env node

import { Command } from 'commander';
import { detectStrings } from './commands/detect-strings.js';
import { transformCode } from './commands/transform-code.js';
import { translate } from './commands/translate.js';
import { mergeFiles } from './commands/merge-files.js';
import { syncAll } from './commands/sync-all.js';
import { statusCmd } from './commands/status.js';
import { rollbackCmd } from './commands/rollback.js';
import { setup } from './commands/setup.js';

const program = new Command();

program
  .name('i18n-sync')
  .description('Automated i18n workflow for moyin-creator')
  .version('0.1.0');

program
  .command('detect-strings')
  .description('Scan for hardcoded strings needing translation')
  .argument('[path]', 'Path to scan', 'src/components')
  .option('-o, --output <format>', 'Output: json|table|markdown', 'table')
  .option('-e, --exclude <patterns...>', 'Exclude patterns')
  .option('--include-wrapped', 'Include wrapped t() calls')
  .action(detectStrings);

program
  .command('transform-code')
  .description('Replace hardcoded strings with t() calls')
  .argument('[path]', 'Path to transform', 'src/components')
  .option('--dry-run', 'Preview without modifying')
  .option('--namespace <ns>', 'Force namespace')
  .option('--interactive', 'Confirm each change')
  .action(transformCode);

program
  .command('translate')
  .description('Translate strings via Claude API')
  .option('--keys <path>', 'JSON file with keys to translate')
  .option('--lang <langs...>', 'Target languages', ['en', 'vi'])
  .option('--output <path>', 'Output directory')
  .option('--api-key <key>', 'Anthropic API key')
  .action(translate);

program
  .command('merge-files')
  .description('Merge translation files safely')
  .option('--source <path>', 'Upstream locales path')
  .option('--target <path>', 'Local locales path')
  .option('--strategy <mode>', 'keep-local|prefer-upstream|interactive', 'keep-local')
  .option('--dry-run', 'Preview without writing')
  .action(mergeFiles);

program
  .command('sync-all')
  .description('Run complete i18n sync workflow')
  .option('--skip-translate', 'Skip AI translation')
  .option('--skip-validate', 'Skip build validation')
  .option('--auto-commit', 'Commit after success')
  .option('--dry-run', 'Preview entire workflow')
  .action(syncAll);

program
  .command('status')
  .description('Show current i18n-sync state')
  .option('--history', 'Show operation history')
  .option('--files', 'Show modified files')
  .option('--keys', 'Show added/removed keys')
  .action(statusCmd);

program
  .command('rollback')
  .description('Restore to previous state')
  .argument('[snapshotId]', 'Snapshot ID to restore')
  .option('--force', 'Discard current changes')
  .option('--list', 'Show available snapshots')
  .action(rollbackCmd);

program
  .command('setup')
  .description('Initialize i18n-sync skill (first-time setup)')
  .action(setup);

program
  .command('init')
  .description('Initialize i18n-sync skill (alias for setup)')
  .action(setup);

program.parse();
