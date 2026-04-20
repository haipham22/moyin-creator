import { getNamespaceFromPath, getComponentNameFromPath, type I18nSyncConfig } from '../utils/config.js';
import type { DetectedString } from '../types.js';

const COMMON_MAPPINGS: Record<string, string> = {
  '男': 'male', '女': 'female', '其他': 'other',
  '儿童': 'child', '青少年': 'teen', '青年': 'young-adult',
  '中年': 'adult', '老年': 'senior',
  '保存': 'save', '取消': 'cancel', '确认': 'confirm',
  '删除': 'delete', '编辑': 'edit', '添加': 'add',
  '新建': 'create', '更新': 'update', '复制': 'copy',
  '生成': 'generate', '加载中': 'loading', '加载': 'load',
  '设置': 'settings', '预览': 'preview', '角色': 'character',
  '性别': 'gender', '年龄': 'age'
};

const CONTEXT_SUFFIXES: Record<string, string> = {
  'label': 'label',
  'button': 'button',
  'placeholder': 'placeholder',
  'toast': 'toast',
  'heading': 'title'
};

export class KeyGenerator {
  private config: I18nSyncConfig;
  private usedKeys: Set<string> = new Set();

  constructor(config: I18nSyncConfig) {
    this.config = config;
  }

  generateKey(detected: DetectedString): string {
    const namespace = getNamespaceFromPath(detected.file, this.config);
    const semantic = this.textToSemantic(detected.text, detected.context);

    let finalKey = semantic;
    let counter = 1;
    while (this.usedKeys.has(`${namespace}:${finalKey}`)) {
      finalKey = `${semantic}-${counter}`;
      counter++;
    }

    this.usedKeys.add(`${namespace}:${finalKey}`);
    return finalKey;
  }

  private textToSemantic(text: string, context: string): string {
    const cleaned = text.trim().replace(/[...。，！？]/g, '');

    if (COMMON_MAPPINGS[cleaned]) {
      return this.addContextSuffix(COMMON_MAPPINGS[cleaned], context);
    }

    for (const [zh, en] of Object.entries(COMMON_MAPPINGS)) {
      if (cleaned.includes(zh)) {
        return this.addContextSuffix(en, context);
      }
    }

    return this.addContextSuffix(this.sanitizeKey(cleaned), context);
  }

  private addContextSuffix(base: string, context: string): string {
    const contextType = context.split('_')[0];
    const suffix = CONTEXT_SUFFIXES[contextType];

    if (suffix && !base.endsWith(suffix)) {
      return `${base}-${suffix}`;
    }
    return base;
  }

  private sanitizeKey(text: string): string {
    return text
      .toLowerCase()
      .replace(/[\u4e00-\u9fff]/g, '')
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 30) || 'text';
  }

  generateFullKey(detected: DetectedString): { key: string; namespace: string } {
    const namespace = getNamespaceFromPath(detected.file, this.config);
    const key = this.generateKey(detected);
    return { key, namespace };
  }

  reset(): void {
    this.usedKeys.clear();
  }
}
