import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

export interface I18nSyncConfig {
  projectRoot: string;
  localesPath: string;
  sourceLang: string;
  targetLangs: string[];
  namespaces: string[];
  excludePatterns: string[];
  componentExtensions: string[];
}

const DEFAULT_CONFIG: Omit<I18nSyncConfig, 'projectRoot'> = {
  localesPath: 'src/locales',
  sourceLang: 'zh-CN',
  targetLangs: ['en', 'vi'],
  namespaces: ['common', 'script', 'characters', 'scenes', 'director', 'sclass', 'freedom', 'settings', 'errors'],
  excludePatterns: [
    '**/node_modules/**',
    '**/*.test.*',
    '**/*.spec.*',
    '**/dist/**',
    '**/out/**'
  ],
  componentExtensions: ['.tsx', '.jsx']
};

export function loadConfig(projectRoot: string): I18nSyncConfig {
  const configPath = join(projectRoot, '.claude/skills/i18n-sync/config.json');

  let userConfig = {};
  if (existsSync(configPath)) {
    userConfig = JSON.parse(readFileSync(configPath, 'utf-8'));
  }

  return {
    projectRoot,
    ...DEFAULT_CONFIG,
    ...userConfig
  };
}

export function getNamespaceFromPath(filePath: string, config: I18nSyncConfig): string {
  const panelMatch = filePath.match(/panels\/(\w+)/);
  if (panelMatch) {
    const panel = panelMatch[1];
    if (config.namespaces.includes(panel)) {
      return panel;
    }
  }

  return 'common';
}

export function getComponentNameFromPath(filePath: string): string {
  const fileName = filePath.split('/').pop()?.replace(/\.(tsx|jsx)$/, '') || '';
  if (fileName === 'index') {
    const parts = filePath.split('/');
    return parts[parts.length - 2] || 'index';
  }
  return fileName;
}
