# QA Report: Task 350 - develop-next pins every force-push lease to the SHA it checked

**Task**: [task.350.develop-next-pinned-lease.md](./task.350.develop-next-pinned-lease.md)
**Gate File**: [task.350.gate.1.develop-next-pinned-lease.yml](./task.350.gate.1.develop-next-pinned-lease.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-04
**Testing Completed**: 2026-12-04
**Gate Status**: WAIVED (was CONCERNS; QA-1 waived by the owner, 2026-12-04)

---

## Executive Summary

The change pins develop-next Step 3's two force-pushes, and every recovery command its HALTs print, to
an explicit SHA. Both pins are held by committed race tests, and QA reproduced each test going red when
its pin is reverted. The gate is CONCERNS for one reason: the changed blocks refuse on repository
state, so they are a boundary, and no probe-engine form reaches them. The `fence:` form takes only the
first bash block under a heading, and these blocks are the third and the ninth under
`## Step 3 — Merge the green PR`. That is the zero-guard finding QA-1.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — on QA-1 (reach the blocks with the probe engine, or record the DoD override).

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3 checked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1024)

### Testing Approach

- [x] Automated Testing (`tick-in-pr-blocks.test.mjs`, `ci:fast`)
- [x] Regression Testing
- [x] Security Review (boundary rule)
- [x] Code Review (Step 3b subagent)

### Review Methodology

Direct tools (small task, 3 phases, low risk), plus one read-only Explore subagent for the Step 3b
diff review. Diff review: code review (the change set holds a `.mjs` test and runnable `SKILL.md`
prose). Reviewer dispatched and returned in 93603 ms (completion notice `duration_ms`).
Run-level args: the orchestrator passed no `code_review_blocking` / `record_criteria` tokens in this
invocation; QA resolved them as the Step 5 dispatch would (`code_review_blocking=true`;
`finalise-record-preflight.js check` → `listed: []`, nothing extra to write).

CI on e31084b2a2d6: pending

Step 4b (`qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base>
--copy-as skills:.agents/skills --json`): **changed blocks 2 — executed 0, runnable 0, placeholder 0,
mutating 2** (`:454` and `:785`, both `deny-list: git push`). File-level: 26 blocks, all refused as
mutating (`no-executable-blocks` note). Finding `changed-blocks-not-executed` (bug, medium
confidence, advisory): the snippet step cannot run a block that pushes. The committed block tests
(`tick-in-pr-blocks.test.mjs`, `bind(blocks().tick|refusal)`) extract and run these two blocks as
written against scratch repositories, under bash, on every PR. That is the execution evidence for
them.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: pin the tick block | PASS | Verified | `LEASE=$(git rev-parse "origin/$BRANCH")` at the divergence guard (`skills/develop-next/SKILL.md:487`); guard, both listings, stale push (`:518`) and every HALT read `$LEASE` |
| Phase 2: pin the refusal block | PASS | Verified | push and HALT pinned to `$SHA` (`:822–823`) |
| Phase 3: tests and docs | PASS | Verified | 2 race tests, 4 assertions moved, prose sentence, CHANGELOG |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| F1 | No bare `force-with-lease` in develop-next SKILL.md | PASS | `grep -nE 'force-with-lease(=[^:"]*\| *"?\$BRANCH"? )' skills/develop-next/SKILL.md` → no match; every occurrence names `<branch>:<sha>` |
| F2 | Stale-arm race refused, outside commit survives, recovery refused | PASS | test "pre-tick `stale` push: a push to the branch after the guard is refused…" (`tick-in-pr-blocks.test.mjs`) |
| F3 | Same for the refusal block | PASS | test "refusal block push: a push to the branch after the tick is refused…" |
| F4 | Existing `:308` / `:656` flows unchanged | PASS | the file's 34 pre-existing tests pass (36/36 total) |
| P1 | No new fetch | PASS | diff adds one `git rev-parse` (local) and no `fetch`/network call — read from the diff |
| Q1 | Each push site mutation-proved; QA report names the test | PASS | see Code Review → mutation-proven lines |
| Q2 | `test:remote` plain and `CI=true`; `bundle:check`; `quick_validate` | PASS | `npm run test:remote` → 9517 tests, 0 fail; `CI=true npm run test:remote` (.249, QA cycle 1) → 9517 tests, 9514 pass, 0 fail, 3 skipped, exit 0; `npm run bundle:check` → 129 skills, 0 problems; `quick_validate skills/develop-next` → ✓ |
| M1 | CHANGELOG `[Unreleased]` cites `(task 350)` | PASS | `changelog-cites.sh task.350` → `cites (task 350)`, rc 0 |

Criteria drift: `criteria-drift.js --base-from-review develop` → `clean` (base `reviewed-blob`).

---

## Breaking Changes Validation

None documented, none found. With no outside push both flows behave as before (F4).

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue QA-1: no probe-engine form reaches the changed refusal blocks**
- **Severity**: MEDIUM
- **Category**: Security (boundary rule, zero-guard)
- **Observation**: The tick block (`skills/develop-next/SKILL.md:454`) and the refusal block (`:785`)
  refuse or HALT on repository state, which the boundary rule classes as a boundary
  (`finalise-dod-security-prompt.md` Step 1b, repo-state signal). The `fence:` form runs only the
  first bash block under a heading; under `## Step 3 — Merge the green PR` that is the block at
  `:408`. `cli:`/`shell-argv:` need a script, and these are inline prose. So `probes_executed: 0`.
