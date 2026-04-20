import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import type { MergeConflict } from '../types.js';
import { log } from '../utils/logger.js';

interface MergeInput {
  local: Record<string, any>;
  upstream?: Record<string, any>;
  new: Record<string, any>;
}

interface MergeResult {
  merged: Record<string, any>;
  conflicts: MergeConflict[];
  added: string[];
  preserved: string[];
  overwritten: string[];
}

export class MergeEngine {
  constructor(private interactive = false) {}

  merge(input: MergeInput): MergeResult {
    const result: MergeResult = {
      merged: JSON.parse(JSON.stringify(input.local)),
      conflicts: [],
      added: [],
      preserved: [],
      overwritten: []
    };

    const localFlat = this.flattenObject(input.local);
    const upstreamFlat = input.upstream ? this.flattenObject(input.upstream) : {};
    const newFlat = this.flattenObject(input.new);

    const allKeys = new Set([
      ...Object.keys(localFlat),
      ...Object.keys(upstreamFlat),
      ...Object.keys(newFlat)
    ]);

    for (const key of allKeys) {
      const localValue = localFlat[key];
      const upstreamValue = upstreamFlat[key];
      const newValue = newFlat[key];

      if (localValue !== undefined) {
        if (upstreamValue !== undefined && localValue !== upstreamValue) {
          result.conflicts.push({
            type: 'key_exists_different_value',
            key,
            localValue,
            upstreamValue,
            resolution: 'keep_local'
          });
        }
        result.preserved.push(key);
        continue;
      }

      if (upstreamValue !== undefined) {
        this.setNestedValue(result.merged, key, upstreamValue);
        result.added.push(key);
        continue;
      }

      if (newValue !== undefined) {
        this.setNestedValue(result.merged, key, newValue);
        result.added.push(key);
      }
    }

    return result;
  }

  flattenObject(obj: Record<string, any>, prefix = ''): Record<string, any> {
    const flattened: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      const newKey = prefix ? `${prefix}.${key}` : key;
      if (obj[key] !== null && typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
        Object.assign(flattened, this.flattenObject(obj[key], newKey));
      } else {
        flattened[newKey] = obj[key];
      }
    }
    return flattened;
  }

  setNestedValue(obj: Record<string, any>, path: string, value: any): void {
    const parts = path.split('.');
    let current = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!(parts[i] in current)) current[parts[i]] = {};
      current = current[parts[i]];
    }
    current[parts[parts.length - 1]] = value;
  }

  writeMerged(
    locale: string,
    namespace: string,
    data: Record<string, any>,
    localesPath: string
  ): void {
    const dir = join(localesPath, locale);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    const file = join(dir, `${namespace}.json`);
    writeFileSync(file, JSON.stringify(data, null, 2));
  }
}
