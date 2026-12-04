# QA Report: Task 345 - develop-next's divergence HALT marks pre-rebase copies

**Task**: [task.345.develop-next-divergence-halt-listing.md](./task.345.develop-next-divergence-halt-listing.md)
**Gate File**: [task.345.gate.1.develop-next-divergence-halt-listing.yml](./task.345.gate.1.develop-next-divergence-halt-listing.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: CONCERNS

---

## Executive Summary

First review of PR #1019. The marked listing does what the two pinned tests describe, and every
planned mutation turns a named test red. The diff review found two medium defects in the new HALT
text, both reproduced: an already-upstreamed pre-rebase copy lists as `+`, and a failed listing meets
the force-push rule vacuously.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (3/3)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1019, OPEN)

### Testing Approach

- [x] Automated Testing (block suite run as written)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review (diff reviewer subagent)

### Review Methodology

Direct tools (small task, 3 phases, single module, low risk), with one read-only Explore subagent for
the diff review. Diff review: code review (the change set holds `.mjs` and `SKILL.md` code paths).
Reviewer dispatched 19:55Z, returned in 90 s (`duration_ms` 90271).

Mutation proofs ran in a scratch worktree (`git worktree add --detach`), not the working tree the
reviewer read.

Step 4b: ran `qa-execute-snippets.mjs --diff-base <merge-base>` on `skills/develop-next/SKILL.md`.
Changed blocks 2, executed 0: both are refused as `mutating` (`deny-list: git push`), and the file's
26 blocks are all refused (`no-executable-blocks`). The engine's `changed-blocks-not-executed`
(medium) is recorded here, not gated: the committed suite `shared/resources/tests/tick-in-pr-blocks.test.mjs`
extracts both changed blocks and runs them as written under `bash -u` against a scratch repo with a
bare origin. zsh is not exercised by that suite; the changed lines use no shell-specific construct.

CI on e692582dbbb0: pending

---

## New Findings This Cycle

First review: all findings are new. See Issues Found.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: listing + tests | CONCERNS | Verified | Works for pinned cases; T345-QA-1, T345-QA-2 |
| Phase 2: CR-401 comments | PASS | Verified | Both comments now name a crash after a successful `drop` |
| Phase 3: CHANGELOG | PASS | Verified | `[Unreleased]` entry cites `(task 345)` |

**Overall Phase Completion**: 3/3 implemented; 1 with issues.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --------- | ------ | -------- |
| F1 unpushed rebase: one `=` line per side, no base commit | PASS | CR-501 test; mutation 1 and 2 red it |
| F2 outside push marked `+`, review sentence | PASS | CR-601 test; mutations 1 and 3 red it |
| F3 HALT condition and exit code unchanged | PASS | `merge-base --is-ancestor` line unchanged in the diff; 28/28 |
| F4 CR-401 comments | PASS | `skills/develop-next/SKILL.md` on-branch and refusal-block comments read "a crash after a successful `drop`" |
| P1 no bound; two `git log` calls | PASS | Read at `skills/develop-next/SKILL.md:490-491` |
| Q1 mutations red their named tests | PASS | Mutation table below |
| Q2 `npm run validate -- skills/develop-next` | PASS | exit 0 (this cycle) |
| Q3 PR CI green | Unverified | CI pending on e692582dbbb0. Pre-push `CI=true npm run test:remote` (ci:fast on .249): TEST_EXIT=0, 710 s (implementation report, Step 3 iter 2) |
| M1 CHANGELOG entry | PASS | `changelog-cites.sh task.345` → `cites (task 345)` |

Criteria drift: `criteria-drift.js` → `clean` (base: reviewed-blob).

---

## Breaking Changes Validation

None. Output text only; no script parses it.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: An already-upstreamed pre-rebase copy lists as `+` (T345-QA-1)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.345.bug.1.origin-list-marks-upstreamed-copy-plus.md](./task.345.bug.1.origin-list-marks-upstreamed-copy-plus.md)
- **Observation**: Reproduced. Branch commits `mine`, `mine2`; `mine` cherry-picked into `main`; rebase (git skips `mine`), no push. Origin list with `^origin/main`: `= mine2`, `+ mine`. Without it: both `=` (control).
- **Impact**: The HALT tells the owner someone else pushed a commit nobody pushed. Fails safe, but the text is false.
- **Recommendation**: Drop the exclusion from the origin line only.

