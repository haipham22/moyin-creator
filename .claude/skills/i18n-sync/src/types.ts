export interface I18nSyncState {
  snapshotId: string;
  timestamp: string;
  gitRef: string;
  modifiedFiles: string[];
  createdFiles: string[];
  newKeys: Record<string, string[]>;
  validation: ValidationResult;
  status: 'pending' | 'completed' | 'rolled_back' | 'failed';
}

export interface ValidationResult {
  buildPassed: boolean;
  lintPassed: boolean;
  errors: string[];
}

export interface DetectedString {
  file: string;
  line: number;
  column: number;
  text: string;
  context: string;
  suggestedKey: string;
  namespace: string;
  nodeHash: string;
}

export interface TransformResult {
  file: string;
  original: string;
  transformed: string;
  replacements: number;
  keys: string[];
}

export interface MergeConflict {
  type: 'key_exists_different_value' | 'key_removed_upstream' | 'namespace_mismatch';
  key: string;
  localValue?: string;
  upstreamValue?: string;
  resolution?: 'keep_local' | 'accept_upstream' | 'manual';
}

export interface TranslationEntry {
  key: string;
  zh: string;
  en: string;
  vi: string;
}
