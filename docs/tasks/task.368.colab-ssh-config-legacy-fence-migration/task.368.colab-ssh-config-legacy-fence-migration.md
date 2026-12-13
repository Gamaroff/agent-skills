---
id: task.368
title: "Migrate the legacy colab ssh fence automatically"
type: task
description: "ssh-config.sh --apply replaces a pre-task.367 `# BEGIN agent-skills <alias>` fence with the colab-workstation fence instead of refusing with unmanaged-host-conflict."
tags: [colab, ssh, colab-workstation]
category: infrastructure
status: planned
priority: Low
created: 2026-12-13
updated: 2026-12-13
estimated_effort_hours: 4
---

# Technical Task: Migrate the legacy colab ssh fence automatically

**Status:** Planned

---

## 1. Overview

`skills/colab-workstation/scripts/ssh-config.sh` manages one fenced `Host <alias>` block in `~/.ssh/config`. Task 367 changed the fence from `# BEGIN agent-skills <alias>` to `# BEGIN colab-workstation <alias>`. A config that still holds the old fence now reads as the user's own `Host <alias>`, so `--check` and `--apply` exit 2 with `unmanaged-host-conflict`, and the docs tell the user to delete the old block by hand.

This task makes `--apply` (and `--remove`) recognise the old fence and replace it, so the upgrade needs no manual step.

**Scope**: `ssh-config.sh`, its tests, and the two doc lines that describe the manual step. No change to the new fence format, to `dev-up.sh` or to `dev-down.sh`.

---

## 2. Motivation

### Current Problems

1. **A refusal on a block the tool wrote itself**: found 2026-12-13, right after task 367 merged. `npm run colab:ssh-config -- --check` exited 2 on a live `# BEGIN agent-skills colab-dev` block.
2. **A manual step the user must remember**: `docs/runbooks/colab-development.md:59` and `docs/contributing/colab-remote-dev.md:21` both say to delete the old block once. Deleting it while a VM is running breaks the live `ssh colab-dev` path until `--apply` is re-run.
3. **`dev-up.sh --apply-ssh-config` hits the same refusal**, so the first `colab:up` after the upgrade fails at the SSH step.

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
✅ **Tests** in `skills/colab-workstation/tests/colab-workstation.test.js`.
✅ **Docs**: the two upgrade notes, and the state table in the script header and `SKILL.md`.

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

**Changes**:
- [ ] Add `LEGACY_BEGIN_LINE` and `LEGACY_END_LINE` beside the current pair.
- [ ] In `inspect_ssh_config_file`, count legacy fences; set `legacy-fence`, or `malformed-markers` when paired badly or beside a new fence.
- [ ] Run the `Host <alias>` scan with both fences stripped.
- [ ] Make `strip_fence` drop the legacy lines too, so `write_config` handles both modes.
- [ ] Add the `check:legacy-fence` and `apply:legacy-fence` arms, and let `--remove` act on a legacy fence.
- [ ] Update the header's state table.

**Dependencies**: none

---

### Phase 2: Tests

**Risk Level**: Low

**Files**:
- `skills/colab-workstation/tests/colab-workstation.test.js`

**Changes**:
- [ ] Cases for check, apply, idempotence, unrelated stanzas, other alias, malformed legacy, both fences, and remove.

**Dependencies**: Phase 1

---

### Phase 3: Docs

**Risk Level**: Low

**Files**:
- `docs/runbooks/colab-development.md`
- `docs/contributing/colab-remote-dev.md`
- `skills/colab-workstation/SKILL.md`

**Changes**:
- [ ] Replace the manual-delete notes with "`--apply` migrates it".
- [ ] Add `legacy-fence` to any state list.
- [ ] `CHANGELOG.md` entry under `## [Unreleased]`.

**Dependencies**: Phase 1

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/colab-workstation/scripts/ssh-config.sh` - legacy fence state and migration

### Files to Modify (Tests)

2. ✅ `skills/colab-workstation/tests/colab-workstation.test.js` - legacy-fence cases

### Files to Modify (Documentation)

3. ✅ `docs/runbooks/colab-development.md` - drop the manual step (line 59)
4. ✅ `docs/contributing/colab-remote-dev.md` - drop the manual step (line 21)
5. ✅ `skills/colab-workstation/SKILL.md` - state list
6. ✅ `CHANGELOG.md` - Unreleased entry

Bundled copies: run `npm run bundle` if the skill is bundled elsewhere; edit sources only.

---

## 8. Testing Strategy

### Unit Tests

**Scope**: `ssh-config.sh` against fixture config files via `--config-file`, in the existing "ssh-config.sh multi-repo coexistence" describe (`colab-workstation.test.js:277`).

**Actions**:
- [ ] Legacy fence alone: `--check` exits 1 `legacy-fence`; `--apply` yields one new fence, no legacy lines, and every other line unchanged.
- [ ] Idempotence: a second `--apply` reports `already-configured`.
- [ ] Legacy fence for another alias is untouched.
- [ ] Legacy BEGIN without END, and legacy beside a new fence: `malformed-markers`, exit 2, file unchanged.
- [ ] An unmanaged `Host <alias>` beside a legacy fence is still `unmanaged-host-conflict`.
- [ ] `--remove` removes a legacy fence.
- [ ] **Control case**: a hand-written `Host colab-dev` with no fence still refuses.

**Mutation proof**: disable the legacy branch and confirm the apply test goes red.

**Command**: `command node --test skills/colab-workstation/tests/colab-workstation.test.js`

### Integration Tests

Run `--apply` and `--check` against a copy of the 2026-12-13 legacy block.

### Consumer Tests

`bash -n` and `shellcheck` on `ssh-config.sh` (`npm run lint:shell`).

---

## 9. Success Criteria

### Functional

- [ ] `--apply` replaces a legacy fence with the new fence and keeps all other lines byte for byte.
- [ ] A second `--apply` changes nothing.
- [ ] Malformed legacy markers and legacy-beside-new refuse with exit 2 and write nothing.
- [ ] A fenceless `Host <alias>` still exits 2 `unmanaged-host-conflict`.

### Performance

- [ ] None applicable: the script is not on a timed path.

### Code Quality

- [ ] The new tests fail when the legacy branch is reverted.
- [ ] `npm run lint:shell` passes.
- [ ] `npm run validate -- skills/colab-workstation/` passes.
- [ ] `command node --test skills/colab-workstation/tests/colab-workstation.test.js` passes with `CI=true`.

### Migration

- [ ] The two manual-delete notes are gone.
- [ ] `CHANGELOG.md` updated.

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

## Change Log

<!-- change-log-start -->

| Date       | Version | Description   | Author      |
| ---------- | ------- | ------------- | ----------- |
| 2026-12-13 | 1.0     | Initial draft | create-task |

<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Recognise and migrate the legacy fence
- [ ] Legacy fence state and migration

### Phase 2: Tests
- [ ] Legacy-fence cases, mutation-proved

### Phase 3: Docs
- [ ] Manual steps removed, changelog entry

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

**Status:** Planned

**Next Steps**:
1. `/develop-task 368`
