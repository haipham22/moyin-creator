import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import parser from '@babel/parser';
import traverseModule from '@babel/traverse';
import generatorModule from '@babel/generator';
import * as t from '@babel/types';

const traverse = (traverseModule as any).default || traverseModule;
const generate = (generatorModule as any).default || generatorModule;
import { glob } from 'glob';
import { GitStateManager } from '../core/git-state.js';
import { FileTracker } from '../core/file-tracker.js';
import { ASTParser } from '../core/ast-parser.js';
import { KeyGenerator } from '../core/key-generator.js';
import { loadConfig } from '../utils/config.js';
import { log } from '../utils/logger.js';
import type { DetectedString, TransformResult } from '../types.js';

interface TransformOptions {
  path?: string;
  dryRun: boolean;
  namespace?: string;
  interactive: boolean;
}

export async function transformCode(options: Partial<TransformOptions> = {}): Promise<void> {
  const config = loadConfig(process.cwd());
  const gitState = new GitStateManager(config.projectRoot);
  const fileTracker = new FileTracker();
  const astParser = new ASTParser();
  const keyGenerator = new KeyGenerator(config);

  const dryRun = options.dryRun ?? false;
  const interactive = options.interactive ?? false;
  const namespace = options.namespace;

  if (!dryRun) {
    const snapshotId = gitState.createSnapshot();
    log.info(`Created snapshot: ${snapshotId}`);
  }

  const scanPath = options.path || join(config.projectRoot, 'src/components');
  log.info(`Transforming files in ${scanPath}...`);
  log.divider();

  const files = await glob(`${scanPath}/**/*.{tsx,jsx}`, {
    ignore: config.excludePatterns
  });

  const results: TransformResult[] = [];
  const allNewKeys: Record<string, Record<string, string>> = {};

  for (const file of files) {
    const fullPath = file;
    const code = fileTracker.readFile(fullPath);

    const strings = astParser.findHardcodedStrings(code, fullPath);
    if (strings.length === 0) continue;

    log.info(`Processing ${file} (${strings.length} strings)`);

    const result = transformFile(code, fullPath, strings, keyGenerator, config);

    if (result.replacements > 0) {
      results.push(result);

      const ns = namespace || strings[0].namespace;

      if (!allNewKeys[ns]) {
        allNewKeys[ns] = {};
      }

      for (const key of result.keys) {
        const originalString = strings.find(s => {
          const { key: k } = keyGenerator.generateFullKey(s);
          return k === key;
        });
        if (originalString) {
          allNewKeys[ns][key] = originalString.text;
        }
      }

      if (!dryRun) {
        fileTracker.writeFile(fullPath, result.transformed);
        gitState.trackFile(fullPath);
        log.file(file, 'modified');
      }
    }
  }

  log.divider();
  log.success(`Transformed ${results.length} files`);
  log.info(`Total replacements: ${results.reduce((sum, r) => sum + r.replacements, 0)}`);

  if (Object.keys(allNewKeys).length > 0) {
    log.divider();
    log.info('New translation keys:');
    for (const [ns, keys] of Object.entries(allNewKeys)) {
      console.log(`\n  ${ns}:`);
      for (const [key, value] of Object.entries(keys)) {
        console.log(`    "${key}": "${value}"`);
      }
    }
  }

  if (!dryRun) {
    log.divider();
    log.info('Validating changes...');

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
  } else {
    log.info('Dry run complete - no files modified');
  }
}

