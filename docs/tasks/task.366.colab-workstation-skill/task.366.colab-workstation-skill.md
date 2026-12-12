---
id: task.366
title: "Reusable colab-workstation skill for any consumer repository"
type: task
description: "Package the parameterized Google Colab workstation (colab:up/down/ssh-config/as-colabrunner) and headless test offload (test:colab) engine into a self-contained skills/colab-workstation/ skill configured via skills-config.yaml."
tags: [infrastructure, developer-tooling, colab, remote-ssh, skill]
category: infrastructure
risk_level: medium
status: accepted
priority: High
created: 2026-12-12
updated: 2026-12-12
assignee:
estimated_effort_hours: 16
github_issue: 1067
---

# Technical Task: Reusable colab-workstation skill for any consumer repository

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.366.review.1.colab-workstation-skill.md` implemented 2026-12-12
**GitHub Issue**: [#1067](https://github.com/Gamaroff/agent-skills/issues/1067)

---

## 1. Overview

Generalize the Google Colab headless test runner (`task.363`) and Remote-SSH workstation (`task.364`) from `agent-skills`-specific scripts into a reusable, self-contained skill at `skills/colab-workstation/`. Any consumer repository that installs skills from `agent-skills` will be able to spin up a Colab workstation VM, connect via `ssh` or Remote-SSH IDE, optionally install coding agents (`agy` + `agyd` alias), run tests as non-root `colabrunner` or via headless `test:colab`, and stop the VM through the fail-closed 4-way teardown guard — configured via an optional `colab:` block in `skills-config.yaml` with zero copied bash.

**Scope**: New `skills/colab-workstation/` skill (SKILL.md, parameterized scripts, bundled shared resources, unit/integration tests), `skills-config.yaml` `colab:` schema documentation, and catalog/dependency regeneration. Existing `scripts/colab/` and `package.json` in `agent-skills` are left untouched in this task (migrated in `task.367`).

---

## 2. Motivation

### Current Problems

1. **Repo-specific hardcoding**: `scripts/colab/` hardcodes `agent-skills` across 8 scripts (`scripts/colab/colab-lib.sh:12,136,173`, `scripts/colab/bootstrap.sh:114,143,144,240,274,289`, `scripts/colab/dev-up.sh:46`, `scripts/colab/dev-down.sh:30`, `scripts/colab/ssh-config.sh:43,107,108`, `scripts/colab/run.sh:169,380`, `scripts/colab/as-colabrunner.sh:33`), preventing reuse in other repositories without collisions in `~/.ssh/config`, ControlPath sockets, or Colab session names.
2. **Hardcoded install step and no per-repo bootstrap hook**: `scripts/colab/dev-up.sh` hardcodes `npm install`, and `scripts/colab/bootstrap.sh` (base tools at `:37`, PyYAML at `:73,213-215`) has no hook for consumer repositories using `pnpm`, `yarn`, `uv`, `go`, or custom system packages to layer their own setup on top of the shared base toolchain.
3. **No built-in agent CLI provisioning**: Contributors running Antigravity CLI (`agy` / `agyd`) on a Colab workstation currently have to install `agy`, configure `/root/.local/bin` on `PATH`, and add the `agyd` alias manually on every new VM.
4. **Copy-paste drift risk**: Rebuilding `task.363` and `task.364` per repository would duplicate ~1,100 lines of security-sensitive bash (168 security probes, 5 QA cycles of ControlPath/store/audit edge cases) and cause fixes to diverge across repos.

### Benefits of a Reusable `colab-workstation` Skill

1. **Single source of truth**: One tested engine maintained in `agent-skills` and distributed to every consumer via `setup-consumer.sh` into `.agents/skills/colab-workstation/`.
2. **Zero-collision multi-repo defaults**: Session name, SSH host alias (`colab-<repo>`), ControlPath socket (`cm-<repo>-<hash8>`), and remote clone path (`/content/<repo>`) derive automatically from the repository slug unless overridden in `skills-config.yaml`.
3. **Opt-in coding agent wiring**: Consumer repos can opt into `colab.installAgy: true` in `skills-config.yaml` (installing `agy` plus the `agyd` alias) so fresh VMs arrive ready to run `tmux` + `agyd`.
4. **Extensible per-repo bootstrap**: An optional `colab.installCommand` and `colab.bootstrapHook` script let non-Node or monorepo consumers run their own dependency/system setup without forking the engine.
5. **Independent shippability**: Shipping the primitive before migrating `agent-skills` (`task.367`) allows clean review and instant rollback without touching `agent-skills`'s working `npm run colab:*` / `test:colab` routes.

---

## 3. Technical Background

### Current Architecture

All Colab logic currently lives in repo-local scripts under `scripts/colab/` and `scripts/lib/sync-worktree.sh`:

- `scripts/colab/colab-lib.sh` — SSH/master args, `colab_valid_name` (`:140`), `colab_config_safe` (`:145`), `colab_store_path`, `colab_workstation_socket` (`:173`, hardcoded `cm-agent-skills-<hash8>`), `colab_session_state`, `colab_lock_command`, `colab_suite_script`, `COLAB_VM_LOCK=/var/lib/agent-skills-colab/run.lock` (`:12`), `COLAB_WORKSTATION_DIR=/content/agent-skills` (`:136`).
- `scripts/colab/ssh-config.sh` — fenced `~/.ssh/config` writer (`SESSION=agent-skills` at `:43`, `# BEGIN agent-skills $HOST_ALIAS` at `:107`).
- `scripts/colab/dev-up.sh` — VM provisioner (`SESSION=agent-skills` at `:46`, clones to `$COLAB_WORKSTATION_DIR`, runs `npm install`, handles `--gh-auth` / `--gh-token-stdin`).
- `scripts/colab/dev-down.sh` + `scripts/colab/audit-unsaved.sh` — fail-closed 4-way teardown guard across main checkout and linked worktrees (`SESSION=agent-skills` at `dev-down.sh:30`).
- `scripts/colab/bootstrap.sh` — stdin toolchain installer with base + `--workstation` stamps (`state_dir=/var/lib/agent-skills-colab` at `:114`, Drive cache `.agent-skills-colab/cache` at `:144`, `OBS_WORKSPACE` at `:240`).
- `scripts/colab/as-colabrunner.sh` — non-root test runner (`CHECK_DIR=/content/agent-skills-check` at `:33`).
- `scripts/colab/run.sh` — headless `test:colab` runner (`RUN_DIR=/content/agent-skills-test-$RUN_KEY` at `:169`, local cache `$HOME/.cache/agent-skills-colab` at `:380`), sourcing `scripts/lib/sync-worktree.sh`.
- `shared/resources/read-config.sh` — canonical two-tier (`python3`+PyYAML / `awk` fallback) `skills-config.yaml` reader already used by skills across this repository.

