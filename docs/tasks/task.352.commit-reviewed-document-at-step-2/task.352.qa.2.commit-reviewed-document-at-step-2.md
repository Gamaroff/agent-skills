# QA Report: Task 352 - Commit the reviewed document with its review report at the end of Step 2

**Task**: [Link to task document](./task.352.commit-reviewed-document-at-step-2.md)
**Gate File**: [task.352.gate.2.commit-reviewed-document-at-step-2.yml](./task.352.gate.2.commit-reviewed-document-at-step-2.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-05
**Testing Completed**: 2026-12-05
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 1's three fixes hold: each was reverted again this cycle and its named test went red. A refute pass over the whole branch diff found that the same file, `commit-reviewed-doc.sh`, still depends on `jq` at two sites the cycle 1 fix did not reach. Two medium findings and one low finding, all reproduced by execution with a control, keep the gate at CONCERNS. They share one subject, so the fix is one structural move (remove `jq` from the engine), not a third patch.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (fix T352-QA-4 and T352-QA-5)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All three implementation phases checked
- [x] Tests passing (fast gate on the LAN server for the cycle 1 fix commit: 9565 passed, 0 failed, 3 skipped; 50 targeted tests re-run this cycle)
- [x] Breaking changes: none
- [x] Code on the feature branch with an open PR (#1030), head `e45873313`

### Review Methodology

Re-review of the whole branch diff, not of the delta: one read-only Explore reviewer with a refute directive, aimed first at the cycle 1 fixes. Direct reproduction of each finding by QA. The traceability mapper was not dispatched (three phases, criteria unchanged since cycle 1). Criteria drift: `clean`, base `reviewed-blob`. Step 4b was not re-run: the one fenced block that changed is the Step 2 call, which the snippet classifier treats as mutating, and its extracted-block tests (bash and zsh) are the executed evidence.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The engine | CONCERNS | 22 engine cases (bash and zsh) | `jq` still used for the work item id and for JSON output (T352-QA-4, T352-QA-5); `CDPATH` (T352-QA-6) |
| Phase 2: Wire it into Step 2 | PASS | extracted-block tests green | the guard now covers DOC, REPORT and the script path |
| Phase 3: Fresh-clone regression and bundle | PASS | fresh-clone test and control green | |

**Overall Phase Completion**: 3/3 (one with findings)

---

## Success Criteria Verification

Unchanged from cycle 1; every criterion still PASS. `criteria-drift.js --base-from-review develop`: `clean`, base `reviewed-blob`, no changed criteria. The cycle 1 mutation record is carried; the cycle 1 fixes were re-proved below.

---

## Breaking Changes Validation

None. Not applicable.

---

## Issues Found

### MEDIUM Severity Issues (2)

**Issue: the engine reads the work item id through `jq` (T352-QA-4)**
- **Severity**: MEDIUM
- **Observation**: `ID=$(… doc-id.js … | jq -r '.id // empty')` is still in the engine. With `jq` absent, the commit is made as `docs(work-item): review …`
- **Impact**: the task id is lost from the commit subject and the jq-less JSON line omits the commit SHA the Step 2 table says to log. Nothing wrong is committed
- **Recommendation**: read the id and emit the JSON with `node`, which the engine already requires

**Issue: a `jq` that is present but fails prints nothing (T352-QA-5)**
- **Severity**: MEDIUM
- **Observation**: the cycle 1 fix tests `command -v jq`, not that `jq` worked. A stub exiting 3 gives empty stdout, exit 0
- **Impact**: the exit-0 contract promises a `reason`; the caller sees none
- **Recommendation**: same move: no external JSON tool between the outcome and the caller

### LOW Severity Issues (1)

- T352-QA-6: with `CDPATH` set, `cd` prints the directory it resolved through `CDPATH`, so `DOC_DIR` is two lines and the run ends in `git-failed` naming the wrong cause. Reproduced, control with `CDPATH` unset answers `committed`.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
No bound to meet.

### Reliability — PASS
Every outcome exits 0 and none commits more than the two paths. The silent states are the `jq` ones.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Paths reach git behind `--`; dash-leading and `CDPATH` inputs only produce a safe `git-failed`. `boundary_signals: []`.

### Maintainability — PASS
One engine, one section, bundled copies current. The `jq` dependency is the one thing that should go.

---

## Code Review

Diff review: code review (route: code), one read-only Explore reviewer over the whole branch diff (2077 lines), refute directive, aimed first at the cycle 1 fixes. Anchors were read against the files by hand, not machine-checked.

**Correctness bugs (6):**
- [medium/high] `shared/resources/commit-reviewed-doc.sh:68` — `jq` present but failing prints nothing → gate T352-QA-5 (CR-1)
- [medium/high] `shared/resources/commit-reviewed-doc.sh:125` — id read through `jq` → gate T352-QA-4 (CR-2)
- [low/medium] `shared/resources/commit-reviewed-doc.sh:86` — `CDPATH` → gate T352-QA-6 (CR-3)
- [low/medium] `shared/resources/develop-pipeline-step-2-review.md:492` — the guard halts on any brace in DOC or REPORT (CR-4, advisory, not reproduced as a defect: the guard has behaved this way since it was added and the message names the inputs)
- [low/medium] `shared/resources/tests/commit-reviewed-doc.test.mjs:48` — fixtures do not isolate host git config (CR-5, advisory, not reproduced; carried from cycle 1)
- [low/low] `shared/resources/tests/commit-reviewed-doc.test.mjs:305` — the PATH-restricted test depends on symlinked tools and keeps the host `HOME` (CR-6, advisory, not reproduced)

**Cleanups (1):**
- `shared/resources/commit-reviewed-doc.sh:66` — the hand-built JSON line duplicates the emit contract in a lossy form (CR-7); subsumed by the fix for T352-QA-4.

**Severity:** reproduced findings keep the severity the reviewer returned; QA did not re-rate any, since no measured plausibility check supports a lower value.

**Reproductions (5d), with controls:**

```
T352-QA-4: PATH holding git, node, bash, sh, dirname, basename, cat (no jq)
  {"reason":"committed","exitCode":0,"detail":"jq is not installed: doc, report, stamp, commit and the detail are omitted"}
  git log -1: docs(work-item): review — reviewed document and report
  control (jq on PATH): commit 15dc0f0d…, subject docs(task.9): review — reviewed document and report
T352-QA-5: jq stub that exits 3, first on PATH, --json
  stdout empty, rc=0; commit subject docs(work-item): review …
T352-QA-6: CDPATH=<decoy tree holding docs/t> bash commit-reviewed-doc.sh --doc docs/t/task.9.x.md …
  {"reason":"git-failed","detail":"the document is not inside a git repository"}
  control (CDPATH unset): {"reason":"committed"}
```

Provenance (5b): every finding is in code this change adds; nothing exists on the base, so none is `pre-existing`.

**Mutation proofs (cycle 1 fixes re-proved).** Snapshot with `cp`, break with the edit tool, run the suite, restore from the snapshot, `cmp` clean; baseline 29/29 green before and after.

```
mutation-proven: guard tests $DOC$REPORT only → "the Step 2 block refuses an unsubstituted skill name in the script path" → covered
mutation-proven: dirname/basename without -- → "[bash] a dash-leading relative document path is committed like any other" (and zsh) → covered
mutation-proven: jq-absent branch disabled (if false) → "--json still carries the reason when jq is not installed" → covered
```

Findings T352-QA-4, T352-QA-5 and T352-QA-6 have no test: the no-jq test asserts only `reason`, and no test uses a failing `jq` or sets `CDPATH`.

---

## Regression Testing

The 50 targeted tests (29 engine, 21 criteria-drift) pass. The fast gate for the cycle 1 fix commit passed (9565 pass, 0 fail, 3 skipped).

---

## Test Artifacts

### Test Commands Executed

```bash
node --test shared/resources/tests/commit-reviewed-doc.test.mjs shared/resources/tests/criteria-drift.test.mjs
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
```

### Coverage Report
Not collected: the changed code is a shell engine and a Markdown block, outside the repository's coverage tooling.

---

## Recommendations

### Immediate Actions (Blocking)
1. Remove `jq` from the engine (id and JSON through `node`) and unset `CDPATH`; add the three missing tests.

### Short-term Actions (Non-Blocking)
1. CR-4, CR-5, CR-6 are advisory; CR-6 goes away with the rewrite of the no-jq test.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings open; no high finding; all criteria met.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T352-QA-4 and T352-QA-5 fixed

---

**QA Report**: co-located at `task.352.qa.2.commit-reviewed-document-at-step-2.md`
**Gate File**: co-located at `task.352.gate.2.commit-reviewed-document-at-step-2.yml`
**Next Steps**: `/qa-fix` for T352-QA-4, T352-QA-5 and T352-QA-6, as one structural move
