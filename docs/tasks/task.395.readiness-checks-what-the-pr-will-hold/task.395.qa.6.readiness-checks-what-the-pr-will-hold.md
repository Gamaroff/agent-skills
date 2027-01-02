# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.6.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.6.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: CONCERNS

---

## Executive Summary

The three findings of cycle 5 are fixed. The review of those fixes found six more problems, and QA reproduced
each: two medium and four low. Five are in the new check that stops the guard, and one is in the new resume row.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Finding of cycle 5 | Status | Evidence |
| ------------------ | ------ | -------- |
| T395-CR5-1 (medium, bug 12) | ✅ FIXED | both shapes of the report stop the guard with the tree unchanged; test `step-4-leak-check.test.mjs:1070`; probe. The check has gaps of its own: T395-CR6-1 and CR6-3 to CR6-6 |
| T395-CR5-2 (medium, bug 13) | ✅ FIXED | a run stopped in Restore has a row, `develop-pipeline-resume-contract.md:536`. The row also matches another state: T395-CR6-2 |
| T395-CR5-3 (low) | ✅ FIXED | only the files of the current hold are asked for; test `step-4-leak-check.test.mjs:1135`, `advance-pipeline-lock.test.sh:927`; probe |

Re-review scope: files changed since gate 5 (head 7289f2b43c05; 60 files) — default

---

## New Findings This Cycle

- **[medium]** `shared/resources/step4-hold.js:282` (T395-CR6-1) — an untracked skill behind `.claude/skills` is held when its directory is partly committed → keep what `.claude/skills` leads to.
- **[medium]** `shared/resources/develop-pipeline-resume-contract.md:536` (T395-CR6-2) — the row matches a `develop-bug` run that owes a verify → leave that state out.
- **[low]** `shared/resources/step4-hold.js:285` (T395-CR6-3) — what a link inside a skill leads to is not searched → search it once.
- **[low]** `shared/resources/step4-hold.js:293` (T395-CR6-4) — a skill that links to the whole project makes any untracked link stop the run → do not search the project.
- **[low]** `shared/resources/step4-hold.js:262` (T395-CR6-5) — a link that leads nowhere stops the run → stop only for one that leads somewhere.
- **[low]** `shared/resources/step4-hold.js:188` (T395-CR6-6) — a circular entry in `.agents/skills` stops every run → read it as leading nowhere.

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

Direct tools, plus one independent read-only reviewer for the diff (137 s by its completion notice). It says it did
not read in full about 870 patch lines of older test changes and two probe records. Diff review: code review.

CI on a71b0c3b27ef: pending

Step 4b: no fenced block changed since gate 5, so the snippet engine had nothing to run.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | CONCERNS | Partial | the six findings above |
| Phase 4: Docs and bundles | PASS | Verified | the develop skills pass `validate` |

