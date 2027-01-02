---
id: task.395
title: "Readiness checks what the PR will hold"
type: task
description: "Close the two gaps in the pipeline's readiness step: unreviewed code under the work item's directory passes, and an untracked file can make local tests pass while CI fails."
tags: [pipeline, pr-readiness, ci]
category: infrastructure
status: ready-for-review
priority: Medium
created: 2026-12-31
updated: 2027-01-02
assignee:
estimated_effort_hours: 8
risk_level: medium
github_issue: 1121
---

# Technical Task: Readiness checks what the PR will hold

**Status:** Ready for Review
**Review**: ✅ All review recommendations from `task.395.review.1.readiness-checks-what-the-pr-will-hold.md` implemented 2027-01-01

**GitHub Issue**: [#1121](https://github.com/Gamaroff/agent-skills/issues/1121)

---

## 1. Overview

The readiness step (`shared/resources/pr-readiness.sh`, task 394) answers `ready` in two cases where the
pushed branch is not what was checked. This task closes both.

**Scope**: the script, the pipeline prose that acts on its `reason`, its tests and its reference docs.

**Expected outcome**: after `ready`, everything the branch adds since the review is a record, and the
configured tests ran with no untracked file that the commit lacks. The check answers **honest
mistakes**, not an author working against it.

---

## 2. Motivation

Both gaps were raised by the security review of task 394
([DoD, Recommendations for the owner](../task.394.open-the-pr-after-review/task.394.dod.1.open-the-pr-after-review.md))
and both were reproduced on 2026-12-31 against the merged script, in temporary repositories.

1. **Unreviewed code reaches the PR** (`openPr: late`). The whole work-item directory is left out of
   the comparison with the reviewed commit. A `tool.sh` committed there after a passing gate gave
   `ready`; the same file at the repository root gave `unreviewed-commits`.
2. **Local tests pass, CI fails.** Only tracked changes make the tree dirty. A test that sourced an
   untracked `helper.sh` gave `ready`; the same commit checked out clean failed the same test (exit 1).

### Benefits

1. Under `late`, a code file added after the review is named and sent back to one more review cycle.
2. A missing `git add` is found before the push, not by a CI run.
3. The pipeline already holds untracked files aside before an early PR; `late` then behaves the same.

---

## 3. Technical Background

### Current Architecture

- `compare()` leaves the work item's directory out of `git diff-tree`
  (`pr-readiness.sh:285-286`, `spec+=(":(exclude,top,literal)$prefix")`), and skips conflicted paths
  under it (`pr-readiness.sh:300`).
- `DIRTY=$(status --untracked-files=no)` (`pr-readiness.sh:254`): an untracked file never blocks.
- Step 4's **Pre-flight Guard** (`develop-pipeline-step-4-create-pr.md` § Pre-flight Guard) moves
  out-of-scope untracked files to a hold directory before the commit. Under `early` they are restored
  after the PR opens, so the readiness step does not see them. Under `late`, Step 4 restores them
  straight after its commit, so the readiness step that runs after the QA loop does see them.

### Decisions this task changes

Task 394 recorded two rules that this task replaces, both on the owner's choice of 2026-12-31:

- "Dirty means a staged or modified tracked file; an untracked file does not block." It still does not
  make the tree dirty, but with a command configured it now stops the run (`untracked-files`).
- "The work item's own records … do not count." The exclusion narrows from the whole directory to
  record files.

### Target Architecture

**What a record is.** A path under the work item's directory is a record when its extension is one of
`md yml yaml json txt svg png jpg jpeg gif`, or its file name carries a `.qa.{N}.` segment (QA writes
probe setup scripts and similar beside its report, after the commit the gate names). Anything else
under the directory counts as any other file does.

The rule was read against the tree: `git ls-files 'docs/tasks/*/**' 'docs/bugs/*/**' 'docs/prd/**'`
holds `md`, `json` and `yml` files, plus 23 others (re-measured 2027-01-01). Of those, one is not a record by this rule:
`task.351.finalise-gaps-from-consumer-run/perf/measure-rerun-scope-merge.mjs`, which is code.

**Untracked files.** When `prepareCommand` or `affectedTestCommand` is configured and the tree holds an
untracked, not ignored file (outside `.claude/`, and not a record of this work item), the script ends
with `reason: untracked-files` and the `paths`. It moves nothing. The pipeline commits the ones that are
this run's work, holds the rest aside with the existing Pre-flight Guard, runs the step again, and
restores them.

---

## 4. Scope

### In Scope

✅ `pr-readiness.sh`: the record rule, the `untracked-files` reason, its header table.
✅ Step 4's readiness table, the QA loop's **After the loop** section and `develop-bug`'s verify loop.
✅ Tests, `docs/reference/configuration.md`, `CHANGELOG.md`, bundled copies.
✅ Added in QA: one script that holds and restores files (`step4-hold.js`), what `--hold-state` answers, Step 8's
check of held files, and the resume rows for a run with its PR open. The second guard run needs them.

### Out of Scope

❌ Ignored files that tests read (generated output, local config): `prepareCommand` is the answer there.
❌ Running tests in a clean checkout (considered and not chosen: each consumer would have to install
its dependencies there).
❌ Guarding against an author who hides code in a `.json` or a `.qa.` file name.
❌ `qa-task`'s own uncommitted-change check, which warns on untracked files.

---

## 5. Breaking Changes

### Breaking Change 1: untracked files stop the readiness step

**Before**: with tests configured and an untracked file present, the script could answer `ready`.

**After**: it answers `untracked-files` (exit 1) and names them.

**Impact**: a standalone caller of the script, and a consumer whose test or prepare command leaves
untracked output that is not ignored: the next run names that output.

**Migration Path**: commit the file, add it to `.gitignore`, or move it out of the checkout. The
pipelines do this themselves by holding it aside. With no command configured, the script's answer does not
change.

**In every project**, with a command configured or not, Step 4's Pre-flight Guard now stops in these cases. It
moves nothing first, and it names the path or the directory:

| The guard stops when | Way out |
| -------------------- | ------- |
| holding an untracked path would put the installed skills or the pipeline's state out of reach | commit the path, or add it to `.gitignore` |
| the name of a file to hold has a newline | rename the file, or move it away |
| files of an earlier work item are still held | run Restore Held Files |
| a file to hold has the name of one already held | run Restore Held Files, then choose the version to keep |
| the hold directory has gone, with files that are not back in the tree | find them, or delete `.claude/state/step4-hold-dir.txt` to go on without them |

### Breaking Change 2: non-record files under the work item's directory need review

**Before**: any file there was left out of the comparison.

**After**: a non-record file added or changed after the review gives `unreviewed-commits`.

**Impact**: `openPr: late` runs only.

**Migration Path**: none for records. A code file is reviewed in one more cycle.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.395.plan.readiness-checks-what-the-pr-will-hold.md](task.395.plan.readiness-checks-what-the-pr-will-hold.md)

