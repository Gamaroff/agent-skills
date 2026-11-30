# QA Report: Task 323 - The QA loop's globs have a command, and a skill load leaves a record

**Task**: [task.323.pipeline-inputs-and-loads-have-a-check.md](./task.323.pipeline-inputs-and-loads-have-a-check.md)
**Gate File**: [task.323.gate.1.pipeline-inputs-and-loads-have-a-check.yml](./task.323.gate.1.pipeline-inputs-and-loads-have-a-check.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: CONCERNS

---

## Executive Summary

This is the first review of PR #978 at head `62645f535`. The change builds and its tests pass, the three lock changes are each mutation-proven, and bundle, shellcheck and validate are clean.

Two medium findings hold the gate at CONCERNS:

- QA reproduced that `loaded` passes a stale load when the pause time is not written in whole-second UTC.
- A success criterion was reworded after review with no approver.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (4/4, every box ticked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#978, OPEN)

### Testing Approach

- [x] Automated Testing (unit, wiring)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

- **Approach**: direct tools plus one read-only Explore code reviewer. The task is medium risk with four phases.
- **Diff review**: code review. The reviewer was dispatched at 09:26:43Z and returned after 139818 ms (`duration_ms`). It covered the `shared/resources/` sources and the tests. The bundled `skills/*/references/` copies and `docs/tasks/**` were left out.
- **Mutation proofs**: run in a scratch worktree (`git worktree add --detach`) after the reviewer returned. The worktree was removed afterwards, and `git status --porcelain` matched the state at the start of the step.
- `CI_SUMMARY=CI on 62645f535059: pending`
- **Step 4b**: the engine ran on 7 changed docs. The changed blocks are 2 in `develop-pipeline-step-5-6-qa-loop.md` and 1 in `skill-resolution.md`. All three are classified `mutating`, so none ran (`changed-blocks-not-executed`).
  - The two QA-loop blocks are executed by committed tests in bash and zsh: `qa-loop-route-block-wiring.test.mjs` (route block) and `qa-narrowing-offer-wiring.test.mjs` (narrowing block).
  - The `skill-resolution.md` block is a call example, and `skill-resolution.test.mjs` drives the CLI form it shows.
  - `develop-pipeline-step-7-finalise.md` reports `zero-blocks-executed` (2 placeholder and 10 mutating blocks, none of them changed by this diff).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: The globs | PASS | Verified | `qa-test-globs.js` + 21 cases; both blocks bind in their own first statement; route-block test added |
| Phase 2: The load record | CONCERNS | Verified | Record written and read; T323-QA-1 and T323-QA-3 in the pause-time handling |
| Phase 3: The rule and the checklists | PASS | Verified | Step 7, Step 8 and develop-bug Step 7 name `loaded` |
| Phase 4: Records and bundle | PASS | Verified | CHANGELOG `[Unreleased]` cites task 323; `bundle:check` 0 problems |

**Overall Phase Completion**: 4/4 phases complete, 1 with concerns

---

## Success Criteria Verification

**Functional Criteria:**

| Criterion | Status | Evidence |
| --- | --- | --- |
| Every shape of the globs table holds in a test that drives the CLI | PASS | `shared/resources/tests/qa-test-globs.test.mjs`, 21 cases |
| Both QA-loop blocks bind the value by the command; neither table asks for a hand-made one | PASS | Both wiring tests assert that a hand-typed environment value is ignored |
| Existing narrowing-wiring cases keep their outcomes | UNVERIFIED (wording) | The outcomes hold (13 pass), but the criterion was reworded without an approver: T323-QA-2 |
| Every row of the load-record table holds | CONCERNS | 18 cases pass. The rows hold for whole-second UTC times, but not for other pause-time forms (T323-QA-1) |
| Step 7's and Step 8's checklists name a command that exits non-zero with no record | PASS | `loaded` returns `not-recorded` exit 1 (`skill-resolution.test.mjs`) |

**Code Quality Criteria:**

| Criterion | Status | Evidence |
| --- | --- | --- |
| Reverting each of the three lock changes alone turns a named test red | PASS | Record below (§ Code Review, mutation proofs) |
| `npm run test:remote` passes | PASS (Step 3) | `ci:fast` on .249 was green, 9,168 pass, at `7d5fd74e8`; the head adds only the report commit |
| `npm run bundle:check` passes; `shellcheck` on `advance-pipeline-lock.sh` | PASS | `bundle freshness: 129 skill(s) checked, 0 problems`; shellcheck rc 0 |
| `npm run validate -- skills/develop-bug/` passes | PASS | `✓ develop-bug`, rc 0 |

**Migration:** CHANGELOG `[Unreleased]` cites task 323 (`changelog-cites.sh` → `cites (task 323)`), and `docs/reference/configuration.md` describes the block-list form. PASS.

**Criteria drift:** `criteria-drift.js` returned `clean` with base `review-commit` (`7d5fd74e8`, `exact: false`). That reading is wrong.

- The review stamp's `reviewed_blob` (`ce9af07e…`) is not in the object store, so the engine fell back to the implementation commit, which already holds the rewording.
- Measured against the merge base instead (`git show $(git merge-base origin/develop HEAD):<doc>`), only Functional #3 changed:

```diff
< - [ ] The existing cases of `qa-narrowing-offer-wiring.test.mjs` pass unchanged
> - [ ] The existing cases of `qa-narrowing-offer-wiring.test.mjs` keep their outcomes. Their globs now come from `skills-config.yaml`, not the environment (changed in development: each block is its own shell)
```

---

## Breaking Changes Validation

None declared. `qa.testArtifactGlobs` was read from an environment value the agent typed in. It is now read from `skills-config.yaml`, which is the documented home of that key. An inline-list value is now refused rather than misread, and the QA loop continues with a stderr line. **Overall**: PASS.

---

## Issues Found

### MEDIUM Severity Issues (2)

**Issue: a non-whole-second pause time lets a stale load read as recorded (T323-QA-1)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `judgeLoaded` filters pause times through `isTime` and then compares them as strings, so any other form is ignored. Reproduction (`judgeLoaded` with a load at `2026-11-10T00:00:05Z`):

  | `last_pause_at` / `paused` | Result |
  | --- | --- |
  | `2026-11-10T00:00:09Z` (control) | `not-recorded` |
  | `2026-11-10T00:00:09.123Z` | `recorded` |
  | `2026-11-10T02:00:09+02:00` | `recorded` |
  | `paused: {reason: "compact"}` (no `at`) | `recorded` |

- **Impact**: the Step 7 and Step 8 checks pass on a load made before a compaction if any writer stamps the pause in another time form.
- **Recommendation**: compare as epochs, and treat a pause that is present but cannot be parsed as invalidating.
- **Priority**: P1

**Issue: a success criterion was reworded with no approver (T323-QA-2)**
- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: see Criteria drift above.
- **Impact**: finalise's AC check fails a reworded criterion that has no approver, so the run will stop there for the owner.
- **Recommendation**: the owner approves or rejects the new wording. This cannot be fixed in code.
- **Priority**: P1

Bug reports for T323-QA-1 and T323-QA-2 are tracked in the gate and in this report. qa-fix handles T323-QA-1 directly, and T323-QA-2 is an owner decision, so neither has a separate bug file.

### LOW Severity Issues (1)

**T323-QA-3**: `clear_pause` writes `last_pause_at: null` when the paused mark has no `at`. Reproduced on a scratch lock: `{last_pause_at:"2026-11-10T00:00:09Z", paused:{reason:"compact"}}` becomes `last_pause_at: null` after `--clear-pause`. The control, with `paused.at`, keeps the new time.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
One small JSON read and write per load. Not measured; the criterion says not applicable.

### Reliability — CONCERNS
T323-QA-1 and T323-QA-3: pause times that are malformed or missing fail open.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 10 (from the run record's `totals.executed`), escaped 0.
- **Boundaries**:
  - `qa-test-globs.js` refuses a config that has the wrong shape.
  - `judgeLoaded` compares pause times.
- **Probe run**: the engine ran the `path` sink against `--root`:
  - Command: `security-probe.mjs --sink path --entry 'cli:shared/resources/qa-test-globs.js' --argv '["--root","{input}","--json"]'`
  - Record: `task.323.qa.1.security.run.json`
  - Result: `present-but-inert`. Four hostile cases were accepted (`dot-dot-relative`, `encoded-traversal`, `symlink-escape`, `prefix-not-boundary`), and `null-byte` was declined.
- **Why the accepts are not findings**: `--root` names the repository to read and promises no containment, so a caller-chosen directory being read is the contract.
- **Config shape**: no corpus sink models it. The 21 committed cases in `qa-test-globs.test.mjs` hold it. Hand runs do not count toward `probes_executed`.
- **Verdict**: `reasoned`. The probed sink is not the boundary that matters.
- **Criteria signals**: `boundary_signals: []` (`probe-boundary-signals.mjs`).

### Maintainability — PASS
There is one reader for the globs, and the record is documented in `skill-resolution.md` § The record. Shellcheck is clean.

---

## Code Review

Five findings from the reviewer, all with `anchor_check: ok`. With `code_review_blocking=true`, CR-1 enters the gate because it is high confidence. CR-2 enters because QA reproduced it (5d).

**Correctness bugs (4):**
- [medium/high] `shared/resources/skill-resolution.js:244`: a non-whole-second or missing pause time is dropped, so a stale load reads `recorded`. Promoted as **T323-QA-1** (origin: code-review, reproduced by QA).
- [low/medium] `shared/resources/advance-pipeline-lock.sh:622`: a paused mark with no `at` nulls `last_pause_at`. Promoted as **T323-QA-3** (origin: code-review, reproduced by QA).
- [low/medium] `shared/resources/skill-resolution.js:135`: `check` uses `--root`, while the Step 7 and Step 8 `loaded` calls use the cwd. Advisory, not reproduced; recorded in `recommendations.future`.
- [low/medium] `shared/resources/skill-resolution.js:171`: an unparseable lock is silent in `check` and reads `no-lock` in `loaded`. Advisory.

**Cleanups (1):**
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md:776`: when the classifier throws, the route block echoes `ROUTE=`. Fall back to `continue`.

**Probes that found nothing**:
- `--clear-pause` output does not leak into the `check` stdout JSON.
- The temp file is written `wx` at mode 0600 in the lock's directory, then renamed.
- Both QA-loop blocks behave the same in bash and zsh.
- No shipped doc still says "Do not run the check".

**Mutation proofs** (the record for criterion "Reverting each of the three lock changes alone turns a named test red"). Each mutation was edited by hand in a scratch worktree, checked to have applied by count, run, and reverted. The baseline was green between mutations, and after the last one `cmp` against the snapshot printed nothing.

```markdown
mutation-proven: clear_pause `.last_pause_at = .paused.at | del(.paused)` → `del(.paused)` → advance-pipeline-lock.test.sh "[bash] t323: clear_pause keeps last_pause_at" and "[zsh] …" (247/249); skill-resolution.test.mjs #13 "load record: check, a pause, the pause cleared → not-recorded (last_pause_at kept)" and #14 "load record: a pause, then check while the mark is set → recorded; mark gone, snapshot consumed" → covered
mutation-proven: --restore `del(…, .waiting_on, .skill_loads)` → without `.skill_loads` → advance-pipeline-lock.test.sh "[bash] t323: restore drops skill_loads" and "[zsh] …" (247/249); skill-resolution.test.mjs #17 "load record: check, a halt, --restore → not-recorded" → covered
mutation-proven: finalise hold `jq 'del(.skill_loads.finalise)'` → `jq '.'` → advance-pipeline-lock.test.sh "[bash] t323: gaps hold drops the finalise record" and "[zsh] …" (247/249); skill-resolution.test.mjs #18 "load record: check finalise, then a hold on a DoD with gaps → not-recorded" → covered
```

All three proofs are `covered`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `advance-pipeline-lock.test.sh` (bash + zsh) | PASS, 249/249 |
| skill-resolution, qa-test-globs, both wiring tests, lock-fields parity | PASS, 79/79 |
| Fast gate (`ci:fast`, Step 3, `7d5fd74e8`) | PASS, 9,168 pass, 0 fail |

---

## Test Artifacts

### Files Reviewed
`shared/resources/qa-test-globs.js`, `shared/resources/skill-resolution.js`, `shared/resources/advance-pipeline-lock.sh`, `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, `shared/resources/develop-pipeline-step-7-finalise.md`, `shared/resources/develop-pipeline-step-8-commit.md`, `shared/resources/skill-resolution.md`, and the tests.

### Test Commands Executed
```bash
command node --test shared/resources/tests/qa-test-globs.test.mjs shared/resources/tests/skill-resolution.test.mjs evals/shared/tests/qa-narrowing-offer-wiring.test.mjs evals/shared/tests/qa-loop-route-block-wiring.test.mjs evals/shared/tests/qa-loop-lock-fields-parity.test.mjs
bash shared/resources/advance-pipeline-lock.test.sh
npm run validate -- skills/develop-bug/
shellcheck shared/resources/advance-pipeline-lock.sh
npm run bundle:check
```

### Coverage Report
Not collected: the repository has no coverage tool on these suites.

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix T323-QA-1: compare pause times as epochs, and invalidate on a pause that cannot be parsed.
2. Get an owner decision on criterion Functional #3 (T323-QA-2).
3. Fix T323-QA-3: `.last_pause_at = (.paused.at // .last_pause_at)`.

### Short-term Actions (Non-Blocking)
1. `criteria-drift.js`: when the stamped `reviewed_blob` cannot be read, do not fall back to the implementation commit.
2. CR-3, CR-4, CR-5, as listed in the gate.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings: a reproduced fail-open in `loaded` and an unapproved change to a criterion.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T323-QA-1 fixed; the owner decides on criterion Functional #3.

---

**QA Report**: co-located at `task.323.qa.1.pipeline-inputs-and-loads-have-a-check.md`
**Gate File**: co-located at `task.323.gate.1.pipeline-inputs-and-loads-have-a-check.yml`
**Next Steps**: `/qa-fix` for T323-QA-1 and T323-QA-3; the owner decides on T323-QA-2.
