# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.1.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.1.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-01
**Testing Completed**: 2027-01-01
**Gate Status**: CONCERNS

---

## Executive Summary

Both new rules in `pr-readiness.sh` work: code beside the records needs review, and an untracked file stops
the step before a command runs. The guard that holds files aside still has gaps. The worst is that Restore
compares through symlinks, so a held link can replace a regular file. Five findings go to the fix step, one
of them medium.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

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

Direct tools, plus one independent read-only reviewer for the diff. The reviewer took 133 s (from its
completion notice). Diff review: code review.

CI on 8fb54c380df7: pending

Step 4b: two changed fenced blocks, Pre-flight Guard (line 81) and Restore Held Files (line 323). The
snippet engine ran neither: it refuses a block with a write redirection or `rm -rf`. Both ran by two other
routes: `step-4-leak-check.test.mjs` runs the shipped text in bash and zsh, and the security probe below
runs them in its sandbox.

Platform variance: the change passes no environment-derived path to a check that refuses some paths. The
hold directory is a fixed `/tmp` template, as before.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | CR-5: a name git puts in quotes is misjudged |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | CONCERNS | Partial | CR-1 to CR-4, in the hold and restore blocks |
| Phase 4: Docs and bundles | PASS | Verified | `bundle:check`: 130 skills, 0 problems |

**Overall Phase Completion**: 3/4 phases passed

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:500`; probe, 5 hostile cases |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:515`; probe case `records-only` |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:575`; probe checks that the command left nothing behind |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:272` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:240`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:638` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:530` |
| 8 | Each new behaviour is mutation-proved | PASS | the table under Mutation proofs below |
| 9 | CI is green on the PR head | DEFERRED-CI | pending at this head |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:14` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs

Each mutant ran on a scratch copy of `shared/resources`, and the unchanged control was green in both sets.
All 19 mutants turned a committed test red.

`pr-readiness.sh`, 12 mutants, the last one below the second table:

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| Record rule: every file in the directory counts | "a file under the work item's directory that is not a record needs review (T395)" | covered |
| Record rule: nothing is a record | "a conflict under the directory counts for a script and not for a record (T395)" | covered |
| The `.qa.{N}.` names | "every kind of record under the work item's directory is left out (T395)" | covered |
| The repository-root guard | "a lock that names the repository root makes no file a record (T395)" | covered |
| The rule on conflicted paths | "a conflict under the directory counts for a script and not for a record (T395)" | covered |
| The untracked check | "an untracked file stops the run before any configured command (T395)" | covered |
| The check looks at the test command only | "an untracked file stops the run before any configured command (T395)" | covered |
| The check looks at the prepare command only | "an untracked file stops the run before any configured command (T395)" | covered |
| The check runs with no command configured | "an untracked file does not block, unless the merge would overwrite it" | covered |
| `.claude/` left out of the check | "ignored files, .claude/ and this item's records do not stop the run (T395)" | covered |
| Records left out of the check | "ignored files, .claude/ and this item's records do not stop the run (T395)" | covered |

Hold and restore blocks, 7 mutants, each red in bash and zsh:

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| Guard: the already-held test | "a guard re-run that meets the same file again stops, and no version is lost" | covered |
| Guard: the same test for a broken link | "a broken symlink that came back under a held name replaces nothing either" | covered |
| Restore: the clash test | "a guard re-run that meets the same file again stops, and no version is lost" | covered |
| Restore: the same test for a broken link | "a broken symlink that came back under a held name replaces nothing either" | covered |
| Restore: equal copies are not a clash | "a Restore cut off before it removed the hold directory finishes on the next run" | covered |
| Restore: a failed copy keeps the held files | "a Restore whose copy fails keeps the held files and says so" | covered |
| Guard: names read NUL-separated | "a file the guard holds in one shell is restored by the Restore block in another" | covered |

The path lists on stdin: putting one list back in an environment variable turned "more untracked names
than one argument can hold are still reported (T395)" red, and nothing else. Outcome: covered.

---

## Breaking Changes Validation

### Breaking Change: an untracked file stops the PR when a command is configured

Documented: Yes. Migration Path Provided: Yes. Migration Tested: Yes, committing the file and an ignored
file are both tested. Consumer Code Updated: Yes, both pipelines cite the new row.

