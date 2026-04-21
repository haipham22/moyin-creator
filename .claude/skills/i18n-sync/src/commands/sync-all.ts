import { join } from 'path';
import { writeFileSync, existsSync, readFileSync } from 'fs';
import { GitStateManager } from '../core/git-state.js';
import { FileTracker } from '../core/file-tracker.js';
import { ASTParser } from '../core/ast-parser.js';
import { KeyGenerator } from '../core/key-generator.js';
import { TranslationEngine } from '../core/translation-engine.js';
import { MergeEngine } from '../core/merge-engine.js';
import { loadConfig } from '../utils/config.js';
import { log } from '../utils/logger.js';
import { glob } from 'glob';

interface SyncOptions {
  skipTranslate?: boolean;
  skipValidate?: boolean;
  autoCommit?: boolean;
  dryRun?: boolean;
}

export async function syncAll(options: SyncOptions = {}): Promise<void> {
  const config = loadConfig(process.cwd());
  const gitState = new GitStateManager(config.projectRoot);

  log.info('=== i18n-sync: Full Workflow ===');
  log.divider();

  let snapshotId: string | null = null;
  if (!options.dryRun) {
    snapshotId = gitState.createSnapshot();
    log.success(`Snapshot created: ${snapshotId}`);
  }

  try {
    log.step(1, 'Detecting hardcoded strings...');
    const astParser = new ASTParser();
    const files = await glob('src/components/**/*.{tsx,jsx}', {
      ignore: config.excludePatterns
    });

    let allStrings: any[] = [];
    for (const file of files) {
      const fullPath = join(config.projectRoot, file);
      const code = readFileSync(fullPath, 'utf-8');
      const strings = astParser.findHardcodedStrings(code, fullPath);
      allStrings.push(...strings);
    }

    log.info(`Found ${allStrings.length} strings in ${files.length} files`);

    if (allStrings.length === 0) {
      log.success('No hardcoded strings found. Nothing to do.');
      return;
    }

    log.step(2, 'Generating translation keys...');
    const keyGenerator = new KeyGenerator(config);
    const newKeys: Record<string, Record<string, string>> = {};

    for (const str of allStrings) {
      const { key, namespace } = keyGenerator.generateFullKey(str);
      if (!newKeys[namespace]) newKeys[namespace] = {};
      newKeys[namespace][key] = str.text;
    }

    const totalKeys = Object.values(newKeys).reduce(
      (sum, ns) => sum + Object.keys(ns).length, 0
    );
    log.info(`Generated ${totalKeys} keys across ${Object.keys(newKeys).length} namespaces`);

    log.step(3, 'Transforming code...');
    if (options.dryRun) {
      log.info('[DRY RUN] Would transform files');
    } else {
      const { transformCode } = await import('./transform-code.js');
      await transformCode({ dryRun: false, interactive: false });
    }

    if (!options.skipTranslate) {
      log.step(4, 'Translating to target languages...');
      const engine = new TranslationEngine(config.projectRoot);

      for (const [namespace, keys] of Object.entries(newKeys)) {
        const items = Object.entries(keys).map(([key, zh]) => ({
          key: `${namespace}:${key}`,
          zh,
          context: namespace
        }));

        const translated = await engine.translateSequential(items, 3);

        const mergeEngine = new MergeEngine();
        for (const lang of config.targetLangs) {
          const localePath = join(config.projectRoot, 'src/locales', lang);
          const nsPath = join(localePath, `${namespace}.json`);

          const existing = existsSync(nsPath)
            ? JSON.parse(readFileSync(nsPath, 'utf-8'))
            : {};

          const merged = mergeEngine.merge({
            local: existing,
            new: Object.fromEntries(
              translated.map(t => [t.key, t[lang as 'en' | 'vi']])
            )
          });

          mergeEngine.writeMerged(lang, namespace, merged.merged, config.localesPath);
        }
      }
    }

    // Default to skip validation for faster workflow unless explicitly requested
    if (options.skipValidate !== false && !options.dryRun) {
      log.step(5, 'Validating changes...');
      const validation = await gitState.validate();

      if (!validation.buildPassed || !validation.lintPassed) {
        log.error('Validation failed, rolling back...');
        gitState.rollback();
        log.success('Rolled back to snapshot');

        for (const err of validation.errors) {
          log.error(err);
        }
        process.exit(1);
      }

      log.success('Validation passed');
      gitState.commit();
    }

    log.divider();
    log.success('i18n-sync workflow complete');

    if (options.autoCommit && !options.dryRun) {
      log.info('You can commit the changes now.');
    }
  } catch (error) {
    if (snapshotId && !options.dryRun) {
      log.error('Error during sync, rolling back...');
      gitState.rollback(snapshotId);
    }
    throw error;
  }
}
