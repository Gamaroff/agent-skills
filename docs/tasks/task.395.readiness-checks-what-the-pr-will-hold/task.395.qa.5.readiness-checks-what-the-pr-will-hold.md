# QA Report: Task 395 - The readiness step checks what the PR will hold

**Task**: [Link to task document](./task.395.readiness-checks-what-the-pr-will-hold.md)
**Gate File**: [task.395.gate.5.readiness-checks-what-the-pr-will-hold.yml](./task.395.gate.5.readiness-checks-what-the-pr-will-hold.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2027-01-02
**Testing Completed**: 2027-01-02
**Gate Status**: CONCERNS

---

## Executive Summary

The nine findings of cycle 4 are fixed. The review of those fixes found three more problems, and QA reproduced
each: two medium and one low. A fourth, low, is the same on `develop`. This is the last gate in the budget, so the
three stay open for a person to decide.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Finding of cycle 4 | Status | Evidence |
| ------------------ | ------ | -------- |
| T395-CR4-2 (medium, bug 7) | ✅ FIXED | a linked skills directory stays; test `step-4-leak-check.test.mjs:939`. A chain of two links is new: T395-CR5-1 |
| T395-CR4-3 (medium, bug 8) | ✅ FIXED | HALT naming the held link, nothing moved; test `step-4-leak-check.test.mjs:449` |
| T395-CR4-4 (medium, bug 9) | ✅ FIXED | `--hold-state` prints `pending` and names the file; `advance-pipeline-lock.test.sh:909` and the cases before it |
| T395-CR4-5 (medium, bug 10) | ✅ FIXED | `pr_url` is on the lock when Restore stops; test `step-4-leak-check.test.mjs:615`. Its effect on a resume is new: T395-CR5-2 |
| T395-CR4-6 (low) | ✅ FIXED | HALT asking for Restore first; test `step-4-leak-check.test.mjs:528` |
| T395-CR4-7 (low) | ✅ FIXED | `ready` for a name that is not UTF-8; test `pr-readiness.test.mjs:754` |
| T395-CR4-8 (medium, bug 11) | ✅ FIXED | an ignored file is left out of check 5; test `step-8-completion-checklist.test.mjs:1810` |
| T395-CR4-9 (low) | ✅ FIXED | every spelling keeps the work item; test `step-4-leak-check.test.mjs:569`; probe |
| T395-CR4-10 (low) | ✅ FIXED | the document says when to log a late guard run, `develop-pipeline-step-4-create-pr.md:85` |

Re-review scope: files changed since gate 4 (head 0ad4edbf5f3a; 63 files) — default

---

## New Findings This Cycle

- **[medium]** `shared/resources/step4-hold.js:184` (T395-CR5-1) — a link between two links is held, and the skills with it → keep every link on the way.
- **[medium]** `shared/resources/develop-pipeline-step-4-create-pr.md:265` (T395-CR5-2) — a run stopped in Restore matches no row of the `openPr: late` resume table → add the row.
- **[low]** `shared/resources/step4-hold.js:104` (T395-CR5-3) — a file restored and deleted earlier is named as lost → check only the files of the current hold.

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

Direct tools, plus one independent read-only reviewer for the diff (197 s by its completion notice). Diff review:
code review.

CI on 7289f2b43c05: pending

Step 4b: four changed fenced blocks, three in Step 4 and one in Step 8. The snippet engine ran none of them: it
refuses commands that write. The committed tests run the guard, record, restore and checklist blocks as shipped,
in bash and zsh.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: The record rule | PASS | Verified | |
| Phase 2: The untracked reason | PASS | Verified | |
| Phase 3: The pipelines act on it | CONCERNS | Partial | the three findings above |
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
| 5 | Files of a second guard run are restored | PASS | test `step-4-leak-check.test.mjs:235`, bash and zsh |
| 6 | Each command runs once | PASS | test `pr-readiness.test.mjs:914` |
| 7 | A path is judged by its name alone | PASS | test `pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved | PASS | the table below, and those in QA reports 1 to 4 |
| 9 | CI is green on the PR head | DEFERRED-CI | pending at this head |
| 10 | Both breaking changes are in the changelog | PASS | `CHANGELOG.md:9`, `CHANGELOG.md:16` |
| 11 | `configuration.md` states both rules | PASS | `configuration.md:529`, `configuration.md:534` |

`criteria-drift`: clean against the reviewed document. `changelog-cites.sh`: cites (task 395).

### Mutation proofs of the cycle 4 fixes

37 mutants ran on scratch copies during the fix, and the control was green. Every one turns at least one committed
test red. One, "only the first parent is checked", survived the first pass; it got a test, and QA ran it again on
the committed head: red. 21 cover cycle 4's fixes:

| Reverted | Mutants | Outcome |
| -------- | ------- | ------- |
| What a link leads to stays, for each skill and for `.claude`; a link that leads nowhere stops nothing | 4 | covered |
| A parent in the hold directory that is not a directory stops the hold, at any depth | 3 | covered |
| A second work item has to restore first | 1 | covered |
| Scope paths are read as git writes them; one outside the tree is refused | 2 | covered |
| A lost hold directory is `pending` until each file is back, a link that leads nowhere included | 6 | covered |
| `pr_url` is written before Restore | 1 | covered |
| An ignored held file is left out of check 5, an untracked one is not | 2 | covered |
| The lock keeps the bytes of a name, written and read | 2 | covered |

The other 16 repeat earlier guards on the same path.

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
| T395-CR5-1 | [bug 12](./task.395.bug.12.link-between-two-links-is-held.md) |
| T395-CR5-2 | [bug 13](./task.395.bug.13.stopped-restore-matches-no-resume-row.md) |

### LOW Severity Issues (1)

T395-CR5-3, as listed under New Findings This Cycle.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS

Each configured command runs once. A hold is one rename for each path.

### Reliability — CONCERNS

Restore can be out of reach (CR5-1), and a stopped run can be resumed past the steps it owes (CR5-2).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 52
- **Escaped**: 0
- `boundary: true`. Three controls ran, each verdict `engages`: `pr-readiness.sh` (12 cases, bash and zsh),
  `step4-hold.js hold` (16) and `step4-hold.js restore` (12). Five `hold` cases are new, for cycle 4's fixes.
- `boundary_signals`: none in the criteria.

### Maintainability — PASS

The hold rules are in one script. `--hold-state` restates the lost-file rule, and CR5-3 has to be fixed in both.

---

## Code Review

Four findings, all with verified anchors. QA reproduced each in bash and zsh at `7289f2b43`, with a control, and ran
the same input on `develop`.

**Correctness bugs (4):**

- [medium/high] `shared/resources/step4-hold.js:184` (CR-1) — `.agents/skills` → `../a`, `a` → `b`: `a` is held, no skill is in reach, and Restore exits 1 with `Cannot find module`. Control: a direct link, nothing is held. `develop` holds the skills too, but its Restore brings them back.
- [medium/medium] `shared/resources/develop-pipeline-step-4-create-pr.md:265` (CR-2) — Restore stops with `pr_url` filled, so the row "PR open, `pr_url` not yet written" does not match. Control: in `develop`'s order the field is empty there. Origin: code review, state reproduced by QA. What a resume then does is read from the contract.
- [low/high] `shared/resources/step4-hold.js:104` (CR-3) — hold and restore `one.txt`, delete it, hold `two.txt`, cut Restore off after its last move: Restore stops and names `one.txt`, and `--hold-state` prints `pending`. Control: `one.txt` kept, exit 0. `develop` exits 0 in both.
- [low/high] `shared/resources/develop-pipeline-step-8-commit.md:280` (CR-4) — a restored link that leads nowhere is left out of check 5, which then only warns about it. Control: a link with a target fails the check. **Same on `develop`.**

**CR-4 is not in the gate.** `develop` gives the same output and the task does not name it. It goes to
`recommendations.future`.

**Cleanups (0):** none.

---

## Regression Testing

PASS. The fast gate on the content of `7289f2b43` ran on the LAN server: 10510 tests, 10507 passed, 0
failed, 3 skipped.

---

## Test Artifacts

### Files Reviewed

The 63 files changed since gate 4, as they differ from `develop`, the bundled copies excepted (35 files).

### Test Commands Executed

```bash
npm run test:remote -- --timeout-min 60
npm run validate -- skills/develop-bug/
npm run validate -- skills/develop-story/
npm run validate -- skills/develop-task/
```

The probe's commands, cases and verdicts are in `task.395.qa.5.security.run.json`.

### Coverage Report

Not measured: the repository has no coverage command.

---

## Recommendations

### Immediate Actions

1. Decide on the three open findings: grant more cycles, fix them by hand, or accept them.

### Future

1. T395-CR4-1 (high, the same on `develop`): file a general bug, the pre-flight guard holds the project's own
   configuration.
2. CR-4 above: check 5 of Step 8 skips a link that leads nowhere.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Two medium findings, open.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL

---

**Next Steps**: the gate budget is spent, so the pipeline stops here for a decision.
