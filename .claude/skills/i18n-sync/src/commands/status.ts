import { join } from 'path';
import { existsSync, readFileSync } from 'fs';
import { loadConfig } from '../utils/config.js';
import { log } from '../utils/logger.js';

interface StatusOptions {
  history?: boolean;
  files?: boolean;
  keys?: boolean;
}

export async function statusCmd(options: StatusOptions = {}): Promise<void> {
  const config = loadConfig(process.cwd());
  const statePath = join(config.projectRoot, '.claude/skills/i18n-sync/.state/snapshots.json');

  if (!existsSync(statePath)) {
    log.info('No i18n-sync operations recorded yet.');
    return;
  }

  const snapshots = JSON.parse(readFileSync(statePath, 'utf-8'));
  const latest = snapshots[snapshots.length - 1];

  log.info('=== i18n-sync Status ===');
  log.divider();

  if (latest) {
    console.log(`Last operation: ${latest.snapshotId}`);
    console.log(`Status: ${latest.status}`);
    console.log(`Timestamp: ${latest.timestamp}`);
    console.log(`Git ref: ${latest.gitRef}`);

    if (options.files) {
      log.divider();
      console.log('Modified files:');
      latest.modifiedFiles.forEach((f: string) => console.log(`  ~ ${f}`));
      console.log('Created files:');
      latest.createdFiles.forEach((f: string) => console.log(`  + ${f}`));
    }

    if (options.keys) {
      log.divider();
      console.log('New keys added:');
      for (const [ns, keys] of Object.entries(latest.newKeys as Record<string, string[]>)) {
        console.log(`  ${ns}: ${keys.length} keys`);
      }
    }
  }

  if (options.history) {
    log.divider();
    console.log('Operation history:');
    snapshots.slice(-5).forEach((s: any) => {
      console.log(`  ${s.snapshotId} | ${s.status} | ${s.timestamp}`);
    });
  }
}
