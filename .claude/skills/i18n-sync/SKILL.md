---
name: i18n-sync
description: "Automated i18n workflow for detecting, transforming, and translating hardcoded strings in React components"
argument-hint: "[command] [options...]"
metadata:
  author: haipham22
  version: "1.0.0"
---

# i18n-sync Skill

Automated internationalization workflow for moyin-creator fork translation management.

**Arguments provided:** `<command>$ARGUMENTS</command>`

Run i18n-sync CLI with the specified command and options. If no arguments provided, shows help.

## How to Execute

Execute the i18n-sync CLI tool from the project root:

```bash
# If arguments provided, run with them
node .claude/skills/i18n-sync/dist/index.js $ARGUMENTS

# If no arguments, show help
node .claude/skills/i18n-sync/dist/index.js --help
```

**Default behavior:** If `$ARGUMENTS` is empty or whitespace, show help menu.

## Features

- **String Detection**: AST-based scanner finds hardcoded Chinese/English strings
- **Code Transformation**: Auto-wrap strings with `t()` function calls
- **AI Translation**: Sequential Claude API translation with retry
- **Safe Merge**: 3-way merge preserving existing translations
- **Rollback Safety**: Git state snapshots with automatic rollback on validation failure

## Installation

```bash
npm install
npm run build
```

## Usage

### Full Workflow
```bash
i18n-sync sync-all
```

### Individual Commands
```bash
i18n-sync detect-strings [path]
i18n-sync transform-code [path] [--dry-run]
i18n-sync translate --keys <file.json>
i18n-sync merge-files [--dry-run]
i18n-sync status [--history]
i18n-sync rollback [snapshot-id]
```

## Safety Features

- ✅ Git snapshots before any modifications
- ✅ Build + lint validation gates
- ✅ Auto-rollback on validation failure
- ✅ Preserve existing translations (never overwrite)
- ✅ Interactive conflict resolution

## Configuration

Create `.claude/skills/i18n-sync/config.json`:
```json
{
  "localesPath": "src/locales",
  "sourceLang": "zh-CN",
  "targetLangs": ["en", "vi"],
  "namespaces": ["common", "script", "characters", "scenes"],
  "excludePatterns": ["**/node_modules/**", "**/*.test.*"]
}
```

## Requirements

- Node.js >= 18
- ANTHROPIC_API_KEY environment variable for AI translation
- Git repository initialized

## License

AGPL-3.0-or-later
