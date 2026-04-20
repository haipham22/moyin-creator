# i18n-sync Skill - Enhanced Help & Usage

## Command Quick Reference

| Command | Description | Usage |
|---------|-------------|-------|
| `help` | Show help menu | `/i18n-sync` |
| `setup` | First-time initialization | `/i18n-sync setup` |
| `detect-strings` | Find hardcoded strings | `/i18n-sync detect-strings [path]` |
| `transform-code` | Replace with t() calls | `/i18n-sync transform-code [path]` |
| `translate` | AI translate strings | `/i18n-sync translate --keys <file>` |
| `merge-files` | Merge translation files | `/i18n-sync merge-files` |
| `sync-all` | Full workflow automation | `/i18n-sync sync-all --skip-translate` |
| `status` | Show current state | `/i18n-sync status --history` |
| `rollback` | Restore previous state | `/i18n-sync rollback [id]` |

## Quick Start

### As a Skill (Recommended)

```bash
# Show help
/i18n-sync help
# or just
/i18n-sync

# First-time setup
/i18n-sync setup

# Full workflow (dry run first)
/i18n-sync sync-all --dry-run

# Full workflow (apply changes)
/i18n-sync sync-all --skip-translate

# Individual commands
/i18n-sync detect-strings src/components
/i18n-sync status --history
```

### As CLI Tool

```bash
# Full workflow (recommended for upstream sync)
node dist/index.js sync-all

```bash
# Full workflow (recommended for upstream sync)
node dist/index.js sync-all

# Step-by-step workflow
node dist/index.js detect-strings src/components
node dist/index.js transform-code src/components
node dist/index.js translate --keys new-keys.json
node dist/index.js merge-files
node dist/index.js status
```

## Command Reference

### help
**Show help menu**

```bash
# As a skill
/i18n-sync help
/i18n-sync

# As CLI
node dist/index.js --help
node dist/index.js [command] --help
```

Shows all available commands or detailed help for a specific command.

### setup / init
**Initialize i18n-sync skill (first-time setup)**

```bash
# As a skill
/i18n-sync setup

# As CLI
node dist/index.js setup
```

**What it does:**
- Validates prerequisites (Node.js >= 18, git repository, npm)
- Creates `.cache/` and `.state/` directories
- Generates default `config.json`
- Installs dependencies with `npm ci`
- Builds the skill

**Aliases:** `init` (same as setup)

**Note:** Setup is idempotent — can be run multiple times safely. After first run, it will prompt to remove `.state/setup-complete` to force re-setup.

**Translation options:**
- When running as a skill: Use `--skip-translate` and Claude handles translations in-context
- For standalone usage: Set `ANTHROPIC_API_KEY` for AI translation, or use `--skip-translate` for manual

### sync-all
**Full workflow automation**

```bash
# As a skill
/i18n-sync sync-all --skip-translate

# As CLI
node dist/index.js sync-all [options]
```

**Skill vs CLI Usage:**

| Command | Skill Syntax | CLI Syntax |
|---------|-------------|------------|
| Setup | `/i18n-sync setup` | `node dist/index.js setup` |
| Detect | `/i18n-sync detect-strings src/components` | `node dist/index.js detect-strings src/components` |
| Transform | `/i18n-sync transform-code src/components --dry-run` | `node dist/index.js transform-code src/components --dry-run` |
| Sync All | `/i18n-sync sync-all --skip-translate` | `node dist/index.js sync-all --skip-translate` |
| Status | `/i18n-sync status --history` | `node dist/index.js status --history` |

**Skill Advantages:**
- ✅ No API key needed (Claude handles translations in-context)
- ✅ Interactive feedback and suggestions
- ✅ Direct integration with your workflow

**CLI Advantages:**
- ✅ Can be used in scripts
- ✅ Automated workflows (CI/CD)
- ✅ Full API-based translation with ANTHROPIC_API_KEY

```bash
node dist/index.js sync-all [options]
```

**Options:**
- `--skip-translate` - Skip AI translation (use placeholder values)
- `--skip-validate` - Skip build/lint validation
- `--auto-commit` - Prompt for git commit after success
- `--dry-run` - Preview all changes without modifying files

**Examples:**
```bash
# Full workflow with preview
node dist/index.js sync-all --dry-run

# Skip translation for testing
node dist/index.js sync-all --skip-translate

# Run without validation (not recommended)
node dist/index.js sync-all --skip-validate
```

### detect-strings
**Find hardcoded Chinese/English strings**

```bash
# As a skill
/i18n-sync detect-strings src/components

# As CLI
node dist/index.js detect-strings [path] [options]
```

**Options:**
- `-o, --output <format>` - Output format: `table`, `json`, or `markdown`
- `-e, --exclude <patterns...>` - Exclude patterns (e.g., `**/test/**`)
- `--include-wrapped` - Include already-wrapped t() calls

**Examples:**
```bash
# Table output (default)
node dist/index.js detect-strings src/components

# JSON for scripting
node dist/index.js detect-strings src/components -o json > strings.json

# Markdown report
node dist/index.js detect-strings src/components -o markdown > report.md

# Exclude test files
node dist/index.js detect-strings src/components -e "**/*.test.*"
```

### transform-code
**Replace hardcoded strings with t() calls**

```bash
node dist/index.js transform-code [path] [options]
```

**Options:**
- `--dry-run` - Preview changes without modifying files
- `--namespace <ns>` - Force specific namespace (e.g., `characters`)
- `--interactive` - Confirm each file transformation

**Examples:**
```bash
# Preview before applying
node dist/index.js transform-code src/components --dry-run