### Phase 1: The record rule

**Risk Level**: Medium

**Files**: `shared/resources/pr-readiness.sh`, `shared/resources/tests/pr-readiness.test.mjs`

- [x] One predicate, `is_record`, holding the rule in §3
- [x] `compare()` drops the directory-wide pathspec and filters its rows and its conflicted paths with
      `is_record`: under the work item's directory, a record is skipped and any other path is kept
- [x] Tests: a script, a `.ts` file, a deleted non-record and a conflicted non-record under the
      directory give `unreviewed-commits`; each record extension and a `.qa.1.` setup script give `ready`

### Phase 2: The untracked reason

**Risk Level**: Medium

**Files**: `shared/resources/pr-readiness.sh`, `shared/resources/tests/pr-readiness.test.mjs`

- [x] After the merge and the comparison, before `prepareCommand`: if a command is configured and an
      untracked file is present (as §3 defines), finish `untracked-files` with `paths`
- [x] Add the reason to the header table, and correct the two header sentences the change makes false: the
      directory-wide exclusion ("unless it is under the work item's directory") and "Untracked files do not
      make the tree dirty"
- [x] Update the test "a re-run after a failed test still names the merge made since the reviewed commit
      (T394-CR-3)": it lets its command pass with an untracked `ok` file, which now answers
      `untracked-files`. Put the file under `.claude/`, which the check leaves out; its assertions stay
