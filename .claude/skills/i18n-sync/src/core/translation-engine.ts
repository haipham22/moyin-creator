import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import Anthropic from '@anthropic-ai/sdk';
import type { TranslationEntry } from '../types.js';

interface CacheEntry {
  en?: string;
  vi?: string;
  timestamp: string;
}

export class TranslationEngine {
  private cache = new Map<string, CacheEntry>();
  private cachePath: string;
  private client: Anthropic | null;

  constructor(private projectRoot: string, apiKey?: string) {
    this.cachePath = join(projectRoot, '.claude/skills/i18n-sync/.cache/translations.json');
    const key = apiKey || process.env.ANTHROPIC_API_KEY;
    this.client = key ? new Anthropic({ apiKey: key }) : null;
    this.loadCache();
  }

  private loadCache(): void {
    if (!existsSync(this.cachePath)) return;
    try {
      const parsed = JSON.parse(readFileSync(this.cachePath, 'utf-8')) as Record<string, CacheEntry>;
      for (const [key, value] of Object.entries(parsed)) this.cache.set(key, value);
    } catch {
      this.cache.clear();
    }
  }

  private saveCache(): void {
    const dir = join(this.projectRoot, '.claude/skills/i18n-sync/.cache');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(this.cachePath, JSON.stringify(Object.fromEntries(this.cache), null, 2));
  }

  private cacheKey(text: string, context: string): string {
    return `${text.trim().replace(/\s+/g, ' ')}__${context}`;
  }

  private cacheValid(entry: CacheEntry): boolean {
    const then = new Date(entry.timestamp).getTime();
    const now = Date.now();
    return now - then < 1000 * 60 * 60 * 24 * 30;
  }

  async translateSequential(
    items: Array<{ key: string; zh: string; context?: string }>,
    retries = 3
  ): Promise<TranslationEntry[]> {
    const result: TranslationEntry[] = [];

    for (const item of items) {
      const context = item.context || 'general-ui';
      const ck = this.cacheKey(item.zh, context);
      const cached = this.cache.get(ck);
      if (cached && this.cacheValid(cached) && cached.en && cached.vi) {
        result.push({ key: item.key, zh: item.zh, en: cached.en, vi: cached.vi });
        continue;
      }

      const translated = await this.translateOne(item.zh, context, retries);
      this.cache.set(ck, { ...translated, timestamp: new Date().toISOString() });
      result.push({ key: item.key, zh: item.zh, en: translated.en, vi: translated.vi });
    }

    this.saveCache();
    return result;
  }

  private async translateOne(
    zh: string,
    context: string,
    retries: number
  ): Promise<{ en: string; vi: string }> {
    if (!this.client) {
      return { en: zh, vi: zh };
    }

    let attempt = 0;
    while (attempt < retries) {
      try {
        const payload = await this.client.messages.create({
          model: 'claude-sonnet-4-6',
          max_tokens: 300,
          temperature: 0,
          system:
            'Translate UI strings from Chinese to English and Vietnamese. Return strict JSON: {"en":"...","vi":"..."}. Keep placeholders like {{x}}, ${x}, %s unchanged.',
          messages: [
            {
              role: 'user',
              content: `context: ${context}\ntext: ${zh}`
            }
          ]
        });

        const textBlocks = payload.content.filter((b) => b.type === 'text');
        if (!textBlocks.length) {
          throw new Error('No text blocks in API response');
        }
        const text = textBlocks.map((b: any) => b.text).join('\n');

        const jsonText = text.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(jsonText) as { en?: string; vi?: string };
        return { en: parsed.en || zh, vi: parsed.vi || zh };
      } catch {
        attempt += 1;
        const backoffMs = 500 * 2 ** (attempt - 1);
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }

    return { en: zh, vi: zh };
  }
}
