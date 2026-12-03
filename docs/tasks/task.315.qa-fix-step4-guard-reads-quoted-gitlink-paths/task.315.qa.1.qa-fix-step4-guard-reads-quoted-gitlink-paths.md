# QA Report: Task 315 - qa-fix Step 4 guard reads quoted gitlink paths

**Task**: [task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md](./task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md)
**Gate File**: [task.315.gate.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.yml](./task.315.gate.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: PASS

---

## Executive Summary

First review of PR #1014 at `77b05d794`. All three phases are done, and every success criterion is held by a committed scenario or mutant that runs under bash and zsh. The probe engine still engages on the changed guard. The diff review raised one low-confidence bug and three cleanups, all advisory.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1014)

### Review Methodology

Direct tools (small task: 3 phases, single module) plus one read-only Explore subagent for the diff code review. Dispatched 15:51:35Z; the completion notice gave `duration_ms` 63207.

- Diff review: code review (the change set includes `skills/qa-fix/SKILL.md` and a test file).
- Traceability mapper: skipped (Success Criteria is a checklist, not a table).
- `record_criteria`: `listed` empty — nothing extra to write.
- CI on 77b05d794cbd: pending
- Step 4b: ran `qa-execute-snippets.mjs` on `skills/qa-fix/SKILL.md`. Result: 1 changed block, 0 executed (it is classified `mutating`); file-wide 14 blocks, 3 `placeholder`, 11 `mutating`, 0 runnable. The engine reports `zero-blocks-executed` and `changed-blocks-not-executed`. Recorded rather than gated: the changed block is deny-listed by design, and `tests/qa-fix-step4-guard.test.js` runs that exact block from disk, under bash and zsh, against 4 new scenarios (52 tests, 52 pass).
- Criteria drift: on its first run, `criteria-drift.js --base-from-review develop` reported the review-added backslash criterion as `added` without an approver (base `review-commit`). Cause: the review report's `reviewed_blob` stamp (`ba7d722…`) was never written to the object store, and the commit that added the report (`5e7be2dd9`) carries the report alone, without the reviewed document. The reviewed text was rebuilt by undoing Step 3's edits (checkbox ticks, status, one Change Log row). It hashes to exactly `ba7d7228992696fcacfc5ff3eb3ad5bdb5fa8b1d`, and was stored with `git hash-object -w`. Re-run: `reason: clean`, `base: reviewed-blob`. The blob exists only in this clone.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: Reproduce and decide | PASS | Verified | `-z` chosen over `core.quotePath=false` (recorded in plan and review) |
| Phase 2: Read the listing NUL-delimited | PASS | Verified | `skills/qa-fix/SKILL.md:943-947`; the gate line became `>/dev/null` (deviation logged in the implementation report) |
| Phase 3: Hold it with tests | PASS | Verified | 4 scenarios, 1 new mutant, listing mutant re-anchored |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Evidence |
| --------- | ------ | ------ | ------ | -------- |
| Clean gitlink at a non-ASCII path admitted, bash + zsh | admitted | admitted | PASS | scenario `clean-gitlink-non-ascii-under-dir` |
| Clean gitlink with a double quote admitted | admitted | admitted | PASS | scenario `clean-gitlink-quote-in-name-under-dir` |
| Clean gitlink with a backslash admitted | admitted | admitted | PASS | scenario `clean-gitlink-backslash-in-name-under-dir` |
| Non-ASCII gitlink holding an untracked file refused | refused | refused | PASS | scenario `gitlink-non-ascii-under-dir` (see CR-2: also refused before the change) |
| Performance | n/a | n/a | N/A | the criterion states none applies |
| NUL read has a mutant that turns a scenario red | red | red | PASS | DIRECT_MUTANT "the NUL-delimited gitlink read" → `clean-gitlink-non-ascii-under-dir` |
| `validate` and `ci:fast` pass | pass | pass | PASS | `npm run validate -- skills/qa-fix/` ✓; `ci:fast` on the LAN server exit 0, 9172 tests (implementation report) |
| CHANGELOG `[Unreleased]` cites (task 315) | present | present | PASS | `changelog-cites.sh` → `cites (task 315)` |

---

## Breaking Changes Validation

None declared, and none found. The block's interface (changed paths in, refused paths out) is unchanged.

**Overall Breaking Changes Assessment:** PASS

---

## New Findings This Cycle

First review: see Code Review.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (4, advisory — see Code Review)

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 4 (none in `top_issues[]`)

---

## NFR Assessment

### Performance — PASS
Runs once per fix cycle. The index is now listed twice per changed directory (CR-3).

### Reliability — PASS
The could-not-look gate is kept as the first listing. A failure of the second, `-z` listing alone would read as admitted (CR-1, low confidence, not reproduced).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 36 (`escaped: 0`)
- `security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' --slot '{changed-paths}'` with `task.286.dod.3.security.cases.json`: verdict `engages` (`hostile-rejected-legitimate-accepted`). Record: `task.315.qa.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.security.run.json`.
- `boundary: true`; `boundary_signals: ["refused", "is refused"]`.

### Maintainability — PASS
The prose above the block says why the read goes through a pipe and why the first listing stays.

---

## Code Review

Reviewer: shared `code-review-prompt.md`, whole branch diff (first review). All four anchors `ok` (`finding-anchors.js`, rev `77b05d794`). `code_review_blocking` resolved true (run-level). No finding is `category: bug` + `confidence: high`, and none was reproduced by QA, so none enters the gate.

**Correctness bugs (1):**
- [low/low] `skills/qa-fix/SKILL.md:944` — the `-z` listing discards stderr and its exit status is lost in the pipe. A failure of this second git call, after the first listing succeeded, reads as "no bad gitlink" → carry the failure through the pipe in one call and drop the status-only listing.

**Cleanups (3):**
- `tests/qa-fix-step4-guard.test.js:688` — CR-2: the refused non-ASCII scenario also passes on the pre-change read (the quoted path fails `cd` and is refused as "not checked out"), so it does not show that the look inside runs on it → reword the comment as a no-regression check, or add a mutant that disables the untracked check.
- `skills/qa-fix/SKILL.md:943` — CR-3: the index is listed twice per changed directory → fold the gate into the `-z` pipe.
- `skills/qa-fix/SKILL.md:947` — CR-4: `$(printf '\t')` forks once per gitlink record → bind `TAB` once.

All four are routed to the gate's `recommendations.future`.

mutation-proven: newline-delimited gitlink read (non `-z`, `read -r rec`) → `tests/qa-fix-step4-guard.test.js` mutant "the NUL-delimited gitlink read" (scenario `clean-gitlink-non-ascii-under-dir`) → covered
mutation-proven: gitlink mode filter `case "$rec" in 160000\ *)` → listing mutant (`NO-SUCH-MODE`) → covered

Both are committed mutants in the suite, and the suite passed 52/52, so each went red as asserted. No mutation was applied to the working tree in this step.

---

## Regression Testing

| Area | Result |
| ---- | ------ |
| Existing Step 4 guard scenarios (task 286) | PASS (52/52) |
| Full `ci:fast` | PASS (9172 tests, LAN server) |

---

## Test Artifacts

### Files Reviewed
- `skills/qa-fix/SKILL.md`
- `tests/qa-fix-step4-guard.test.js`
- `CHANGELOG.md`

### Test Commands Executed
```bash
CI=true node --test tests/qa-fix-step4-guard.test.js        # 52 pass, 0 fail
npm run validate -- skills/qa-fix/                          # ✓ qa-fix
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/qa-fix/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' --slot '{changed-paths}' --cases-file docs/tasks/task.286…/task.286.dod.3.security.cases.json --record … --json
node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.315
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1014
```

### Coverage Report
Not measured (prose deliverable; behaviour coverage is by scenario and mutant).

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. CR-1 / CR-3: one git call carrying its own failure through the pipe.
2. CR-2: make the refused non-ASCII scenario prove the look inside, or relabel it.
3. CR-4: bind `TAB` once.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion is held by a committed test. Nothing high-confidence or reproduced was found.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.315.qa.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.md`
**Gate File**: co-located at `task.315.gate.1.qa-fix-step4-guard-reads-quoted-gitlink-paths.yml`
**Next Steps**: 5c PR conformance review.
