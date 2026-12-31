---
id: task.366.plan
title: "Implementation Plan: Reusable colab-workstation skill for any consumer repository"
type: plan
task-ref: task.366.colab-workstation-skill.md
---

# Implementation Plan: Reusable colab-workstation skill for any consumer repository

> Requirements and success criteria: [task.366.colab-workstation-skill.md](task.366.colab-workstation-skill.md)

## Overview

Create a self-contained `skills/colab-workstation/` skill that parameterizes the existing `scripts/colab/` workstation and headless test-offload scripts around a git-derived project slug and an optional `colab:` block in `skills-config.yaml`, plus opt-in `agy` + `agyd` provisioning, leaving `agent-skills`'s own `scripts/colab/` untouched until `task.367`.

## Phase-by-Phase Implementation Guide

### Phase 1: Scaffold Skill & Config Resolver

**Files to create:**
- `skills/colab-workstation/SKILL.md` — skeleton frontmatter (`name: colab-workstation`, concise trigger description)
- `skills/colab-workstation/scripts/resolve-colab-config.sh` — config loader sourced by every script in `skills/colab-workstation/scripts/`

**Exact changes:**
- Source `shared/resources/read-config.sh` (rewritten to `references/read-config.sh` by `npm run bundle:skill skills/colab-workstation`).
- Derive default `COLAB_PROJECT_SLUG` from `basename "$(git rev-parse --show-toplevel)"` (lowercased, non-`[A-Za-z0-9._-]` replaced with `-`, leading `-`/`.` stripped; fallback `colab-repo`).
- Read two-level scalar keys with `read_nested_config_key colab <key>`:
  - `colab.session` → `COLAB_SESSION` (default: `$COLAB_PROJECT_SLUG`)
  - `colab.host` → `COLAB_HOST_ALIAS` (default: `colab-$COLAB_PROJECT_SLUG`)
  - `colab.remoteDir` → `COLAB_WORKSTATION_DIR` (default: `/content/$COLAB_PROJECT_SLUG`)
  - `colab.installCommand` → `COLAB_INSTALL_CMD` (default: `auto` → runs `npm install` iff `package.json` exists in checkout)
  - `colab.bootstrapHook` → `COLAB_BOOTSTRAP_HOOK` (default: empty; when set, must be a relative path whose `realpath -m` stays inside the repo root)
  - `colab.installAgy` → `COLAB_INSTALL_AGY` (`true` | `false`, default `false`)
  - `colab.defaultRunScript` → `COLAB_DEFAULT_RUN_SCRIPT` (default: `ci:fast`)
- Derive secondary paths from `$COLAB_PROJECT_SLUG`:
  - `COLAB_CHECK_DIR="${COLAB_CHECK_DIR:-/content/${COLAB_PROJECT_SLUG}-check}"`
  - `COLAB_VM_LOCK="/var/lib/colab-workstation-${COLAB_PROJECT_SLUG}/run.lock"`
  - `COLAB_LOCAL_CACHE_DIR="$HOME/.cache/colab-workstation-${COLAB_PROJECT_SLUG}"`
- Validate `COLAB_PROJECT_SLUG`, `COLAB_SESSION`, `COLAB_HOST_ALIAS` with `colab_valid_name`, and `COLAB_WORKSTATION_DIR` with `colab_config_safe`. Exit 2 on any violation.

### Phase 2: Parameterize Workstation & Headless Scripts

**Files to create (ported from `scripts/colab/` and `scripts/lib/sync-worktree.sh`):**
- `skills/colab-workstation/scripts/colab-lib.sh`
- `skills/colab-workstation/scripts/ssh-config.sh`
- `skills/colab-workstation/scripts/dev-up.sh`
- `skills/colab-workstation/scripts/dev-down.sh`
- `skills/colab-workstation/scripts/audit-unsaved.sh`
- `skills/colab-workstation/scripts/as-colabrunner.sh`
- `skills/colab-workstation/scripts/run.sh`
- `skills/colab-workstation/scripts/sync-worktree.sh`

**Exact changes:**
- Replace every hardcoded `agent-skills` literal (identified at `scripts/colab/colab-lib.sh:12,136,173`, `ssh-config.sh:43,107,108,282`, `dev-up.sh:46`, `dev-down.sh:30`, `as-colabrunner.sh:33`, `run.sh:169,380`):
  - `colab_workstation_socket`: `printf '%s/.ssh/cm-%s-%s\n' "$HOME" "$COLAB_PROJECT_SLUG" "$hash"` (keep total length well under 104 bytes by truncating slug prefix to 16 chars before `-<hash8>`).
  - `ssh-config.sh`: `BEGIN_LINE="# BEGIN colab-workstation $HOST_ALIAS"`, `END_LINE="# END colab-workstation $HOST_ALIAS"`.
  - `dev-up.sh`: accept `--remote-dir PATH`, `--install-agy`, `--no-install-agy`; run `COLAB_INSTALL_CMD` (or auto-detected `npm install` when `package.json` exists); if `COLAB_BOOTSTRAP_HOOK` is set, verify it exists inside the cloned checkout and execute `bash "$dir/$hook" </dev/null`.
  - `run.sh`: source sibling `sync-worktree.sh` via `"$SCRIPT_DIR/sync-worktree.sh"`; set `RUN_DIR="/content/${COLAB_PROJECT_SLUG}-test-$RUN_KEY"` and `DEFAULT_RUN_SCRIPT="$COLAB_DEFAULT_RUN_SCRIPT"`.