**Overall Phase Completion**: 3/4 phases passed.

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Non-record file gives `unreviewed-commits` | PASS | test `pr-readiness.test.mjs:501`; probe |
| 2 | Records give `ready` | PASS | test `pr-readiness.test.mjs:516`; probe |
| 3 | Untracked file gives `untracked-files`, no command runs | PASS | test `pr-readiness.test.mjs:576`; probe |
| 4 | The table says what to do, and to restore on every exit | PASS | `develop-pipeline-step-4-create-pr.md:218` |
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:239`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:914` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved | PASS | the table below, and those in QA reports 1 to 5 |
| 9 | CI is green on the PR head | DEFERRED-CI | pending at this head |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:16` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs of the cycle 5 fixes

20 mutants ran on scratch copies during the fix, and two controls were green. Every mutant turns at least one
committed test red. One, "a path through more than one link is given up", survived the first pass; it got a test,
and QA ran it again on the committed head: red.

| Reverted | Mutants | Outcome |
| -------- | ------- | ------- |
| The stop itself, and following a path link by link | 7 | covered |
| Which paths are followed: the state, both skills directories, each skill, and links inside one | 7 | covered |
| Which files a lost hold directory is asked for, in the script and in `--hold-state` | 6 | covered |

The resume row is an instruction, so it has no test.

---

## Breaking Changes Validation

### Breaking Change: an untracked file stops the PR when a command is configured

Documented: Yes. Migration Path Provided: Yes. Migration Tested: Yes, all three ways out.

### Breaking Change: code in the work item's directory needs review under `openPr: late`

Documented: Yes. Migration Path Provided: Yes, nothing to change. Migration Tested: N/A.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (2)

| Finding | Bug report |
| ------- | ---------- |
| T395-CR6-1 | [bug 14](./task.395.bug.14.partly-committed-skills-directory-is-held.md) |
| T395-CR6-2 | [bug 15](./task.395.bug.15.resume-row-matches-a-re-entered-verify-loop.md) |

### LOW Severity Issues (4)

T395-CR6-3 to T395-CR6-6, as listed under New Findings This Cycle.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 4

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. A hold is one rename for each path.

### Reliability — CONCERNS

A skill can be out of reach while the PR is opened (CR6-1). A resumed `develop-bug` run can skip a verify (CR6-2).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 60
- **Escaped**: 0
- `boundary: true`. Three controls ran, each verdict `engages`: `pr-readiness.sh` (12 cases, bash and zsh),
  `step4-hold.js hold` (24) and `step4-hold.js restore` (12). Eight `hold` cases are new, for cycle 5's fixes.
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

The hold rules are in one script. `--hold-state` restates the lost-file rule, and both copies are tested.

---

## Code Review

Six findings, all with verified anchors. QA reproduced each at `a71b0c3b2` with a control, the five in the script in
bash and zsh, and ran the same input on `develop`.

**Correctness bugs (6):**

- [medium/high] `shared/resources/step4-hold.js:282` (CR-1) — `.claude/skills` → `../mine`, `mine/one` committed: exit 0, `mine/create-pr/` is held, and `/create-pr` is out of reach. Control: the same layout through `.agents/skills`, nothing is held. `develop` holds it in both.
- [medium/medium] `shared/resources/develop-pipeline-resume-contract.md:536` (CR-2) — after `reenter-verify-after-finalise.sh`, the lock reads step 5 with `pr_url` filled, the last Verdict is PASS, and one entry of one recorded: the row matches. Control: before it, the lock reads step 7. Origin: code review, state reproduced by QA. What a resume then does is read from the contract. `develop`'s row does not match.
- [low/high] `shared/resources/step4-hold.js:285` (CR-3) — a skill links to committed `common/`, which holds untracked `new.md`: exit 0, `common/new.md` is held. Control: `common/` untracked as a whole, exit 1. `develop` holds both.
- [low/high] `shared/resources/step4-hold.js:293` (CR-4) — `.agents/skills/me` → `../..`, and an untracked link `latest`: exit 1, "latest leads through latest". Control: no such link, exit 0. `develop` exits 0.
- [low/high] `shared/resources/step4-hold.js:262` (CR-5) — a link to `vendor/gone`, which does not exist, with `vendor/` untracked: exit 1. Control: a link to `other/gone`, exit 0. `develop` exits 0.
- [low/high] `shared/resources/step4-hold.js:188` (CR-6) — `.agents/skills/loop` → `loop`: exit 1, "cannot be read (ELOOP)". Control: the same link inside a skill, exit 0. `develop` exits 0.

**CR-1 and CR-3 are in the gate** although `develop` holds the same paths: the text and the script comment that this
change adds say the guard stops there.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `a71b0c3b2` ran on the LAN server: 10520 tests, 10517 passed, 0
failed, 3 skipped. Only records were edited after it.

---

## Test Artifacts

### Files Reviewed

The 60 files changed since gate 5, as they differ from `develop`, the bundled copies excepted (27 files).

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run validate -- skills/develop-bug/
npm run validate -- skills/develop-story/
npm run validate -- skills/develop-task/
```

The probe's commands, cases and verdicts are in `task.395.qa.6.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command.

---

## Recommendations

### Immediate Actions

1. Fix the six open findings. One fix pass and one gate are left.

### Future

1. T395-CR4-1 (high, the same on `develop`): file a general bug, the pre-flight guard holds the project's own
   configuration. The owner agreed to it.
2. T395-CR5-4 (low, the same on `develop`): check 5 of Step 8 skips a link that leads nowhere.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Two medium findings, open.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL

---

**Next Steps**: `/qa-fix`, then gate 7, the last in the budget.
