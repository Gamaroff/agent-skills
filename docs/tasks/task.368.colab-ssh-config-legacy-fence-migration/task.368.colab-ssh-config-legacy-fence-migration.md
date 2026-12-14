---
id: task.368
title: "Migrate the legacy colab ssh fence automatically"
type: task
description: "ssh-config.sh --apply replaces a pre-task.367 `# BEGIN agent-skills <alias>` fence with the colab-workstation fence instead of refusing with unmanaged-host-conflict."
tags: [colab, ssh, colab-workstation]
category: infrastructure
status: accepted
priority: Low
created: 2026-12-13
updated: 2026-12-14
completed_date: 2026-12-14
pr_number: 1072
estimated_effort_hours: 4
---

# Technical Task: Migrate the legacy colab ssh fence automatically

**Status:** Accepted
**Review**: ✅ Review recommendations from `task.368.review.1.legacy-fence-migration.md` implemented 2026-12-14 (tracker linkage left unlinked)

---

## 1. Overview

`skills/colab-workstation/scripts/ssh-config.sh` manages one fenced `Host <alias>` block in `~/.ssh/config`. Task 367 changed the fence from `# BEGIN agent-skills <alias>` to `# BEGIN colab-workstation <alias>`. A config that still holds the old fence now reads as the user's own `Host <alias>`, so `--check` and `--apply` exit 2 with `unmanaged-host-conflict`, and the docs tell the user to delete the old block by hand.

This task makes `--apply` (and `--remove`) recognise the old fence and replace it, so the upgrade needs no manual step.

**Scope**: `ssh-config.sh`, the one `case` in `dev-up.sh` that reads its `--check` state, their tests, and the four places that tell the user to delete the old block by hand. No change to the new fence format, to the rest of `dev-up.sh` or to `dev-down.sh`.

---

## 2. Motivation

### Current Problems

1. **A refusal on a block the tool wrote itself**: found 2026-12-13, right after task 367 merged. `npm run colab:ssh-config -- --check` exited 2 on a live `# BEGIN agent-skills colab-dev` block.
2. **A manual step the user must remember**: four tracked lines say to delete the old block once: `docs/runbooks/colab-development.md:59`, `docs/contributing/colab-remote-dev.md:21` and `:131` (a troubleshooting row), and `CHANGELOG.md:18` (the Unreleased note). The list is the result of `git grep -n "agent-skills colab-dev\|BEGIN agent-skills\|END agent-skills" -- ':!docs/tasks'`. Deleting it while a VM is running breaks the live `ssh colab-dev` path until `--apply` is re-run.
3. **`dev-up.sh --apply-ssh-config` hits the same refusal**, so the first `colab:up` after the upgrade fails at the SSH step. Separately, `dev-up.sh:398-404` reads the `--check` state to print its connect line: `absent:* | outdated:*` print the `--apply` hint and anything else prints "not set up: …". A new `legacy-fence` state would reach that last arm unless the `case` learns it.

### Benefits of the Migration

1. **Upgrade needs no hand edit**: `--apply` is the only command.
2. **Unrelated stanzas stay byte for byte**: the existing writer already keeps them.
3. **Two doc warnings can be deleted** rather than maintained.

---

## 3. Technical Background

### Current Architecture

- The fence lines are built from the alias: `BEGIN_LINE="# BEGIN colab-workstation $HOST_ALIAS"` (`skills/colab-workstation/scripts/ssh-config.sh:104`).
- `inspect_ssh_config_file` (`ssh-config.sh:173`) finds the fence with `grep -x -F`, then runs `strip_fence` through an awk that looks for any `Host <alias>`. A hit sets `STATE=unmanaged-host-conflict` (`ssh-config.sh:206`), and `--check`/`--apply` refuse at `ssh-config.sh:272`.
- `strip_fence` (`ssh-config.sh:218`) removes the lines between `FENCE_BEGIN` and `FENCE_END`. `write_config` (`ssh-config.sh:229`) writes the new block first and then the stripped file.
- The legacy fence was `# BEGIN agent-skills $HOST_ALIAS` / `# END agent-skills $HOST_ALIAS`, at `scripts/colab/ssh-config.sh:107-108` in `075ae33dd^` (`git show 075ae33dd^:scripts/colab/ssh-config.sh | grep -n 'BEGIN\|END'`).
- **Legacy population**: the legacy script came in with task 364 (`git log --diff-filter=A -- scripts/colab/ssh-config.sh` gives `bc5401a0b`). It is absent from the last release tag (`git show v0.75.1:scripts/colab/ssh-config.sh` finds no file). So only a checkout that ran the unreleased task-364 build has a legacy fence. That is why the priority is Low.
- Legacy block body: identical to the new block apart from the two fence lines and the proxy's error text ("npm run colab:up" vs "dev-up.sh"), measured by diffing the user's old block against `ssh-config.sh --print` on 2026-12-13.

