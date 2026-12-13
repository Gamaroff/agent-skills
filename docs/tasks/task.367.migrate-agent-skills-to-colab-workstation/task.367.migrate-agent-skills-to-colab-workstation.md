---
id: task.367
title: "Migrate agent-skills from scripts/colab to colab-workstation skill"
type: task
description: "Dogfood skills/colab-workstation/ inside agent-skills by configuring its colab: block in skills-config.yaml, pointing package.json and tests at the skill scripts, and retiring the duplicated scripts/colab/ directory."
tags: [refactoring, infrastructure, colab, dogfooding]
category: refactoring
risk_level: medium
status: accepted
priority: Medium
created: 2026-12-12
updated: 2026-12-12
completed_date: 2026-12-12
pr_number: 1071
assignee:
estimated_effort_hours: 8
github_issue: 1068
---

# Technical Task: Migrate agent-skills from scripts/colab to colab-workstation skill

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.367.review.1.migrate-agent-skills-to-colab-workstation.md` implemented 2026-12-12
**GitHub Issue**: [#1068](https://github.com/Gamaroff/agent-skills/issues/1068)

---

## 1. Overview

Migrate `agent-skills` itself off its repo-local `scripts/colab/` directory onto the reusable `skills/colab-workstation/` skill delivered by `task.366`. After this migration, `agent-skills` dogfoods its own `colab:` configuration in `skills-config.yaml`, routes `npm run test:colab`, `npm run colab:ssh-config`, `npm run colab:up`, and `npm run colab:down` directly to `skills/colab-workstation/scripts/`, removes the duplicated `scripts/colab/` files, and keeps all existing Colab runner and workstation regression tests green.

**Scope**: Configure `colab:` in `skills-config.yaml` (preserving `host: colab-dev`, `session: agent-skills`, `remoteDir: /content/agent-skills`, `defaultRunScript: ci:fast`, and enabling `installAgy: true`), update `package.json`, retarget `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js`, remove `scripts/colab/`, update the stale comment in `scripts/lib/sync-worktree.sh`, and update docs (`docs/contributing/colab-remote-dev.md`, `docs/contributing/testing-colab.md`, `docs/runbooks/colab-development.md`). Depends on `task.366` being merged to `develop`.

---

## 2. Motivation

### Current Problems

1. **Duplicated Colab engine**: Once `task.366` lands `skills/colab-workstation/`, `agent-skills` holds two copies of the ~1,100-line Colab script stack (`scripts/colab/` and `skills/colab-workstation/scripts/`), risking silent divergence on future bug fixes.
2. **No dogfooding of `skills/colab-workstation/`**: Without `agent-skills` running its own `npm run colab:*` and `npm run test:colab` commands through the skill, regressions in the skill's `skills-config.yaml` integration or `agy`/`agyd` wiring would not surface during day-to-day work in this repo.
3. **Manual `agy`/`agyd` step on `agent-skills` VMs**: Contributors still have to install `agy` and add `agyd` manually on `agent-skills` Colab VMs until `agent-skills` adopts `skills/colab-workstation/` with `colab.installAgy: true`.

### Benefits of Migrating `agent-skills`

1. **Single maintained copy**: Eliminates ~1,100 lines of duplicated bash under `scripts/colab/`.
2. **Continuous dogfooding**: Every `npm run colab:up`, `colab:down`, `colab:ssh-config`, and `test:colab` invocation in this repository exercises `skills/colab-workstation/` and its `skills-config.yaml` contract.
3. **Zero-friction `agy` + `agyd` on fresh VMs**: Setting `colab.installAgy: true` in `skills-config.yaml` provisions `agy` and `agyd` automatically on every `agent-skills` Colab VM.
4. **Clean, auditable migration diff**: Separating migration from primitive creation (`task.366`) lets reviewers verify that every call site, doc reference, and test moved cleanly.

---

## 3. Technical Background

### Current Architecture

- `package.json:29-32` points `test:colab`, `colab:ssh-config`, `colab:up`, and `colab:down` at `scripts/colab/{run,ssh-config,dev-up,dev-down}.sh`.
- `scripts/colab/` contains 8 files (`as-colabrunner.sh`, `audit-unsaved.sh`, `bootstrap.sh`, `colab-lib.sh`, `dev-down.sh`, `dev-up.sh`, `run.sh`, `ssh-config.sh`).
- `scripts/lib/sync-worktree.sh` is shared by `scripts/remote-test/run.sh` (LAN server) and `scripts/colab/run.sh` — **must stay** for `scripts/remote-test/run.sh`!
- `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js` invoke `scripts/colab/*` directly.
- `docs/contributing/colab-remote-dev.md`, `docs/contributing/testing-colab.md`, `docs/runbooks/colab-development.md`, and `docs/architecture/concepts/tech-stack.md` reference `scripts/colab/as-colabrunner.sh` and `scripts/colab/*`.

### Target Architecture

- `skills-config.yaml` carries a `colab:` block preserving `agent-skills`'s existing defaults (`session: agent-skills`, `host: colab-dev`, `remoteDir: /content/agent-skills`, `installAgy: true`, `defaultRunScript: ci:fast`).
- `package.json:29-32` delegates directly to `skills/colab-workstation/scripts/{run,ssh-config,dev-up,dev-down}.sh`.
- `scripts/colab/` is removed via `git rm -r scripts/colab/`.
- `scripts/lib/sync-worktree.sh` stays intact for `scripts/remote-test/run.sh` (header comment updated to remove the stale `scripts/colab/run.sh` reference).
- `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js` point at `skills/colab-workstation/scripts/` so all 103+ existing regression assertions continue guarding the skill.
- Docs and runbooks point `as-colabrunner.sh` callers at `.agents/skills/colab-workstation/scripts/as-colabrunner.sh`.

### Important Clarifications

- **Phase 0 prerequisite gate**: Do not start until `task.366` is merged to `develop` (`skills/colab-workstation/SKILL.md` and `skills/colab-workstation/scripts/` must exist on the base branch).
- **Existing `~/.ssh/config` migration note**: `task.364` wrote `# BEGIN agent-skills colab-dev` / `# END agent-skills colab-dev`, whereas `task.366` writes `# BEGIN colab-workstation colab-dev`. Contributors upgrading from `task.364` run `npm run colab:ssh-config -- --remove` before upgrading, or remove the old fenced block once before running `--apply`. Document this clearly in `Breaking Changes` and the contributor guide.
- **`scripts/lib/sync-worktree.sh` is NOT deleted**: `scripts/remote-test/run.sh` still sources it.

---

## 4. Scope

### In Scope

- ✅ **Configure `skills-config.yaml`**: Add `colab:` block (`session: agent-skills`, `host: colab-dev`, `remoteDir: /content/agent-skills`, `installAgy: true`, `defaultRunScript: ci:fast`).
- ✅ **Update `package.json`**: Point `test:colab`, `colab:ssh-config`, `colab:up`, and `colab:down` at `skills/colab-workstation/scripts/`.
- ✅ **Remove `scripts/colab/`**: Delete all 8 duplicated scripts after migrating tests and docs.
- ✅ **Retarget regression tests**: Update `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js` to exercise `skills/colab-workstation/scripts/` (verifying zero loss of test coverage).
- ✅ **Update documentation**: Update `docs/contributing/colab-remote-dev.md`, `docs/contributing/testing-colab.md`, `docs/runbooks/colab-development.md`, `docs/architecture/concepts/tech-stack.md`, `AGENTS.md`, and `CHANGELOG.md` (citing `(task 367)`).

### Out of Scope

- ❌ **Removing `scripts/lib/sync-worktree.sh`**: Still required by `scripts/remote-test/run.sh`.
- ❌ **Changing `skills/colab-workstation/` public config contract**: Any engine gaps discovered during migration should be minimal bug fixes only.
- ❌ **Updating external consumer repositories**: Consumers adopt `colab-workstation` independently.

---

## 5. Breaking Changes

### Breaking Change 1: `scripts/colab/*` paths removed and `~/.ssh/config` fence header updated

**What Changed**:
1. Direct script paths `scripts/colab/*.sh` (notably `bash scripts/colab/as-colabrunner.sh` on the VM) move to `.agents/skills/colab-workstation/scripts/*.sh` (symlinked to `skills/colab-workstation/scripts/`).
2. `ssh-config.sh` fence markers change from `# BEGIN agent-skills colab-dev` to `# BEGIN colab-workstation colab-dev`.

**Before**:
```bash
bash scripts/colab/as-colabrunner.sh
# ~/.ssh/config fence:
# BEGIN agent-skills colab-dev
```

**After**:
```bash
bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh
# ~/.ssh/config fence:
# BEGIN colab-workstation colab-dev
```

**Impact**: Contributors who already ran `npm run colab:ssh-config -- --apply` under `task.364` will see `unmanaged-host-conflict` on `Host colab-dev` until the old `# BEGIN agent-skills colab-dev` block is removed once, and any script calling `scripts/colab/as-colabrunner.sh` must use `.agents/skills/colab-workstation/scripts/as-colabrunner.sh`.

**Migration Path**:
1. Delete the old `# BEGIN agent-skills colab-dev` … `# END agent-skills colab-dev` lines from `~/.ssh/config` (or run `npm run colab:ssh-config -- --remove` before pulling `task.367`).
2. Run `npm run colab:ssh-config -- --apply`.
3. On the VM, invoke `bash .agents/skills/colab-workstation/scripts/as-colabrunner.sh` (documented in `docs/contributing/colab-remote-dev.md` and `docs/runbooks/colab-development.md`).

---

## 6. Implementation Plan

> Detailed implementation guide: [task.367.plan.migrate-agent-skills-to-colab-workstation.md](task.367.plan.migrate-agent-skills-to-colab-workstation.md)

### Phase 0: Prerequisite Check (Risk: Low)

- [x] Confirm `task.366` is merged on `develop` (`skills/colab-workstation/SKILL.md` and all scripts under `skills/colab-workstation/scripts/` exist). HALT if absent.

### Phase 1: Configure `skills-config.yaml` & Wire `package.json` (Risk: Low)

- [x] Add `colab:` section to `skills-config.yaml` (`session: agent-skills`, `host: colab-dev`, `remoteDir: /content/agent-skills`, `installAgy: true`, `defaultRunScript: ci:fast`).
- [x] Update `package.json` scripts `test:colab`, `colab:ssh-config`, `colab:up`, and `colab:down` to invoke `skills/colab-workstation/scripts/{run,ssh-config,dev-up,dev-down}.sh`.

### Phase 2: Migrate Tests & Remove `scripts/colab/` (Risk: Medium)

- [x] Update `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js` to point at `skills/colab-workstation/scripts/`, updating parameterized literals (`/var/lib/agent-skills-colab` → `/var/lib/colab-workstation-agent-skills`, `~/.cache/agent-skills-colab` → `~/.cache/colab-workstation-agent-skills`, `# BEGIN agent-skills colab-dev` → `# BEGIN colab-workstation colab-dev`, Drive/profile.d paths) and accounting for `colab.installAgy: true` in `skills-config.yaml` (isolating `SKILLS_CONFIG_FILE` in tests that assert the `installAgy: false` default).
- [x] Remove `scripts/colab/` via `git rm -r scripts/colab/`, confirming `scripts/lib/sync-worktree.sh` and `scripts/remote-test/run.sh` remain intact and green.

### Phase 3: Update Docs, Runbook & Final Verification (Risk: Low)

- [x] Grep the entire repo for `scripts/colab/` (`git grep -n 'scripts/colab/'`) and update all live hits (`scripts/lib/sync-worktree.sh` header comment, `docs/contributing/colab-remote-dev.md`, `docs/contributing/testing-colab.md`, `docs/runbooks/colab-development.md`, `docs/architecture/concepts/tech-stack.md`, `AGENTS.md`) — leaving historical `docs/tasks/task.363.*`, `docs/tasks/task.364.*`, and `CHANGELOG.md` entries untouched.
- [x] Add `[Unreleased]` `CHANGELOG.md` entry citing `(task 367)` and noting the `~/.ssh/config` fence migration step.
- [x] Run `npm run lint:shell`, `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, `npm run eval:all`, and `doc-links.js` on all changed docs.

---

## 7. Files Summary

### Deleted Files

- `scripts/colab/as-colabrunner.sh`
- `scripts/colab/audit-unsaved.sh`
- `scripts/colab/bootstrap.sh`
- `scripts/colab/colab-lib.sh`
- `scripts/colab/dev-down.sh`
- `scripts/colab/dev-up.sh`
- `scripts/colab/run.sh`
- `scripts/colab/ssh-config.sh`

### Modified Files

- `skills-config.yaml` — add `colab:` block for dogfooding
- `package.json` — point `test:colab`, `colab:ssh-config`, `colab:up`, `colab:down` at `skills/colab-workstation/scripts/`
- `tests/test-colab-runner.test.js` — retarget to `skills/colab-workstation/scripts/`
- `tests/test-colab-workstation.test.js` — retarget to `skills/colab-workstation/scripts/`
- `scripts/lib/sync-worktree.sh` — update header comment to remove stale `scripts/colab/run.sh` reference (file stays intact for `scripts/remote-test/run.sh`)
- `docs/contributing/colab-remote-dev.md` — update `as-colabrunner.sh` path and fence migration note
- `docs/contributing/testing-colab.md` — update script references
- `docs/runbooks/colab-development.md` — update `as-colabrunner.sh` path and note that `agy`/`agyd` is automated via `colab.installAgy: true`
- `docs/architecture/concepts/tech-stack.md` — update Colab tooling path if referenced
- `AGENTS.md` — update any `scripts/colab/` reference if present
- `CHANGELOG.md` — add `[Unreleased]` entry citing `(task 367)`

---

## 8. Testing Strategy

- **Full regression retention**: Run `node --test tests/test-colab-runner.test.js tests/test-colab-workstation.test.js skills/colab-workstation/tests/colab-workstation.test.js` under `CI=true` with zero skipped or dropped cases.
- **No stale live references**: Run `git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` and verify zero live hits remain.
- **LAN runner non-regression**: Confirm `scripts/remote-test/run.sh` and its tests still pass untouched (`scripts/lib/sync-worktree.sh` preserved).
- **Full CI parity**: `npm run lint:shell`, `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, `npm run eval:all`, and `shared/resources/doc-links.js` on all modified Markdown files.

---

## 9. Success Criteria

### Functional

- [x] `npm run colab:ssh-config -- --print` and `--check` execute `skills/colab-workstation/scripts/ssh-config.sh` using `skills-config.yaml`'s `colab:` block (`Host colab-dev`, session `agent-skills`).
- [x] `scripts/colab/` no longer exists in the repository, while `scripts/lib/sync-worktree.sh` and `scripts/remote-test/run.sh` remain intact.
- [x] `git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` returns 0 live code/doc references.

### Performance

- [x] Retargeted `tests/test-colab-runner.test.js` + `tests/test-colab-workstation.test.js` run in the same wall-clock envelope as before migration (zero extra network calls; offline test runtime recorded in QA report).
- [x] Offline stubbed tests under `CI=true` verify that warm `colab:up` in `agent-skills` skips bootstrap, workstation, and `agy` installs when stamps are valid (no live billed Colab VM spin-up required; pass result recorded in QA report).

### Code Quality

- [x] All assertions in `tests/test-colab-runner.test.js`, `tests/test-colab-workstation.test.js`, and `skills/colab-workstation/tests/colab-workstation.test.js` pass under `CI=true`.
- [x] `npm run lint:shell`, `npm run lint:secrets`, `npm run format:check`, `npm run bundle:check`, `npm run check:generated`, `npm run validate:all`, `npm test`, and `npm run eval:all` all exit 0.

### Migration & Documentation

- [x] `docs/contributing/colab-remote-dev.md`, `docs/contributing/testing-colab.md`, and `docs/runbooks/colab-development.md` reflect the new `skills/colab-workstation/scripts/` paths and document the one-time `~/.ssh/config` fence upgrade step.
- [x] `shared/resources/doc-links.js` exits 0 on all modified Markdown files.
- [x] `CHANGELOG.md` cites `(task 367)` under `[Unreleased]`.

---

## 10. Risk Assessment

### High Risk

- **Breaking `scripts/remote-test/run.sh` by deleting `scripts/lib/sync-worktree.sh`**: Accidentally removing the shared sync helper would break LAN remote testing.
  - *Probability*: Low | *Impact*: High
  - *Mitigation*: Explicitly keep `scripts/lib/sync-worktree.sh` out of `git rm` and verify `scripts/remote-test/` tests stay green.

### Medium Risk

- **Existing contributor `~/.ssh/config` conflict on `Host colab-dev`**: Contributors who applied `task.364`'s `# BEGIN agent-skills colab-dev` block hit `unmanaged-host-conflict` on `--apply`.
  - *Probability*: High | *Impact*: Medium
  - *Mitigation*: Document the 1-step removal in `Breaking Changes`, `CHANGELOG.md`, and `docs/contributing/colab-remote-dev.md`.
- **Silent test coverage drop when retargeting tests**: Dropping assertions while updating paths could hide regressions.
  - *Probability*: Low | *Impact*: Medium
  - *Mitigation*: Compare test counts in `tests/test-colab-runner.test.js` (62) and `tests/test-colab-workstation.test.js` (41) before and after retargeting; count must not decrease.

### Low Risk

- **Stale doc references to `scripts/colab/`**: Leftover paths in runbooks or guides could confuse contributors.
  - *Probability*: Medium | *Impact*: Low
  - *Mitigation*: Mechanical `git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` check in Phase 3 and Success Criteria.

---

## 11. Rollback Plan

- **Trigger**: Any regression in `npm run colab:*`, `npm run test:colab`, or CI test suites after migration.
- **Immediate rollback (< 5 minutes)**: `git revert <sha>` on `develop` restores `scripts/colab/`, `package.json`, `skills-config.yaml`, tests, and docs atomically without affecting `skills/colab-workstation/` from `task.366`.
- **Forward fix**: Patch `skills/colab-workstation/scripts/` or `skills-config.yaml` and re-run `npm test`.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
| --- | --- | --- | --- |
| 2026-12-12 | 1.0 | Initial draft | create-task |
| 2026-12-12 | 1.1 | Review passed (8/10) — added scripts/lib/sync-worktree.sh comment update, offline stub verification for warm colab:up, skills-config.yaml and test-literal details, and canonical paths | review-task |
| 2026-12-12 |  | Status → ready-for-development | review-task |
| 2026-12-12 |  | Implemented — 11 modified files, 8 deleted files, 116 Colab tests green | develop |
| 2026-12-12 | 1.2 | DoD passed — accepted (PR #1071) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 0: Prerequisite Check (`task.366` merged)
- [x] Phase 1: Configure `skills-config.yaml` & Wire `package.json`
- [x] Phase 2: Migrate Tests & Remove `scripts/colab/`
- [x] Phase 3: Update Docs, Runbook & Final Verification

---

## References

- `docs/tasks/task.366.colab-workstation-skill/task.366.colab-workstation-skill.md`
- `docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md`
- `docs/tasks/task.364.colab-remote-ssh-ide-workstation/task.364.colab-remote-ssh-ide-workstation.md`
- `docs/runbooks/colab-development.md`
- `docs/contributing/colab-remote-dev.md`
- `docs/contributing/testing-colab.md`

---

## Notes

- Depends on `task.366` (primitive → migration split).
- QA reports (`task.367.qa.{N}.migrate-agent-skills-to-colab-workstation.md`), bug reports, and quality gates will be co-located in this directory.

---

## Definition of Done Verification

- **Status**: Accepted (2026-12-12, PR #1071)
- **DoD Summary**: `task.367.dod.1.migrate-agent-skills-to-colab-workstation.md`
- **QA Report**: `task.367.qa.1.migrate-agent-skills-to-colab-workstation.md` (Gate: `PASS`, 96/100)
- **PR Review**: `task.367.pr-review.1.migrate-agent-skills-to-colab-workstation.md` (Verdict: `APPROVE`)
- **Sprint Review Summary**: `sprint-review-summary.md`
