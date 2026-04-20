import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { MergeEngine } from '../core/merge-engine.js';
import { loadConfig } from '../utils/config.js';
import { log } from '../utils/logger.js';
import type { MergeConflict } from '../types.js';

interface MergeOptions {
  source?: string;
  target?: string;
  strategy?: 'keep-local' | 'prefer-upstream' | 'interactive';
  dryRun?: boolean;
}

export async function mergeFiles(options: MergeOptions = {}): Promise<void> {
  const config = loadConfig(process.cwd());
  const engine = new MergeEngine(options.strategy === 'interactive');

  const sourcePath = options.source || join(config.projectRoot, 'src/locales');
  const targetPath = options.target || sourcePath;

  log.info('Merging translation files...');
  log.divider();

  for (const ns of config.namespaces) {
    for (const lang of [config.sourceLang, ...config.targetLangs]) {
      const localPath = join(targetPath, lang, `${ns}.json`);
      const upstreamPath = join(sourcePath, lang, `${ns}.json`);

      const local = existsSync(localPath)
        ? JSON.parse(readFileSync(localPath, 'utf-8'))
        : {};
      const upstream = existsSync(upstreamPath) && upstreamPath !== localPath
        ? JSON.parse(readFileSync(upstreamPath, 'utf-8'))
        : undefined;

      const result = engine.merge({ local, upstream, new: {} });

      if (result.conflicts.length > 0) {
        log.warn(`Conflicts in ${lang}/${ns}.json`);
        for (const c of result.conflicts) {
          console.log(`  ${c.key}: local="${c.localValue}" upstream="${c.upstreamValue}"`);
        }
      }

      if (result.added.length > 0) {
        log.info(`Added ${result.added.length} keys to ${lang}/${ns}.json`);
      }

      if (!options.dryRun) {
        engine.writeMerged(lang, ns, result.merged, targetPath);
      }
    }
  }

  log.success('Merge complete');
}