- **Impact**: `/finalise` Step 3b.1's zero-guard fails the security check on this shape and HALTs the
  run for an override.
- **Recommendation**: make the blocks reachable (for example their own headings, so `fence:` with
  `--bind` takes them and probes the input guard, as task.336's DoD did for develop-batch), or record
  the DoD override, citing the two committed race tests that execute the refusal itself.
- **Priority**: P2

### LOW Severity Issues (0 in the gate)

Code review CR-1 (low/medium, advisory) is listed under Code Review.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0

---

## NFR Assessment

### Performance — PASS
One local `git rev-parse` added; no fetch or network call (P1).

### Reliability — PASS
A concurrent push is now refused instead of overwritten, and the printed recovery is refused too
(F2, F3). State is kept for the owner on refusal (`tickCommit` kept).

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: reasoned
- **Probes executed**: 0
- The refusal is held by execution in two committed race tests, but no probe-engine form reaches the
  blocks (QA-1). `boundary: true`; `boundary_signals: ["refused","is refused"]`.

### Maintainability — PASS
One stated rule, matching develop-batch. CR-2 (duplicated race helpers) is a cleanup.

---

## Code Review

Reviewer: `references/code-review-prompt.md`, full branch diff (first review). Anchors:
`finding-anchors.js` → `ok` for both.

**Correctness bugs (1):**
- [low/medium] `skills/develop-next/SKILL.md:823` — the HALT names two causes for a refused push
  (network/auth, or someone pushed). A server-side refusal (`receive.denyNonFastForwards`, branch
  protection) leaves origin at `$SHA` and refuses the pasted recovery too, so the message sends the
  owner to review commits nobody pushed; `:525` has the same wording → tell the owner to check
  `git ls-remote origin $BRANCH` first and name protection as a third cause. Not reproduced by
  execution; advisory, routed to `recommendations.future`.

**Cleanups (1):**
- `shared/resources/tests/tick-in-pr-blocks.test.mjs:263` — `raceOnPush`/`runRecovery` repeat
  develop-batch's helpers in `tick-in-pr-batch-blocks.test.mjs` → move both into one shared test module.

**Boundary:** `boundary: true` — the tick and refusal blocks refuse on repository state.
`probes_executed: 0`, `escaped: 0`: no form reaches them (QA-1).

**Mutation proofs (QA, this cycle)** — snapshot with `cp`, Edit, run, Edit back, `cmp` empty:

mutation-proven: tick-block stale push `--force-with-lease="$BRANCH:$LEASE"` → bare `"$BRANCH"` → "pre-tick `stale` push: a push to the branch after the guard is refused, nothing ticked, and the printed recovery cannot delete it either (task.350)" → covered
mutation-proven: refusal push `--force-with-lease="$BRANCH:$SHA"` → bare `"$BRANCH"` → "refusal block push: a push to the branch after the tick is refused, the state kept for the owner, and the printed recovery cannot delete it either (task.350)" → covered

Each run: 35 pass / 1 fail (exactly the named test). Baseline after restore: 36/36.

---

## Regression Testing

| Area | Result |
| --- | --- |
| develop-next tick/refusal blocks (`tick-in-pr-blocks.test.mjs`, 36 tests) | PASS |
| Full fast gate (`npm run ci:fast` on .249) | PASS — 9517 tests, 0 failed |
| develop-next skill validation (`npm run validate -- skills/develop-next/`) | PASS |

---

## Test Artifacts

### Files Reviewed
- `skills/develop-next/SKILL.md`
- `shared/resources/tests/tick-in-pr-blocks.test.mjs`
- `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs
npm run test:remote                    # ci:fast, plain
CI=true npm run test:remote            # Q2
npm run validate -- skills/develop-next/
bash .agents/skills/qa-task/references/changelog-cites.sh task.350
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
```

### Coverage Report
Not measured (prose and test-only change; no coverage tool in this lane).

---

## Recommendations

### Immediate Actions (Blocking)
1. QA-1 — reach the blocks with a probe form, or record the DoD override.

### Short-term Actions (Non-Blocking)
1. CR-1 — HALT wording: name branch protection as a cause, check `ls-remote` first.
2. CR-2 — share the race helpers between the two block-test files.

---

## Waiver — 2026-12-04

The owner (Lorien Gamaroff) chose to waive QA-1 rather than restructure Step 3 or extract a script:
the refusal is executed on every PR by the two committed race tests, each mutation-proved above, and
no probe-engine form reaches a block inside the Step 3 numbered list. The gate moved CONCERNS →
WAIVED in place (`waiver.active: true`, reason and approver recorded). The waiver is also the
recorded override for `/finalise` Step 3b.1's zero-guard on these blocks. Follow-up routed to the
gate's `recommendations.future`: a `fence:` block selector.

## Final Assessment

**Gate Status**: WAIVED (decided CONCERNS; QA-1 waived)
**Rationale**: The fix is correct and each pin is held by a committed test that QA saw go red. One
medium finding: the boundary has no engine probe.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: QA-1 resolved.
