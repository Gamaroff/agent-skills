# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.3.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.3.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: FAIL

---

## Executive Summary

The seven findings of cycle 2 are fixed. An independent review of those fixes found four more, all in the new
`step4-hold.js`, and QA reproduced all four. One is high: the guard can hold the installed skills, itself
included, and Restore then cannot run. No file is lost.

**Overall Assessment**: FAIL
**Deployment Recommendation**: BLOCKED

---

## Re-Review Context

| Finding of cycle 2 | Status | Evidence |
| ------------------ | ------ | -------- |
| T395-CR2-1 (medium, bug 2) | ✅ FIXED | reproduction now gives `dirty-tree` with git's reason; test `pr-readiness.test.mjs:753` |
| T395-CR2-2 (medium, bug 3) | ✅ FIXED | reproduction now gives `ready`; test `pr-readiness.test.mjs:851` |
| T395-CR2-3 (medium, bug 4) | ✅ FIXED | the read-only directory is held and restored, in bash and zsh; test `step-4-leak-check.test.mjs:509` |
| T395-CR2-4 (low) | ✅ FIXED | HALT with git's reason; test `step-4-leak-check.test.mjs:605`; probe case `listing-fails` |
| T395-CR2-5 (low) | ✅ FIXED | both names are in `overlap`; test `pr-readiness.test.mjs:802` |
| T395-CR2-6 (low) | ✅ FIXED | HALT naming the file; test `step-4-leak-check.test.mjs:624` |
| T395-CR2-7 (low) | ✅ FIXED | HALT, nothing moved; test `step-4-leak-check.test.mjs:655`; probe case `name-with-a-newline` |

Re-review scope: files changed since gate 2 (head 8cd11e262e8c; 46 files) — default

---

## New Findings This Cycle

- **[high]** `shared/resources/step4-hold.js:149` (T395-CR3-1) — an untracked `.agents/` is held, and Restore's own script with it → never hold the installed skills.
- **[medium]** `shared/resources/step4-hold.js:142` (T395-CR3-2) — where nothing under `docs/` is tracked, files beside the work item stay in the tree and nothing says so → look inside such a directory.
- **[low]** `shared/resources/step4-hold.js:89` (T395-CR3-3) — Restore says nothing and succeeds when the hold directory has gone → HALT naming what was held.
- **[low]** `shared/resources/step4-hold.js:180` (T395-CR3-4) — a held file whose record could not be written is never recorded → record the name before the move.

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

Direct tools, plus one independent read-only reviewer for the diff. The reviewer took 10464 s by its
completion notice. That is past its time budget; it was not stopped, and its answer was complete. Diff review:
code review.

CI on 26f9cf93a3f3: green

Step 4b: two changed fenced blocks, each now one call to `step4-hold.js`. The snippet engine ran neither: it
refuses a command it does not know. `step-4-leak-check.test.mjs` runs both as shipped in bash and zsh, and the
security probe below runs the script.

Platform variance: the hold directory must be on the work tree's filesystem. Cycle 2's tests cover a linked
worktree on another filesystem.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | CONCERNS | Partial | CR3-1 to CR3-4, all in `step4-hold.js` |
| Phase 4: Docs and bundles | PASS | Verified | the three develop skills pass `validate` |

