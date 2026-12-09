# QA Report: Task 358 - Bounded spawn helper for wrappers whose command is a variable

**Task**: [task.358.bounded-spawn-helper.md](./task.358.bounded-spawn-helper.md)
**Gate File**: [task.358.gate.1.bounded-spawn-helper.yml](./task.358.gate.1.bounded-spawn-helper.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-09
**Testing Completed**: 2026-12-09
**Gate Status**: PASS

---

## Executive Summary

QA reviewed PR #1052 at head `90fe4abff`: the helper, the wrapper migrations, the widened guard, the bundles and the docs. All four phases and all 11 success criteria verify. The three § 8 mutations each turn their named test red, and the fast gate is green. The diff review found one low correctness gap in the new guard, which QA reproduced: it accepts `{ maxBuffer: undefined }`.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1052)

### Review Methodology

Direct tools. This is a first review: 4 phases with Medium risk, run under the develop-task pipeline with `code_review_blocking=true`. The diff review was code route, one read-only Explore subagent over `origin/develop...HEAD`. Byte-identical bundled copies and the task docs were left out of the patch (1,247 lines, 38 files). Dispatched at 2026-12-08T21:28Z; returned in 39,724 ms (completion notice `duration_ms`).

CI on 90fe4abfff28: pending

Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).

---

## New Findings This Cycle

First review: every finding is new. See Code Review.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The helper | PASS | Verified | `bounded-spawn.js` plus 6 tests, including the ENOBUFS premise case |
| Phase 2: Migrate the wrappers | PASS | Verified | Six named definitions and the third-class sites; `run-loop.mjs` migrated through a bundled copy |
| Phase 3: Widen the guard | PASS | Verified | Scan, exemptions, allow-list, calibration, floor and header; CR-1 below |
| Phase 4: Docs | PASS | Verified | CHANGELOG `[Unreleased]` cites (task 358) |

**Overall Phase Completion**: 4/4 phases passed

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| 1 | Over-1-MiB output through each export; bare `spawnSync` fails ENOBUFS | `bounded-spawn.test.mjs` tests "premise: …", "boundedSpawnSync returns …", "boundedExecFileSync returns …" | PASS |
| 2 | Caller `maxBuffer` kept; `undefined` still gets `MAX_BUFFER` | Same file: "a caller's own maxBuffer is kept…", "a caller forwarding maxBuffer: undefined…" | PASS |
| 3 | Six wrapper definitions call the helper; `EXEC_OPTS` unchanged | `tick-in-pr.js:125`, `gh-stage.js:269`, `doc-link-branch.test.mjs:327`, `push-policy.test.mjs:55`, `doc-link-branch-sites-execute.test.js:48`, `release-ci-gate.test.js:61`; no code line touching `EXEC_OPTS` in the diff | PASS |
| 4 | Guard fails the pre-bug-26 `makeExec`, passes the tree | "variable-spawn calibration: …" and "every variable-command sync spawn …" in `git-output-bounded.test.mjs` | PASS |
| 5 | Test file shape (one child per export, premise, caller case, `undefined` on options) | The file's six tests; reworded at develop, approved by Lorien | PASS |
| 6 | `bundle:check`, `lint:shell`, `lint:secrets` clean | All three exit 0 at develop (implementation report); reworded, approved by Lorien | PASS |
| 7 | Every exemption and allow-list entry has a reason over 20 chars, checked by a test | "every VARIABLE_SPAWN_ALLOWLIST entry and exempt category gives a reason" | PASS |
| 8 | The three § 8 mutations each turn a named test red; recorded here | Mutation proofs below | PASS |
| 9 | CHANGELOG `[Unreleased]` cites (task 358) | `changelog-cites.sh task.358` → `cites (task 358)` | PASS |
| 10 | Guard header states what stays out of scope | `git-output-bounded.test.mjs` header "NOT covered" paragraph (async `exec`/`execFile`, the option constants, non-git literals) | PASS |
| 11 | Performance: not applicable beyond the test file | No runtime bound claimed | N/A |

Criteria drift (`criteria-drift.js`, base `reviewed-blob`): #5 and #6 were reworded at develop, and both are approved by Lorien (2026-12-09).

