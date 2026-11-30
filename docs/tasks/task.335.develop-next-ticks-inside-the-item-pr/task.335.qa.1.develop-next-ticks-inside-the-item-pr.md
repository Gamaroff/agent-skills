# QA Report: Task 335 - develop-next ticks inside the item PR

**Task**: [task.335.develop-next-ticks-inside-the-item-pr.md](./task.335.develop-next-ticks-inside-the-item-pr.md)
**Gate File**: [task.335.gate.1.develop-next-ticks-inside-the-item-pr.yml](./task.335.gate.1.develop-next-ticks-inside-the-item-pr.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Testing Completed**: 2026-11-30
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 1 (first review) covered PR #983, head `fa4125dc9`. All five phases are delivered, and 412 targeted tests pass. Three medium findings are open:

- A run-state write after the merge marks `ticked: true` on in-task-pr paths that committed no tick (T335-CR-1).
- No security probe was executed against the `tick-in-pr.js` boundary (T335-QA-1).
- The Step 4 in-task-pr routing is verified only by reading (T335-QA-2).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete (status `ready-for-review`)
- [x] All implementation phases completed (24/24 boxes)
- [x] Tests passing
- [x] Breaking changes documented (none: `in-task-pr` is opt-in)
- [x] Code on feature branch with open PR (#983, OPEN)

### Review Methodology

- **Approach**: direct tools. The task is medium risk with 5 phases, so one Explore subagent ran the diff review.
- **Diff review**: code review, using the whole branch diff against `origin/develop` (first review). It was dispatched at 10:53Z and returned at 10:57Z (`duration_ms` 129359). Bundled `skills/*/references/` copies were skipped; their `shared/resources/` sources were reviewed. Anchor check: `ok` (3/3 findings `ok`).
- **CI**: `CI_SUMMARY=CI on fa4125dc9772: pending`.
- **Step 4b**:
  - `skills/develop-next/SKILL.md`: the change touched 3 blocks (lines 400, 417, 680). All 3 were refused as mutating: line 400 for `node` (fail-closed), lines 417 and 680 for `git push`. None executed, so the engine reports `changed-blocks-not-executed`.
  - All 3 blocks are executed by the committed `shared/resources/tests/tick-in-pr-blocks.test.mjs` (8 tests): it extracts them from SKILL.md and runs them under `bash -u` against a temp repo with the real engines.
  - `skills/develop-batch/SKILL.md`: the change touched 1 block (line 654), refused for `node`. No committed test runs it (advisory, see Recommendations).
  - Both files also report `no-executable-blocks`: 25 and 14 blocks respectively, all correctly refused as mutating. zsh is available.
- **Standards-named validation**: `quick_validate.py skills/develop-next` passes; `quick_validate.py skills/develop-batch` passes. `npm run validate` was not run separately: it takes one directory and is covered by `quick_validate.py` per skill.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0: pre-merge wording | PASS | Verified | roadmap-tick +8, registry-tick +3, select-next +2 tests |
| Phase 1: `tick-in-pr.js` | PASS | Verified | 22 tests. CR-2 and CR-3 are advisory |
| Phase 2: push-policy site | PASS | Verified | `tick-in-pr` row with rule `reader`; the push-policy suite enumerates it |
| Phase 3: develop-next SKILL.md | CONCERNS | Partial | T335-CR-1 (the merge-success write); T335-QA-2 (Step 4 routing untested) |
| Phase 4: fallbacks, docs, release | PASS | Verified | develop-batch route; configuration, workflows and runbook updated; CHANGELOG `[Unreleased]` |

**Overall Phase Completion**: 4/5 PASS, 1 CONCERNS

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| F1 | One PR whose last commit is the tick; no `docs/<roadmap>-tick-<id>` branch | The tick commit is the PR head: `tick-in-pr-blocks.test.mjs` "the tick block on `none`…". "No docs branch" rests on Step 4's in-task-pr paragraph (SKILL.md:786-793), which was verified by reading; no test drives it | unverified (T335-QA-2) |
| F2 | Registry item carries `PR #N accepted`; the selector passes it over after merge | `tick-in-pr.test.mjs` "registry arm, end to end…"; `select-next.test.mjs` "task.335: a row whose notes cell reads `PR #N accepted`…" | PASS |
| F3 | No `merged` text under in-task-pr; push/pr byte-identical | `roadmap-tick.test.mjs` "--wording accepted writes…" and "the default wording is byte-identical…"; `registry-tick.test.mjs` "annotate --wording accepted writes…" | PASS |
| F4 | `already` for a complete tick in either wording | `roadmap-tick.test.mjs` "cross-wording idempotency…" | PASS |
| F5 | Three resume states and two concurrent PRs → one tick per item, no duplicate version | `tick-in-pr.test.mjs` "resume after the tick commit…" and "two concurrent item PRs" (with and without a Version column); `tick-in-pr-blocks.test.mjs` "the tick block on a resume (`on-branch`)…". The probe answers `on-branch-unpushed` and `uncommitted` are unit-tested | PASS |
| F6 | Every resume case → one Change Log row, at most one tick commit | Same tests as F5 assert one row on the base | PASS |
| F7 | Epic-integration, develop-batch, merged-without-tick → `pr` route, with the reason named | `tick-in-pr.test.mjs` "route: … an epic-integration PR or develop-batch → pr with its why…". Merged-without-tick goes through Step 4 prose, which no test drives. CR-1 also bears on it: a crash after the merge skips Step 4 | unverified (T335-QA-2, T335-CR-1) |
| F8 | push/pr unchanged; `tick-pr` and `push-policy` suites pass | push-policy suite green (412 targeted tests). Full gate on `c1e4fc399`: 9,324 pass, 0 fail. `fa4125dc9` changes docs only (2 files, the task doc and the report) | PASS |
| P1 | One PR and one gate run per item | Structural: the tick is the item branch's last commit (SKILL.md:390-462) | PASS |
| P2 | The un-rebased tick commit changes exactly one file | `drop` tests ("refuses a commit that touches more than the file") and the `needs-rebase` `fresh` test | PASS |
| P3 | BLOCKED waits; DIRTY/BEHIND triggers exactly one retick | `tick-in-pr.test.mjs` "refusal (GitHub)…"; `tick-in-pr-blocks.test.mjs` "refusal BLOCKED → WAIT…" and "refusal DIRTY … a second refusal HALTs" | PASS |
| P4 | Rebase only on `stale` | `tick-in-pr.test.mjs` "needs-rebase: the base moved only elsewhere → fresh…" | PASS |
| Q1 | `npm run test:remote` passes, also under CI=true | `CI=true npm run test:remote` on the LAN server, head `c1e4fc399`: TEST_EXIT=0, 9,327 tests, 9,324 pass, 3 skipped. Recorded in the implementation report. HEAD differs only in the task doc and the report | PASS |
| Q2 | bundle:check clean; quick_validate passes | `quick_validate.py` passes for develop-next and develop-batch (this cycle). `bundle:check` clean at Step 3 | PASS |
| Q3 | Each fix mutation-proved | 15 development mutations (see the implementation report, `dev-only` for this cycle). One QA spot check, `covered`, is listed below | PASS |
| M1 | configuration.md documents in-task-pr, its fallbacks and the row template | `docs/reference/configuration.md` diff | PASS |
| M2 | CHANGELOG `[Unreleased]` entry | `changelog-cites.sh task.335` → `cites (task 335)` | PASS |
| M3 | Runbook and workflow docs no longer say the tick always follows the merge | Diffs in `workflows.md`, `unattended-overnight-runs.md` and the roadmap template | PASS |

**criteria-drift**: `clean` (base `reviewed-blob`).
**record_criteria**: `listed` is empty, so there are no extra records to write.

---

## Breaking Changes Validation

None. `tickVia: in-task-pr` is opt-in. The default `merged` wording output is byte-identical (F3). Assessment: PASS.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (3)

**T335-CR-1: `ticked: true` written for in-task-pr merges that committed no tick**
- **Category**: Reliability
- **Observation**: SKILL.md:674 says to write `merged: true, ticked: true` on every in-task-pr merge. Some routes commit no tick before the merge: `pr` (epic-integration), a bug-registry item, and the registry arm when annotate answers anything but `annotated`. The Step 0.1 table (SKILL.md:213) sends `merged: true, ticked: true` to Step 5.
- **Impact**: after a crash between the merge and Step 4, the resume skips the `pr`-route tick, and the item stays unticked on the base.
- **Recommendation**: set `ticked: true` beside `merged: true` only when `tickCommit` is non-null.
- **Priority**: P1

**T335-QA-1: no executed probe for the `tick-in-pr.js` boundary**
- **Category**: Security
- **Observation**: the engine accepts or refuses on repository state and passes `--branch` and `--base` to `git fetch`. `probes_executed: 0`.
- **Recommendation**: add a committed `--fixture-setup` and run the `cli:` form under the `git-name` sink, or record that the DoD needs an override.
- **Priority**: P2

**T335-QA-2: Step 4 in-task-pr routing held by no committed test**
- **Category**: Quality
- **Observation**: F1 (no docs branch) and F7 (merged-without-tick → `pr`, with the reason) rest on prose (SKILL.md:786-793).
- **Recommendation**: make it a fenced block and add it to `tick-in-pr-blocks.test.mjs`.
- **Priority**: P2

### LOW Severity Issues (2, advisory, not in the gate)

- CR-2 (low, confidence medium): `probe` answers `on-branch` when the local branch lags origin's tick. The block's push then fails non-fast-forward and HALTs, so it fails closed.
- CR-3 (low, confidence low): the registry probe reads only the first PR note in a row.

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 2

---

## NFR Assessment

### Performance — PASS
One PR and one gate run per item. A drop/rebase happens only on `stale`; `BLOCKED` waits.

### Reliability — CONCERNS
Every failed read fails closed: `unknown` or `halt`, never `none`, `fresh` or `retick`. This is mutation-proved. T335-CR-1 can lose the fallback tick on a crash.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: reasoned
- **Probes executed**: 0 (boundary: true; boundary_signals: `never`)
- `git` is spawned with argument arrays (`spawnSync`, no shell).
- By-hand probe (not counted): `needs-rebase --base "--upload-pack=touch …"` → `{"reason":"usage","message":"--base needs a value"}`, exit 2, no file written. Control: `--base develop` → `fresh`, exit 0.

### Maintainability — PASS
There is one recogniser for both wordings and one new engine with pure decision functions. The bundled copies are regenerated.

---

## Code Review

**Correctness bugs (3):**
- [medium/high] `skills/develop-next/SKILL.md:674`: `merged: true, ticked: true` is written for every in-task-pr merge, including paths that committed no tick. A crash then skips Step 4's `pr` fallback. → Write `ticked: true` only when `tickCommit` is set. **Promoted to gate as T335-CR-1** (code_review_blocking).
- [low/medium] `shared/resources/tick-in-pr.js:272`: `probe` answers `on-branch` when the local branch lags the ticked origin tip, so the block's push is non-fast-forward. → Fast-forward the local branch to the sha first, or report the lag.
- [low/low] `shared/resources/tick-in-pr.js:202`: the registry probe reads only the first PR note in a row. → Match `PR #<pr> (merged|accepted)` directly.

**Cleanups (0)**

**Boundary**: `boundary: true` for `tick-in-pr.js` (`probe`, `needs-rebase`, `drop` and `refusal` refuse or HALT on repository state); `probes_executed: 0`, recorded as T335-QA-1. Criteria classifier: `boundary_signals: ["never"]`.

**Mutation spot check:**

```
mutation-proven: classifyMergeState BEHIND no longer → retick (shared/resources/tick-in-pr.js:92) → "refusal (GitHub): DIRTY and BEHIND → retick; BLOCKED → wait; UNKNOWN → halt; a failed gh read → halt, never retick" → covered
```

The file was restored from a `cp` snapshot, and `cmp` reported no difference.

---

## Regression Testing

| Area | Result |
| --- | --- |
| roadmap-tick (41 tests), registry-tick (101), select-next (195) | PASS |
| push-policy suite | PASS |
| tick-in-pr (22), tick-in-pr-blocks (8) | PASS |
| Full suite on `c1e4fc399` (CI=true, LAN server) | PASS: 9,324 pass, 0 fail |

---

## Test Artifacts

### Test Commands Executed

```bash
node --test --test-reporter=tap shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/tick-in-pr-blocks.test.mjs \
  shared/resources/tests/roadmap-tick.test.mjs shared/resources/tests/registry-tick.test.mjs \
  shared/resources/tests/push-policy.test.mjs evals/develop-next/unit/select-next.test.mjs
# tests 412, pass 412, fail 0
python3 skills/create-skill/scripts/quick_validate.py skills/develop-next   # ✓
python3 skills/create-skill/scripts/quick_validate.py skills/develop-batch  # ✓
node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.335   # cites (task 335)
```

### Coverage Report
Not instrumented: this repository's suites run under `node --test` without coverage.

---

## Recommendations

### Immediate Actions (Blocking)
1. T335-CR-1: write `ticked: true` only with `tickCommit`.
2. T335-QA-2: put the Step 4 in-task-pr routing in a tested block.
3. T335-QA-1: run a committed `git-name` probe against `tick-in-pr.js`, or record the DoD override.

### Short-term Actions (Non-Blocking)
1. CR-2: fast-forward a lagging local branch before the push.
2. CR-3: match the exact PR note in the registry probe.
3. Cover the develop-batch route block with a block test.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: no HIGH findings. Three MEDIUM findings are open, and two NFRs (security and reliability) are at CONCERNS.
**Quality Score**: 70/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T335-CR-1, T335-QA-1 and T335-QA-2 resolved.

---

**Next Steps**: `/qa-fix` for the three medium findings, then QA cycle 2 (refute pass).