### Target Architecture

- `inspect_ssh_config_file` also looks for the legacy fence for the same alias.
  - Exactly one legacy BEGIN and one legacy END, in order, and no new fence: new state `legacy-fence` (exit 1 from `--check`, "`--apply` migrates it").
  - A legacy fence and a new fence for the same alias, or unpaired legacy lines: `malformed-markers` (exit 2, nothing written).
- `--apply` on `legacy-fence` removes the legacy lines and writes the new block, with the rest of the file unchanged.
- `--remove` also removes a legacy fence.
- The `Host <alias>` conflict scan runs on the file with **both** fences stripped, so a legacy block alone is no longer an `unmanaged-host-conflict`.

### Important Clarifications

- The migration is by alias. A legacy fence for another alias is left alone, as a managed fence for another alias is today.
- Nothing here reads or prints the `ProxyCommand` or key path; the old block is discarded and the new one is generated.

---

## 4. Scope

### In Scope

✅ **`ssh-config.sh`**: the legacy-fence state, migration on `--apply`, removal on `--remove`.
✅ **`dev-up.sh`**: the `--check` state `case` (lines 398-404) treats `legacy-fence` like `absent`/`outdated`.
✅ **Tests** in `skills/colab-workstation/tests/colab-workstation.test.js`.
✅ **Docs**: the four upgrade notes (`colab-development.md:59`, `colab-remote-dev.md:21` and `:131`, `CHANGELOG.md:18`), and the state table in the script header and the exit-code table in `SKILL.md`.

### Out of Scope

❌ **Migrating a hand-written `Host colab-dev`** with no fence. Only the fence this repository wrote is recognised.
❌ **Changing the new fence name** or the block body.

---

## 5. Breaking Changes

None - the new fence and every existing state keep their meaning. `--check` gains one state, `legacy-fence`, which replaces `unmanaged-host-conflict` for a legacy block only.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.368.plan.colab-ssh-config-legacy-fence-migration.md](task.368.plan.colab-ssh-config-legacy-fence-migration.md)

### Phase 1: Recognise and migrate the legacy fence

**Risk Level**: Medium

**Files**:
- `skills/colab-workstation/scripts/ssh-config.sh`
- `skills/colab-workstation/scripts/dev-up.sh`

**Changes**:
- [x] Add `LEGACY_BEGIN_LINE` and `LEGACY_END_LINE` beside the current pair.
- [x] In `inspect_ssh_config_file`, count legacy fences; set `legacy-fence`, or `malformed-markers` when paired badly or beside a new fence.
- [x] Run the `Host <alias>` scan with both fences stripped.
- [x] Make `strip_fence` drop the legacy lines too, so `write_config` handles both modes.
- [x] Add the `check:legacy-fence` and `apply:legacy-fence` arms, and let `--remove` act on a legacy fence.
- [x] Update the header's state table.
- [x] `dev-up.sh`: add `legacy-fence:*` to the `absent:* | outdated:*` arm of the `CHECK_STATE` `case` (the connect line then prints the `--apply` hint).

**Dependencies**: none

---

### Phase 2: Tests

**Risk Level**: Low

**Files**:
- `skills/colab-workstation/tests/colab-workstation.test.js`

**Changes**:
- [x] Cases for check, apply, idempotence, unrelated stanzas, other alias, malformed legacy, both fences, and remove.
- [x] A `dev-up.sh` case: with a legacy fence in the config, its connect line carries the `--apply` hint, not "not set up".

**Dependencies**: Phase 1

---

### Phase 3: Docs

**Risk Level**: Low