### Target Architecture

```mermaid
flowchart LR
    CFG["Consumer skills-config.yaml (optional colab: block)"] --> RES["resolve-colab-config.sh (read-config.sh + git repo slug)"]
    RES --> LIB["colab-lib.sh"]
    LIB --> SSH["ssh-config.sh (Host colab-repo)"]
    LIB --> UP["dev-up.sh + bootstrap.sh (--workstation, opt-in agy, installCmd, hook)"]
    LIB --> DOWN["dev-down.sh + audit-unsaved.sh"]
    LIB --> RUN["run.sh + sync-worktree.sh (headless test offload)"]
    LIB --> AS["as-colabrunner.sh"]
```

A self-contained skill `skills/colab-workstation/` bundles:

- `SKILL.md` — triggers, usage, configuration schema summary, and command recipes for agents and developers.
- `scripts/resolve-colab-config.sh` — derives project slug from `git rev-parse --show-toplevel` (sanitized and validated with `colab_valid_name`), reads optional `colab:` overrides from `skills-config.yaml` via bundled `references/read-config.sh`, and exports normalized `COLAB_PROJECT_SLUG`, `COLAB_SESSION`, `COLAB_HOST_ALIAS`, `COLAB_WORKSTATION_DIR`, `COLAB_CHECK_DIR`, `COLAB_INSTALL_CMD`, `COLAB_BOOTSTRAP_HOOK`, `COLAB_DEFAULT_RUN_SCRIPT`, and `COLAB_INSTALL_AGY` (opt-in, default `false`).
- `scripts/{colab-lib.sh,ssh-config.sh,dev-up.sh,dev-down.sh,audit-unsaved.sh,bootstrap.sh,as-colabrunner.sh,run.sh,sync-worktree.sh}` — parameterized engine where all paths, lock dirs, fence markers (`# BEGIN colab-workstation <host>`), ControlPath sockets (`cm-<slug>-<hash8>`), Drive folders (`MyDrive/.colab-workstation/<slug>/...`), and cache dirs use `COLAB_PROJECT_SLUG` (validated by `colab_valid_name` and `colab_config_safe`).
- Opt-in agent install in `bootstrap.sh --workstation`: when `--install-agy` is passed (from `colab.installAgy: true` or CLI flag), installs `agy` via the official installer, adds `/root/.local/bin` to `PATH` and `alias agyd="agy --dangerously-skip-permissions"` to `/root/.bashrc` and `/etc/profile.d/colab-workstation-agy.sh` (idempotent, stamped separately so enabling it later runs on a warm VM).
- Optional per-repo hooks: `colab.installCommand` (default: auto-detect `npm install` when `package.json` exists, else skip) and `colab.bootstrapHook` (repo-relative path executed on the VM after base bootstrap when present and within the repo root — path-traversal rejected).

