# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.2.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.2.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: CONCERNS

---

## Executive Summary

The five findings of cycle 1 are fixed. A second independent review of the whole branch, told to refute it,
found seven more, and QA reproduced all seven. Three are medium: a failed `git status` is read as a clean
tree, a linked `.claude` stops the run for good, and Restore cannot finish after a failed move out of a
read-only directory.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Finding of cycle 1 | Status | Evidence |
| ------------------ | ------ | -------- |
| T395-CR-1 (medium, bug 1) | ✅ FIXED | reproduction gives the expected result in both shells; test `step-4-leak-check.test.mjs:375` |
| T395-CR-2 (low) | ✅ FIXED | same; test `step-4-leak-check.test.mjs:414` |
| T395-CR-3 (low) | ✅ FIXED | same; test `step-4-leak-check.test.mjs:432`; probe case `held-file-is-back-as-a-directory` |
| T395-CR-4 (low) | ✅ FIXED | same; test `step-4-leak-check.test.mjs:466` |
| T395-CR-5 (low) | ✅ FIXED | same; test `pr-readiness.test.mjs:641`; probe cases `records-with-names-git-quotes` and `script-with-a-name-git-quotes` |

Re-review scope: whole branch diff (cycle 2, refute pass).

---

## New Findings This Cycle

- **[medium]** `shared/resources/pr-readiness.sh:270` (T395-CR2-1) — a `git status` that fails reads as a clean tree → keep its exit code and stop.
- **[medium]** `shared/resources/pr-readiness.sh:399` (T395-CR2-2) — `.claude` as a link counts as an untracked file, and the guard never holds it → skip `.claude` as the guard does.
- **[medium]** `shared/resources/develop-pipeline-step-4-create-pr.md:350` (T395-CR2-3) — after a failed move out of a read-only directory, Restore can never finish → remove the partial copy when the source is complete.
- **[low]** `shared/resources/develop-pipeline-step-4-create-pr.md:132` (T395-CR2-4) — a listing that fails holds nothing and says nothing → check its exit code.
- **[low]** `shared/resources/pr-readiness.sh:281` (T395-CR2-5) — a name that is not UTF-8 drops out of `overlap` and of the prepared paths → `LC_ALL=C` on every filter.
- **[low]** `shared/resources/develop-pipeline-step-4-create-pr.md:342` (T395-CR2-6) — two files that differ only in the executable bit are taken for one version → compare the bit.
- **[low]** `shared/resources/develop-pipeline-step-4-create-pr.md:130` (T395-CR2-7) — a held name with a newline is recorded as two names → refuse it, or record it whole.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1136)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, plus one independent read-only reviewer for the diff. The reviewer took 211 s (from its
completion notice). Diff review: code review.

CI on 8cd11e262e8c: pending

Step 4b: two changed fenced blocks, Pre-flight Guard and Restore Held Files. The snippet engine ran neither:
it refuses a block that writes or deletes. Both ran by two other routes: `step-4-leak-check.test.mjs` runs
the shipped text in bash and zsh, and the security probe below runs them in its sandbox.

Platform variance: the change passes no environment-derived path to a check that refuses some paths. Two
host differences did matter and were run: `/tmp` on another filesystem than the checkout (CR2-3), and a
UTF-8 locale (CR2-5).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | CONCERNS | Partial | CR2-2 |
| Phase 3: The pipelines act on it | CONCERNS | Partial | CR2-3, CR2-4, CR2-6, CR2-7, in the hold and restore blocks |
| Phase 4: Docs and bundles | PASS | Verified | `bundle:check`: 130 skills, 0 problems |

**Overall Phase Completion**: 2/4 phases passed. CR2-1 and CR2-5 are in helpers that all phases share.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:500`; probe, 6 hostile cases |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:515`; probe cases `records-only`, `records-with-names-git-quotes` |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:575`; probe checks that the command left nothing behind |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:276` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:240`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:789` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:530` |
| 8 | Each new behaviour is mutation-proved | PASS | the table below, and the one in QA report 1 |
| 9 | CI is green on the PR head | DEFERRED-CI | pending at this head |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:14` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs of the cycle 1 fixes

