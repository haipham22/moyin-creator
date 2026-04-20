import parser from '@babel/parser';
import traverseModule from '@babel/traverse';
import * as t from '@babel/types';

const traverse = (traverseModule as any).default || traverseModule;
import { createHash } from 'crypto';
import type { DetectedString } from '../types.js';
import { getNamespaceFromPath } from '../utils/config.js';

interface ParserOptions {
  isTSX: boolean;
  sourceLang: string;
}

export class ASTParser {
  private options: ParserOptions;

  constructor(options: Partial<ParserOptions> = {}) {
    this.options = {
      isTSX: true,
      sourceLang: 'zh-CN',
      ...options
    };
  }

  parse(code: string, filePath: string): t.File {
    return parser.parse(code, {
      sourceType: 'module',
      plugins: [
        'typescript',
        'jsx',
        'decorators-legacy',
        'classProperties',
        'objectRestSpread'
      ]
    });
  }

  findHardcodedStrings(code: string, filePath: string): DetectedString[] {
    const ast = this.parse(code, filePath);
    const results: DetectedString[] = [];

    (traverse as any)(ast, {
      JSXText: (path: any) => {
        const text = path.node.value.trim();
        if (this.shouldTranslate(text) && !this.isInTransComponent(path)) {
          results.push({
            file: filePath,
            line: path.node.loc?.start.line || 0,
            column: path.node.loc?.start.column || 0,
            text,
            context: this.getJSXContext(path),
            suggestedKey: this.generateKeyFromPath(path, text),
            namespace: this.inferNamespace(filePath),
            nodeHash: this.generateNodeHash(path)
          });
        }
      },

      JSXAttribute: (path: any) => {
        if (t.isStringLiteral(path.node.value)) {
          const text = path.node.value.value;
          const attrName = path.node.name.name;

          // Skip non-translatable attributes
          const skipAttrs = ['className', 'class', 'id', 'style', 'src', 'href', 'type', 'name', 'value', 'key'];
          if (skipAttrs.includes(attrName)) {
            return;
          }

          if (this.shouldTranslate(text)) {
            results.push({
              file: filePath,
              line: path.node.loc?.start.line || 0,
              column: path.node.loc?.start.column || 0,
              text,
              context: `jsx_attr_${attrName}` as 'jsx_text' | 'jsx_attr' | 'call_arg' | 'variable',
              suggestedKey: this.generateKeyFromPath(path, text),
              namespace: this.inferNamespace(filePath),
              nodeHash: this.generateNodeHash(path)
            });
          }
        }
      },

      StringLiteral: (path: any) => {
        if (this.isImportOrRequire(path)) return;

        const text = path.node.value;
        if (this.shouldTranslate(text)) {
          if (this.isTranslationCall(path)) return;

          results.push({
            file: filePath,
            line: path.node.loc?.start.line || 0,
            column: path.node.loc?.start.column || 0,
            text,
            context: this.getExpressionContext(path) as 'jsx_text' | 'jsx_attr' | 'call_arg' | 'variable',
            suggestedKey: this.generateKeyFromPath(path, text),
            namespace: this.inferNamespace(filePath),
            nodeHash: this.generateNodeHash(path)
          });
        }
      },

      TemplateLiteral: (path: any) => {
        const parts = path.node.quasis.map((q: any) => q.value).join('');
        if (this.shouldTranslate(parts)) {
          results.push({
            file: filePath,
            line: path.node.loc?.start.line || 0,
            column: path.node.loc?.start.column || 0,
            text: parts,
            context: 'call_arg',
            suggestedKey: this.generateKeyFromPath(path, parts),
            namespace: this.inferNamespace(filePath),
            nodeHash: this.generateNodeHash(path)
          });
        }
      }
    });

    return results;
  }

