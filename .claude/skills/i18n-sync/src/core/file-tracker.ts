import { readFileSync, writeFileSync, existsSync } from 'fs';
import { dirname } from 'path';
import { mkdirSync } from 'fs';

export class FileTracker {
  private backups: Map<string, string> = new Map();
  private modified: Set<string> = new Set();
  private created: Set<string> = new Set();

  readFile(path: string): string {
    const content = readFileSync(path, 'utf-8');
    if (!this.backups.has(path)) {
      this.backups.set(path, content);
    }
    return content;
  }

  writeFile(path: string, content: string, isNew: boolean = false): void {
    const dir = dirname(path);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    if (isNew) {
      this.created.add(path);
    } else {
      this.modified.add(path);
      if (!this.backups.has(path) && existsSync(path)) {
        this.backups.set(path, readFileSync(path, 'utf-8'));
      }
    }

    writeFileSync(path, content, 'utf-8');
  }

  getOriginal(path: string): string | undefined {
    return this.backups.get(path);
  }

  getModifiedFiles(): string[] {
    return Array.from(this.modified);
  }

  getCreatedFiles(): string[] {
    return Array.from(this.created);
  }

  getDiff(path: string): { added: number; removed: number } {
    const original = this.backups.get(path) || '';
    const current = existsSync(path) ? readFileSync(path, 'utf-8') : '';

    const origLines = original.split('\n').length;
    const currLines = current.split('\n').length;

    return {
      added: Math.max(0, currLines - origLines),
      removed: Math.max(0, origLines - currLines)
    };
  }

  reset(): void {
    this.backups.clear();
    this.modified.clear();
    this.created.clear();
  }
}
