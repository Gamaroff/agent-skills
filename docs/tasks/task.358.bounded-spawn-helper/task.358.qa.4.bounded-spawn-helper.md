# QA Report: Task 358 - Bounded spawn helper for wrappers whose command is a variable

**Task**: [Task 358](./task.358.bounded-spawn-helper.md)
**Gate File**: [task.358.gate.4.bounded-spawn-helper.yml](./task.358.gate.4.bounded-spawn-helper.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-09
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 4 re-reviewed the one code file changed since gate 3, the guard test. T358-CR-5, T358-CR-6 and T358-CR-7 are fixed and held. The reviewer found one further gap in the same reader: the `stdio: "ignore"` exemption is a text search over the raw call. QA reproduced it against controls, so it is recorded as a medium entry and the gate reads CONCERNS.

**Overall Assessment**: CONCERNS (90/100, one open medium entry)
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Review Methodology

Re-review scope: files changed since gate 3 (head 709e13fb4ce4; 1 code file) — default. The diff given to the reviewer was that file against the PR base, so earlier cycles' changes to it were in view. Safety re-probe: not triggered (gate 3 failed on no safety axis). Diff review: code review. Adaptive strategy: direct tools plus one read-only Explore reviewer.

Test evidence for this head: the fast gate was run on the LAN server with `CI=true` against the fix commit `ae1777f12` (9739 pass, 0 fail, exit 0). `fdb91dfab`, the head reviewed here, adds only the task document's Change Log row. The guard suite was re-run locally: 12 of 12 pass before and after the mutation proof below. CI on the PR head was not read this cycle (not measured).

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| T358-CR-5 (low): an Infinity bound accepted, hex rejected | FIXED | `evalBound` accepts only a finite positive value; `2 ** 1024` and `1e999` are rejected and `0x10000000` accepted in the calibration tests. |
| T358-CR-6 (low): a later computed `maxBuffer` key | FIXED | Only plain keys may follow the last `maxBuffer`; a later computed key, getter, method or shorthand reads the call as unbounded. |
| T358-CR-7 (low): `MAX_BUFFER` trusted by name | FIXED | A name counts only when the file defines it as a number, and a name ever defined otherwise is not trusted. |
| CR-2 (cleanup, `stdio: "ignore"` spread) | Promoted to T358-CR-8 | Reproduced by QA this cycle (see below). |

## New Findings This Cycle

- **[medium]** `shared/resources/tests/git-output-bounded.test.mjs:692` — the `stdio: "ignore"` exemption is a regex over the raw call text → T358-CR-8
- **[low, advisory]** `shared/resources/tests/git-output-bounded.test.mjs:631` — the source is re-stripped on every match and `numericNames` runs per call (cleanup, in `recommendations.future`)

---

## Success Criteria Verification

Criteria are unchanged since gate 3 (`criteria-drift.js`: `#5` and `#6` reworded, both approved). The guard's live-tree scans pass, so no tracked call is newly flagged; the shipped helper and wrappers are untouched since gate 3.

---

## Code Review

Reviewer: one read-only Explore subagent, 1 file reviewed, 2 findings, returned after about 55 s (duration from the completion notice). Anchors: both `ok` by `finding-anchors.js`. The reviewer rated the bug `medium` confidence and `medium` severity; both are recorded unchanged.

**Correctness bugs (1), reproduced by QA (origin: code-review, reproduced by QA):**

Reproduction, from a scratch script that imports the exported scan (nothing written under the repository):

```
spread after ignore            offenders=0 want=1 MISMATCH
duplicate key, last pipe       offenders=0 want=1 MISMATCH
ignore only in a comment       offenders=0 want=1 MISMATCH
control: ignore last           offenders=0 want=0 ok
control: ignore only           offenders=0 want=0 ok
node: spread-after stdout captured = true
node: control ignore stdout captured = false
```

- [medium/medium] `shared/resources/tests/git-output-bounded.test.mjs:692` — `if (/\bstdio\s*:\s*["']ignore["']/.test(call)) continue;` exempts a call whose later spread or duplicate `stdio` key restores piped stdout, and one whose only `stdio: "ignore"` is in a comment → read `stdio` with the same options-object parsing `hasLiteralBound` uses. Promoted to `top_issues` as T358-CR-8 (QA reproduced it with controls, rule 5d).
- Provenance: the base test file has no `stdio` handling, so the exemption is new in this change. Corpus: four tracked calls use the plain `stdio: "ignore"` form (`jira-sync.js`, `run-loop.mjs`, `qa-snippets-differential.mjs`, `handoff-verify.mjs`); none has a spread or duplicate key. The shape is writable by anyone, so the reviewer's severity stands.

**Cleanups (1):**

- `shared/resources/tests/git-output-bounded.test.mjs:631` — `stripComments(src)` runs on every loop iteration and `numericNames(src)` per spawn call → strip once and cache. Advisory, in `recommendations.future`.

mutation-proven: removed the `Number.isFinite(value)` check in `evalBound` (so Infinity reads as a bound) → `guard calibration: the scanner flags a known-bad call and passes the bounded ones` and `variable-spawn calibration: the scanner flags the pre-bug-26 makeExec and passes its bounded forms` went red → covered. Restored from a `cp` snapshot; `cmp` printed nothing and the guard suite read 12 of 12 afterwards. One of the three cycle 3 changes was re-proved here; qa-fix cycle 3 proved all three (the finite check, the plain-key allow-list and the poison set).

Boundary rule: `boundary: false`. `probe-boundary-signals.mjs` found no signal in the criteria (`boundary_signals: []`).

---

## NFR Assessment

### Performance — PASS
The live-tree scans pass in about 2.6 s and 35 s locally.

### Reliability — PASS
The shipped helper is unchanged since gate 3.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- The scan reads tracked source for a test; it gates no runtime input.

### Maintainability — PASS
The guard has drawn a finding on each of four cycles; the open entry is the one place still using the older text search.

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/git-output-bounded.test.mjs
command node /tmp/claude-1000/s/969282180419/scratchpad/repro4.mjs
```

---

## Recommendations

### Immediate Actions (Blocking)
1. None blocking; T358-CR-8 goes to `/qa-fix`.

### Short-term Actions (Non-Blocking)
1. Strip the source once and cache `numericNames` per source string.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: One medium entry QA reproduced, in the same reader that the last three cycles hardened.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T358-CR-8 closed or waived.

---

**QA Report**: co-located at `task.358.qa.4.bounded-spawn-helper.md`
**Gate File**: co-located at `task.358.gate.4.bounded-spawn-helper.yml`
**Next Steps**: `/qa-fix` cycle 4 for T358-CR-8; the fix should read `stdio` the way `maxBuffer` is read.
