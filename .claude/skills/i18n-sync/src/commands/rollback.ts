import { join } from 'path';
import { existsSync, readFileSync } from 'fs';
import { GitStateManager } from '../core/git-state.js';
import { loadConfig } from '../utils/config.js';
import { log } from '../utils/logger.js';

interface RollbackOptions {
  force?: boolean;
  list?: boolean;
}

export async function rollbackCmd(snapshotId?: string, options: RollbackOptions = {}): Promise<void> {
  const config = loadConfig(process.cwd());
  const statePath = join(config.projectRoot, '.claude/skills/i18n-sync/.state/snapshots.json');

  if (!existsSync(statePath)) {
    log.error('No snapshots found');
    process.exit(1);
  }

  const snapshots = JSON.parse(readFileSync(statePath, 'utf-8'));

  if (options.list) {
    log.info('Available snapshots:');
    snapshots.forEach((s: any) => {
      console.log(`  ${s.snapshotId} | ${s.status} | ${s.timestamp}`);
    });
    return;
  }

  const gitState = new GitStateManager(config.projectRoot);

  if (snapshotId) {
    log.info(`Rolling back to ${snapshotId}...`);
    gitState.rollback(snapshotId);
    log.success('Rollback complete');
  } else {
    const latest = snapshots[snapshots.length - 1];
    log.info(`Rolling back to latest snapshot (${latest.snapshotId})...`);
    gitState.rollback();
    log.success('Rollback complete');
  }
}