Each mutant ran on a scratch copy of `shared/resources`. Both controls were green. All 27 turned a committed
test red. Three survived the first pass: one check was redundant and was removed, and two got a test.

Hold and restore blocks, 17 mutants, each red in bash and zsh:

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| Guard: the trailing slash is stripped; a failed `mv` stops (2 mutants) | "the guard stops when it cannot hold a path, and records only what it held (T395-CR-3)" | covered |
| Guard: `mv --`; `--untracked-files=normal` (2) | "the guard holds untracked files whatever status.showUntrackedFiles says (T395-CR-4)" | covered |
| Guard: the already-held test, for a file and for a broken link (2) | "a guard re-run that meets the same file again stops, and no version is lost", "a broken symlink that came back under a held name replaces nothing either" | covered |
| Guard: NUL-separated names | "a file the guard holds in one shell is restored by the Restore block in another" | covered |
| Restore: links compared by `readlink`, not `cmp` | "Restore takes two links to one target for one version" | covered |
| Restore: any two links are the same | "Restore takes two links to different targets for two" | covered |
| Restore: a held link, or a link in the tree, compared by content (2) | "Restore takes a link and a file of equal content for two", "Restore takes a file and a link to equal content for two" | covered |
| Restore: the clash test, for a file and for a broken link (2) | "a guard re-run that meets the same file again stops, and no version is lost", "a broken symlink that came back under a held name replaces nothing either" | covered |
| Restore: the content comparison | "a guard re-run that meets the same file again stops, and no version is lost" | covered |
| Restore: identical copies are not copied again | "a cut-off Restore finishes past a read-only file it had copied (T395-CR-2)" | covered |
| Restore: a failed copy keeps the held files | "a Restore whose copy fails keeps the held files and says so" | covered |
| Restore: `./` before the name | "the guard holds untracked files whatever status.showUntrackedFiles says (T395-CR-4)" | covered |

Names in `pr-readiness.sh`, 10 mutants:

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| A newline in a name splits it; a newline is not put back (2 mutants) | "a name git would quote is judged and reported as it is (T395-CR-5)" | covered |
| `-z` on the untracked list | "a name git would quote is judged and reported as it is (T395-CR-5)" | covered |
| `-z` on the changed list; `-z` on the conflict list (2) | "a conflict, a dirty file and an overlap are named as they are (T395-CR-5)" | covered |
| A conflicted name cut at a tab | "a conflict resolved by hand is judged by its own name (T395-CR-5)" | covered |
| Recorded rows cut at a tab; prepared paths by raw name (2) | "carried and prepared content under such a name needs no second review (T395-CR-5)" | covered |
| A failed listing is reported | "a git listing that fails is never read as an empty one (T395-CR-5)" | covered |
| `--no-renames` on the status list | "a staged rename names the old path and the new one (T395-CR-5)" | covered |

---

## Breaking Changes Validation

### Breaking Change: an untracked file stops the PR when a command is configured

Documented: Yes. Migration Path Provided: Yes. Migration Tested: Yes, except that a linked `.claude` has no
way out (CR2-2). Consumer Code Updated: Yes.

### Breaking Change: code in the work item's directory needs review under `openPr: late`

Documented: Yes. Migration Path Provided: Yes, nothing to change. Migration Tested: N/A.

**Overall Breaking Changes Assessment:** CONCERNS

---

## Issues Found

### MEDIUM Severity Issues (3)

**Issue: A failed git status is read as a clean tree (T395-CR2-1)**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.395.bug.2.failed-git-status-reads-as-clean.md](./task.395.bug.2.failed-git-status-reads-as-clean.md)
- **Priority**: P2

**Issue: A linked .claude stops the run for good (T395-CR2-2)**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.395.bug.3.linked-claude-directory-stops-the-run.md](./task.395.bug.3.linked-claude-directory-stops-the-run.md)
- **Priority**: P2

**Issue: Restore cannot finish after a failed move out of a read-only directory (T395-CR2-3)**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.395.bug.4.restore-cannot-finish-after-a-partial-hold.md](./task.395.bug.4.restore-cannot-finish-after-a-partial-hold.md)
- **Priority**: P2

