# QA Report: Task 371 - Task 370 probe follow-ups (cycle 2)

**Task**: [task.371.task-370-probe-follow-ups.md](./task.371.task-370-probe-follow-ups.md)
**Gate File**: [task.371.gate.2.task-370-probe-follow-ups.yml](./task.371.gate.2.task-370-probe-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2 re-reviewed the whole branch diff in a refute pass. Cycle 1's fix for T371-QA-2 holds and is mutation-proven. Criterion #4 is still reworded without an approver (T371-QA-1); only the owner can resolve that. The refute pass found one new low-severity edge: a cases file that is a symlink that cannot be resolved is recorded relative (T371-QA-3).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — criterion #4 must be approved or restored first.

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T371-QA-1 — criterion #4 reworded without an approver | medium | ❌ NOT FIXED | `criteria-drift.js` still reports `#4 reworded, approved: false`. This is owner-only; qa-fix correctly left it alone. |
| T371-QA-2 — missing cases file under a symlinked root recorded absolute | low | ✅ FIXED | `casesSourceFor` uses `realpathSafe` for the root and the file. The new assertions in the T370-CR-4 test pass, and the mutation proof is below. |

---

## Testing Scope

### Review Methodology

- Adaptive strategy: direct tools. This is a re-review of a small task.
- Re-review scope: unscoped. Cycle 2 is a full-branch-diff refute pass (`origin/develop...HEAD`, 17 files, 1075 diff lines).
- Diff review: code review. One read-only Explore subagent ran with the REFUTE PASS directive. It returned in about 47 s (`duration_ms` 47046), and the anchor check returned `ok`.
- CI on 18d01011088a: pending. The CI run has not finished, so it changes nothing in this gate.
- Step 4b: changed blocks 0 (total 0, executed 0) in `shared/resources/probe-boundary-rule.md`. Its bundled copies are generated.
- `SAFETY_REPROBE=false`: the prior gate's security result was PASS.

---

## New Findings This Cycle

- **[low]** `shared/resources/security-probe.mjs:5130` — the cases file is a dangling symlink or a symlink loop, so `realpathSafe` resolves its parent without following the link, and the file is recorded relative. → Record a symlink that cannot be resolved as absolute (T371-QA-3).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: real-path containment | CONCERNS | Verified | T371-QA-2 is fixed. T371-QA-3 (unresolvable link) is open, low. |
| Phase 2: §3.3 run counts | PASS | Verified | Unchanged since cycle 1. Criterion #4 wording is still pending the owner (T371-QA-1). |
| Phase 3: tests and comments | PASS | Verified | Two missing-file assertions were added. |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| #2 in-repo link to an outside file recorded absolute | PASS for resolvable links; CONCERNS for an unresolvable link | The T370-CR-4 test passes. The unresolvable-link edge is T371-QA-3. |
| #4 §3.3 wording | unverified | The criterion was reworded without an approver (T371-QA-1). |
| CHANGELOG cites the task | PASS | `changelog-cites.sh`: `cites (task 371)` |
| Skills validate | PASS | `npm run validate` returned rc 0 for finalise, qa-story, qa-task and review-security. |

---

## Code Review

**Correctness bugs (1):**

- [low/medium] `shared/resources/security-probe.mjs:5130` — when the cases file is a dangling symlink or a symlink loop, `realpathSafe` gets ENOENT or ELOOP, resolves the parent and appends the link's name, and records the path relative. → Decide containment for the file as it was read, or record an unresolvable link as absolute. **Promoted to T371-QA-3** (origin: code-review, reproduced by QA).

Reproduction script: `repro-cr1-c2.mjs` in the session scratchpad. It builds a root `repo/`, an outside directory, and three links in `repo/t/`: one resolvable, one dangling and one loop.

```text
HEAD (18d0101): {"control":"<tmp>/repo/t/ok.json","dangling":"t/gone.json","loop":"t/loop.json"}
BASE (origin/develop): {"control":"t/ok.json","dangling":"t/gone.json","loop":"t/loop.json"}
```

The control behaves correctly on HEAD: a resolvable link to an outside file is recorded absolute. Provenance: base gives the same result for the dangling and loop cases, but criterion #2 names this class as in scope, so the finding stays in `top_issues` rather than going to `recommendations.future`. Severity is low because the CLI reads the cases file before it records the path, so the link must lose its target between those two calls.

**Cleanups (0).**

**Mutation proof:**

mutation-proven: `const root = realpathSafe(resolve(repoRoot))` → `resolve(repoRoot)` → `cases source: containment is decided on real paths… (T370-CR-4)` went red (0 pass, 1 fail) → covered

After the restore, `cmp` against the snapshot printed nothing (identical). qa-fix's own proof had mutated the file side, `realpathSafe(file)`, and the same test went red.

**Boundary**: `boundary: false`. The candidates are `casesSourceFor`, which records a path and blocks no action, and `isWithin`, which this diff does not change. `boundary_signals: []`.

---

## NFR Assessment

- **Security — PASS**: reasoned, 0 probes executed. No accept/reject predicate was added.
- **Performance — PASS**: two `realpathSafe` walks per recorded cases file.
- **Reliability — PASS**: T371-QA-3 is the one remaining edge.
- **Maintainability — PASS**: the change reuses the existing helper.

---

## Test Artifacts

```bash
command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs   # 25 pass / 0 fail
TMPDIR=/tmp command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs
command node --test shared/resources/tests/security-probe.test.mjs
```

The results of the last two commands are recorded in the implementation report's QA Cycle 2 entry.

The qa-fix fast gate (`CI=true npm run test:remote` on 18d0101) passed 9934 tests with 0 failures.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Next Steps**: The owner approves or restores criterion #4. qa-fix addresses T371-QA-3.