### Important Clarifications

- **No changes to `scripts/colab/` in this task**: `agent-skills`'s existing `scripts/colab/*` and `package.json` scripts remain untouched so `task.363`/`task.364` behaviour cannot regress while `skills/colab-workstation/` is built and reviewed. `task.367` performs the migration and removes the duplicate copy.
- **Bundler compliance**: `skills/colab-workstation/` references `shared/resources/read-config.sh` (and any shared doc citations using fragment `#section` syntax per `AGENTS.md` § "Cite or depend"), then runs `npm run bundle:skill skills/colab-workstation` and `npm run generate-catalog`.
- **Security parity with `task.364`**: Every derived or config-supplied value (`COLAB_PROJECT_SLUG`, `COLAB_SESSION`, `COLAB_HOST_ALIAS`, `COLAB_WORKSTATION_DIR`, `COLAB_BOOTSTRAP_HOOK`) passes through `colab_valid_name` / `colab_config_safe` / repo-root containment checks before touching `~/.ssh/config`, `ProxyCommand`, or remote shells.

---

## 4. Scope

### In Scope

- ✅ **New skill package** `skills/colab-workstation/` (`SKILL.md`, `scripts/*`, `references/*` via bundler, `tests/*`).
- ✅ **Parameterization of both modes**: Remote-SSH workstation (`ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, `audit-unsaved.sh`, `as-colabrunner.sh`, `bootstrap.sh`) and headless test offload (`run.sh`, `sync-worktree.sh`).
- ✅ **Config resolution**: `skills-config.yaml` `colab:` block via `shared/resources/read-config.sh` with git-inferred defaults and CLI flag overrides (`--session`, `--host`, `--remote-dir`, `--install-agy`, etc.).
- ✅ **Opt-in `agy` + `agyd` provisioning**: Controlled by `colab.installAgy: true` (default `false`) or `--install-agy` flag on `dev-up.sh` / `bootstrap.sh --workstation`.
- ✅ **Per-repo extensibility**: `colab.installCommand` and `colab.bootstrapHook` (with path-containment validation).
- ✅ **Offline test suite** under `skills/colab-workstation/tests/` covering config resolution, multi-repo isolation (two repos in one `~/.ssh/config`), opt-in `agy` + `agyd` stamp/install, custom `installCommand`/`bootstrapHook`, security boundary probes, and headless `run.sh` offload.
- ✅ **Documentation & catalog**: Document `colab:` keys in `docs/reference/configuration.md`, update `CHANGELOG.md`, run `npm run bundle`, `npm run generate-catalog`, `npm run generate-skill-deps`, and `npm run validate`.

### Out of Scope

- ❌ **Migrating `agent-skills` off `scripts/colab/`**: Handled by `task.367` (depends on `task.366`) so the primitive ships and is tested independently first.
- ❌ **Installing skills into external consumer repos**: Consumers pull the new skill on their next `setup-consumer.sh` update.
- ❌ **Windows OpenSSH support**: Windows OpenSSH lacks `ControlMaster`; remains unsupported as in `task.364`.
- ❌ **Automatic Google Drive mounting**: `colab drivemount` requires interactive browser OAuth consent and remains owner-initiated.

---

## 5. Breaking Changes

None — this task introduces a brand-new skill (`skills/colab-workstation/`) and optional `colab:` keys in `skills-config.yaml`. Existing `scripts/colab/` and `package.json` entries in `agent-skills` are unchanged.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.366.plan.colab-workstation-skill.md](task.366.plan.colab-workstation-skill.md)

### Phase 1: Scaffold Skill & Config Resolver (Risk: Low)

- [x] Initialize `skills/colab-workstation/` structure (`SKILL.md`, `scripts/`, `tests/`).
- [x] Implement `scripts/resolve-colab-config.sh` using `shared/resources/read-config.sh` to resolve `colab:` keys from `skills-config.yaml` with git-slug defaults (`COLAB_PROJECT_SLUG`, `COLAB_SESSION`, `COLAB_HOST_ALIAS`, `COLAB_WORKSTATION_DIR`, `COLAB_CHECK_DIR`, `COLAB_INSTALL_CMD`, `COLAB_BOOTSTRAP_HOOK`, `COLAB_INSTALL_AGY`, `COLAB_DEFAULT_RUN_SCRIPT`).
- [x] Validate all resolved identifiers/paths with `colab_valid_name` and `colab_config_safe`, failing closed (exit 2) on invalid config values or `bootstrapHook` escaping the repository root.

### Phase 2: Parameterize Workstation & Headless Scripts (Risk: Medium)

- [x] Port `colab-lib.sh`, `ssh-config.sh`, `dev-up.sh`, `dev-down.sh`, `audit-unsaved.sh`, `as-colabrunner.sh`, `run.sh`, and `sync-worktree.sh` into `skills/colab-workstation/scripts/` with all hardcoded `agent-skills` strings replaced by `COLAB_PROJECT_SLUG` / resolved config variables.
- [x] Update `ssh-config.sh` fence markers to `# BEGIN colab-workstation $HOST_ALIAS` / `# END colab-workstation $HOST_ALIAS` so multiple consumer repos coexist cleanly in one `~/.ssh/config`.
- [x] Wire `colab.installCommand` (with `package.json` auto-detect fallback) and `colab.bootstrapHook` into `dev-up.sh` without passing secrets in argv.

### Phase 3: Opt-in `agy` + `agyd` Provisioning in `bootstrap.sh` (Risk: Low)

- [x] Port `bootstrap.sh` into `skills/colab-workstation/scripts/bootstrap.sh` with parameterized `state_dir`, `CACHE_DIR`, Drive paths (`MyDrive/.colab-workstation/<slug>/...`), and `/etc/profile.d/colab-workstation-<slug>.sh`.
- [x] Add `--install-agy` flag (wired from `COLAB_INSTALL_AGY=true` or `dev-up.sh --install-agy`) that installs `agy` (using a mockable `COLAB_AGY_INSTALL_CMD` override in tests), adds `/root/.local/bin` to `PATH`, adds `alias agyd="agy --dangerously-skip-permissions"` to `/root/.bashrc` and `/etc/profile.d/colab-workstation-agy.sh`, and records its own stamp (`bootstrap-agy-v1.stamp`) so enabling it on a warm VM works idempotently.

### Phase 4: Skill Documentation, Bundling & Catalog (Risk: Low)

- [x] Author `skills/colab-workstation/SKILL.md` with clear frontmatter description, setup/usage instructions, `skills-config.yaml` `colab:` example, and troubleshooting pointers.
- [x] Document the `colab:` schema in `docs/reference/configuration.md`, and add `colab-workstation` entries to `docs/reference/commands.md` and `docs/reference/activation-phrases.md` (required by `tests/skill-doc-coverage.test.js`).
- [x] Run `npm run bundle:skill skills/colab-workstation`, `npm run generate-catalog`, `npm run generate-skill-deps`, `npm run validate`, and add a `CHANGELOG.md` entry citing `(task 366)`.

### Phase 5: Offline Test Suite & Quality Gates (Risk: Medium)

- [x] Write `skills/colab-workstation/tests/colab-workstation.test.js` covering config resolution (python + awk tiers), multi-repo `~/.ssh/config` coexistence, socket/session isolation between two repos, opt-in `agy` + `agyd` provisioning (off by default, on via config/flag, idempotent stamp), `installCommand` & `bootstrapHook` (including path-traversal refusal), fail-closed teardown guard, and headless `run.sh` offload.
- [x] Verify `npm run lint:shell`, `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, and `npm run eval:all` all exit 0 with zero leaked temp directories.

---

## 7. Files Summary

### New Files

- `skills/colab-workstation/SKILL.md` — skill metadata and operational instructions
- `skills/colab-workstation/scripts/resolve-colab-config.sh` — `skills-config.yaml` + git-slug config resolver
- `skills/colab-workstation/scripts/colab-lib.sh` — shared parameterized Colab helpers
- `skills/colab-workstation/scripts/ssh-config.sh` — multi-repo fenced `~/.ssh/config` manager
- `skills/colab-workstation/scripts/dev-up.sh` — parameterized workstation provisioner
- `skills/colab-workstation/scripts/dev-down.sh` — parameterized teardown orchestrator
- `skills/colab-workstation/scripts/audit-unsaved.sh` — 4-way unsaved-work guard
- `skills/colab-workstation/scripts/as-colabrunner.sh` — non-root test runner on VM
- `skills/colab-workstation/scripts/bootstrap.sh` — parameterized toolchain + opt-in `agy`/`agyd` installer
- `skills/colab-workstation/scripts/run.sh` — parameterized headless `test:colab` runner
- `skills/colab-workstation/scripts/sync-worktree.sh` — worktree sync helper for headless offload
- `skills/colab-workstation/references/read-config.sh` — bundled by `npm run bundle`
- `skills/colab-workstation/tests/colab-workstation.test.js` — offline unit/integration & security test suite

### Modified Files

- `docs/reference/configuration.md` — document the optional `colab:` configuration schema
- `docs/reference/commands.md` — document `/colab-workstation` (required by `tests/skill-doc-coverage.test.js`)
- `docs/reference/activation-phrases.md` — add `colab-workstation` activation phrases (required by `tests/skill-doc-coverage.test.js`)
- `docs/reference/skill-catalog.md` — regenerated via `npm run generate-catalog`
- `README.md` — regenerated via `npm run generate-catalog`
- `shared/resources/skill-dependencies.json` — regenerated via `npm run generate-skill-deps`
- `CHANGELOG.md` — add `[Unreleased]` entry citing `(task 366)`
- `package.json` — register `skills/colab-workstation/tests/*.test.js` in `test:suite`

---

## 8. Testing Strategy

- **Unit tests (config & validation)**: Test `resolve-colab-config.sh` under both `AGENT_SKILLS_CONFIG_TIER=python` and `AGENT_SKILLS_CONFIG_TIER=awk` (and absent `skills-config.yaml`), confirming slug derivation, override precedence (CLI flag > `skills-config.yaml` > git-slug default), and exit 2 refusal on hostile/invalid values (`colab_valid_name`, `colab_config_safe`, `bootstrapHook` outside repo root).
- **Multi-repo isolation tests**: Apply `ssh-config.sh --apply` for two distinct repos (`repo-alpha`, `repo-beta`) into one temp `~/.ssh/config`; verify both fenced blocks coexist, neither overwrites the other, each gets a distinct `ControlPath` socket, and removing one preserves the other byte-for-byte.
- **Opt-in `agy` + `agyd` tests**: Run `bootstrap.sh --workstation` with `COLAB_BOOTSTRAP_ROOT` (temp root, cleaned in `t.after`) without `--install-agy` (assert `agy` not installed) and with `--install-agy` (assert `agy` installed, `agyd` alias in `.bashrc` and `/etc/profile.d/`, stamp written, second run skips install).
- **Teardown & headless offload tests**: Port key fail-closed `audit-unsaved.sh` / `dev-down.sh` assertions and `run.sh` parameterized `RUN_DIR` assertions with stubbed `colab`/`ssh` binaries.
- **Repo-wide guards**: Ensure `scripts/test-tmpdir.mjs` reports zero temp-dir leaks, `tests/no-consumer-names.test.js` passes (generic fixture names like `repo-alpha` / `repo-beta` only), `tests/skill-doc-coverage.test.js`, `tests/skill-frontmatter.test.js`, `tests/test-runner-reach.test.js`, and `tests/bundled-links.test.js` pass on the new skill and test suite, `npm run lint:shell` (ShellCheck `-S warning`) is clean on all new `.sh` files, and `npm run bundle:check` + `npm run check:generated` + `npm run validate:all` pass.

---

## 9. Success Criteria

### Functional

- [x] `skills/colab-workstation/scripts/resolve-colab-config.sh` resolves defaults from any git repository with no `skills-config.yaml` present, and applies `colab:` overrides when present (tested on both `python` and `awk` tiers).
- [x] Two distinct repositories can run `ssh-config.sh --apply` against the same `~/.ssh/config` without colliding on host alias, fence markers, or `ControlPath` socket, and `--remove` for one leaves the other intact.
- [x] `bootstrap.sh --workstation` leaves `agy` uninstalled by default and installs `agy` + `alias agyd="agy --dangerously-skip-permissions"` idempotently when `--install-agy` (or `colab.installAgy: true`) is enabled.
- [x] `dev-up.sh` honours `colab.installCommand` and `colab.bootstrapHook`, and rejects a `bootstrapHook` path that escapes the repository root.
- [x] `dev-down.sh` preserves the fail-closed 4-way unsaved-work audit over the parameterized `COLAB_WORKSTATION_DIR` and linked worktrees.
- [x] Headless `run.sh` operates with parameterized remote run dir and local cache dir for any repo slug.

### Performance

- [x] Warm `bootstrap.sh --workstation --install-agy` with valid base, workstation, and `agy` stamps skips all downloads/installs (0 `curl` / installer calls, verified in offline test).
- [x] Offline test suite `skills/colab-workstation/tests/colab-workstation.test.js` completes in under 30 seconds (median of 5 runs on the PR head commit measured via `uptime && time node --test skills/colab-workstation/tests/colab-workstation.test.js`, recorded with host load in the QA report).

### Code Quality

- [x] `npm run lint:shell` passes at `-S warning` across all new scripts under `skills/colab-workstation/scripts/`.
- [x] `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, and `npm run eval:all` all exit 0.
- [x] Zero temp-directory leaks under `scripts/test-tmpdir.mjs`, and `tests/no-consumer-names.test.js` passes.
- [x] Existing `scripts/colab/` files and `tests/test-colab-runner.test.js` / `tests/test-colab-workstation.test.js` remain unmodified and green.

### Migration & Documentation

- [x] `skills/colab-workstation/SKILL.md` passes `quick_validate.py` and documents setup, `skills-config.yaml` `colab:` keys, `agy`/`agyd` opt-in, and teardown.
- [x] `docs/reference/configuration.md` documents every `colab:` configuration key, its type, default, and validation rule; `docs/reference/commands.md` and `docs/reference/activation-phrases.md` document `colab-workstation` (verified by `tests/skill-doc-coverage.test.js`).
- [x] `CHANGELOG.md` cites `(task 366)` under `[Unreleased]`.

---

## 10. Risk Assessment

### High Risk

- **Config value injection into `~/.ssh/config` or remote shell**: A malicious or malformed `skills-config.yaml` value (e.g. `session`, `host`, `remoteDir`, `bootstrapHook`) could inject SSH directives or shell commands.
  - *Probability*: Medium | *Impact*: High
  - *Mitigation*: Validate every identifier with `colab_valid_name`, every path/value with `colab_config_safe`, and `bootstrapHook` with `realpath` containment inside the repo root before any write or remote command; cover with negative security tests.

### Medium Risk

- **YAML reader divergence between Python and Awk tiers**: Nested `colab:` keys in `skills-config.yaml` could parse differently when PyYAML is absent.
  - *Probability*: Medium | *Impact*: Medium
  - *Mitigation*: Stick to two-level scalar keys (`colab.session`, `colab.host`, `colab.installAgy`, `colab.installCommand`, `colab.bootstrapHook`, `colab.remoteDir`, `colab.defaultRunScript`) that `read_nested_config_key` supports identically in both tiers, and test both tiers explicitly.
- **Bundler drift (`UNREACHED` or missing `references/`)**: Adding a skill that references `shared/resources/read-config.sh` without bundling fails CI.
  - *Probability*: Low | *Impact*: Medium
  - *Mitigation*: Run `npm run bundle:skill skills/colab-workstation` and `npm run bundle:check` before commit.

### Low Risk

- **Duplicate maintenance window until `task.367` lands**: `scripts/colab/` and `skills/colab-workstation/scripts/` temporarily coexist.
  - *Probability*: High | *Impact*: Low
  - *Mitigation*: `task.367` is filed immediately alongside `task.366` to remove the duplication once `task.366` merges.

---

## 11. Rollback Plan

- **Trigger**: Any regression in CI (`bundle:check`, `validate:all`, `test`, `eval:all`) or a security flaw discovered in `skills/colab-workstation/`.
- **Immediate rollback (< 5 minutes)**: Revert the squash commit for `task.366` on `develop` (`git revert <sha>`). Because `scripts/colab/` and `package.json` `colab:*`/`test:colab` entries are untouched by `task.366`, reverting cleanly removes `skills/colab-workstation/` and regenerates catalog entries with zero impact on existing workflows.
- **Forward fix**: Patch `skills/colab-workstation/scripts/*`, re-run `npm run bundle:skill skills/colab-workstation` and `npm test`.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
| --- | --- | --- | --- |
| 2026-12-12 | 1.0 | Initial draft | create-task |
| 2026-12-12 | 1.1 | Review passed (8/10) — standardized colab.installAgy / COLAB_AGY_INSTALL_CMD, added skill-doc-coverage reference updates, clarified base toolchain scope, and pinned performance measurement command | review-task |
| 2026-12-12 |  | Status → ready-for-development | review-task |
| 2026-12-12 |  | Implemented — 13 new files, 9 modified files, 13 offline tests passing | develop |
| 2026-12-12 | 1.2 | Accepted — DoD verified (`task.366.dod.1.colab-workstation-skill.md`); QA Cycle 2 PASS; PR #1069 | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: Scaffold Skill & Config Resolver
- [x] Phase 2: Parameterize Workstation & Headless Scripts
- [x] Phase 3: Opt-in `agy` + `agyd` Provisioning in `bootstrap.sh`
- [x] Phase 4: Skill Documentation, Bundling & Catalog
- [x] Phase 5: Offline Test Suite & Quality Gates

---

## References

- `docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md`
- `docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.colab-remote-ssh-ide-workstation.md`
- `docs/contributing/colab-remote-dev.md`
- `docs/contributing/testing-colab.md`
- `docs/runbooks/colab-development.md`
- `shared/resources/read-config.sh`

---

## Notes

- Companion migration task: `task.367` migrates `agent-skills` itself off `scripts/colab/` onto `skills/colab-workstation/` once this task merges.
- QA reports (`task.366.qa.{N}.colab-workstation-skill.md`), bug reports (`task.366.bug.{N}.*.md`), and quality gates (`task.366.gate.{N}.colab-workstation-skill.yml`) will be co-located in this directory.

---

## QA Results

- **Cycle 1 (`FAIL`):** [QA Report 1](task.366.qa.1.colab-workstation-skill.md) | [Gate 1](task.366.gate.1.colab-workstation-skill.yml) — 1 HIGH (`dev-down.sh` remoteDir shell escaping), 2 LOW (`remoteDir` trailing-slash/`/` normalization, `bootstrap.sh` `local line` + `.bashrc` trailing-newline guard)
- **Cycle 2 (`PASS`):** [QA Report 2](task.366.qa.2.colab-workstation-skill.md) | [Gate 2](task.366.gate.2.colab-workstation-skill.yml) — all 3 findings closed with regression tests on `582eb7ff6`; 5-run median `17.641s` (< 30s); Step 5c PR Review: [PR Review 1](task.366.pr-review.1.colab-workstation-skill.md) (`APPROVE`)