### Phase 3: Opt-in `agy` + `agyd` Provisioning in `bootstrap.sh`

**Files to create:**
- `skills/colab-workstation/scripts/bootstrap.sh`

**Exact changes:**
- Accept `--slug SLUG` (default `default`, validated with `^[A-Za-z0-9._-]+$`) and `--install-agy` alongside existing `--cache-dir` and `--workstation`.
- Parameterize paths:
  - `state_dir="$root/var/lib/colab-workstation"` (shared toolchain stamps across repos on one VM)
  - `CACHE_DIR="$drive/.colab-workstation/cache"` (when Drive mounted) else `"$root/var/cache/colab-workstation"`
  - `obs="$drive/.colab-workstation/$slug/observations"`
  - `profile="$root/etc/profile.d/colab-workstation-${slug}.sh"`
- Add `install_agy()` (called only when `install_agy=1`):
  - Stamp file: `$state_dir/bootstrap-agy-v1.stamp`
  - Installer URL overridable for tests via `COLAB_AGY_INSTALL_CMD` (default: `curl -fsSL https://antigravity.google/cli/install.sh | bash`)
  - Append `export PATH="/root/.local/bin:$PATH"` and `alias agyd="agy --dangerously-skip-permissions"` idempotently to `$root/root/.bashrc` and `$root/etc/profile.d/colab-workstation-agy.sh`.

### Phase 4: Skill Documentation, Bundling & Catalog

**Files to modify/create:**
- `skills/colab-workstation/SKILL.md` — full instructions, `colab:` config snippet, consumer `package.json` forwarding example, troubleshooting table
- `docs/reference/configuration.md` — add `## Colab Workstation (colab)` section documenting every key
- `docs/reference/commands.md` — document `/colab-workstation` (required by `tests/skill-doc-coverage.test.js`)
- `docs/reference/activation-phrases.md` — add `colab-workstation` activation phrases (required by `tests/skill-doc-coverage.test.js`)
- `CHANGELOG.md` — add `[Unreleased]` bullet citing `(task 366)`
- Run: `npm run bundle:skill skills/colab-workstation && npm run generate-catalog && npm run generate-skill-deps && python3 skills/create-skill/scripts/quick_validate.py skills/colab-workstation`

### Phase 5: Offline Test Suite & Quality Gates

**Files to create/modify:**
- `skills/colab-workstation/tests/colab-workstation.test.js`
- `package.json` — add `'skills/colab-workstation/tests/*.test.js'` to `test:suite`

**Exact changes:**
- Reuse stub conventions from `tests/test-colab-workstation.test.js` and `tests/test-colab-runner.test.js` (isolated temp dirs cleaned in `t.after`, `maxBuffer: 256 * 1024 * 1024` for `git` spawns per `git-output-bounded.test.mjs`, generic repo fixture names `repo-alpha` / `repo-beta` per `no-consumer-names.test.js`).

## Key Patterns and References

- `shared/resources/read-config.sh` — two-tier YAML reader (`AGENT_SKILLS_CONFIG_TIER=python|awk` testing hooks)
- `scripts/colab/colab-lib.sh` — `colab_valid_name`, `colab_config_safe`, `colab_store_path`, `colab_session_state`
- `tests/test-colab-workstation.test.js` — offline stubbing patterns for `colab`, `ssh`, `COLAB_BOOTSTRAP_ROOT`
- `docs/reference/configuration.md` — `skills-config.yaml` schema conventions

## Testing Approach

1. Config resolution unit tests (absent file, python tier, awk tier, CLI override precedence, hostile config values refused with exit 2).
2. Multi-repo `~/.ssh/config` coexistence test (`repo-alpha` + `repo-beta` applied and selectively removed).
3. `bootstrap.sh --workstation` tests with and without `--install-agy` (verify off-by-default, alias/PATH wiring, warm-stamp skip with zero installer calls).
4. `dev-up.sh` `installCommand` and `bootstrapHook` tests (including `../escape` refusal).
5. `dev-down.sh` + `audit-unsaved.sh` fail-closed test against a parameterized `COLAB_WORKSTATION_DIR`.
6. Headless `run.sh` test verifying parameterized `RUN_DIR` and `sync-worktree.sh` resolution.
7. Full repo gates: `npm run lint:shell`, `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, `npm run eval:all`.
