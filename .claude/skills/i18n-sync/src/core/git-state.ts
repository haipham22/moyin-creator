import { execSync } from 'child_process';
import { nanoid } from 'nanoid';
import { existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import type { I18nSyncState, ValidationResult } from '../types.js';

const STATE_DIR = '.claude/skills/i18n-sync/.state';
const SNAPSHOTS_FILE = join(STATE_DIR, 'snapshots.json');

export class GitStateManager {
  private projectRoot: string;
  private currentSnapshot: I18nSyncState | null = null;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.ensureStateDir();
  }

  private ensureStateDir(): void {
    const stateDir = join(this.projectRoot, STATE_DIR);
    if (!existsSync(stateDir)) {
      mkdirSync(stateDir, { recursive: true });
    }
  }

  private exec(cmd: string): string {
    return execSync(cmd, { cwd: this.projectRoot, encoding: 'utf-8' }).trim();
  }

  private loadSnapshots(): I18nSyncState[] {
    const path = join(this.projectRoot, SNAPSHOTS_FILE);
    if (!existsSync(path)) return [];
    return JSON.parse(readFileSync(path, 'utf-8'));
  }

  private saveSnapshots(snapshots: I18nSyncState[]): void {
    const path = join(this.projectRoot, SNAPSHOTS_FILE);
    writeFileSync(path, JSON.stringify(snapshots, null, 2));
  }

  createSnapshot(): string {
    const id = nanoid(8);
    const timestamp = new Date().toISOString();

    const gitRef = this.exec('git rev-parse HEAD');

    this.currentSnapshot = {
      snapshotId: id,
      timestamp,
      gitRef,
      modifiedFiles: [],
      createdFiles: [],
      newKeys: {},
      validation: { buildPassed: false, lintPassed: false, errors: [] },
      status: 'pending'
    };

    const snapshots = this.loadSnapshots();
    snapshots.push(this.currentSnapshot);
    this.saveSnapshots(snapshots);

    return id;
  }

  trackFile(path: string, isNew: boolean = false): void {
    if (!this.currentSnapshot) throw new Error('No active snapshot');

    if (isNew) {
      this.currentSnapshot.createdFiles.push(path);
    } else {
      this.currentSnapshot.modifiedFiles.push(path);
    }

    this.saveSnapshots(
      this.loadSnapshots().map(s =>
        s.snapshotId === this.currentSnapshot!.snapshotId ? this.currentSnapshot! : s
      )
    );
  }

  trackKeys(namespace: string, keys: string[]): void {
    if (!this.currentSnapshot) throw new Error('No active snapshot');

    if (!this.currentSnapshot.newKeys[namespace]) {
      this.currentSnapshot.newKeys[namespace] = [];
    }
    this.currentSnapshot.newKeys[namespace].push(...keys);
  }

  async validate(): Promise<ValidationResult> {
    if (!this.currentSnapshot) throw new Error('No active snapshot');

    const result: ValidationResult = {
      buildPassed: false,
      lintPassed: false,
      errors: []
    };

    // Use TypeScript check instead of full build for faster validation
    try {
      this.exec('npx tsc --noEmit --skipLibCheck');
      result.buildPassed = true;
    } catch (e) {
      result.errors.push(`Type check failed: ${(e as Error).message}`);
    }

    try {
      this.exec('npm run lint');
      result.lintPassed = true;
    } catch (e) {
      result.errors.push(`Lint failed: ${(e as Error).message}`);
    }

    this.currentSnapshot.validation = result;
    this.saveSnapshots(
      this.loadSnapshots().map(s =>
        s.snapshotId === this.currentSnapshot!.snapshotId ? this.currentSnapshot! : s
      )
    );

    return result;
  }

  rollback(snapshotId?: string): void {
    const snapshots = this.loadSnapshots();
    const targetId = snapshotId || this.currentSnapshot?.snapshotId;

    if (!targetId) throw new Error('No snapshot to rollback');

    const snapshot = snapshots.find(s => s.snapshotId === targetId);
    if (!snapshot) throw new Error(`Snapshot ${targetId} not found`);

    const tempBranch = `i18n-sync-rollback-${targetId}`;
    try {
      this.exec(`git checkout -b ${tempBranch} ${snapshot.gitRef}`);
      this.exec('git checkout -');

      for (const file of snapshot.modifiedFiles) {
        this.exec(`git checkout ${tempBranch} -- "${file}"`);
      }

      for (const file of snapshot.createdFiles) {
        try {
          unlinkSync(join(this.projectRoot, file));
        } catch {}
      }

      this.exec(`git branch -D ${tempBranch}`);
    } catch (error) {
      try {
        this.exec(`git branch -D ${tempBranch} 2>/dev/null || true`);
      } catch {}
      throw error;
    }

    snapshot.status = 'rolled_back';
    this.saveSnapshots(snapshots);
    this.currentSnapshot = null;
  }

  commit(): void {
    if (!this.currentSnapshot) throw new Error('No active snapshot');

    this.currentSnapshot.status = 'completed';
    this.saveSnapshots(
      this.loadSnapshots().map(s =>
        s.snapshotId === this.currentSnapshot!.snapshotId ? this.currentSnapshot! : s
      )
    );
    this.currentSnapshot = null;
  }

  getHistory(): I18nSyncState[] {
    return this.loadSnapshots().slice(-10).reverse();
  }

  getCurrentSnapshot(): I18nSyncState | null {
    return this.currentSnapshot;
  }
}
