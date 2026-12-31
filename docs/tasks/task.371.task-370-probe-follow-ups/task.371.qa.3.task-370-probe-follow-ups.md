# QA Report: Task 371 - Task 370 probe follow-ups (cycle 3)

**Task**: [task.371.task-370-probe-follow-ups.md](./task.371.task-370-probe-follow-ups.md)
**Gate File**: [task.371.gate.3.task-370-probe-follow-ups.yml](./task.371.gate.3.task-370-probe-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2's fix for T371-QA-3 holds and is mutation-proven, and the scoped review found no bugs. One finding is still open: criterion #4 was reworded without an approver (T371-QA-1). Only the owner can resolve it.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — criterion #4 must be approved or restored first.

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T371-QA-1: criterion #4 reworded without an approver | medium | ❌ NOT FIXED | `criteria-drift.js` still reports `#4 reworded, approved: false`. This is owner-only. |
| T371-QA-3: an unresolvable cases-file link was recorded relative | low | ✅ FIXED | The file side now uses `realpathProvable`. The new assertions pass. Mutation proof below. |

---

## Testing Scope

### Review Methodology

- Adaptive strategy: direct tools (re-review).
- Re-review scope: files changed since gate 2 (head 18d01011088a; 10 files), the default.
- Diff review: code review. One read-only Explore subagent took about 43 s (`duration_ms` 42549). The anchor check returned `ok`.
- CI on 2396728a4dc3: pending.
- Step 4b: not applicable. The only executed docs changed since gate 2 are the work item's own records, which carry no runnable prose.
- `SAFETY_REPROBE=false`.

---

## New Findings This Cycle

None that gate. One advisory cleanup:

- `shared/resources/security-probe.mjs:1522`: `realpathProvable` repeats the walk-up loop in `realpathSafe`. → Use one helper with a strict flag (moved to `recommendations.future`).

The reviewer's probe (scratch dir) found these cases behave as intended:

- A path under a regular file stays relative, including through a symlinked root.
- A link loop above the file is recorded absolute.
- A missing directory under a symlinked root stays relative.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: real-path containment | PASS | Verified | T371-QA-2 and T371-QA-3 are both fixed. |
| Phase 2: §3.3 run counts | CONCERNS | Verified | Criterion #4 wording is pending the owner (T371-QA-1). |
| Phase 3: tests and comments | PASS | Verified | |

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| #2 in-repo link to an outside file recorded absolute | PASS | The T370-CR-4 test covers resolvable, dangling, loop and dangling-directory links. |
| #4 §3.3 wording | unverified | Reworded without an approver (T371-QA-1) |
| CHANGELOG cites the task | PASS | `changelog-cites.sh task.371` → `cites (task 371)` |
| Skills validate | PASS | `npm run validate` rc 0 for finalise, qa-story, qa-task and review-security |

---

## Code Review

**Correctness bugs (0).**

**Cleanups (1):**

- `shared/resources/security-probe.mjs:1522`: `realpathProvable` and `realpathSafe` share a walk-up loop. → Use one helper with a strict flag.

**Mutation proof:**

- First attempt: the semantic mutant `realpathProvable(file) ?? realpathSafe(file)` was tried after an earlier mutant was discarded because it crashed `relative` with `null` rather than failing an assertion. The test `cases source: containment is decided on real paths… (T370-CR-4)` went red with `AssertionError: t/gone.json`. Outcome: covered.
- qa-fix cycle 2 also ran its own two mutants. Both turned the same test red.
- The `lstat` EACCES "could not look" branch has no fixture. Outcome: no-red-untested.

After the restore, `cmp` against the snapshot printed nothing (identical).

**Boundary**: `boundary: false`. `boundary_signals: []`.

---

## NFR Assessment

- **Security: PASS.** Evidence is reasoned; 0 probes were executed.
- **Performance: PASS.**
- **Reliability: PASS.**
- **Maintainability: PASS.** The cleanup is advisory.

---

## Test Artifacts

```bash
command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs              # 25 pass / 0 fail
TMPDIR=/tmp command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs  # 25 pass / 0 fail
```

qa-fix cycle 2 fast gate (`CI=true npm run test:remote`): 9934 pass / 0 fail.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Next Steps**: The owner approves or restores criterion #4. No code work remains in the loop.