---

## Breaking Changes Validation

None. The helper's return and throw behaviour equals `spawnSync` and `execFileSync`, and only the bound is added.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

- **T358-CR-1**: the new variable-command scan accepts any call text containing the word `maxBuffer`. See Code Review.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
No bound claimed. The guard reads about 520 tracked files once.

### Reliability — PASS
The ENOBUFS failure is unreachable through the migrated wrappers. A caller's own bound is respected.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Candidates read: `withBound` fills an option and never refuses. The guard predicates in `git-output-bounded.test.mjs` form a test-suite scanner over tracked source, not an input gate in shipped code. `probe-boundary-signals.mjs` found no boundary wording in the criteria (`[]`). The helper passes argv straight to `spawnSync` and `execFileSync` with no shell.

### Maintainability — PASS
The bound is defined once (`MAX_BUFFER`). Exemptions and allow-list entries carry reasons, and a test holds them.

---

## Code Review

**Correctness bugs (1):**
- [low/medium] `shared/resources/tests/git-output-bounded.test.mjs:452` — the scan accepts any call text containing `maxBuffer`, so `{ maxBuffer: undefined }` and `{ maxBuffer: opts.maxBuffer }` pass. Node reads `undefined` as no limit. → Accept only a bounding value, with calibration cases for both forms. **Promoted to the gate as T358-CR-1** (origin: code-review, reproduced by QA).

  Reproduction, by importing `unboundedVariableSpawns` and counting flags:

  ```
  RESULT undefined (finding): flagged=0
  RESULT forwarded (finding): flagged=0
  RESULT control: no options: flagged=1
  RESULT control: numeric bound: flagged=0
  ```

  Provenance: the variable-command scan is new in this branch (not on `origin/develop`), so the finding is not pre-existing. `git grep` finds no code site in the tree using either form today. Reviewer confidence: medium (unchanged). Severity: low (as returned).

**Cleanups (1):**
- `shared/resources/tests/git-output-bounded.test.mjs:455` — the `stdio: "ignore"` exemption matches anywhere in the call text, so a later spread that restores piped stdout still counts as capturing nothing. → Accept it only when no spread follows. Gate `recommendations.future`.

Both anchors read `ok` in `finding-anchors.js`.

### Mutation proofs (§ 8; run in a scratch worktree at HEAD, each restored from a `cp` snapshot and checked with `cmp`, baseline 18/18 green before and after)

- mutation-proven: `withBound` without the bound (`return { ...o }`) → `boundedSpawnSync returns output larger than 1 MiB` and `boundedExecFileSync returns output larger than 1 MiB` went red (also `a caller forwarding maxBuffer: undefined still gets the bound`) → covered
- mutation-proven: `tick-in-pr.js` `makeExec` back on a bare `spawnSync(cmd, args, { cwd, env, encoding: "utf8" })` → `every variable-command sync spawn in a tracked script is bounded, exempt or allow-listed` went red, naming `shared/resources/tick-in-pr.js:125` → covered
- mutation-proven: the `evals/shared/tests/lint-secrets.test.mjs` entry deleted from `VARIABLE_SPAWN_ALLOWLIST` → `every variable-command sync spawn in a tracked script is bounded, exempt or allow-listed` went red, naming `evals/shared/tests/lint-secrets.test.mjs:210` → covered

---

## Regression Testing

The fast gate on the LAN server (`npm run test:remote`, `ci:fast`, iteration 3) at the develop head: TEST_EXIT=0, 9,742 tests, 0 failures. The loop-supervisor unit evals pass 288/288. `npm run validate -- skills/<s>/` passes for all 11 changed skills.

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/bounded-spawn.test.mjs shared/resources/tests/git-output-bounded.test.mjs
npm run -s validate -- skills/<each changed skill>/
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.358
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1052
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. T358-CR-1: tighten the `maxBuffer` acceptance in the variable-command scan (routed to `/qa-fix`).
2. CR-2: the `stdio: "ignore"` spread case (future).

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion and phase verifies, the mutations are covered, and the only open finding is low.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: `/qa-fix` for T358-CR-1, then re-review.