- [x] Tests: refused with each command configured; `ready` with none, with an ignored file, and with an
      untracked record; `dirty-tree` still wins over it

### Phase 3: The pipelines act on it

**Risk Level**: Medium

**Files**: `shared/resources/develop-pipeline-step-4-create-pr.md`,
`shared/resources/develop-pipeline-step-5-6-qa-loop.md`,
`skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`,
`shared/resources/tests/step-4-leak-check.test.mjs`, `evals/shared/tests/open-pr-late-wiring.test.mjs`

- [x] Add an `untracked-files` row to the readiness table: commit what is this run's work, hold the rest
      with the Pre-flight Guard, run the block again, then run Restore Held Files; a second
      `untracked-files` is a HALT
- [x] Say there that under `late` a commit made this way goes back through `unreviewed-commits`
- [x] The two loop documents cite that row and restate nothing
- [x] Check the Pre-flight Guard works when run a second time after the QA loop (its records and hold
      directory). `step-4-leak-check.test.mjs` covers guard, guard, Restore; add the order `openPr: late`
      produces: guard, Restore, guard, Restore
- [x] Run the whole path in `open-pr-late-wiring.test.mjs`: the readiness block answers `untracked-files`,
      the guard holds the file, the block answers `ready`, Restore brings the file back

### Phase 4: Docs and bundles

**Risk Level**: Low

**Files**: `docs/reference/configuration.md`, `CHANGELOG.md`, bundled `references/` copies

- [x] Describe both rules where the readiness step is documented
- [x] CHANGELOG entry under `[Unreleased]`
- [x] `npm run bundle`, `npm run bundle:check`

---

## 7. Files Summary

**Core**

1. `shared/resources/pr-readiness.sh`
2. `shared/resources/develop-pipeline-step-4-create-pr.md`
3. `shared/resources/develop-pipeline-step-5-6-qa-loop.md`
4. `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`

**Tests**

5. `shared/resources/tests/pr-readiness.test.mjs`
6. `shared/resources/tests/step-4-leak-check.test.mjs`
7. `evals/shared/tests/open-pr-late-wiring.test.mjs`

**Documentation**

8. `docs/reference/configuration.md`
9. `CHANGELOG.md`

**Added in QA**

10. `shared/resources/step4-hold.js`
11. `shared/resources/advance-pipeline-lock.sh`: `--hold-state` answers `pending` when the hold directory has gone
    and a file it held is not back in the tree. It answered `clear`.
12. `shared/resources/develop-pipeline-resume-contract.md`: where a run resumes with its PR open
13. `shared/resources/develop-pipeline-step-8-commit.md`: a held file that is now ignored is left out of the check
14. `shared/resources/develop-pipeline-pause.md`: how `reviewed_blobs` writes a path
15. `shared/resources/pipeline-resume-detector-prompt.md`: an `openPr: late` run with its PR open
16. `shared/resources/advance-pipeline-lock.test.sh`
17. `shared/resources/tests/step-8-completion-checklist.test.mjs`

**Generated**: the bundled copies under `skills/*/references/`.

---

## 8. Testing Strategy

**Unit**: the existing harness in `pr-readiness.test.mjs` runs the real script in a temporary
repository. Run with `npm run test:remote`. After the `.sh` edit run `npm run lint:shell`.

**Existing tests that must stay as they are**: "an untracked file does not block, unless the merge would
overwrite it" (no command configured), "a command that only writes an untracked file is still ready"
(the check runs before the commands), and "the records in the work item's directory need no second
review". One existing test must change: T394-CR-3 (Phase 2).

**Mutation proofs**: restore the directory-wide exclusion (the Phase 1 tests go red); remove the
untracked check (the Phase 2 tests go red); make `is_record` accept everything, and accept nothing.

**Control case**: the two reproductions in §2 become tests, each beside a variant the rule must leave
alone.

