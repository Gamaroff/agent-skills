# QA Report: Task 352 - Commit the reviewed document with its review report at the end of Step 2

**Task**: [Link to task document](./task.352.commit-reviewed-document-at-step-2.md)
**Gate File**: [task.352.gate.1.commit-reviewed-document-at-step-2.yml](./task.352.gate.1.commit-reviewed-document-at-step-2.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-05
**Testing Completed**: 2026-12-05
**Gate Status**: CONCERNS

---

## Executive Summary

The engine, the Step 2 section, the two test files and the CHANGELOG entry do what the task asks. In a fresh clone the review's criteria now resolve to base `reviewed-blob` and `clean`, and the control without the engine call reproduces the original defect. Two medium findings (the Step 2 block does not guard the script-path placeholder; a missing `jq` prints nothing) and one low finding, all reproduced by execution or confirmed against the file, keep the gate at CONCERNS.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (fix T352-QA-1 and T352-QA-2)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`
- [x] All three implementation phases checked
- [x] Tests passing (fast gate on the LAN server: 9561 passed, 0 failed, 3 skipped, run before the Step 4 commit; 46 targeted tests re-run this cycle)
- [x] Breaking changes: none
- [x] Code on the feature branch with an open PR (#1030)

### Review Methodology

Direct tools plus one read-only Explore reviewer for the diff. The traceability mapper was not dispatched (three phases, six criteria with direct test evidence; mapped inline below). Re-review scope: not applicable (first cycle). Step 4b: the one changed fenced block (the Step 2 call) is classified `mutating` by the snippet classifier (it commits), so the engine did not execute it; the committed extracted-block tests execute it in a scratch repository under bash and zsh. `CI on e43f2f035e48: pending` (read once, not waited on).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The engine | PASS | 20 engine cases (bash and zsh) | `commit-reviewed-doc.sh` returns each of nine reasons; commits only the two paths |
| Phase 2: Wire it into Step 2 | CONCERNS | extracted-block tests green | Section reachable from both routes; script-path placeholder unguarded (T352-QA-1) |
| Phase 3: Fresh-clone regression and bundle | PASS | fresh-clone test and control green; `bundle:check` clean | |

**Overall Phase Completion**: 3/3 (one with a finding)

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| Fresh clone: base `reviewed-blob` and `clean` | `criteria-drift.test.mjs` "task.352: in a fresh clone…" green; control reads `review-commit` with unapproved `added` | PASS |
| Each reason returned, no other path staged | `commit-reviewed-doc.test.mjs`, one case per reason plus containment case | PASS |
| Edited-after-stamp document not committed | `stale-stamp` case, both shells | PASS |
| Step 2 call, extracted from the shipped document, commits | two extracted-block cases (bash, zsh) | PASS |
| Performance: not applicable | no bound | PASS |
| Mutations turn their named test red; record in the QA report | table below | PASS |
| `validate` on both skills, `ci:fast` | `validate` both ✓ (Step 3); fast gate green on the LAN server | PASS |
| `lint:shell` | clean, 153 scripts | PASS |
| `bundle:check` | 0 problems | PASS |
| CHANGELOG cites (task 352) | `changelog-cites.sh task.352` → `cites (task 352)` | PASS |

`criteria-drift.js --base-from-review develop`: `clean`, base `reviewed-blob`, no changed criteria. `probe-boundary-signals.mjs`: `[]`.

---

## Breaking Changes Validation

None. Not applicable.

---

## Issues Found

### MEDIUM Severity Issues (2)

**Issue: Step 2 block does not guard the script-path placeholder**
- **Severity**: MEDIUM
- **Bug Report**: [task.352.bug.1.step-2-block-does-not-guard-the-script-path-placeholder.md](./task.352.bug.1.step-2-block-does-not-guard-the-script-path-placeholder.md)
- **Observation**: the guard tests `$DOC$REPORT`; the engine path still holds `{develop-task|develop-story}`
- **Impact**: a block run as delivered exits 127 with no `reason`; nothing is committed
- **Recommendation**: bind the path to a variable and include it in the guard

**Issue: `jq` absent prints nothing (T352-QA-2)**
- **Severity**: MEDIUM
- **Observation**: with `jq` missing, `--json` prints nothing on stdout and exits 0; reproduced, control with `jq` answers `committed`
- **Impact**: the exit-0 contract promises a `reason`; a caller sees none. Nothing is committed wrongly
- **Recommendation**: check for `jq` first and print a hand-built JSON line naming it

### LOW Severity Issues (1)

- T352-QA-3: a dash-leading relative path ends in `git-failed` with a misleading detail (reproduced, control `./-x.md` answers `committed`).

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
No bound to meet.

### Reliability — PASS
Every outcome exits 0; a hook refusal and a post-check mismatch are reported, never bypassed. T352-QA-2 is the one silent state.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Candidates named: the equality test of two hashes the engine computes itself (no caller-supplied pattern is parsed), and the path arguments, which reach git behind `--`. Hostile paths were tried by hand (dash-leading → T352-QA-3) and only produce a safe `git-failed`. `boundary_signals: []`.

### Maintainability — PASS
One engine, one section, bundled copies current; the tests take the block from the shipped document.

---

## Code Review

Diff review: code review (route: code), one read-only Explore reviewer over the whole branch diff (1556 lines). Reviewer time not measured (`duration_ms` 64769 from the completion notice). Anchors were not machine-checked with `finding-anchors.js` (reviewer returned six findings with `file:line`; each was read against the file by hand).

**Correctness bugs (5):**
- [medium/high] `shared/resources/develop-pipeline-step-2-review.md:492` — the placeholder guard misses the script-path placeholder → gate T352-QA-1 (CR-1)
- [medium/medium] `shared/resources/commit-reviewed-doc.sh:63` — `jq` unchecked → QA reproduced it, gate T352-QA-2 (CR-2)
- [low/medium] `shared/resources/commit-reviewed-doc.sh:79` — dash-leading path → QA reproduced it, gate T352-QA-3 (CR-3)
- [low/medium] `shared/resources/commit-reviewed-doc.sh:125` — the two paths stay staged after a hook refusal; `git add` errors discarded (CR-4, advisory, not reproduced as a defect: staying staged is what a retry needs)
- [low/medium] `shared/resources/tests/commit-reviewed-doc.test.mjs:44` — platform-variance: fixtures do not isolate host git config; a `t.after` is registered late in `freshCloneBase` (CR-5, advisory, not reproduced)

**Cleanups (1):**
- `shared/resources/commit-reviewed-doc.sh:111` — compare `HEAD:<report>` with the report's own hash rather than `git diff --quiet` (CR-6)

**Severity:** both reproduced findings keep the severity the reviewer returned (CR-2 `medium`, CR-3 `low`); QA did not re-rate either, since no measured plausibility check supports a lower value.

**Reproductions (5d), with controls:**

```
CR-3: bash commit-reviewed-doc.sh --doc -x.md --report rep.md --json
  dirname: invalid option -- 'x' ... cd: null directory
  {"reason":"git-failed","detail":"cannot enter the document's directory"}
  control (--doc ./-x.md): {"reason":"committed"}
CR-2: PATH holding only git, node, bash, dirname, basename, cat
  jq: command not found   (stdout empty, rc=0)
  control (jq on PATH): committed
CR-1: bash .agents/skills/x/y.sh   →  No such file or directory (rc 127, no JSON)
```

Provenance (5b): every finding is in code this change adds; nothing exists on the base, so none is `pre-existing`.

**Mutation proofs (Step 3c).** Each proof: snapshot with `cp`, break with the edit tool, run the named test, restore from the snapshot, `cmp` clean. Baseline 46/46 green before the first and after the last; `git status --porcelain` unchanged.

```
mutation-proven: drop the stamp comparison ([ "$NOW" = "$STAMP" ] → :) → "[bash] stale-stamp: a document edited after its stamp is not committed" (and the zsh twin) → covered
mutation-proven: git add -A and commit without a pathspec → "[bash] only the two paths are committed: unrelated dirty, pre-staged and the implementation report stay out" (and zsh) → covered
mutation-proven: skip the commit (status -q in place of git commit) → "task.352: in a fresh clone the stamp names a reachable blob once Step 2 commits the document" (criteria-drift.test.mjs) → covered
mutation-proven: drop the HEAD:<doc> post-check (if true) → "[bash] unverified: a commit whose document is not the stamped blob" (and zsh) → covered
mutation-proven: replace the engine call in the Step 2 block → "[bash] the Step 2 block, extracted from the shipped document, commits the document and report", its zsh twin and "the Step 2 block refuses an unsubstituted placeholder" → covered
```

Five of five mutations reverted; every named test is committed.

---

## Regression Testing

The 46 targeted tests (25 engine, 21 criteria-drift including the fresh-clone pair) pass. The other suites that read the Step 2 document passed in the fast gate.

---

## Test Artifacts

### Test Commands Executed

```bash
node --test shared/resources/tests/commit-reviewed-doc.test.mjs shared/resources/tests/criteria-drift.test.mjs
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file shared/resources/develop-pipeline-step-2-review.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1030
```

### Coverage Report
Not collected: the changed code is a shell engine and a Markdown block, outside the repository's coverage tooling.

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix T352-QA-1 and T352-QA-2.

### Short-term Actions (Non-Blocking)
1. T352-QA-3 (low, reproduced); CR-4, CR-5, CR-6 are advisory.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings open; no high finding; all criteria met.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T352-QA-1 and T352-QA-2 fixed

---

**QA Report**: co-located at `task.352.qa.1.commit-reviewed-document-at-step-2.md`
**Gate File**: co-located at `task.352.gate.1.commit-reviewed-document-at-step-2.yml`
**Next Steps**: `/qa-fix` for T352-QA-1 and T352-QA-2, then T352-QA-3
