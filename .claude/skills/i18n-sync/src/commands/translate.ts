import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { TranslationEngine } from '../core/translation-engine.js';
import { log } from '../utils/logger.js';

interface TranslateOptions {
  keys?: string;
  lang?: string[];
  output?: string;
  apiKey?: string;
}

interface InputItem {
  key: string;
  zh: string;
  context?: string;
}

export async function translate(options: TranslateOptions = {}): Promise<void> {
  if (!options.keys) {
    throw new Error('--keys is required');
  }

  const raw = readFileSync(options.keys, 'utf-8');
  const input = JSON.parse(raw) as InputItem[];
  const engine = new TranslationEngine(process.cwd(), options.apiKey);

  log.info(`Translating ${input.length} entries (sequential+retry)...`);
  const translated = await engine.translateSequential(input, 3);

  const outDir = options.output || join(process.cwd(), '.claude/skills/i18n-sync/.state');
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

  const outPath = join(outDir, 'translated.json');
  writeFileSync(outPath, JSON.stringify(translated, null, 2));
  log.success(`Translation output: ${outPath}`);
}
