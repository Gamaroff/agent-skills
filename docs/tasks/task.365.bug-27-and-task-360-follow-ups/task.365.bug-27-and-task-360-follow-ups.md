---
id: task.365
title: "Close the follow-ups from bug 27 and task 360"
type: task
description: "Make test:remote stop when git cannot build its exclude list, bind DOC_FILE in the two /finalise blocks that use it unset, and correct three statements in the docs that are too strong or incomplete."
tags: [finalise, test-remote, docs, bug-27-follow-up, task-360-follow-up]
category: refactoring
status: planned
priority: Medium
created: 2026-12-11
updated: 2026-12-11
assignee:
estimated_effort_hours: 8
github_issue: 1064
---

# Technical Task: Close the follow-ups from bug 27 and task 360

**Status:** Planned
**GitHub Issue**: [#1064](https://github.com/Gamaroff/agent-skills/issues/1064)

---

## 1. Overview

Fix two commands that carry on after their input is missing, and correct three statements that say more than the code does. All of them were found while bug 27 (PR #1063) and task 360 (PR #1060) were being closed, and were left out of those changes on purpose.

**Scope**: the sync step of `scripts/remote-test/run.sh`, two bash blocks and one paragraph in `skills/finalise/SKILL.md`, the lock and prune text in `docs/contributing/testing-remote.md`, one unreleased `CHANGELOG.md` entry, and the tests that hold the two behaviour changes.

**Key deliverables**:

- `npm run test:remote` stops before it syncs when git cannot list the ignored files.
- Every bash block in `/finalise` that reads `$DOC_FILE` sets it first.
- The docs state the known `--unlock` gap and the unreadable-lock refusal.

---

## 2. Motivation

### Current Problems

1. **A failed exclude list is ignored.** `run.sh` builds the sync's exclude list from `git ls-files`. Nothing checks that command. When it fails the list is empty, the sync still runs, and every ignored file outside the four fixed excludes is copied to the shared server.
2. **`/finalise` can miss an earlier acceptance.** The block that counts earlier acceptance sections (`PRIOR_DOD`) reads `$DOC_FILE` without setting it. Each block runs in its own shell, so the count is 0 whatever the document holds, and the rule for reopened work never applies.
3. **The bug-mode Status History block fails as written.** It also reads `$DOC_FILE` unset. The engine then exits 2 with `--file is required`, so this one is loud, but the operator has to repair the command by hand.
4. **"Never" is too strong in two places.** The docs and one message say a live run's lock is never removed, but bug 27 recorded a gap of a few commands. `/finalise` says a bug report run without `--bug` "can never finish", but QA showed that the last guard passes when such a run uses the parent's stem.
5. **One refusal is missing from the docs.** `--prune-images` also refuses when a single lock cannot be read.

### Benefits

1. **No silent over-sync**: a git failure stops the run with a message naming the cause.
2. **Reopened work is re-verified**: an old `PASSED` section is counted, as the step intends.
3. **The bug path runs as written**: no hand repair in step 7.3.
4. **Docs a reader can rely on**: the limits of `--unlock` are stated where the command is described.

---

## 3. Technical Background

### Current Architecture

Line numbers are from `694b58ab9`; the quoted text is the anchor.

**The exclude list** (`scripts/remote-test/run.sh:332`):

```bash
git -C "$REPO_ROOT" ls-files -z --others --ignored --exclude-standard --directory | tr '\0' '\n' | sed 's#^#/#' >"$EXCLUDES"
```

The script sets `set -uo pipefail` (`:30`) and no `-e`, so the pipeline's status is correct and unread. The `rsync` after it already has a `|| { …; exit 1; }`.

Run on 2026-12-11 on a copy of the runner in a throwaway repo, with `ssh` and `rsync` stubbed and one ignored directory:

| `git ls-files` | Exclude list handed to `rsync` | Runner's exit |
| --- | --- | --- |
| works | `/private-ignored/` | 0 |
| exits 128 | empty | 0, and the sync ran |

The four fixed excludes (`/.git`, `/.env`, `/.secrets/`, `node_modules/`) still apply, so the two usual places for secrets are not copied. Other ignored files are.

**`$DOC_FILE` in `/finalise`.** Six bash blocks in `skills/finalise/SKILL.md` read it. The definition used is: a fenced `bash` or `sh` block whose text holds `$DOC_FILE` or `${DOC_FILE`, counted as bound when a line of the same block starts with `DOC_FILE=`. Two are unbound:

| Block | Use | What happens when unset |
| --- | --- | --- |
| `:347` (`PRIOR_DOD=`) | `grep -cE … "$DOC_FILE" 2>/dev/null \|\| echo 0` | prints 0: silent |
| `:2059` (`node references/status-history.js --file "$DOC_FILE"`) | Step 7.3, bug mode | exits 2, `--file is required`: loud |

Measured on task 360's document: the first block answers 0 unset and 1 when bound. A second defect shows once it is bound: with no match `grep -c` prints `0` **and** exits 1, so `|| echo 0` adds a second `0`, and the value is two lines. A numeric test on that is an error.

Step 8's equivalent of the second block (`:3495`) already binds and checks its inputs, and is the shape to follow.

**The wording**:

| Place | Text today | What is true |
| --- | --- | --- |
| `docs/contributing/testing-remote.md:45` | "A live run's lock is never removed" | a lock that changes hands between `unlock`'s last read of the owner and its removal can be removed |
| `scripts/remote-test/run.sh:207` | the same sentence, in the exit 32 message | the same |
| `docs/contributing/testing-remote.md:26` and `:54` | `--prune-images` refuses while a run holds a lock or when the locks cannot be listed | it also refuses (exit 40) when one lock cannot be read: `lockctl.sh`, "or a lock cannot be read" |
| `skills/finalise/SKILL.md:76` | "a story or task run can never finish on a bug report" | it must not be finished that way |
| `skills/finalise/SKILL.md:83` | "Such a run could never finish (task 360)", "only then would 7.7 refuse" | 7.7 passes when a task run binds the parent's stem (T360-QA-6) |
| `CHANGELOG.md:103` (task 360's entry) | "and only then did 7.7 refuse" | the same |

### Target Architecture

- `run.sh` checks the pipeline that writes the exclude list, and exits 1 before `rsync` when it fails. The existing `cleanup` trap releases the lock on that path.
- Both `/finalise` blocks bind `DOC_FILE` from a placeholder and HALT on an unsubstituted or empty value.
- The count block gives one number, and HALTs on a file it cannot read.
- A test lists every bash block in `finalise/SKILL.md` that reads `$DOC_FILE` and fails on one that does not set it.

### Important Clarifications

- The `--unlock` gap itself stays. Bug 27 accepted it; this task only states it.
- Refusing a bug report without `--bug` is correct and does not change. Only the stated reason does.
- The HALT's opening words, `is a bug report — re-run as /finalise --bug <path>`, are asserted by `finalise-bug-mode.test.mjs` and stay.

---

## 4. Scope

### In Scope

✅ **`scripts/remote-test/run.sh`**: the exclude-list check and the exit 32 message
✅ **`skills/finalise/SKILL.md`**: the two unbound blocks, the HALT text and the `--bug` paragraph
✅ **Docs**: `testing-remote.md` and task 360's entry in `CHANGELOG.md`
✅ **Tests** for both behaviour changes

### Out of Scope

❌ **Closing the `--unlock` gap**: recorded in bug 27 as accepted
❌ **Other variables that `/finalise` blocks may read unset**: not measured here; file a separate task if the new test's approach proves useful
❌ **Task 360's and bug 27's own documents**: accepted records, not edited

---

## 5. Breaking Changes

None. `npm run test:remote` now exits 1 in a case where it used to carry on with a wrong file list. No option, exit code or message that a caller reads is removed.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.365.plan.bug-27-and-task-360-follow-ups.md](task.365.plan.bug-27-and-task-360-follow-ups.md)

### Phase 1: Stop on a failed exclude list

**Risk Level**: Low

**Files**:
- `scripts/remote-test/run.sh`
- `tests/test-remote-runner.test.js`

**Changes**:
- [ ] Add a failing test: with a `git` stub that exits 128 on `ls-files`, the runner exits 1, names the cause, and makes no `rsync` call
- [ ] Check the pipeline and exit 1 before the sync
- [ ] Assert that the lock taken before the sync is released on this path

**Dependencies**: None

---

### Phase 2: Bind `DOC_FILE` in `/finalise`

**Risk Level**: Medium

**Files**:
- `skills/finalise/SKILL.md`
- `evals/shared/tests/finalise-bug-mode.test.mjs`

**Changes**:
- [ ] Add the population test: every bash block that reads `$DOC_FILE` sets it
- [ ] Bind and check `DOC_FILE` in the `PRIOR_DOD` block, and make the count a single number
- [ ] Bind and check `DOC_FILE` in the Step 7.3 Status History block
- [ ] Execute both blocks in tests: bound, unsubstituted, empty, and (for the count) no match and unreadable file

**Dependencies**: None

---

### Phase 3: Correct the wording

**Risk Level**: Low

**Files**:
- `docs/contributing/testing-remote.md`
- `scripts/remote-test/run.sh`
- `skills/finalise/SKILL.md`
- `CHANGELOG.md`

**Changes**:
- [ ] State the `--unlock` gap in step 4 of `testing-remote.md`, and drop "never" from the exit 32 message
- [ ] Add the unreadable-lock refusal to both `--prune-images` passages
- [ ] Reword the HALT reason and the `--bug` paragraph
- [ ] Correct task 360's changelog entry if it is still under `[Unreleased]`, and add this task's entry

**Dependencies**: Phases 1 and 2, so the changelog describes what shipped

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `scripts/remote-test/run.sh` - the exclude-list check and the exit 32 message
2. ✅ `skills/finalise/SKILL.md` - two blocks, the HALT text and the `--bug` paragraph

### Files to Modify (Tests)

3. ✅ `tests/test-remote-runner.test.js` - the failed exclude list
4. ✅ `evals/shared/tests/finalise-bug-mode.test.mjs` - the population test and both executed blocks

### Files to Modify (Documentation)

5. ✅ `docs/contributing/testing-remote.md` - `--unlock` and `--prune-images`
6. ✅ `CHANGELOG.md` - task 360's entry and this task's entry

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

**Scope**: the runner with stubbed `ssh`, `rsync` and `git`; the two `/finalise` blocks run as shell.

**Actions**:
- [ ] The runner stops before `rsync` when `git ls-files` fails, and still syncs when it works (the existing exclude-list test is the control)
- [ ] The count block gives 1 on a document with one `PASSED` section, `0` on one with none, and HALTs on a placeholder, an empty value and an unreadable file
- [ ] The Status History block writes its row when bound and HALTs on a placeholder, with the bug file unchanged

**Commands**: `command node --test tests/test-remote-runner.test.js` and `command node --test evals/shared/tests/finalise-bug-mode.test.mjs`

### Regression Tests

Run the whole suite with `npm run test:remote`. Run the `/finalise` blocks under `bash` and `zsh`, as that test file already does.

### Mutation Checks

Each of these must turn a test red:
- remove the new check in `run.sh`
- remove either `DOC_FILE=` line
- put back `|| echo 0`

### Performance Tests

None. No measured path changes.

---

## 9. Success Criteria

### Functional

- [ ] With `git ls-files` failing, `run.sh` exits 1, makes no `rsync` call, releases the lock it took, and prints a message naming the exclude list
- [ ] The `PRIOR_DOD` block gives one number: 1 for a document with one `PASSED` section, 0 for one with none
- [ ] Both `/finalise` blocks HALT, changing nothing, on an unsubstituted or empty `DOC_FILE`
- [ ] A test fails when any bash block in `finalise/SKILL.md` reads `$DOC_FILE` without setting it, and fails if it finds no such block at all

### Performance

- [ ] No change expected, and none measured

### Code Quality

- [ ] Each mutation in section 8 turned a test red, recorded in the QA report
- [ ] The full suite passes, and `npm run lint:shell` and `npm run validate -- skills/finalise` pass

### Migration

- [ ] `testing-remote.md` states the `--unlock` gap and the unreadable-lock refusal
- [ ] Neither `run.sh` nor `testing-remote.md` says a live run's lock is "never removed", and `finalise/SKILL.md` does not say such a run can or could "never finish"
- [ ] `CHANGELOG.md` has an entry for this task under `[Unreleased]`

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

**1. A `/finalise` block now HALTs where it used to continue**
- **Risk**: a run that never filled in the placeholder stops at Step 2.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: the HALT names the variable to set, as the neighbouring blocks do. Both blocks are executed in tests.
- **Rollback**: revert Phase 2 alone.

### Low Risk Areas

**1. `git ls-files` fails in a setup where the run used to work by luck**
- **Risk**: such a run now stops.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: git's own error stays on screen above the message.

**2. The reworded text drifts from a test that quotes it**
- **Risk**: an assertion on the HALT's opening words breaks.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: those words stay; only the part in brackets changes.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- `npm run test:remote` refuses to sync on a healthy checkout
- `/finalise` HALTs although `DOC_FILE` was filled in

**Steps**:
1. Revert the squash commit on `develop`
2. Run `npm run bundle:check` and the two test files in section 8

**Verification**: `npm run test:remote` syncs and runs, and `/finalise` passes Step 2 on a task document.

### Partial Rollback (1-2 hours)

**When to Use**: only one of the two behaviour changes misbehaves.

**Steps**:
1. Revert that phase's files and its tests; the phases do not depend on each other
2. Keep the wording changes, which are correct either way

### Forward Fix (< 4 hours)

**When to Use**: a wording or message problem.

**Approach**: correct the text in a follow-up commit.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- no remote test run can start

**Non-Critical (Forward Fix)**:
- an unclear message

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description   | Author      |
| ---------- | ------- | ------------- | ----------- |
| 2026-12-11 | 1.0     | Initial draft | create-task |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Stop on a failed exclude list
- [ ] Failing test
- [ ] The check
- [ ] Lock released on this path

### Phase 2: Bind `DOC_FILE` in `/finalise`
- [ ] Population test
- [ ] `PRIOR_DOD` block
- [ ] Status History block
- [ ] Executed tests for both

### Phase 3: Correct the wording
- [ ] `--unlock`
- [ ] `--prune-images`
- [ ] HALT reason and `--bug` paragraph
- [ ] Changelog

---

## References

- [Bug 27](../../bugs/bug.27.lockctl-mkdir-not-atomic/bug.27.lockctl-mkdir-not-atomic.md): the `--unlock` gap, PR #1063
- [Task 360](../task.360.finalise-bug-path-follow-ups/task.360.finalise-bug-path-follow-ups.md): the `--bug` refusal, PR #1060
- [Task 360, QA report 3](../task.360.finalise-bug-path-follow-ups/task.360.qa.3.finalise-bug-path-follow-ups.md): T360-QA-6

## Notes

QA writes its report, gate and any bug reports into this directory.