### LOW Severity Issues (4)

T395-CR2-4 to T395-CR2-7, as listed under New Findings This Cycle.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 4

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. The record rule opens no file.

### Reliability — CONCERNS

A failed `git status` passes as clean (CR2-1), and two states stop a run with no way out (CR2-2, CR2-3).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 40
- **Escaped**: 0
- `boundary: true`. The record rule, the untracked check and both hold blocks accept or refuse. Three
  controls ran, each verdict `engages`: the script (12 cases), the guard (4) and Restore (4), each in bash
  and zsh. Four cases are new and cover the cycle 1 fixes.
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

One helper reads every path list, and one predicate holds the record rule.

---

## Code Review

Seven findings, all with verified anchors. QA reproduced each at `8cd11e262` with a control, the block
findings in bash and zsh, and ran the same input on `develop`. All seven are promoted to the gate. Six had
confidence high. CR2-7 had confidence medium and enters as `origin: code-review, reproduced by QA`.

**Correctness bugs (7):**

- [medium/high] `shared/resources/pr-readiness.sh:270` — a submodule whose git directory is gone makes `git status` exit 128; a changed `mine.txt` then gives `ready`. Control: with the submodule intact, `dirty-tree`. Same on `develop`.
- [medium/high] `shared/resources/pr-readiness.sh:399` — `.claude` a link and `.claude/` in the exclude file gives `untracked-files` naming `.claude`. Control: a directory gives `ready`. New on this branch: `develop` gives `ready`.
- [medium/high] `shared/resources/develop-pipeline-step-4-create-pr.md:350` — a read-only directory and a hold directory on another filesystem: the guard halts, and Restore halts on every run though the tree lacks nothing. Control: a writable directory is held and restored. New on this branch: `develop` finished, by ignoring both failures.
- [low/high] `shared/resources/develop-pipeline-step-4-create-pr.md:132` — `status.showUntrackedFiles=bogus`: git fails, the guard exits 0 and `stray.txt` stays. Control: a valid setting holds it. Same on `develop`.
- [low/high] `shared/resources/pr-readiness.sh:281` — `caf\xe9.txt`, changed on both sides, is in `mergeChanged` and not in `overlap`. Control: `café.txt` is in both. Same on `develop`.
- [low/high] `shared/resources/develop-pipeline-step-4-create-pr.md:342` — a held `tool` with mode 755 and the same bytes with mode 644 in the tree: Restore deletes the held one. Control: equal modes are restored. Same on `develop`.
- [low/medium] `shared/resources/develop-pipeline-step-4-create-pr.md:130` — a file named `new`, newline, `line` is recorded as `new` and `line`, so Step 8 never looks for it. Control: a name without a newline is one entry. On `develop` the move itself failed.

**Kept although `develop` has them.** CR2-1, CR2-4, CR2-5 and CR2-6 exist on `develop`. They stay in this
gate because the branch claims the opposite: a test title says a failed listing is never read as empty, and
a comment in Restore says a held file never replaces a different one.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `8cd11e262` ran on the LAN server: 10495 tests, 10492 passed, 0
failed, 3 skipped.

---

## Test Artifacts

### Files Reviewed

`pr-readiness.sh`, `develop-pipeline-step-4-create-pr.md`, `develop-pipeline-step-5-6-qa-loop.md`,
`develop-bug-step-5-6-verify-loop.md`, the four test files, `configuration.md`, `CHANGELOG.md`.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run bundle:check
npm run lint:shell
npm run validate -- skills/develop-bug/
npm run validate -- skills/develop-story/
npm run validate -- skills/develop-task/
```

The probe's commands, cases and verdicts are in `task.395.qa.2.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command for shell.

---

## Recommendations

### Immediate Actions

1. Fix T395-CR2-1, CR2-2 and CR2-3, and the four low findings in the same change.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Three medium findings, open.
**Quality Score**: 70/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: The findings above are fixed and reviewed.

---

**Next Steps**: fix the seven findings, then re-review.