**Overall Phase Completion**: 3/4 phases passed.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:501`; probe, 6 hostile cases |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:516`; probe cases `records-only`, `records-with-names-git-quotes` |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:576`; the probe checks that the command left nothing behind |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:218` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:235`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:873` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved | PASS | the tables below, and those in QA reports 1 and 2 |
| 9 | CI is green on the PR head | DEFERRED-CI | green at this head; the fixes will move it |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:14` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs of the cycle 2 fixes

Each mutant ran on a scratch copy of `shared/resources`. Both controls were green. All 36 turned a committed
test red. A test title here stands for its bash and zsh runs.

`step4-hold.js`, 25 mutants:

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| A git failure stops the run | "a listing that fails stops the guard (T395-CR2-4)" | covered |
| The hold directory is on the tree's filesystem | "a directory that cannot be moved stays whole, and Restore finishes (T395-CR2-3)" | covered |
| The record must name a hold directory | "a hold record that names no hold directory is refused, and nothing is deleted" | covered |
| A second guard run reuses the record | "a guard run twice (a Step 4 retry), then Restore, brings every held file back" | covered |
| The listing ignores git's settings | "the guard holds untracked files whatever status.showUntrackedFiles says (T395-CR-4)" | covered |
| The already-held test | "a guard re-run that meets the same file again stops, and no version is lost" | covered |
| A newline in a name is refused; names are bytes (2 mutants) | "a name is held as its bytes; one with a newline moves nothing (T395-CR2-7)" | covered |
| The trailing slash is stripped | "the guard stops when it cannot hold a path, and records only what it held (T395-CR-3)" | covered |
| A linked `.claude` stays; a scope path is no name prefix; a scope path's parent stays (3) | "the guard leaves a linked .claude, a scope path's own directory, and no more" | covered |
| Each held path is recorded | "the guard stops when it cannot hold a path, and records only what it held (T395-CR-3)" | covered |
| A stale scope record is refused | "a scope record for another work item is refused by the guard and the leak check" | covered |
| The executable bit counts; other mode bits do not (2) | "the executable bit is part of a version, other mode bits are not (T395-CR2-6)" | covered |
| Two links are compared by target | "Restore takes two links to different targets for two" | covered |
| A link is not a file | "Restore takes a link and a file of equal content for two" | covered |
| The content comparison | "a guard re-run that meets the same file again stops, and no version is lost" | covered |
| A directory on both sides is merged; a read-only one can be emptied (2) | "a read-only directory inside a held one comes back with its mode, over a partial copy too" | covered |
| A clash stops Restore | "a Restore that meets a file where a held directory goes keeps the held files and says so" | covered |
| A failed move back is reported | "Restore names what it cannot put back, and the next run finishes" | covered |
| The hold directory is removed | "Restore takes two links to one target for one version" | covered |
| The hold record is removed | "a guard run after a Restore holds again, and its Restore brings every file back" | covered |

`pr-readiness.sh`, 11 mutants:

| Reverted | Test that went red | Outcome |
| -------- | ------------------ | ------- |
| Each checked git listing, one at a time (7 mutants) | "a git listing that fails is never read as an empty one (T395-CR-5)" | covered |
| Filters run in the C locale | "a name that is not UTF-8 is listed in a UTF-8 locale (T395-CR2-5)" | covered |
| The commands keep the caller's locale | "the configured commands keep the caller's locale" | covered |
| A linked `.claude` is left out; a name that only starts with it is not (2) | "a linked .claude does not stop the run (T395-CR2-2)" | covered |

---

## Breaking Changes Validation

### Breaking Change: an untracked file stops the PR when a command is configured

Documented: Yes. Migration Path Provided: Yes. Migration Tested: Yes. CR3-2 leaves a new project with no
tracked `docs/` file without the hold the path relies on.

### Breaking Change: code in the work item's directory needs review under `openPr: late`

Documented: Yes. Migration Path Provided: Yes, nothing to change. Migration Tested: N/A.

**Overall Breaking Changes Assessment:** CONCERNS

---

## Issues Found

### HIGH Severity Issues (1)

**Issue: The guard holds the installed skills (T395-CR3-1)**

- **Severity**: HIGH
- **Category**: Functional
- **Bug Report**: [task.395.bug.5.guard-holds-the-installed-skills.md](./task.395.bug.5.guard-holds-the-installed-skills.md)
- **Priority**: P1

### MEDIUM Severity Issues (1)

**Issue: Stray files beside an untracked work item stay in the tree (T395-CR3-2)**

- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.395.bug.6.strays-beside-an-untracked-work-item-stay.md](./task.395.bug.6.strays-beside-an-untracked-work-item-stay.md)
- **Priority**: P2

### LOW Severity Issues (2)

T395-CR3-3 and T395-CR3-4, as listed under New Findings This Cycle.

**Total Issues**: HIGH: 1, MEDIUM: 1, LOW: 2

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. A hold is one rename for each path.

### Reliability — CONCERNS

Restore cannot run after the guard held it (CR3-1), and it reports success when the held files have gone
(CR3-3).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 42
- **Escaped**: 0
- `boundary: true`. Three controls ran, each verdict `engages`: `pr-readiness.sh` (12 cases, bash and zsh),
  `step4-hold.js hold` (9) and `step4-hold.js restore` (9). Two cases check a hold record that names a
  directory of the project: it is refused. A committed test holds that nothing is deleted.
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

The two shell blocks are one script with its rules in the header.

---

## Code Review

Four findings, all with verified anchors. QA reproduced each at `26f9cf93a` with a control, in bash and zsh, and
ran the same input on `develop`. All four are promoted to the gate. CR-1 to CR-3 had confidence high. CR-4 had
confidence medium and enters as `origin: code-review, reproduced by QA`.

**Correctness bugs (4):**

- [high/high] `shared/resources/step4-hold.js:149` — with `.agents/` untracked, or only the new script untracked, the guard exits 0 and Restore fails with "Cannot find module"; `stray.txt` stays held. Control: `.agents/` ignored, both work. New on this branch: on `develop` Restore is shell in the step document, and it works.
- [medium/high] `shared/resources/step4-hold.js:142` — with no tracked file under `docs/`, `docs/stray.md` and `docs/t2/other.js` stay, exit 0, no output. Control: with `docs/README.md` tracked, both are held. `develop` holds the work item too.
- [low/high] `shared/resources/step4-hold.js:89` — the hold directory is moved away after the guard: Restore exits 0, prints nothing and deletes the record. Control: with the directory in place the file is restored. Same on `develop`.
- [low/medium] `shared/resources/step4-hold.js:180` — with the held list read-only the guard moves the file and then stops; the next runs succeed, and the file is in no record. Control: with a writable list it is recorded. Same on `develop`.

**Kept although `develop` has them.** CR3-3 and CR3-4 are in the hold and restore step this task rewrites, and
its changelog entry says Step 4 no longer loses a held file.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `26f9cf93a` ran on the LAN server: 10496 tests, 10493 passed, 0
failed, 3 skipped.

---

## Test Artifacts

### Files Reviewed

`step4-hold.js`, `pr-readiness.sh`, `develop-pipeline-step-4-create-pr.md`, `advance-pipeline-lock.sh`, the Step 8
checklist that reads the records, the changed tests, `CHANGELOG.md`.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run validate -- skills/develop-bug/
npm run validate -- skills/develop-story/
npm run validate -- skills/develop-task/
```

The probe's commands, cases and verdicts are in `task.395.qa.3.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T395-CR3-1 and T395-CR3-2, and the two low findings in the same change.

---

## Final Assessment

**Gate Status**: FAIL
**Rationale**: One high finding, open.
**Quality Score**: 70/100

**Deployment Recommendation**: BLOCKED

---

**Next Steps**: fix the four findings, then re-review.
