# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.4.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.4.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: CONCERNS

---

## Executive Summary

The four findings of cycle 3 are fixed. Because gate 3 failed on what the guard may move, this cycle read the
whole branch again. It found ten problems, and QA reproduced each. Nine are this task's: five medium, four low.
The tenth is high, behaves the same on `develop`, and goes to a follow-up.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Finding of cycle 3 | Status | Evidence |
| ------------------ | ------ | -------- |
| T395-CR3-1 (high, bug 5) | ✅ FIXED | `.agents/` and a new script stay, and Restore runs; test `step-4-leak-check.test.mjs:753` |
| T395-CR3-2 (medium, bug 6) | ✅ FIXED | the files beside the work item are held; test `step-4-leak-check.test.mjs:801` |
| T395-CR3-3 (low) | ✅ FIXED | HALT naming the directory and the missing files; test `step-4-leak-check.test.mjs:847` |
| T395-CR3-4 (low) | ✅ FIXED | the name is recorded before the move; test `step-4-leak-check.test.mjs:893` |

Re-review scope: unscoped (prior gate failed on a boundary finding, clause 2)

---

## New Findings This Cycle

- **[medium]** `shared/resources/step4-hold.js:156` (T395-CR4-2) — skills behind a linked `.agents/skills` are held → keep what the link resolves to.
- **[medium]** `shared/resources/step4-hold.js:216` (T395-CR4-3) — a second hold follows a held link out of the hold directory → check the parents first.
- **[medium]** `shared/resources/advance-pipeline-lock.sh:237` (T395-CR4-4) — a lost hold directory reads as `clear` → answer `pending`.
- **[medium]** `shared/resources/develop-pipeline-step-4-create-pr.md:270` (T395-CR4-5) — Restore can stop before the PR is recorded → record it first.
- **[medium]** `docs/reference/configuration.md:535` (T395-CR4-8) — ignoring a held file, as advised, fails Step 8 → leave ignored paths out of that check.
- **[low]** `shared/resources/step4-hold.js:193` (T395-CR4-6) — a second work item's hold drops the first one's list → ask for Restore first.
- **[low]** `shared/resources/pr-readiness.sh:244` (T395-CR4-7) — a name that is not UTF-8 is recorded under another name → keep its bytes.
- **[low]** `shared/resources/step4-hold.js:152` (T395-CR4-9) — an untracked work item written `./docs/t` is held itself → normalise the path.
- **[low]** `shared/resources/develop-pipeline-step-4-create-pr.md:85` (T395-CR4-10) — logging a late guard run makes the tree dirty → log it after readiness answers.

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

Direct tools, plus one independent read-only reviewer for the diff. Diff review: code review.

The reviewer ran twice, 188 s and 333 s by its completion notices. The first pass was by reading only, because
the temporary volume was full and its commands failed. The second ran parts of the scripts in memory. It ran no
hold or restore on disk; QA did that for every finding.

CI on 0ad4edbf5f3a: green

Step 4b: two changed fenced blocks, each one call to `step4-hold.js`. The snippet engine ran neither: it refuses
a command it does not know. `step-4-leak-check.test.mjs` runs both as shipped in bash and zsh, and the security
probe below runs the script.

Platform variance: the hold directory must be on the work tree's filesystem. Cycle 2's tests cover a linked
worktree on another filesystem.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | CONCERNS | Partial | the nine findings above |
| Phase 4: Docs and bundles | PASS | Verified | the three develop skills pass `validate` |