function transformFile(
  code: string,
  filePath: string,
  strings: DetectedString[],
  keyGenerator: KeyGenerator,
  config: any
): TransformResult {
  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx']
  });

  let replacements = 0;
  const keys: string[] = [];
  const namespaces = new Set<string>();

  for (const s of strings) {
    namespaces.add(s.namespace);
  }

  let hasUseTranslation = false;
  let hasReactI18nextImport = false;

  (traverse as any)(ast, {
    ImportDeclaration(path: any) {
      if (path.node.source.value === 'react-i18next') {
        hasReactI18nextImport = true;
        for (const spec of path.node.specifiers) {
          if (t.isImportSpecifier(spec) &&
              t.isIdentifier(spec.imported) &&
              spec.imported.name === 'useTranslation') {
            hasUseTranslation = true;
          }
        }
      }
    }
  });

  (traverse as any)(ast, {
    Program: {
      exit(path: any) {
        if (!hasReactI18nextImport && replacements > 0) {
          const importDecl = t.importDeclaration(
            [t.importSpecifier(
              t.identifier('useTranslation'),
              t.identifier('useTranslation')
            )],
            t.stringLiteral('react-i18next')
          );
          path.node.body.unshift(importDecl);
        }
      }
    },

    FunctionDeclaration(path: any) {
      if (t.isIdentifier(path.node.id) &&
          path.node.id.name.match(/^[A-Z]/) &&
          !hasUseTranslation &&
          replacements > 0) {
        addTranslationHook(path, Array.from(namespaces));
        hasUseTranslation = true;
      }
    },

    VariableDeclarator(path: any) {
      if (t.isIdentifier(path.node.id) &&
          path.node.id.name.match(/^[A-Z]/) &&
          (t.isArrowFunctionExpression(path.node.init) ||
           t.isFunctionExpression(path.node.init)) &&
          !hasUseTranslation &&
          replacements > 0) {
        const funcPath = path.get('init');
        if (funcPath.isArrowFunctionExpression() || funcPath.isFunctionExpression()) {
          addTranslationHook(funcPath as any, Array.from(namespaces));
          hasUseTranslation = true;
        }
      }
    },

    JSXText(path: any) {
      const text = path.node.value.trim();
      const match = strings.find(s =>
        s.text === text &&
        s.line === path.node.loc?.start.line
      );

      if (match) {
        const { key, namespace } = keyGenerator.generateFullKey(match);
        keys.push(key);

        const tCall = t.jsxExpressionContainer(
          t.callExpression(
            t.identifier('t'),
            [t.stringLiteral(`${namespace}:${key}`)]
          )
        );
        path.replaceWith(tCall);
        replacements++;
      }
    },

    JSXAttribute(path: any) {
      if (t.isStringLiteral(path.node.value)) {
        const text = path.node.value.value;
        const match = strings.find(s =>
          s.text === text &&
          s.line === path.node.loc?.start.line
        );

        if (match) {
          const { key, namespace } = keyGenerator.generateFullKey(match);
          keys.push(key);

          path.node.value = t.jsxExpressionContainer(
            t.callExpression(
              t.identifier('t'),
              [t.stringLiteral(`${namespace}:${key}`)]
            )
          ) as any;
          replacements++;
        }
      }
    },

    StringLiteral(path: any) {
      if (t.isImportDeclaration(path.parent) ||
          (t.isCallExpression(path.parent) &&
           t.isIdentifier(path.parent.callee) &&
           path.parent.callee.name === 't')) {
        return;
      }

      // Skip if parent is an object property (key)
      if (t.isObjectProperty(path.parent) && path.parent.key === path.node) {
        return;
      }

      const text = path.node.value;
      const match = strings.find(s =>
        s.text === text &&
        s.line === path.node.loc?.start.line
      );

      if (match) {
        const { key, namespace } = keyGenerator.generateFullKey(match);
        keys.push(key);

        // Only replace if it's safe to do so
        try {
          path.replaceWith(
            t.callExpression(
              t.identifier('t'),
              [t.stringLiteral(`${namespace}:${key}`)]
            )
          );
          replacements++;
        } catch {
          // Skip this replacement if it fails validation
        }
      }
    }
  });

  const { code: transformed } = generate(ast, {
    retainLines: true,
    retainFunctionParens: true
  });

  return {
    file: filePath,
    original: code,
    transformed,
    replacements,
    keys
  };
}

function addTranslationHook(
  path: any,
  namespaces: string[]
): void {
  const nsArg = namespaces.length === 1
    ? t.stringLiteral(namespaces[0])
    : t.arrayExpression(namespaces.map(ns => t.stringLiteral(ns)));

  const hookCall = t.variableDeclaration('const', [
    t.variableDeclarator(
      t.objectPattern([
        t.objectProperty(t.identifier('t'), t.identifier('t'), false, true)
      ]),
      t.callExpression(t.identifier('useTranslation'), [nsArg])
    )
  ]);

  const body = path.node.body;
  if (t.isBlockStatement(body)) {
    body.body.unshift(hookCall);
  } else {
    path.node.body = t.blockStatement([
      hookCall,
      t.returnStatement(body)
    ]);
  }
}