### Breaking Change: code in the work item's directory needs review under `openPr: late`

Documented: Yes. Migration Path Provided: Yes, nothing to change. Migration Tested: N/A.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: Restore Held Files compares through symlinks (T395-CR-1)**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.395.bug.1.restore-compares-through-symlinks.md](./task.395.bug.1.restore-compares-through-symlinks.md)
- **Observation**: A held link replaces a regular file of equal content, and an identical relative link stops the run
- **Impact**: A file in the user's tree is replaced, which the check exists to prevent
- **Recommendation**: Compare the type and the link target before the content
- **Priority**: P2

### LOW Severity Issues (4)

- **T395-CR-2**: a Restore that was cut off cannot finish when a held file is read-only.
- **T395-CR-3**: a held file `foo` and a directory `foo/` that comes back: the move fails, and the guard
  still records it as held and exits 0. Also on `develop`.
- **T395-CR-4**: with git's `status.showUntrackedFiles` set to `no`, the guard holds nothing, and the new
  check then names the same file again. Also on `develop`; the new check makes it a halt.
- **T395-CR-5**: a record whose name git puts in quotes (a double quote, a backslash, a control character)
  is not seen as a record.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 4

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. The record rule opens no file.

### Reliability — CONCERNS

Three ways out of the hold and restore blocks are wrong: a replaced file (CR-1), a Restore that cannot
finish (CR-2) and a failed move reported as done (CR-3).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 32
- **Escaped**: 0
- `boundary: true`. The record rule, the untracked check and both hold blocks accept or refuse. Three
  controls ran, each verdict `engages`: the script (10 cases), the guard (3) and Restore (3), each in bash
  and zsh. On the first try four runs had a wrong expected value and four could not be scored; the cases
  were corrected, and the shipped code was not changed.
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

One predicate holds the record rule, and the loop documents cite the table instead of repeating it.

---

## Code Review

Five findings, all with verified anchors. Each was reproduced by QA in bash and zsh at `8fb54c380`, with a
control, and then run against `develop`. All five are promoted to the gate (`code_review_blocking=true`,
confidence high).

**Correctness bugs (5):**

- [medium/high] `shared/resources/develop-pipeline-step-4-create-pr.md:332` — `cmp` follows symlinks → compare type and link target first. New on this branch. Control: two regular files that differ stop the block.
- [low/high] `shared/resources/develop-pipeline-step-4-create-pr.md:339` — `cp` fails on an identical read-only file, on every re-run → copy only what is missing. New on this branch: `develop` printed "Restored" after the same failure and deleted the held files.
- [low/high] `shared/resources/develop-pipeline-step-4-create-pr.md:120` — the trailing slash of `foo/` hides the held file `foo`, and the failed `mv` is not checked → strip it, and halt when the move fails. Same on `develop`.
- [low/high] `shared/resources/develop-pipeline-step-4-create-pr.md:128` — the listing obeys the user's git setting → pass `--untracked-files=normal`. Same on `develop`.
- [low/high] `shared/resources/pr-readiness.sh:281` — the predicate gets git's quoted form of a name → read the lists NUL-separated. New on this branch. Control: the same record without the quote gives `ready`.

CR-3 and CR-4 exist on `develop`. They stay in this gate because the task relies on this guard for the
new reason, so leaving them would leave its remedy incomplete.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `8fb54c380` ran on the LAN server: 10475 tests, 10472 passed, 0
failed, 3 skipped. It covers the readiness, Step 4 and `openPr: late` suites.

---

## Test Artifacts

### Files Reviewed

`pr-readiness.sh`, `develop-pipeline-step-4-create-pr.md`, `develop-pipeline-step-5-6-qa-loop.md`,
`develop-bug-step-5-6-verify-loop.md`, the three test files, `configuration.md`, `CHANGELOG.md`.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run bundle:check
npm run lint:shell
npm run lint:secrets
npm run validate -- skills/develop-bug/
```

The probe's commands, cases and verdicts are in `task.395.qa.1.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command for shell.

---

## Recommendations

### Immediate Actions

1. Fix T395-CR-1, and the four low findings in the same change.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: One medium finding, open.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: The findings above are fixed and reviewed.

---

**Next Steps**: fix the five findings, then re-review.
