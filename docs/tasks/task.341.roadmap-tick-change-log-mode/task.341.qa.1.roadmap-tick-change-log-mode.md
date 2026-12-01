# QA Report: Task 341 - The roadmap tick works without a Change Log in the roadmap

**Task**: [Link to task document](./task.341.roadmap-tick-change-log-mode.md)
**Gate File**: [task.341.gate.1.roadmap-tick-change-log-mode.yml](./task.341.gate.1.roadmap-tick-change-log-mode.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 1 over PR #986 at head `a86ea2a3d5d4`. All four phases are implemented and the three modes work as the criteria describe. Three medium findings block a clean gate: a partial two-file write is reported as `unreadable` while Step 4 says nothing was written; a `--change-log` path outside the repository is accepted and written; and Q1 is unmet for the write-order mutation, which reds a different test than the one § 8 names.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (Progress Tracking 4/4, Implementation Plan items ticked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#986, OPEN)

### Testing Approach

- [x] Automated Testing (unit, block runs)
- [x] Regression Testing
- [x] Security Review (probe engine + hand reproduction)
- [x] Code Review (Step 3b)
- [x] Mutation testing (Q1)

### Review Methodology

Direct tools, plus one read-only Explore subagent for the diff review (Step 3b). Default strategy: 4 phases, two skills plus shared resources, risk medium.

Diff review: code review. Whole branch diff `origin/develop...HEAD`, 21 files. Reviewer duration 97.6 s (completion notice `duration_ms` 97626).

`CI on a86ea2a3d5d4: pending`

Step 4b: run over `skills/develop-next/SKILL.md` and `skills/develop-batch/SKILL.md` (see Code Review).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: `none` mode in the engine | PASS | Verified | `tickRowOnly` branches before any Change Log lookup (`roadmap-tick.js:452`). |
| Phase 2: path mode in the engine | CONCERNS | Verified | Works; T341-QA-1 (partial write reported as unreadable), T341-QA-2 (no containment), T341-QA-4 (heading rule mismatch). |
| Phase 3: `tick-in-pr.js` learns the second file | PASS | Verified | `--log-file` on probe, needs-rebase, drop, refusal. |
| Phase 4: callers, config and docs | CONCERNS | Verified | Step 4 HALT prose says "it wrote nothing" for an exit that can follow a write (T341-QA-1). |

**Overall Phase Completion**: 4/4 implemented, 2 with findings.

---

## Success Criteria Verification

**Functional Criteria:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| F1 consumer-shaped `none` tick | `ticked-no-log`, exit 0 | as stated | PASS | `roadmap-tick.test.mjs` "F1: a consumer-shaped bug row…" (outstanding 8.4.4-bug1 row). |
| F2 unset unchanged | existing tests green, byte-identical | 41 existing pass unchanged | PASS | Full file 53/53. |
| F3 `--check` parity, three modes | reasons pair | held | PASS | Tests 43 (`none`), 52 (path), existing parity tests (unset). |
| F4 path mode by header, ambiguous refused | as stated | held | PASS | Tests 47, 48. T341-QA-4 is an edge inside the same rule. |
| F5 drop two-file, needs-rebase log-only stale | as stated | held | PASS | `tick-in-pr.test.mjs` tests 24, 25. |
| F6 call sites pass the mode, commits stage the log | as stated | held | PASS | `roadmap-tick-call-sites.test.mjs` (floors 3/4/3) and `tick-in-pr-blocks.test.mjs` 839, 865, 878. |

**Performance Criteria:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| P1 | not applicable | not applicable | PASS | No bound claimed. |

**Code Quality Criteria:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| Q1 each § 8 mutation reds its named test | 5/5 | 4/5 covered, 1 wrong-test-red | FAIL | Record below; T341-QA-3. |
| Q2 bundle:check, validate | clean | clean | PASS | `bundle freshness: 129 skill(s) checked, 0 problems`; `✓ develop-next`, `✓ develop-batch`. |
| Q3 full suite under CI=true | green | 9371 tests, 9368 pass, 0 fail | PASS | Measured at `eba4f9cde` by `CI=true npm run test:remote`. `finalise-delta.js docs-only --base eba4f9cde --head HEAD` → `tree-equivalent` (only the implementation report changed), so the figure counts for this head. |

**Migration Criteria:**

| Criterion | Status | Notes |
| --- | --- | --- |
| M1 configuration.md documents the key | PASS | Row at `docs/reference/configuration.md:318` (values, default, path base, refusals). It does not yet state a refusal for a path outside the repository (T341-QA-2). |
| M2 CHANGELOG names the key and reasons | PASS | `changelog-cites.sh` → `cites (task 341)`. |

### Q1 record — mutations run this cycle

Each mutation was applied with the file tool to a `cp` snapshot's original, the named test file was run (`command node --test --test-reporter=tap <file>`), and the file was restored from the snapshot (`cmp` silent). The baselines were green after each restore: roadmap-tick 53/53, tick-in-pr 27/27, roadmap-tick-call-sites 5/5.

- mutation-proven: refuse `no-change-log` before the mode branch (`if (!findChangeLog(lines)) return fail(…)` above `if (mode === "none")`) → `roadmap-tick.test.mjs` 9 red, including "no Change Log in the roadmap: unset refuses, `none` ticks the row only…", "`none` without --change-file: re-run is `already`…", "`none` on a row ticked for another PR → ticked-other", "F1: a consumer-shaped bug row…" → **covered**
- mutation-proven: `drop` without the two-file set (`[[rels[0]], rels]` → `[[rels[0]]]`) → `tick-in-pr.test.mjs` "drop --log-file: a tick commit of the roadmap and the log → dropped…" → **covered**
- mutation-proven: `needsRebase` reads only the roadmap (`...list` → `list[0]`) → `tick-in-pr.test.mjs` "needs-rebase --log-file: a base that changed only the log file → stale…" and "refusal --log-file (Bitbucket)…" → **covered**
- mutation-proven: write the roadmap before the log (swap the two `writes.push`) → red: "path mode writes the log before the roadmap (the crash order the re-run finishes)"; the named "path mode crash state: the log row written, the roadmap not…" stayed green → **wrong-test-red** (T341-QA-3)
- mutation-proven: drop `"${CL_ARGS[@]}"` from the Step 4 push-arm engine call (`skills/develop-next/SKILL.md:982`) → `roadmap-tick-call-sites.test.mjs` "population: every roadmap-tick.js call passes the mode array… (floor 3)" and "the Step 4 push arm's engine block, run…" → **covered**

4 of 5 proven against their named test.

---

## Breaking Changes Validation

None documented, none found. Unset mode passes no new flag and the existing 41 roadmap-tick tests pass unchanged.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (3)

**Issue: a partial two-file write is reported as `unreadable` and routed to a hand tick (T341-QA-1)**
- **Severity**: MEDIUM
- **Category**: Reliability
- **Observation**: path mode writes the log, then the roadmap. With the roadmap directory not writable, the engine answered `unreadable` (exit 1) with one log row on disk and the row not ticked. Step 4 (`skills/develop-next/SKILL.md:1000`) reads every exit 1 as "it wrote nothing, and the operator ticks by hand".
- **Control**: the same fixture with the directory writable again: an automated re-run answered `ticked`, still one log row.
- **Impact**: a hand tick after this HALT adds a second Change Log row.
- **Recommendation**: a distinct reason for a write that fails after an earlier write landed, routed to a re-run.
- **Origin**: code-review CR-1 (confidence high), reproduced by QA.

**Issue: `--change-log` outside the repository is accepted and written (T341-QA-2)**
- **Severity**: MEDIUM
- **Category**: Security / Reliability
- **Observation**: `--change-log /tmp/<dir>/h.md` answered `ticked`, `changeLogFile: ../tmp.<dir>/h.md`, and appended the row to that file. `path.resolve(repoRoot, value)` takes an absolute value as is, and nothing checks containment.
- **Impact**: the configuration reference says "relative to the repository root"; `tick-in-pr.js` already refuses the same path; the push arm writes both files and then fails at `git add`.
- **Recommendation**: refuse a value resolving outside the repository root (after realpath) before reading or writing.

**Issue: Q1 unmet for the write-order mutation (T341-QA-3)**
- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: see the Q1 record. The crash-state test writes the crash state with `writeFileSync`, so no write order can turn it red.
- **Recommendation**: let the engine produce the crash (an unwritable roadmap directory), then restore and re-run.

### LOW Severity Issues (1)

**T341-QA-4** — `findChangeLog` stops at the first Change Log heading while `countChangeLogs` counts only headings with a table. A file with a prose "## Change Log" and then a tabled one is refused `no-change-log` with a message saying the file has no such heading. Reproduced; fails closed. Origin: code-review CR-3 (confidence medium), reproduced by QA.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 1

No bug report files: the four findings go to `/qa-fix` through the gate this cycle.

---

## NFR Assessment

### Performance — PASS
P1 is not applicable. Unset mode keeps one read and one write.

### Reliability — CONCERNS
T341-QA-1. The log-first order itself is right: the automated re-run after a crash adds no second row.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: reasoned
- **Probes executed**: 10 (run record `totals.executed`; `escaped: 0`)
- Boundary: true, the `--change-log` path input. `boundary_signals: ["refused", "is refused"]` from `probe-boundary-signals.mjs`.
- Probe run: `security-probe.mjs --sink path --entry 'cli:shared/resources/roadmap-tick.js' --argv '[…,"--change-log","{input}"]' --fixture-setup .summaries/probe-setup.sh --fixture-copy skills/develop-next/scripts/select-next.mjs --fixture-copy skills/develop-next/references/doc-id.js`. Verdict `unverifiable`, reason `rejects-every-input`: the 8 hostile cases were rejected, but so were the 3 legitimate ones, because every corpus path names a file the fixture does not hold, and the engine answers `unreadable`. The run cannot tell a refusal from a missing file, so it is not counted as measured. The record and the fixture script sit under `.summaries/`, which is gitignored.
- The hand reproduction (T341-QA-2) is the evidence for the verdict.

### Maintainability — PASS
One marker builder (`tickedRowLine`); call sites held by a population test with floors. Two advisory cleanups (CR-4, CR-5).

---

## Code Review

Reviewer: one read-only Explore subagent over the whole branch diff (first review). All five anchors `ok` (`finding-anchors.js`, rev HEAD).

**Correctness bugs (3):**
- [medium/high] `shared/resources/roadmap-tick.js:759` — a failed roadmap write after the log write returns `unreadable`, and Step 4 calls that state "wrote nothing" → a distinct reason and a re-run route. **Promoted: T341-QA-1** (reproduced).
- [medium/medium] `skills/develop-batch/SKILL.md:51` — the configuration table has no `developNext.roadmapChangeLog` row. Partly refuted: Step 3 names the key as the placeholder's source inline (`:662-663`), so the placeholder has a source. Advisory; in `recommendations.future`.
- [low/medium] `shared/resources/roadmap-tick.js:243` — `findChangeLog` and `countChangeLogs` disagree on which headings count. **Promoted: T341-QA-4** (reproduced, 5d).

**Cleanups (2):**
- `shared/resources/tick-in-pr.js:167` — a bad `--log-file` produces an error naming `--file`.
- `shared/resources/roadmap-tick.js:459` — `countChangeLogs` runs twice on the refusal path; `tickedRowLine(rowLine, { ...opts, wording: opts.wording })` copies a field onto itself.

**QA's own finding:** T341-QA-2 (containment), found while probing the boundary.

**Step 4b** (`qa-execute-snippets.mjs --diff-base $(git merge-base origin/develop HEAD) --copy-as skills:.agents/skills`):
- `skills/develop-next/SKILL.md`: changed 6 blocks, 0 executed, all `mutating` (lines 156, 436, 747, 869, 975, 1005; deny-list `git push` / `rm -rf`). 26 blocks in the file, all refused as mutating (`no-executable-blocks`). Shells: bash, zsh.
- `skills/develop-batch/SKILL.md`: changed 1 block, 0 executed, `mutating`. 14 blocks.
- Finding `changed-blocks-not-executed` on both. Each changed block is run by a committed test under bash and zsh: 156 by `merge-delete-branch-guard.test.mjs`; 436, 869 by `tick-in-pr-blocks.test.mjs`; 975, 1005 and develop-batch's commit block by `roadmap-tick-call-sites.test.mjs`. Block 747 (the in-PR refusal block) is run only in unset mode; its `--log-file` arm is held at engine level (advisory, `recommendations.future`).

---

## Regression Testing

| Area | Result |
| --- | --- |
| roadmap-tick unset mode (41 pre-existing tests) | PASS |
| tick-in-pr (23 pre-existing) | PASS |
| tick-in-pr block runs (22 pre-existing) | PASS |
| merge-delete-branch-guard (Step 0.1 b) | PASS (fast gate iteration 2) |
| Full suite, CI=true | PASS — 9368/9371, 0 fail (3 skipped) |

---

## Test Artifacts

### Files Reviewed
`shared/resources/roadmap-tick.js`, `shared/resources/tick-in-pr.js`, `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, `docs/reference/configuration.md`, `CHANGELOG.md`, the five test files named above.

### Test Commands Executed
```bash
command node --test --test-reporter=tap shared/resources/tests/roadmap-tick.test.mjs        # 53/53
command node --test --test-reporter=tap shared/resources/tests/tick-in-pr.test.mjs          # 27/27
command node --test --test-reporter=tap shared/resources/tests/roadmap-tick-call-sites.test.mjs  # 5/5
npm run -s validate -- skills/develop-next/ ; npm run -s validate -- skills/develop-batch/
npm run -s bundle:check
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.341   # cites (task 341)
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 986   # pending
command node .agents/skills/qa-task/references/finalise-delta.js docs-only --base eba4f9cde --head HEAD --json  # tree-equivalent
```

### Coverage Report
Not measured (the repository runs `node --test` without a coverage tool).

---

## Recommendations

### Immediate Actions (Blocking)
1. T341-QA-1 — distinct reason for a partial write; Step 4 routes it to a re-run.
2. T341-QA-2 — refuse a `--change-log` path outside the repository.
3. T341-QA-3 — let the crash-state test produce the crash through the engine.

### Short-term Actions (Non-Blocking)
1. T341-QA-4 — one heading rule for `findChangeLog` and `countChangeLogs`.
2. CR-2 config-table row, CR-4, CR-5; a block run of the refusal block in path mode; probe cases that exist in the fixture.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: three medium findings, no high; every functional criterion holds; Q1 4/5.
**Quality Score**: 70/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T341-QA-1, -2 and -3 fixed and re-gated.

---

**QA Report**: co-located at `task.341.qa.1.roadmap-tick-change-log-mode.md`
**Gate File**: co-located at `task.341.gate.1.roadmap-tick-change-log-mode.yml`
**Next Steps**: `/qa-fix` for the four open findings, then QA cycle 2.