**Overall Phase Completion**: 3/4 phases passed.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:501`; probe |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:516`; probe |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:576`; probe |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:218` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:235`, bash and zsh. CR4-3 is a case beyond it |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:873` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved | PASS | the table below, and those in QA reports 1 to 3 |
| 9 | CI is green on the PR head | DEFERRED-CI | green at this head; the fixes will move it |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:16` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs of the cycle 3 fixes

24 mutants of `step4-hold.js` ran on scratch copies of the committed head. The control was green (39 tests), and
every mutant turned at least one committed test red. 16 cover cycle 3's fixes, in seven groups:

| Reverted | Tests that went red | Outcome |
| -------- | ------------------- | ------- |
| The installed skills stay; the script's own directory stays; `.claude` stays (3 mutants) | 4, 1, 3 | covered |
| A directory with a path to keep is opened, and its parents stay (3) | 3, 5, 1 | covered |
| What stands beside it is held whole, without what stays, and in that directory only (3) | 1, 4, 2 | covered |
| A name that only starts like one to keep is held (1) | 2 | covered |
| A lost hold directory stops the run; with every file back it does not; with no list it does (3) | 1, 1, 1 | covered |
| The list survives a second guard run (1) | 5 | covered |
| A name is recorded before its move, and taken back when the move fails (2) | 1, 1 | covered |

The other 8 repeat cycle 2's guards on the same path: each turned 1 to 9 tests red.

---

## Breaking Changes Validation

### Breaking Change: an untracked file stops the PR when a command is configured

Documented: Yes. Migration Path Provided: Yes. Migration Tested: Yes. CR4-8 breaks one of the three ways out it
names.

### Breaking Change: code in the work item's directory needs review under `openPr: late`

Documented: Yes. Migration Path Provided: Yes, nothing to change. Migration Tested: N/A.

**Overall Breaking Changes Assessment:** CONCERNS

---

## Issues Found

### HIGH Severity Issues (0)

None in the gate. T395-CR4-1 is under Code Review.

### MEDIUM Severity Issues (5)

| Finding | Bug report |
| ------- | ---------- |
| T395-CR4-2 | [bug 7](./task.395.bug.7.linked-skills-directory-is-held.md) |
| T395-CR4-3 | [bug 8](./task.395.bug.8.hold-writes-through-a-held-link.md) |
| T395-CR4-4 | [bug 9](./task.395.bug.9.lost-hold-directory-reads-as-clear.md) |
| T395-CR4-5 | [bug 10](./task.395.bug.10.restore-stops-before-the-pr-is-recorded.md) |
| T395-CR4-8 | [bug 11](./task.395.bug.11.ignoring-a-held-file-fails-step-8.md) |

### LOW Severity Issues (4)

T395-CR4-6, T395-CR4-7, T395-CR4-9 and T395-CR4-10, as listed under New Findings This Cycle.

**Total Issues**: HIGH: 0, MEDIUM: 5, LOW: 4

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. A hold is one rename for each path.

### Reliability — CONCERNS

A held file can leave the hold directory (CR4-3), a lost one passes Step 8 (CR4-4), and a run can stop with an
open PR that no record names (CR4-5).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 47
- **Escaped**: 0
- `boundary: true`. Three controls ran, each verdict `engages`: `pr-readiness.sh` (12 cases, bash and zsh),
  `step4-hold.js hold` (11) and `step4-hold.js restore` (12).
- `boundary_signals`: none in the criteria.
- T395-CR4-1 concerns access to the tracker. It is the same on `develop`.

### Maintainability — PASS

The hold rules are in one script. CR4-4 is the one place that restates one of them.

---

## Code Review

Ten findings, all with verified anchors and confidence high. QA reproduced each at `0ad4edbf5` with a control and
ran the same input on `develop`. CR-1 to CR-9 ran in bash and zsh; CR-10 is one script run.

**Correctness bugs (10):**

- [high/high] `shared/resources/step4-hold.js:151` (CR-1) — an untracked `skills-config.yaml` with `access.tracker: manual` is held; until Restore, the platform resolver answers `full`. Control: committed, it stays `manual`. **Same on `develop`.**
- [medium/high] `shared/resources/step4-hold.js:156` (CR-2) — `.agents/skills` linked to an untracked `tools/`: `tools/create-pr/` is held. Control: a real directory, nothing is held. `develop` holds all of it.
- [medium/high] `shared/resources/step4-hold.js:216` (CR-3) — `foo/x.txt` lands in the directory the held link names, and Restore does not name it. Control: a held real directory, both files come back. `develop` does the same and then says it restored them.
- [medium/high] `shared/resources/advance-pipeline-lock.sh:237` (CR-4) — `--hold-state` prints `clear`, Restore stops. Control: directory in place, `pending`. Same on `develop`, where Restore was silent too.
- [medium/high] `shared/resources/develop-pipeline-step-4-create-pr.md:270` (CR-5) — a rewritten held file stops Restore, which the document runs before it writes `pr_url`. Control: same content, exit 0. `develop` replaced the newer file with the older.
- [low/high] `shared/resources/step4-hold.js:193` (CR-6) — after a second item's guard the list names only its own file; with the hold directory gone, Restore exits 0 and the first file is missing. Same on `develop`.
- [low/high] `shared/resources/pr-readiness.sh:244` (CR-7) — a carried fix to a file named in Latin-1 answers `unreviewed-commits`. Control: a UTF-8 name answers `ready`. Same on `develop`.
- [medium/high] `docs/reference/configuration.md:535` (CR-8) — a held, then ignored `out.log`: check 5 exits 2. Control: committed, it exits 0. Same on `develop`; the advice is new.
- [low/high] `shared/resources/step4-hold.js:152` (CR-9) — `./docs/t`, `docs//t` and the full path are held; `docs/t` and `docs/t/` stay. `develop` held all five.
- [low/high] `shared/resources/develop-pipeline-step-4-create-pr.md:85` (CR-10) — one line added to a committed report turns `ready` into `dirty-tree`. Control: no edit, `ready`. New on this branch.

**CR-1 is not in the gate.** `develop` gives the same output, no test or fixture in the repository has the shape,
and the task does not name it. It keeps its severity and goes to `recommendations.future` with a named follow-up.

**Kept although `develop` has them.** CR-2 to CR-4 and CR-6 to CR-9 are in the steps this task rewrites, and its
text makes the claim they break: installed skills are never held, no held file is lost, names are read exactly.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `0ad4edbf5` ran on the LAN server: 10503 tests, 10500 passed, 0
failed, 3 skipped.

---

## Test Artifacts

### Files Reviewed

The whole branch diff, 76 files, the bundled copies excepted.

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run validate -- skills/develop-bug/
npm run validate -- skills/develop-story/
npm run validate -- skills/develop-task/
```

The probe's commands, cases and verdicts are in `task.395.qa.4.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command.

---

## Recommendations

### Immediate Actions

1. Fix the five medium findings, and the four low ones in the same change.

### Future

1. File T395-CR4-1 as a general bug: the pre-flight guard holds the project's own configuration.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Five medium findings, open. No high one is this task's.
**Quality Score**: 50/100

**Deployment Recommendation**: CONDITIONAL

---

**Next Steps**: fix the nine findings, then re-review. The next gate is the last one in the budget.