**Files**:
- `docs/runbooks/colab-development.md`
- `docs/contributing/colab-remote-dev.md`
- `skills/colab-workstation/SKILL.md`
- `CHANGELOG.md`

**Changes**:
- [x] Replace the manual-delete notes (`colab-development.md:59`, `colab-remote-dev.md:21`, `colab-remote-dev.md:131`, `CHANGELOG.md:18`) with "`--apply` migrates it". Re-run the grep from section 2 afterwards; it must find nothing outside `docs/tasks/` that says to delete the block by hand.
- [x] Add `legacy-fence` to any state list.
- [x] `CHANGELOG.md` entry under `## [Unreleased]`.

**Dependencies**: Phase 1

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/colab-workstation/scripts/ssh-config.sh` - legacy fence state and migration
2. ✅ `skills/colab-workstation/scripts/dev-up.sh` - `CHECK_STATE` case knows `legacy-fence`

### Files to Modify (Tests)

3. ✅ `skills/colab-workstation/tests/colab-workstation.test.js` - legacy-fence cases, including the `dev-up.sh` connect line

### Files to Modify (Documentation)

4. ✅ `docs/runbooks/colab-development.md` - drop the manual step (line 59)
5. ✅ `docs/contributing/colab-remote-dev.md` - drop the manual step (line 21) and fix the troubleshooting row (line 131)
6. ✅ `skills/colab-workstation/SKILL.md` - exit-code table
7. ✅ `CHANGELOG.md` - rewrite the one-time-migration note (line 18) and add the Unreleased entry; both stay above the first `## [v` heading

Bundled copies: run `npm run bundle` if the skill is bundled elsewhere; edit sources only.

---

## 8. Testing Strategy

### Unit Tests

**Scope**: `ssh-config.sh` against fixture config files via `--config-file`, in the existing "ssh-config.sh multi-repo coexistence" describe (`colab-workstation.test.js:277`).

**Actions**:
- [x] Legacy fence alone: `--check` exits 1 `legacy-fence`; `--apply` yields one new fence, no legacy lines, and every other line unchanged.
- [x] Idempotence: a second `--apply` reports `already-configured`.
- [x] Legacy fence for another alias is untouched.
- [x] Legacy BEGIN without END, and legacy beside a new fence: `malformed-markers`, exit 2, file unchanged.
- [x] An unmanaged `Host <alias>` beside a legacy fence is still `unmanaged-host-conflict`.
- [x] `--remove` removes a legacy fence.
- [x] **Control case**: a hand-written `Host colab-dev` with no fence still refuses.

**Mutation proof**: disable the legacy branch and confirm the apply test goes red.

**Command**: `command node --test skills/colab-workstation/tests/colab-workstation.test.js`

### Integration Tests

Run `--apply` and `--check` against a copy of the 2026-12-13 legacy block.

### Consumer Tests

`bash -n` and `shellcheck` on `ssh-config.sh` (`npm run lint:shell`).

---

## 9. Success Criteria

### Functional

- [x] `--apply` replaces a legacy fence with the new fence and keeps all other lines byte for byte.
- [x] A second `--apply` changes nothing.
- [x] Malformed legacy markers and legacy-beside-new refuse with exit 2 and write nothing.
- [x] A fenceless `Host <alias>` still exits 2 `unmanaged-host-conflict`.

### Performance

- [x] None applicable: the script is not on a timed path.

### Code Quality

- [x] The new tests fail when the legacy branch is reverted.
- [x] `npm run lint:shell` passes.
- [x] `npm run validate -- skills/colab-workstation/` passes.
- [x] `command node --test skills/colab-workstation/tests/colab-workstation.test.js` passes with `CI=true`.

### Migration

- [x] No tracked line outside `docs/tasks/` tells the user to delete the legacy block by hand: `git grep -n "agent-skills colab-dev\|BEGIN agent-skills\|END agent-skills" -- ':!docs/tasks'` shows only lines that say `--apply` migrates it (`ssh-config.sh` and the new tests name the old fence by design, and are not instructions to the user).
- [x] `CHANGELOG.md` updated.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