# Force characters namespace
node dist/index.js transform-code src/components --namespace characters

# Interactive mode
node dist/index.js transform-code src/components --interactive
```

### translate
**Translate strings via Claude API**

```bash
node dist/index.js translate [options]
```

**Options:**
- `--keys <path>` - JSON file with keys to translate (required)
- `--lang <langs...>` - Target languages (default: `en vi`)
- `--output <path>` - Output directory (default: `.state/`)
- `--api-key <key>` - Anthropic API key (or set ANTHROPIC_API_KEY env var)

**Input JSON format:**
```json
[
  {
    "key": "characters.gender.male",
    "zh": "男",
    "context": "characters"
  }
]
```

**Examples:**
```bash
# Translate from file
node dist/index.js translate --keys new-keys.json

# Custom languages
node dist/index.js translate --keys keys.json --lang en vi zh

# Custom API key
node dist/index.js translate --keys keys.json --api-key sk-ant-...
```

### merge-files
**Merge translation files safely**

```bash
node dist/index.js merge-files [options]
```

**Options:**
- `--source <path>` - Upstream locales path
- `--target <path>` - Local locales path
- `--strategy <mode>` - Merge strategy: `keep-local`, `prefer-upstream`, `interactive`
- `--dry-run` - Preview merge without writing

**Examples:**
```bash
# Dry run to see what will change
node dist/index.js merge-files --dry-run

# Prefer upstream values
node dist/index.js merge-files --strategy prefer-upstream

# Interactive conflict resolution
node dist/index.js merge-files --strategy interactive
```

### status
**Show current state and history**

```bash
node dist/index.js status [options]
```

**Options:**
- `--history` - Show operation history (last 5)
- `--files` - Show modified files in last operation
- `--keys` - Show added keys in last operation

**Examples:**
```bash
# Quick status
node dist/index.js status

# Full history
node dist/index.js status --history

# What was changed?
node dist/index.js status --files --keys
```

### rollback
**Restore to previous state**

```bash
node dist/index.js rollback [snapshotId] [options]
```

**Options:**
- `--force` - Discard current changes without confirmation
- `--list` - List available snapshots

**Examples:**
```bash
# Rollback last operation
node dist/index.js rollback

# List snapshots first
node dist/index.js rollback --list

# Rollback to specific snapshot
node dist/index.js rollback abc123def
```

## Environment Setup

**Quick setup (recommended):**

```bash
# Run from project root
node .claude/skills/i18n-sync/dist/index.js setup
```

The setup command will:
1. Validate prerequisites (Node.js >= 18, git, npm)
2. Create necessary directories (`.cache/`, `.state/`)
3. Generate default `config.json`
4. Install dependencies
5. Build the skill
6. Prompt for ANTHROPIC_API_KEY

**Manual setup:**

```bash
# 1. Install dependencies
cd .claude/skills/i18n-sync
npm install

# 2. Build the skill
npm run build

# 3. Set up API key (for translation)
export ANTHROPIC_API_KEY=your_key_here
```

## Configuration

### Environment Variables

- `ANTHROPIC_API_KEY` - Claude API key for translation (required for `translate` command)

### Config File Structure

```json
{
  "localesPath": "src/locales",
  "sourceLang": "zh-CN",
  "targetLangs": ["en", "vi"],
  "namespaces": ["common", "script", "characters", "scenes", "director", "sclass", "freedom", "settings", "errors"],
  "excludePatterns": ["**/node_modules/**", "**/*.test.*", "**/*.spec.*", "**/dist/**", "**/out/**"],
  "componentExtensions": [".tsx", ".jsx"]
}
```

## Exit Codes

- `0` - Success
- `1` - Error (validation failed, translation error, etc.)

## Safety Features

- ✅ **Automatic snapshots** before any file modifications
- ✅ **Build + lint validation** before committing changes
- ✅ **Auto-rollback** if validation fails
- ✅ **Dry-run modes** for all commands
- ✅ **Conflict detection** in merge operations
- ✅ **Preserves existing translations** (never overwrites)

## Troubleshooting

### "No Anthropic API key found"
```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

### "Build failed, rolling back..."
- Check for TypeScript errors
- Run `npm run lint` to see specific issues
- Fix errors and run sync again

### "No hardcoded strings found"
- All strings are already wrapped with `t()`
- No action needed

## Workflow Examples

### After Upstream Update
```bash
# 1. Pull changes
git fetch upstream
git merge upstream/main

# 2. Run i18n-sync
node .claude/skills/i18n-sync/dist/index.js sync-all

# 3. Review changes
git diff src/locales/

# 4. Commit
git add .
git commit -m "chore: sync translations from upstream"
```

### Development Workflow
```bash
# 1. Detect new strings
node .claude/skills/i18n-sync/dist/index.js detect-strings src/components -o markdown > new-strings.md

# 2. Preview transformation
node .claude/skills/i18n-sync/dist/index.js transform-code src/components --dry-run

# 3. Apply changes
node .claude/skills/i18n-sync/dist/index.js transform-code src/components

# 4. Translate manually or via API
node .claude/skills/i18n-sync/dist/index.js translate --keys new-keys.json

# 5. Merge translations
node .claude/skills/i18n-sync/dist/index.js merge-files

# 6. Check status
node .claude/skills/i18n-sync/dist/index.js status --history
```
