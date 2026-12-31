# QA Report: Task 358 - Bounded spawn helper for wrappers whose command is a variable

**Task**: [Task 358](./task.358.bounded-spawn-helper.md)
**Gate File**: [task.358.gate.3.bounded-spawn-helper.yml](./task.358.gate.3.bounded-spawn-helper.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-09
**Gate Status**: PASS

---

## Executive Summary

Cycle 3 re-reviewed the six files changed since gate 2 (the guard test, `security-probe.mjs` and its four bundled copies). T358-CR-3 is fixed and held. The reviewer found three further edge spellings in the new options-object reader, all low severity. QA reproduced each against a control, so each is recorded in the gate as an open low entry.

**Overall Assessment**: PASS (100/100, three open low entries)
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

Re-review scope: files changed since gate 2 (head 4301a7ac304c, 6 code files) — default. The diff given to the reviewer was those six files against the PR base, so cycle 1's changes to the same files were in view. Safety re-probe: not triggered (gate 2 failed on no safety axis). Diff review: code review. Adaptive strategy: direct tools plus one read-only Explore reviewer.

Test evidence for this head: the fast gate was run on the LAN server with `CI=true` against the fix commit `1c721c232` (9739 pass, 0 fail, exit 0). `709e13fb4`, the head reviewed here, adds only the task document's Change Log row. The guard suite was re-run locally: 12 of 12 pass before and after the mutation proofs below. CI on the PR head was not read this cycle (not measured).

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| T358-CR-3 (medium): the literal bound matched anywhere in the call | FIXED | `hasLiteralBound` reads the options object. The spread, nested, undefined-name and last-wins spellings are calibration cases in both scans, and the one real call the stricter scan flagged was reordered. |
| CR-2 (cleanup, `stdio: "ignore"` spread) | Still open, in `recommendations.future` | Not touched this cycle. |
| CR-4 (allow-list false positives) | Partly addressed | `1e9`, `1024 ** 3`, parentheses and `+` are accepted now. A hex literal is still rejected (see T358-CR-5). |

## New Findings This Cycle

- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:546` — an expression that evaluates to Infinity is accepted as a bound → T358-CR-5
- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:597` — a later computed `["maxBuffer"]` key is not read as an override → T358-CR-6
- **[low]** `shared/resources/tests/git-output-bounded.test.mjs:567` — `MAX_BUFFER` is trusted by name → T358-CR-7

---

## Code Review

Reviewer: one read-only Explore subagent, 1 file reviewed, 3 findings, returned after about 70 s (duration from the completion notice). Anchors: all three `ok` by `finding-anchors.js`. The reviewer rated each `medium` confidence and `low` severity; both are recorded unchanged.

**Correctness bugs (3), each reproduced by QA (origin: code-review, reproduced by QA):**

Reproduction, from a scratch script that imports the exported scan (nothing written under the repository):

```
CR-1 MAX_BUFFER redefined undefined   offenders=0 want=1 MISMATCH
CR-1 control MAX_BUFFER undefined-free offenders=0 want=0 ok
CR-2 computed key after               offenders=0 want=1 MISMATCH
CR-2 control plain last wins          offenders=0 want=0 ok
CR-3 2 ** 1024                        offenders=0 want=1 MISMATCH
CR-3 1e999                            offenders=0 want=1 MISMATCH
CR-3 control 1024 ** 3                offenders=0 want=0 ok
CR-3 hex false reject                 offenders=1 want=0 MISMATCH
```

The reviewer's numbering (CR-1 to CR-3) is mapped to gate ids T358-CR-7, T358-CR-6 and T358-CR-5. Node confirms the Infinity case: `2 ** 1024` and `1e999` both evaluate to `Infinity`, and a spawn with `maxBuffer: 2 ** 1024` buffered a 2 MiB child output whole, while the control `maxBuffer: 1 << 20` failed with `ENOBUFS`.

Provenance: all three sit in code this branch added (`git show origin/develop:` has no such file), so none is `pre-existing`. None is reached by a call in the tracked tree: the live-tree scan test passes, and the real calls use plain numeric forms or `MAX_BUFFER` from the helper.

**Cleanups (0).**

mutation-proven: dropped the spread-after check → `guard calibration` and `variable-spawn calibration` went red → covered
mutation-proven: dropped the undefined-name check → `variable-spawn calibration` went red → covered

Both mutations were applied with the edit tool, the red test named before the run, the applied count asserted, and the file restored from a snapshot (`cmp` printed nothing). The suite was green again afterwards and `git status` held only the uncommitted implementation report. Not re-proved this cycle: the git-scan site's use of `hasLiteralBound` (proved in the fix cycle: restoring the key-presence test there turned `guard calibration` red).

Platform variance: the change reads source text only and passes no environment-derived value to a validating consumer, so no second-value run applies.

Boundary rule: `boundary: false`. Candidates named in the gate: `hasLiteralBound`, `isNumericBound`, `numericNames`, `stripComments`, `splitTopLevel`. Each classifies source text for a test-suite scan and gates no runtime input. `probes_executed: 0`, `escaped: 0`, `boundary_signals: []`.

---

## Success Criteria Verification

Criteria are unchanged from gate 2 apart from the approved rewording of #5 and #6 (criteria-drift: `drift`, both `approved: true`). The fast gate at `1c721c232` holds the suite criteria. The CHANGELOG cites task 358 (`changelog-cites.sh`: `cites (task 358)`).

---

## Issues Found

### LOW Severity Issues (3)

All three are recorded as open in the gate's `top_issues[]` because QA reproduced them (obs #125); none is HIGH or MEDIUM, so no bug file was created.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 3

---

## NFR Assessment

- **Performance — PASS**: the live-tree scan still takes about 1.2 s.
- **Reliability — PASS**: the one real site the stricter scan flagged is fixed.
- **Security — PASS**: Evidence: reasoned. Probes executed: 0. The scan reads source text and gates nothing at runtime.
- **Maintainability — PASS**: see Final Assessment.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Close T358-CR-5 to T358-CR-7 together by a structural change, not three more rules: evaluate the resolved expression and require a finite positive number, treat any computed key after the last plain `maxBuffer` as an unknown override, and take `MAX_BUFFER` only from an import of `bounded-spawn.js`. This is the Step 2.6 "narrow the contract" move applied once more, and it is the third cycle in a row that has named this file.
2. Or waive the three: none is reached by a tracked call, and each errs on the side the finding names only for a spelling nobody writes.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no HIGH or MEDIUM finding. T358-CR-3 is fixed, the suite is green and the fix is mutation-proven. The three low findings are edge spellings of a source-text scanner. The guard has now drawn a finding on every QA cycle (gates 1, 2 and 3), which is a reason to choose a structural close or a waiver for the three rather than another patch.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.358.qa.3.bounded-spawn-helper.md`
**Gate File**: co-located at `task.358.gate.3.bounded-spawn-helper.yml`
**Next Steps**: the owner decides between a structural close and a waiver for T358-CR-5 to T358-CR-7. If the loop continues, run `/qa-fix`; otherwise proceed to `/review-pr`.