**1. Rewriting a user's `~/.ssh/config`**
- **Risk**: a bad strip drops an unrelated stanza.
- **Probability**: Low
- **Impact**: Major
- **Mitigation**: the writer already keeps other lines; tests compare the file byte for byte, and the write is atomic (temp file then `mv`).
- **Rollback**: the user restores from their own backup; the script never reads secrets.

### Low Risk Areas

**1. Little demand**
- **Risk**: only an unreleased build wrote the legacy fence, so few people benefit.
- **Probability**: High
- **Impact**: Minor
- **Mitigation**: the change is small; cancel the task if nobody but the author is affected.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- `--apply` drops or alters an unrelated stanza.

**Steps**:
1. Revert the merge commit.
2. Restore the user's config from backup.

**Verification**: `ssh-config.sh --check` reports the pre-change state.

### Partial Rollback (1-2 hours)

**When to Use**: only the `--remove` arm misbehaves.

**Steps**:
1. Revert that arm; keep the `--apply` migration.

### Forward Fix (< 4 hours)

**When to Use**: a doc or message wording defect.

**Approach**: edit in place.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- Any unrelated line changed by `--apply`.

**Non-Critical (Forward Fix)**:
- Message wording.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-14
**Quality Score**: 98/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.368.qa.2.legacy-fence-migration.md](./task.368.qa.2.legacy-fence-migration.md)
- **Gate File**: [task.368.gate.2.legacy-fence-migration.yml](./task.368.gate.2.legacy-fence-migration.yml)

### Test Coverage Summary
- **Tests Executed**: 19
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No open findings. Cycle 1's low finding is fixed. One advisory note: text a user places between the legacy markers is replaced on `--apply`, as it is for the current fence.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.368.qa.2.legacy-fence-migration.md`
**Gate File**: `task.368.gate.2.legacy-fence-migration.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 98/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** all 11 met, each cited to code and a test that runs per PR (or to a committed record for the process and command criteria)
✅ **Tests:** 6 new tests in `skills/colab-workstation/tests/colab-workstation.test.js`; the file passes 19/19 with `CI=true`
✅ **PR:** #1072, the hosted `test` job passed in 10m58s on head `3f3334ef6`; the Step 5c PR review reads APPROVE
✅ **Documentation:** CHANGELOG, SKILL.md, the runbook and the contributing guide updated; the manual-delete notes are gone
✅ **Security Review:** ✅ PASS — boundary probe of `ssh-config.sh --check`: 28 executed, 0 reproduced, 0 escapes
✅ **Compliance Review:** not applicable (developer tooling, no personal data or UI)

**Task marked as ACCEPTED on:** 2026-12-14

**Detailed Verification Log:** See `task.368.dod.1.colab-ssh-config-legacy-fence-migration.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-13 | 1.0     | Initial draft | create-task |
| 2026-12-14 | 1.1     | Review passed (8/10): added the `dev-up.sh` state `case` and two more doc sites (`colab-remote-dev.md:131`, `CHANGELOG.md:18`); reworded the migration criterion | review-task |
| 2026-12-14 |         | Status → ready-for-development | review-task |
| 2026-12-14 |         | Implemented — 3 code files (ssh-config.sh, dev-up.sh, tests) + 4 docs, 6 new tests (19 pass) | develop |
| 2026-12-14 |         | QA gate PASS (95/100) — 1 low finding | qa-task |
| 2026-12-14 |         | QA findings fixed — cycle 1, 1 finding | qa-fix |
| 2026-12-14 |         | QA gate PASS (98/100) — no open findings | qa-task |
| 2026-12-14 | 1.2 | DoD passed — accepted (PR #1072) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Recognise and migrate the legacy fence
- [x] Legacy fence state and migration

### Phase 2: Tests
- [x] Legacy-fence cases, mutation-proved

### Phase 3: Docs
- [x] Manual steps removed, changelog entry

---

## References

- **Related Skill**: `.agents/skills/colab-workstation/`
- **Origin**: task.367 (PR #1071), found while running `colab:ssh-config -- --check` on 2026-12-13
- **Related Documentation**: `docs/runbooks/colab-development.md`, `docs/contributing/colab-remote-dev.md`

---

## Notes

### Important Reminders

Edit the source skill under `skills/`, not a bundled copy.

---

**Status:** Accepted

**Next Steps**:
1. None — accepted 2026-12-14 (PR #1072).