  private shouldTranslate(text: string): boolean {
    // Skip CSS class names (contains only letters, numbers, hyphens, underscores)
    // Remove length restriction - CSS classes can be very long (e.g., Tailwind utilities)
    if (/^[a-zA-Z0-9_-]+$/.test(text)) {
      return false;
    }

    // Skip single-word English (likely CSS classes or IDs)
    if (/^[a-zA-Z]+$/.test(text)) {
      return false;
    }

    const cjkOrEnglishRegex = /[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u309f\u30a0-\u30ff]|[a-zA-Z]{3,}/;
    return text.length >= 2 && cjkOrEnglishRegex.test(text) && !/^[\s\p{P}]+$/u.test(text);
  }

  private isInTransComponent(path: any): boolean {
    let parent = path.parent;
    while (parent) {
      if (t.isJSXOpeningElement(parent) &&
          t.isJSXIdentifier(parent.name) &&
          parent.name.name === 'Trans') {
        return true;
      }
      parent = parent.parent;
    }
    return false;
  }

  private isTranslationCall(path: any): boolean {
    const parent = path.parent;
    if (t.isCallExpression(parent) &&
        t.isIdentifier(parent.callee) &&
        parent.callee.name === 't') {
      return true;
    }
    return false;
  }

  private isImportOrRequire(path: any): boolean {
    return (
      t.isImportDeclaration(path.parent) ||
      t.isExportDeclaration(path.parent) ||
      (t.isCallExpression(path.parent) &&
       t.isIdentifier(path.parent.callee) &&
       path.parent.callee.name === 'require')
    );
  }

  private getJSXContext(path: any): string {
    const parent = path.parent;

    if (t.isJSXElement(parent)) {
      const tagName = t.isJSXIdentifier(parent.openingElement.name)
        ? parent.openingElement.name.name
        : 'unknown';

      const contextMap: Record<string, string> = {
        'Label': 'label',
        'Button': 'button',
        'Input': 'input',
        'Textarea': 'textarea',
        'h1': 'heading',
        'h2': 'heading',
        'h3': 'heading',
        'p': 'text',
        'span': 'text'
      };

      return contextMap[tagName] || `jsx_${tagName}`;
    }

    return 'jsx_text';
  }

  private getExpressionContext(path: any): string {
    const parent = path.parent;

    if (t.isCallExpression(parent)) {
      const callee = parent.callee;
      if (t.isIdentifier(callee)) {
        const contextMap: Record<string, string> = {
          'toast': 'toast',
          'alert': 'alert',
          'confirm': 'confirm'
        };
        return contextMap[callee.name] || 'call_arg';
      }
    }

    if (t.isVariableDeclarator(parent)) {
      return 'variable';
    }

    return 'expression';
  }

  private generateKeyFromPath(path: any, text: string): string {
    const semanticKey = this.textToKey(text);
    return semanticKey;
  }

  private textToKey(text: string): string {
    const commonMap: Record<string, string> = {
      '男': 'male', '女': 'female', '其他': 'other',
      '儿童': 'child', '青少年': 'teen', '青年': 'young-adult',
      '中年': 'adult', '老年': 'senior',
      '保存': 'save', '取消': 'cancel', '确认': 'confirm',
      '删除': 'delete', '编辑': 'edit', '生成': 'generate',
      '加载中': 'loading', '设置': 'settings'
    };

    if (commonMap[text]) return commonMap[text];

    const cleaned = text
      .replace(/[^\w\s\u4e00-\u9fff]/g, '')
      .trim()
      .substring(0, 20);

    return cleaned.toLowerCase().replace(/\s+/g, '-') || 'text';
  }

  private inferNamespace(filePath: string): string {
    const match = filePath.match(/panels[\/\\](\w+)/);
    if (match) {
      return match[1];
    }
    return 'common';
  }

  private generateNodeHash(path: any): string {
    const loc = path.node.loc;
    if (!loc) return 'unknown';
    const hashInput = `${loc.start.line}:${loc.start.column}:${loc.end.line}:${loc.end.column}`;
    return createHash('md5').update(hashInput).digest('hex').substring(0, 8);
  }
}