---

## 9. Success Criteria

### Functional

- [x] A non-record file added under the work item's directory after a passing gate gives
      `unreviewed-commits` naming it (Phase 1; test in `pr-readiness.test.mjs`)
- [x] Records added after a passing gate, including a `.qa.{N}.` setup script, give `ready` (Phase 1;
      test in `pr-readiness.test.mjs`)
- [x] With a command configured, an untracked file gives `untracked-files` naming it and no command
      runs; with none configured the answer is unchanged (Phase 2; test in `pr-readiness.test.mjs`)
- [x] The readiness table in `develop-pipeline-step-4-create-pr.md` says what to do for `untracked-files`,
      and says to run Restore Held Files on every exit (Phase 3)
- [x] Files held by a second guard run, after an earlier Restore, are restored (Phase 3; test in
      `step-4-leak-check.test.mjs`)

### Performance

- [x] One run of the script runs each configured command once (test in `pr-readiness.test.mjs`: each command
      appends to a log)
- [x] The record rule judges a path by its name alone: a deleted file, with nothing to open, is judged as a
      present one is (test in `pr-readiness.test.mjs`)

### Code Quality

- [ ] Each new behaviour is mutation-proved, recorded in the QA report
- [ ] CI is green on the PR head (it runs the suite, `bundle:check`, `validate:all` and ShellCheck)

### Migration

- [x] Both breaking changes are in `CHANGELOG.md` with their migration path
- [x] `docs/reference/configuration.md` states both rules

---

## 10. Risk Assessment

### High Risk

None. The change can only stop a run earlier; it pushes and deletes nothing.

### Medium Risk

1. **A record kind the rule does not know.** A pipeline writes a new file type under the work item's
   directory, and a `late` run goes back to review for it. *Mitigation*: the rule was read against the
   tree (§3); the result is one more cycle, not a wrong PR.
2. **Held files stranded.** The guard now runs a second time. *Mitigation*: reuse the existing hold
   records, which `--complete` and Step 8 already check.
3. **Noisy consumer trees.** A test command that writes unignored output is refused on the next run.
   *Mitigation*: the pipeline holds it aside; the CHANGELOG says to ignore it.

### Low Risk

1. A code file with a record extension (`.json`) is not reviewed. Accepted: see Out of Scope.

---

## 11. Rollback Plan

**First**: in each checkout that has a `.claude/state/step4-hold-dir.txt`, run Restore Held Files. That record has a
new second line, and the files are held in the git directory. The older Restore cannot read the record: it deletes
it and leaves the files where they are. If that has happened, they are in `pipeline-hold-*` in the git directory.

**Then**: revert the merge commit; the script returns to task 394's rules. One more record changed: under
`openPr: late`, the lock's `reviewed_blobs` stores a file name that is not plain ASCII in another form. A run in
progress then sends such a file back for one more review.

**Triggers**: a `late` run that cannot reach `ready` without hand editing, or files left in a hold
directory.

**Forward fix**: add the missing record extension to `is_record`.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2027-01-02
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report

- **Full Report**: [task.395.qa.8.readiness-checks-what-the-pr-will-hold.md](./task.395.qa.8.readiness-checks-what-the-pr-will-hold.md)
- **Gate File**: [task.395.gate.8.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.8.readiness-checks-what-the-pr-will-hold.yml)

### Test Coverage Summary

- **Tests Executed**: 66 in the one test file that changed; the full suite ran at gate 7 (10521 of 10524 passed, 3 skipped)
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings

Both gaps of the first Definition of Done check are closed: each filter of the readiness script has a test for its
locale, and QA report 8 names a red test for each mutant. No new bug was found.

## Deferred Work

- **T395-CR7-1** (LOW) — carried to gate 7 `recommendations.future` (route 2b, cycle 7): the resume row for an open
  PR also matches a run that went back to the loop from Step 7 and passed again. A resume repeats two signals and
  the summary comment, and a `develop-bug` run skips the commit of its last non-blocking fixes.
