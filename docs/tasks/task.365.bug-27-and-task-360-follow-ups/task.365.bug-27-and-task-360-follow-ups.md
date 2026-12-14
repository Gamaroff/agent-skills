---
id: task.365
title: "Close the follow-ups from bug 27 and task 360"
type: task
description: "Hold with a test that test:remote stops when git cannot build its exclude list (the check itself landed in task 363), bind DOC_FILE in the two /finalise blocks that use it unset, and correct three statements in the docs that are too strong or incomplete."
tags: [finalise, test-remote, docs, bug-27-follow-up, task-360-follow-up]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-11
updated: 2026-12-14
completed_date: 2026-12-14
assignee:
estimated_effort_hours: 8
github_issue: 1064
pr_number: 1073
---

# Technical Task: Close the follow-ups from bug 27 and task 360

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.365.review.1.bug-27-and-task-360-follow-ups.md` implemented 2026-12-14
**GitHub Issue**: [#1064](https://github.com/Gamaroff/agent-skills/issues/1064)

---

## 1. Overview

Fix a `/finalise` command that carries on after its input is missing, hold with a test that the remote test runner stops when its input is missing, and correct three statements that say more than the code does. All of them were found while bug 27 (PR #1063) and task 360 (PR #1060) were being closed, and were left out of those changes on purpose.

> **Review note (2026-12-14):** the runner's half of this was fixed in the meantime. Task 363 (PR #1061, merged the same day this task was filed) moved the sync into `scripts/lib/sync-worktree.sh`, where `sync_worktree_to_remote` already stops when git cannot list the ignored files, and `run.sh` already ends on that (`|| exit 1`). Phase 1 is therefore a test only; the runner needs no code change for it.

**Scope**: the exit 32 message in `scripts/remote-test/run.sh`, two bash blocks and one paragraph in `skills/finalise/SKILL.md`, the lock and prune text in `docs/contributing/testing-remote.md`, one unreleased `CHANGELOG.md` entry, and the tests that hold the behaviour (one runner test, two `/finalise` blocks).

**Key deliverables**:

- A runner test that holds `npm run test:remote` stopping before it syncs when git cannot list the ignored files.
- Every bash block in `/finalise` that reads `$DOC_FILE` sets it first.
- The docs state the known `--unlock` gap and the unreadable-lock refusal.

---

## 2. Motivation

### Current Problems

1. **A failed exclude list was ignored, and is now fixed but not held at the runner.** At `694b58ab9` `run.sh` built the sync's exclude list from `git ls-files` and nothing checked that command: when it failed the list was empty, the sync still ran, and every ignored file outside the four fixed excludes was copied to the shared server. Task 363 (PR #1061) moved the sync into `scripts/lib/sync-worktree.sh` and added the check. The shared function is held by `tests/test-colab-runner.test.js`, but no test in `tests/test-remote-runner.test.js` shows that `run.sh` itself exits 1, makes no `rsync` call and releases its lock on that path.
2. **`/finalise` can miss an earlier acceptance.** The block that counts earlier acceptance sections (`PRIOR_DOD`) reads `$DOC_FILE` without setting it. Each block runs in its own shell, so the count is 0 whatever the document holds, and the rule for reopened work never applies.
3. **The bug-mode Status History block fails as written.** It also reads `$DOC_FILE` unset. The engine then exits 2 with `--file is required`, so this one is loud, but the operator has to repair the command by hand.
4. **"Never" is too strong in two places.** The docs and one message say a live run's lock is never removed, but bug 27 recorded a gap of a few commands. `/finalise` says a bug report run without `--bug` "can never finish", but QA showed that the last guard passes when such a run uses the parent's stem.
5. **One refusal is missing from the docs.** `--prune-images` also refuses when a single lock cannot be read.

### Benefits

1. **No silent over-sync, held at the runner**: a test shows a git failure stops the run with a message naming the cause, and that the lock is released.
2. **Reopened work is re-verified**: an old `PASSED` section is counted, as the step intends.
3. **The bug path runs as written**: no hand repair in step 7.3.
4. **Docs a reader can rely on**: the limits of `--unlock` are stated where the command is described.

---

## 3. Technical Background

### Current Architecture

Line numbers in this section were re-read on 2026-12-14 (HEAD `06263d2a9`); the quoted text is the anchor.

**The exclude list.** At `694b58ab9` it was one line in `scripts/remote-test/run.sh` (`:332`):

```bash
git -C "$REPO_ROOT" ls-files -z --others --ignored --exclude-standard --directory | tr '\0' '\n' | sed 's#^#/#' >"$EXCLUDES"
```

with `set -uo pipefail` and no `-e`, so the pipeline's status was correct and unread. Run on 2026-12-11 on a copy of that runner in a throwaway repo, with `ssh` and `rsync` stubbed and one ignored directory:

| `git ls-files` | Exclude list handed to `rsync` | Runner's exit |
| --- | --- | --- |
| works | `/private-ignored/` | 0 |
| exits 128 | empty | 0, and the sync ran |

**It is no longer there.** Task 363 (PR #1061) moved it to `unsent_path_patterns` in `scripts/lib/sync-worktree.sh`, which sets `pipefail` itself and "returns non-zero when git could not list them". `sync_worktree_to_remote` reads that status (`unsent_path_patterns "$repo_root" >"$SYNC_EXCLUDES" || { …; echo "✗ could not list the gitignored files, so nothing was sent" >&2; return 1; }`), and `run.sh` ends on it (`sync_worktree_to_remote "$REPO_ROOT" "$HOST:$RUN_DIR" || exit 1`, `:319`). The existing `cleanup` trap releases the lock on that path. What is missing is a test at the runner: `tests/test-colab-runner.test.js` holds the shared function (a corrupt `.git/index` gives status 1, that message and nothing sent), but no test in `tests/test-remote-runner.test.js` runs `run.sh` with a failing `git ls-files`.

**`$DOC_FILE` in `/finalise`.** Six bash blocks in `skills/finalise/SKILL.md` read it. The definition used is: a fenced `bash` or `sh` block whose text holds `$DOC_FILE` or `${DOC_FILE`, counted as bound when a line of the same block starts with `DOC_FILE=`. Two are unbound:

| Block | Use | What happens when unset |
| --- | --- | --- |
| `:347` (`PRIOR_DOD=`) | `grep -cE … "$DOC_FILE" 2>/dev/null \|\| echo 0` | prints 0: silent |
| `:2059` (`node references/status-history.js --file "$DOC_FILE"`) | Step 7.3, bug mode | exits 2, `--file is required`: loud |

(Each number is the line of the block's opening fence, which is also what the population test reports. They were re-read on 2026-12-14 and have not moved.)

Measured on task 360's document: the first block answers 0 unset and 1 when bound. A second defect shows once it is bound: with no match `grep -c` prints `0` **and** exits 1, so `|| echo 0` adds a second `0`, and the value is two lines. A numeric test on that is an error.

Step 8's equivalent of the second block (`:3495`) already binds and checks its inputs, and is the shape to follow.

**The wording**:

| Place | Text today | What is true |
| --- | --- | --- |
| `docs/contributing/testing-remote.md:45` | "A live run's lock is never removed" | a lock that changes hands between `unlock`'s last read of the owner and its removal can be removed |
| `scripts/remote-test/run.sh:201` | the same sentence, in the exit 32 message | the same |
| `docs/contributing/testing-remote.md:26` and `:54` | `--prune-images` refuses while a run holds a lock or when the locks cannot be listed | it also refuses (exit 40) when one lock cannot be read: `lockctl.sh`, "or a lock cannot be read" |
| `skills/finalise/SKILL.md:76` | "a story or task run can never finish on a bug report" | it must not be finished that way |
| `skills/finalise/SKILL.md:83` (the sentence wraps to the next line) | "Such a run could never finish (task 360)", "only then would 7.7 refuse" | 7.7 passes when a task run binds the parent's stem (T360-QA-6) |
| `CHANGELOG.md:182` (task 360's entry, under `[Unreleased]`) | "and only then did 7.7 refuse" | the same |

### Target Architecture

- `run.sh` is unchanged for the exclude list: it already exits 1 before `rsync` when `sync_worktree_to_remote` cannot list the ignored files, and the existing `cleanup` trap releases the lock on that path. A runner test holds both.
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

✅ **`scripts/remote-test/run.sh`**: the exit 32 message only (the exclude-list check already exists in `scripts/lib/sync-worktree.sh`)
✅ **`skills/finalise/SKILL.md`**: the two unbound blocks, the HALT text and the `--bug` paragraph
✅ **Docs**: `testing-remote.md` and task 360's entry in `CHANGELOG.md`
✅ **Tests** for both behaviour changes

### Out of Scope

❌ **Changing `scripts/lib/sync-worktree.sh`**: its check is correct and held by `tests/test-colab-runner.test.js`
❌ **Closing the `--unlock` gap**: recorded in bug 27 as accepted
❌ **Other `grep -c … || echo 0` sites**: `skills/qa-task/SKILL.md:226` has the same shape as the `PRIOR_DOD` line (`git grep -nE 'grep -c[^|]*\|\| echo 0' -- 'skills/*/SKILL.md' 'shared/resources/*.md'`, 2026-12-14); it is a different file and is not measured here
❌ **Other variables that `/finalise` blocks may read unset**: not measured here; file a separate task if the new test's approach proves useful
❌ **Task 360's and bug 27's own documents**: accepted records, not edited

---

## 5. Breaking Changes

None. The runner's behaviour does not change (a test is added, and the exit 32 message is reworded). No option, exit code or message that a caller reads is removed.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.365.plan.bug-27-and-task-360-follow-ups.md](task.365.plan.bug-27-and-task-360-follow-ups.md)

### Phase 1: Hold the stop on a failed exclude list at the runner

**Risk Level**: Low

**Files**:
- `tests/test-remote-runner.test.js`

**Changes**:
- [x] Add a test: with a `git` stub that exits 128 on `ls-files`, the runner exits 1, prints `could not list the gitignored files`, and makes no `rsync` call
- [x] Assert in the same test that the lock taken before the sync is released on this path
- [x] Mutation-prove it against `scripts/lib/sync-worktree.sh` (remove the `|| { … return 1; }` after `unsent_path_patterns`) and against `run.sh` (remove the `|| exit 1` after `sync_worktree_to_remote`); each must turn the test red. This test is a characterization test: it is green on arrival, so the mutations are the only evidence it holds anything. If the stub makes the test red for another reason, fix the stub before reading the mutation.

**No code change.** If the test is red on the unmodified tree, that is a defect task 363 missed: stop and report it rather than patching it here.

**Dependencies**: None

---

### Phase 2: Bind `DOC_FILE` in `/finalise`

**Risk Level**: Medium

**Files**:
- `skills/finalise/SKILL.md`
- `evals/shared/tests/finalise-bug-mode.test.mjs`

**Changes**:
- [x] Add the population test: every bash block that reads `$DOC_FILE` sets it
- [x] Bind and check `DOC_FILE` in the `PRIOR_DOD` block, and make the count a single number
- [x] Bind and check `DOC_FILE` in the Step 7.3 Status History block
- [x] Execute both blocks in tests: bound, unsubstituted, empty, and (for the count) no match and unreadable file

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
- [x] State the `--unlock` gap in step 4 of `testing-remote.md`, and drop "never" from the exit 32 message
- [x] Add the unreadable-lock refusal to both `--prune-images` passages
- [x] Reword the HALT reason and the `--bug` paragraph
- [x] Correct task 360's changelog entry if it is still under `[Unreleased]`, and add this task's entry

**Dependencies**: Phases 1 and 2, so the changelog describes what shipped

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `scripts/remote-test/run.sh` - the exit 32 message only
2. ✅ `skills/finalise/SKILL.md` - two blocks, the HALT text and the `--bug` paragraph

### Files to Modify (Tests)

3. ✅ `tests/test-remote-runner.test.js` - the failed exclude list, run through `run.sh`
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
- [x] The runner stops before `rsync` when `git ls-files` fails, and still syncs when it works (the existing exclude-list test, "the exclude list drops a root-level ignored directory…", is the control)
- [x] The count block gives 1 on a document with one `PASSED` section, `0` on one with none, and HALTs on a placeholder, an empty value and an unreadable file
- [x] The Status History block writes its row when bound and HALTs on a placeholder, with the bug file unchanged

**Commands**: `command node --test tests/test-remote-runner.test.js` and `command node --test evals/shared/tests/finalise-bug-mode.test.mjs`

### Regression Tests

Run the whole suite with `npm run test:remote`. Run the `/finalise` blocks under `bash` and `zsh`, as that test file already does.

### Mutation Checks

Each of these must turn a test red:
- remove the existing check in `scripts/lib/sync-worktree.sh` (the `|| { … return 1; }` after `unsent_path_patterns`)
- remove the `|| exit 1` after `sync_worktree_to_remote` in `run.sh`
- remove either `DOC_FILE=` line
- put back `|| echo 0`

### Performance Tests

None. No measured path changes.

---

## 9. Success Criteria

### Functional

- [x] A test in `tests/test-remote-runner.test.js` shows that with `git ls-files` failing, `run.sh` exits 1, makes no `rsync` call, releases the lock it took, and prints `could not list the gitignored files`
- [x] The `PRIOR_DOD` block gives one number: 1 for a document with one `PASSED` section, 0 for one with none, and a HALT for an unreadable file
- [x] Both `/finalise` blocks HALT, changing nothing, on an unsubstituted or empty `DOC_FILE`
- [x] A test fails when any bash block in `finalise/SKILL.md` reads `$DOC_FILE` without setting it, and fails if it finds no such block at all

### Performance

- [x] No change expected, and none measured

### Code Quality

- [x] Each mutation in section 8 turned a test red, recorded in the QA report
- [x] The full suite passes (9,912 passed, 2 failed; the two failures are already red on `origin/develop`, `tests/test-colab-runner.test.js`, outside this task), and `npm run lint:shell` and `npm run validate -- skills/finalise` pass (approved by Lorien Gamaroff, 2026-12-14)

### Migration

- [x] `testing-remote.md` states the `--unlock` gap and the unreadable-lock refusal
- [x] Neither `run.sh` nor `testing-remote.md` says a live run's lock is "never removed", and `finalise/SKILL.md` does not say such a run can or could "never finish"
- [x] `CHANGELOG.md` has an entry for this task under `[Unreleased]`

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

**1. The new runner test is green on arrival, so it can hold nothing**
- **Risk**: the check it targets already exists, so a test that fails for another reason (a stub that breaks the run before the sync) would pass the mutation steps by accident.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: both mutations in section 8 must turn this test red, and the control test must stay green with the same stubs.

**2. The reworded text drifts from a test that quotes it**
- **Risk**: an assertion on the HALT's opening words breaks.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: those words stay; only the part in brackets changes.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- `/finalise` HALTs although `DOC_FILE` was filled in
- a test added here is red on a healthy checkout

**Steps**:
1. Revert the squash commit on `develop`
2. Run `npm run bundle:check` and the two test files in section 8

**Verification**: `npm run test:remote` syncs and runs (no runner code changes here besides the exit 32 text), and `/finalise` passes Step 2 on a task document.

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
- `/finalise` cannot pass Step 2 on a correctly filled-in document

**Non-Critical (Forward Fix)**:
- an unclear message

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-14
**Quality Score**: 95/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.365.qa.2.bug-27-and-task-360-follow-ups.md](./task.365.qa.2.bug-27-and-task-360-follow-ups.md)
- **Gate File**: [task.365.gate.2.bug-27-and-task-360-follow-ups.yml](./task.365.gate.2.bug-27-and-task-360-follow-ups.yml)

### Test Coverage Summary
- **Tests Executed**: 9,917 on the server (9,912 pass, 2 fail: the colab tests, red on `develop` too, bug 28)
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No gating findings. The three cycle-1 findings are closed. One advisory cleanup (CR-1, low) is recorded in the gate.
## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Reports**: `task.365.qa.1.bug-27-and-task-360-follow-ups.md`, `task.365.qa.2.bug-27-and-task-360-follow-ups.md`
**Gate File**: `task.365.gate.2.bug-27-and-task-360-follow-ups.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 95/100
**PR Review**: `task.365.pr-review.1.bug-27-and-task-360-follow-ups.md` — APPROVE

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** all 10 met (#7 graded from CI reading 1: `SUCCESS` over 6 checks)
✅ **Tests:** the runner test (`tests/test-remote-runner.test.js`) and the finalise population and executed-block tests (`evals/shared/tests/finalise-bug-mode.test.mjs`) run per PR; every section 8 mutation turned a test red
✅ **PR Review:** PR #1073, pipeline review APPROVE, CI green on the head
✅ **Documentation:** `docs/contributing/testing-remote.md`, `skills/finalise/SKILL.md`, `CHANGELOG.md`
✅ **Security Review:** PASS — probe run 12 executed, 0 reproduced, 0 escapes
✅ **Compliance Review:** NOT_APPLICABLE

**Detailed Verification Log:** See `task.365.dod.1.bug-27-and-task-360-follow-ups.md` for complete verification evidence and timestamps.

**Task marked as ACCEPTED on:** 2026-12-14

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-11 | 1.0     | Initial draft | create-task |
| 2026-12-14 | 1.1     | Review passed (8/10) after rescoping Phase 1: the runner's exclude-list check already exists since task 363 (PR #1061), so Phase 1 is a test only; anchors re-read; unreadable-file case added to success criteria | review-task |
| 2026-12-14 |         | Status → ready-for-development | review-task |
| 2026-12-14 |         | Implemented — 9 files, 6 tests (1 runner, 5 finalise); every mutation turned a test red | develop |
| 2026-12-14 |         | Status → ready-for-review | develop |
| 2026-12-14 |         | QA gate CONCERNS (90/100) — 3 findings (2 medium, 1 low); every section 8 mutation turned a test red | qa-task |
| 2026-12-14 |         | QA findings fixed — 3 findings addressed (1 owner approval, 2 fixes), 1 qa-fix iteration | qa-fix |
| 2026-12-14 |         | QA gate PASS (95/100) — 0 findings; the three cycle-1 findings closed; the 2 red colab tests are bug 28 | qa-task |
| 2026-12-14 | 1.2 | DoD passed — accepted (PR #1073) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Hold the stop on a failed exclude list at the runner
- [x] Runner test (exit 1, message, no `rsync`)
- [x] Lock released on this path
- [x] Both mutations turn it red

### Phase 2: Bind `DOC_FILE` in `/finalise`
- [x] Population test
- [x] `PRIOR_DOD` block
- [x] Status History block
- [x] Executed tests for both

### Phase 3: Correct the wording
- [x] `--unlock`
- [x] `--prune-images`
- [x] HALT reason and `--bug` paragraph
- [x] Changelog

---

## References

- [Bug 27](../../bugs/bug.27.lockctl-mkdir-not-atomic/bug.27.lockctl-mkdir-not-atomic.md): the `--unlock` gap, PR #1063
- [Task 360](../task.360.finalise-bug-path-follow-ups/task.360.finalise-bug-path-follow-ups.md): the `--bug` refusal, PR #1060
- [Task 360, QA report 3](../task.360.finalise-bug-path-follow-ups/task.360.qa.3.finalise-bug-path-follow-ups.md): T360-QA-6

## Notes

QA writes its report, gate and any bug reports into this directory.