**Issue: A failed listing reads as "every origin line is `=`" (T345-QA-2)**
- **Severity**: MEDIUM
- **Category**: Reliability
- **Bug Report**: [task.345.bug.2.unchecked-listing-reads-as-all-copies.md](./task.345.bug.2.unchecked-listing-reads-as-all-copies.md)
- **Observation**: Reproduced the premise. `git log … ^origin/nope` exits 128 with an empty stdout; the block does not check it, and an empty origin list meets the force-push rule vacuously.
- **Impact**: The failure direction is a force-push.
- **Recommendation**: Check each listing's status; HALT distinctly on failure; word the advice for a non-empty list.

### LOW Severity Issues (1)

- **T345-QA-3**: the task's Out of Scope says `/develop-batch` "has no in-PR tick block today"; `skills/develop-batch/SKILL.md:628-640` is one (task 336), and its two divergence HALTs keep the unmarked listing. Those sites are unchanged on base (pre-existing), so the listing change is a follow-up in `recommendations.future`; only the stale scope line is this cycle's.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
Two `git log` calls on the HALT path, as before.

### Reliability — PASS
The HALT condition and exit code are unchanged. The message-accuracy defects are tracked as T345-QA-1 and T345-QA-2.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- **Boundary**: false. The diff adds no predicate: the HALT decision (`git merge-base --is-ancestor`) is unchanged, and the change is the listing and advice printed inside that branch. Candidates named: none added. `probe-boundary-signals.mjs` → `[]`.

### Maintainability — PASS
Comments describe the code; tests assert what the block did, not SKILL.md text.

---

## Code Review

Reviewer returned 3 bugs and 1 cleanup. `code_review_blocking=true` (run-level).

**Correctness bugs (3):**
- [medium/high] `skills/develop-next/SKILL.md:490` — `^origin/$BASE` removes base commits from the cherry-mark comparison; an already-upstreamed or base-merged pre-rebase copy lists as `+` → drop the exclusion on the origin line. Promoted: T345-QA-1 (reproduced).
- [medium/medium] `skills/develop-next/SKILL.md:492` — an empty origin list meets "every origin line is marked ="; listings unchecked → check status, word for a non-empty list. Promoted: T345-QA-2 (reproduced by QA, 5d).
- [low/high] `skills/develop-next/SKILL.md:490` — develop-batch divergence HALTs (`skills/develop-batch/SKILL.md` :553-555, :634-636) keep the unmarked listing; the task's scope statement is stale. Promoted as T345-QA-3 (stale scope line); the develop-batch listing is pre-existing and routed to `recommendations.future`.

**Cleanups (1):**
- `shared/resources/tests/tick-in-pr-blocks.test.mjs:387` — tests cover only all-`=` and all-`+`; add a mixed `=`/`+` origin list and an already-upstreamed commit → folded into T345-QA-1's suggested action.

**Mutation proofs** (scratch worktree, snapshot restore, `cmp` clean after each):

- mutation-proven: dropped `--cherry-mark` on both lines → CR-501 and CR-601 tests red (26/2) → covered
- mutation-proven: dropped `"^origin/$BASE"` on the local line → CR-501 test red (27/1) → covered
- mutation-proven: swapped `--left-only` / `--right-only` → CR-601 test red (27/1) → covered

---

## Regression Testing

`tick-in-pr-blocks.test.mjs`: 28 pass / 0 fail (the other in-PR tick block tests unchanged and green).
Full ci:fast ran green before the push (implementation report).

---

## Test Artifacts

### Files Reviewed
- `skills/develop-next/SKILL.md`
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`
- `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs   # 28/0
npm run validate -- skills/develop-next                                  # exit 0
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json   # []
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.345      # cites (task 345)
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1019   # pending
```

### Coverage Report
Not applicable (Markdown runnable prose; covered by execution tests).

---

## Recommendations

### Immediate Actions (Blocking)
1. T345-QA-1: drop `^origin/$BASE` from the origin listing; add the already-upstreamed and mixed-list fixtures.
2. T345-QA-2: check the listings' exit status; HALT distinctly; reword the advice.

### Short-term Actions (Non-Blocking)
1. T345-QA-3: correct the stale Out of Scope line.
2. Follow-up task: the marked listing for the develop-batch divergence HALTs.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Two medium findings, both reproduced, in the HALT text this task adds.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T345-QA-1 and T345-QA-2 fixed.

---

**QA Report**: co-located at `task.345.qa.1.develop-next-divergence-halt-listing.md`
**Gate File**: co-located at `task.345.gate.1.develop-next-divergence-halt-listing.yml`
**Next Steps**: `/qa-fix` cycle 1, then re-review.