- **T395-CR4-1** (HIGH, there before this task): the guard holds an untracked `skills-config.yaml` until the PR is
  open, so a tracker set to manual or read-only reads as full in between. It gets its own general bug, which the
  owner agreed to file.
- **T395-CR5-4** (LOW, there before this task): check 5 of Step 8 skips a restored link that leads nowhere, so it
  only warns when that link is not committed.
- **CR-1 of QA cycle 8** (LOW, a cleanup): the locale test passes once each filter has one call in the C locale, so it
  does not see a single call that goes round its wrapper.

## Definition of Done - Gaps Identified

**Status:** READY FOR REVIEW (not accepted)

10 of 11 success criteria pass. The QA gate reads PASS (100/100), CI is green, and the security review ran 61 probes
with none reproduced. Criterion 8 is not met.

### Missing Criteria:

1. **Success Criteria:**
   - [x] Criterion 8: QA reports 4 to 7 do not name the tests that each mutant turned red. The proofs were run and the
     saved logs name them. Closed by QA report 8, which names them.
   - [x] Criterion 8: running `sed` in the C locale (`shared/resources/pr-readiness.sh:114`) has no test and no mutation
     proof. Closed by two tests in `pr-readiness.test.mjs`, proved in QA report 8.

### Next Steps:

- [x] Write the names of the red tests into a committed QA record
- [x] Add a test with a stand-in `sed` that logs `LC_ALL`, and prove it by reverting the change
- [ ] Review the new test in one more QA cycle (done, cycle 8), then run `/finalise` again

**Estimated Effort:** Small

**Detailed Verification Log:** `task.395.dod.1.readiness-checks-what-the-pr-will-hold.md`

---
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-31 | 1.0     | Initial draft | create-task |
| 2027-01-01 | 1.1     | Review passed (9/10): named the existing test the new reason breaks, the tests that hold each criterion, the second guard run and the ShellCheck step | review-task |
| 2027-01-01 |         | Status → ready-for-development | review-task |
| 2027-01-01 |         | Implemented — 9 authored files, 16 new tests, 1 changed; status → ready-for-review | develop |
| 2027-01-01 |         | QA gate CONCERNS (90/100) — 5 findings | qa-task |
| 2027-01-02 |         | QA findings fixed — all 5 of cycle 1, 1 iteration | qa-fix |
| 2027-01-02 |         | QA gate CONCERNS (70/100) — 7 findings | qa-task |
| 2027-01-02 |         | QA findings fixed — all 7 of cycle 2, 1 iteration | qa-fix |
| 2027-01-02 |         | QA gate FAIL (70/100) — 4 findings; status → in-progress | qa-task |
| 2027-01-02 |         | QA findings fixed — all 4 of cycle 3, 1 iteration; status → ready-for-review | qa-fix |
| 2027-01-02 |         | QA gate CONCERNS (50/100) — 9 findings | qa-task |
| 2027-01-02 |         | QA findings fixed — all 9 of cycle 4, 1 iteration | qa-fix |
| 2027-01-02 |         | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2027-01-02 |         | QA findings fixed — all 3 of cycle 5, 1 iteration | qa-fix |
| 2027-01-02 |         | QA gate CONCERNS (80/100) — 6 findings | qa-task |
| 2027-01-02 |         | QA findings fixed — all 6 of cycle 6, 1 iteration | qa-fix |
| 2027-01-02 |         | QA gate PASS (100/100) — 1 low finding | qa-task |
| 2027-01-02 |  | DoD incomplete — 2 gaps identified, both in criterion 8 | finalise |
| 2027-01-02 |  | QA gate PASS (100/100) — 0 findings, 1 low cleanup | qa-task |

---
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: The record rule
- [x] Phase 2: The untracked reason
- [x] Phase 3: The pipelines act on it
- [x] Phase 4: Docs and bundles

---

## Implementation Summary

**Completed**: 2027-01-01

**Approach.** `is_record` in `pr-readiness.sh` is the one statement of the record rule. The comparison
with the reviewed commit, its conflict list and the untracked check all ask it. The untracked check runs
after the comparison and before the first command.

**Three additions the plan did not name**, the first two found while testing the new reason and the
third by the review before the PR:

