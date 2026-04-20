import { glob } from 'glob';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ASTParser } from '../core/ast-parser.js';
import { loadConfig } from '../utils/config.js';
import { log } from '../utils/logger.js';
import type { DetectedString } from '../types.js';

interface DetectOptions {
  path?: string;
  output: 'json' | 'table' | 'markdown';
  exclude: string[];
  includeWrapped: boolean;
}

export async function detectStrings(options: Partial<DetectOptions> = {}): Promise<void> {
  const config = loadConfig(process.cwd());
  const scanPath = options.path || join(config.projectRoot, 'src/components');

  log.info(`Scanning for hardcoded strings in ${scanPath}...`);
  log.divider();

  const parser = new ASTParser();
  const allStrings: DetectedString[] = [];

  const files = await glob(`${scanPath}/**/*.{tsx,jsx,ts,js}`, {
    ignore: options.exclude?.length ? options.exclude : config.excludePatterns,
    cwd: config.projectRoot
  });

  log.info(`Found ${files.length} files to scan`);

  for (const file of files) {
    const fullPath = join(config.projectRoot, file);
    const code = readFileSync(fullPath, 'utf-8');

    try {
      const strings = parser.findHardcodedStrings(code, fullPath);
      allStrings.push(...strings);
    } catch (e) {
      log.warn(`Failed to parse ${file}: ${(e as Error).message}`);
    }
  }

  log.divider();
  log.success(`Found ${allStrings.length} hardcoded strings`);

  const outputFormat = options.output || 'table';
  if (outputFormat === 'json') {
    console.log(JSON.stringify(allStrings, null, 2));
  } else if (outputFormat === 'markdown') {
    outputMarkdown(allStrings);
  } else {
    outputTable(allStrings);
  }

  const byFile = groupByFile(allStrings);
  log.divider();
  log.info('Files with most strings:');
  Object.entries(byFile)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5)
    .forEach(([file, strings]) => {
      console.log(`  ${file}: ${strings.length} strings`);
    });
}

function groupByFile(strings: DetectedString[]): Record<string, DetectedString[]> {
  const grouped: Record<string, DetectedString[]> = {};
  for (const s of strings) {
    if (!grouped[s.file]) grouped[s.file] = [];
    grouped[s.file].push(s);
  }
  return grouped;
}

function outputTable(strings: DetectedString[]): void {
  const byFile = groupByFile(strings);

  for (const [file, fileStrings] of Object.entries(byFile)) {
    console.log(`\n${file} (${fileStrings.length} strings)`);
    console.log('─'.repeat(80));

    for (const s of fileStrings.slice(0, 10)) {
      const preview = s.text.length > 30 ? s.text.substring(0, 30) + '...' : s.text;
      const key = s.suggestedKey.length > 40 ? s.suggestedKey.substring(0, 40) + '...' : s.suggestedKey;
      console.log(`  L${s.line.toString().padStart(4)}: ${preview.padEnd(35)} → ${key}`);
    }

    if (fileStrings.length > 10) {
      console.log(`  ... and ${fileStrings.length - 10} more`);
    }
  }
}

function outputMarkdown(strings: DetectedString[]): void {
  const byFile = groupByFile(strings);

  console.log('# Hardcoded String Detection Report\n');
  console.log(`**Total strings found:** ${strings.length}\n`);

  for (const [file, fileStrings] of Object.entries(byFile)) {
    console.log(`## ${file} (${fileStrings.length} strings)\n`);
    console.log('| Line | String | Context | Suggested Key |');
    console.log('|------|--------|----------|---------------|');

    for (const s of fileStrings) {
      console.log(`| L${s.line} | \`${s.text}\` | ${s.context} | \`${s.suggestedKey}\` |`);
    }
    console.log();
  }
}