1. The script passed its path lists in environment variables, and one string there is capped at 128 KiB.
   A long list of untracked files ended the run with no answer. The lists now go on stdin.
2. The Pre-flight Guard split file names on spaces, so it never held a file such as `my notes.txt`. With
   the new reason that would halt every run. It now reads names separated by NUL.
3. The new row runs the guard again while files are still held. A file that came back under a held name
   was overwritten, by the guard or by Restore. Both now stop and keep the two versions.

**QA cycle 1 fixes.** Restore compares a link as a link and does not copy back what the tree already has.
The guard stops when it cannot hold a path, and holds files whatever `status.showUntrackedFiles` says.
`pr-readiness.sh` asks git for NUL-separated names everywhere, so it judges and reports the real name.

**QA cycle 2 fixes.** The guard and Restore are now one script, `shared/resources/step4-hold.js`, and the two
blocks in Step 4 call it. Two gates had found a fault in that shell. The script holds files in the git
directory, on the tree's own filesystem, so a move is one rename and cannot stop half way. Executable files
keep their mode, and a name with a newline stops the guard before it moves anything. In `pr-readiness.sh` a
failed `git status` or `git diff` stops the run, a linked `.claude` does not, and a name that is not UTF-8 is
listed.

**QA cycle 3 fixes.** All in `step4-hold.js`. It never holds the installed skills, which every later block runs
from. An untracked directory that contains the work item or the skills stays, and what is beside them in it is
held. A hold directory that has gone stops both blocks, unless every file is back. A file is recorded before it
is moved. The readiness step still names an installed skill that is not committed or ignored, as criterion 3
says.

**QA cycle 4 fixes.** In `step4-hold.js`: one list says what stays, by the name written and by where it leads, so
skills linked into the project stay. Nothing is held through a held link. A second work item has to restore the
first one's files before it holds its own. A scope path is read however it is written, and one outside the work
tree stops the guard. Around it: `--hold-state` reports files lost with their hold directory, the PR's address is
on the lock before Restore can stop the run, Step 8 skips a held file that is now ignored, and a reviewed name
that is not UTF-8 is recorded as its bytes. One change has no test, because it is an instruction: log a second guard
run only when readiness will not run again.

**QA cycle 5 fixes.** Before it moves anything, `step4-hold.js` follows each path to the installed skills and the
pipeline's state one link at a time, links inside a skill included. When an untracked path it is about to hold is
on the way, it stops and names it. The record of a hold says where its own files start in the list, so Restore and
`--hold-state` no longer ask for files of an earlier hold. The resume contract has one row for a PR that is open
while the steps after it are not finished. That row has no test: it is an instruction.

**QA cycle 6 fixes.** One walk now decides when `step4-hold.js` stops, in place of a rule for each layout. It starts
at `.agents/skills` and `.claude/skills`, follows every link, and stops when it meets a path about to be held. It
leaves out a link that leads nowhere and a directory that holds the project. A circular link in `.agents/skills` no
longer stops the run, and where `.claude/state` leads stays, like the other kept paths. In the resume contract, the
last PASS of a `develop-bug` run counts only when it is newer than the code fix that sent the run back to the loop.
That rule has no test: it is an instruction.

**After the first Definition of Done check.** Two tests were added to `pr-readiness.test.mjs`; no shipped script
changed. A gate with a byte that is not UTF-8 on its `gate:` or `head:` line is still read as a pass: without the C
locale for `sed`, a passing review was refused. And each filter the script runs (`awk`, `cut`, `grep`, `sed`, `sort`,
`tr`) is given the C locale. Before this, only `grep` had a test that failed when its line was removed.

**Testing.** Each behaviour above has a test that runs the shipped script or block. The tests that run a
Step 4 block run in bash and zsh; those of the script alone run once.

**Deferred work**: four items, listed under [Deferred Work](#deferred-work).

---

## References

- [Task 394](../task.394.open-the-pr-after-review/task.394.open-the-pr-after-review.md), PR #1120

## Notes

QA reports, bug reports and gates are written beside this file.
