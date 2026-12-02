# QA Report: Task 334 - Probe fenced blocks that take several inputs

**Task**: [Link to task document](./task.334.probe-fence-blocks-with-several-inputs.md)
**Gate File**: [task.334.gate.1.probe-fence-blocks-with-several-inputs.yml](./task.334.gate.1.probe-fence-blocks-with-several-inputs.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: CONCERNS

---

## Executive Summary

First QA review of PR #1002 at `7871cd38f`. The three phases are done, all 330 probe tests and the full 9427-test suite pass, and all six § 8 mutations turn their named tests red. QA reproduced two bugs the diff reviewer raised in the new `--bind` path, and one success criterion names a script the repository does not have.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3/3 ticked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1002, OPEN)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools, with one independent read-only diff reviewer (an Explore subagent). This is a first review of a 3-phase task in a single module, at low risk. The reviewer was dispatched at 18:20Z and returned in 46 s (`duration_ms` 46038).

Diff review: code review. The change set holds `.mjs` files.

CI on 7871cd38fb5d: none.

Mutation proofs ran in a scratch worktree (`git worktree add --detach`), after the reviewer had returned. The working tree was never mutated.

Step 4b: run over the three changed `shared/resources/*.md` files with `--diff-base` at the merge base. The change touched no bash block: `changed.total` was 0 in all three. `security-review-prompt.md` and `probe-boundary-rule.md` each hold one bash block, refused as `mutating` (`no-executable-blocks`, information). `finalise-dod-security-prompt.md` has no runnable bash block.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: `--bind` and the decline | CONCERNS | Verified | Delivered as planned. Two edge defects were reproduced (TASK-334-001, TASK-334-003). |
| Phase 2: Tests | PASS | Verified | 8 new `fence --bind:` tests; 330/330 pass |
| Phase 3: Docs and bundle | PASS | Verified | Decline-table rows present; `--bind` shown in both prompts; `bundle:check` rc 0 |

**Overall Phase Completion**: 3/3 phases delivered; Phase 1 has two open findings.

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| 1 | `fence:` probe of review-story Step 10 with one `--bind` scores by the guard | test `fence --bind: review-story's Step 10 pin block, slot on PIN_BRANCH and a bind on STORY_FILE_PATH, scores by the guard's own behaviour` | PASS |
| 2 | Without `--bind` it declines `unbound-placeholder`, naming `STORY_FILE_PATH`, and runs no case | test `fence --bind: the same probe with no --bind declines unbound-placeholder, names STORY_FILE_PATH, and runs no case` | PASS |
| 3 | `bad-bind` refusals exit 2 from the CLI; a bind absent from the block declines | the CLI and `runProbeSpec` `bad-bind` tests | PASS |
| 4 | Each calibration shape is declined or left legal | test `fence --bind: placeholder calibration — ${X} and a brace list stay legal; each assignment of a { value is unbound` | PASS |
| 5 | Every existing `security-probe.test.mjs` case still passes | `node --test shared/resources/tests/security-probe.test.mjs`: 330 pass, 0 fail; full suite 9427 tests, 0 fail | PASS |
| 6 | Performance: no measurable change, no timing criterion | The binds are replaced once per run, at `security-probe.mjs:2441-2450`, before the case loop | PASS (reasoned) |
| 7 | `npm run lint` and `npm run format:check` pass | `npm run lint` exits 1, "Missing script: lint". `format:check` rc 0. Probe: prettier reads these files, because it flagged `security-probe.mjs` and its test at develop iter 1. `lint:shell` rc 0, `lint:secrets` rc 0 | **unverified** (TASK-334-002) |
| 8 | `npm run bundle:check`: no drift, no `UNREACHED` | rc 0 | PASS |
| 9 | Each § 8 mutation turns its named test red, recorded here with the test name | see Code Review § Mutation proofs | PASS |
| 10 | Decline table lists `bad-bind` and `unbound-placeholder` | `probe-boundary-rule.md:182-183` | PASS |
| 11 | Both security prompts show `--bind` in the `fence:` invocation | `security-review-prompt.md` (4 mentions), `finalise-dod-security-prompt.md` (3) | PASS |

**Standards-named validation**: `npm run validate -- skills/<s>/` returned rc 0 for `finalise`, `qa-story`, `qa-task` and `review-security`.

**CHANGELOG**: `changelog-cites.sh task.334` prints `cites (task 334)`.

**Criteria drift**: clean against the reviewed blob `a6bf6080`. On the first run the engine fell back to `review-commit` and reported #2 and #3 as reworded and #4 as added. Those are the review's own Step 8.5 fixes. The cause was the stamp: `record-reviewed-blob.js` records a `git hash-object` without writing the object, and this branch committed the review report (`6f4f39a18`) before the reviewed document. QA rebuilt the reviewed bytes by reverting the Step 3 edits in `7871cd38f` (status, ticks, the Implementation Summary, the develop Change Log row). The hash came out as `a6bf6080c9e2206ea52c9a36a79bd38023102036`, an exact match to the stamp. QA stored that object with `git hash-object -w`; drift then read `clean`. Follow-up: `recommendations.future`.

---

## Breaking Changes Validation

None. A `fence:` entry with no `--bind` behaves as before, unless its block holds an unfilled `NAME="{…}"` assignment. That block is now declined (`unbound-placeholder`) instead of being probed with the literal placeholder. Before this change, such a block read every case as the placeholder HALT, so the probe could not fail.

**Overall Breaking Changes Assessment**: PASS

---

## Issues Found

### MEDIUM Severity Issues (2)

**Issue: An unnamed `fence:` control with different binds is silently replaced (TASK-334-001)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `controlKey` (`security-probe.mjs:4836-4845`) keys a `fence:` control on its `--name`, or else on its slot; the binds are not part of the key. QA ran the review-story Step 10 probe twice into one record, with `--bind "{resolved story file path}=story.md"` and then `=other.md`. The record holds one control, carrying the `other.md` binds, and the second run printed no replacement notice. Control: the same two runs with `--name rs-story.md` and `--name rs-other.md` leave two controls, as they should.
- **Impact**: Two probes of one block in different contexts lose the first result without saying so.
- **Recommendation**: Key on the sorted binds, or report the replacement as `recordRun` does for a `cli:` control. Add a test.

**Issue: Success criterion names a missing script (TASK-334-002)**
- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: `npm run lint` → "Missing script: lint". The repository's lint scripts are `lint:shell` and `lint:secrets`, and both pass.
- **Recommendation**: The owner amends the criterion (`suggested_owner: po`). QA does not edit criteria.

### LOW Severity Issues (1)

**Issue: A bind that overlaps the slot erases it and gives a false `absent` (TASK-334-003)**: the slot-presence check runs on the unbound block. With `--bind "{PIN_BRANCH as=Q"`, the slot disappears, every case runs the same script, and the verdict reads `absent` (`no-hostile-case-was-rejected`). Control: without that bind the same probe reads `engages`. Re-check the slot after binding.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
Binds are a few string replacements per run, applied before the cases.

### Reliability — CONCERNS
A silently replaced record entry (TASK-334-001) and a false `absent` verdict (TASK-334-003).

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: internal`: `shared/resources/security-probe.mjs#parseBinds` and `#unboundPlaceholders` validate the probe engine's own invocation, meaning the `--bind` operands a QA or finalise step composes and the fenced blocks of this repository's step docs. No corpus sink's legitimate cases are inputs these predicates are meant to accept. The calibration test holds their shapes, and they are mutation-proven (M4, M5, M6). `boundary_signals: []` (`probe-boundary-signals.mjs` on the task's criteria). No new attack surface.

### Maintainability — PASS
One parser serves the CLI and `runProbeSpec`. The 10 bundled copies are in sync.

---

## Code Review

Reviewer: one read-only Explore subagent over `git diff origin/develop...HEAD` (21 files, 2434 patch lines). Blocking resolved `true` (the pipeline arg; no frontmatter flag). Anchors: `finding-anchors.js`, reason `ok`, both `ok`.

**Correctness bugs (2):**
- [medium/medium] `shared/resources/security-probe.mjs:4845`: the unnamed `fence:` control key omits the binds, so different-bind runs merge into one record entry → key on the binds or report the replacement. **Reproduced by QA** (command and output under Issues), with a control, and new to this branch (`--bind` does not exist on `origin/develop`). Gate entry TASK-334-001, `origin: code-review, reproduced by QA`; confidence left as returned.
- [low/medium] `shared/resources/security-probe.mjs:2449`: a bind token overlapping the slot erases it after the slot check → re-check the slot after binding. **Reproduced by QA**, with a control, and new to this branch. Gate entry TASK-334-003, `origin: code-review, reproduced by QA`.

**Cleanups (0).**

### Mutation proofs

Run in a scratch worktree at `7871cd38f`. For each proof, the file was snapshotted with `cp`, the mutation was applied with the file tool and confirmed with a marker count, and the tests were run with `--test-name-pattern='fence --bind'`. The file was then restored from the snapshot and the restore checked with `cmp`. Baseline: 8/8 green before and after.

mutation-proven: M1 drop the binds from the substitution → `fence --bind: review-story's Step 10 pin block … scores by the guard's own behaviour` and `fence --bind: a case input that holds a bind token is not rewritten — binds apply before the slot` → covered
mutation-proven: M2 remove the `unbound-placeholder` check → `fence --bind: the same probe with no --bind declines unbound-placeholder, names STORY_FILE_PATH, and runs no case` → covered
mutation-proven: M3 apply the slot before the binds → `fence --bind: a case input that holds a bind token is not rewritten — binds apply before the slot` → covered
mutation-proven: M4 widen the pattern to any `{…}` → `fence --bind: placeholder calibration …`, `fence --bind: a block whose only braces are legal shapes is not declined`, both review-story tests → covered
mutation-proven: M5 anchor the pattern to a whole line → `fence --bind: placeholder calibration — ${X} and a brace list stay legal; each assignment of a { value is unbound` → covered
mutation-proven: M6 remove the slot line by line → `fence --bind: placeholder calibration …` and `skills/create-task/tests/seed-step-block.test.js` `the probe engine scores every seed-block case as its direction requires` → covered

All six reverted; six of six `covered`.

---

## Regression Testing

| Area | Result |
| --- | --- |
| Full suite (`CI=true npm run test:remote`, LAN server) | 9427 tests, 0 fail (develop iter 6) |
| `create-task` seed probe (a multi-line slot) | 6/6 pass |
| Probe engine, all forms | 330/330 pass |

---

## Test Artifacts

### Files Reviewed
`shared/resources/security-probe.mjs`, `shared/resources/tests/security-probe.test.mjs`, `shared/resources/probe-boundary-rule.md`, `shared/resources/security-review-prompt.md`, `shared/resources/finalise-dod-security-prompt.md`, CHANGELOG.md.

### Test Commands Executed
```bash
command node --test shared/resources/tests/security-probe.test.mjs
npm run format:check; npm run lint; npm run lint:shell; npm run lint:secrets
npm run bundle:check
npm run validate -- skills/{finalise,qa-story,qa-task,review-security}/
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.334
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1002
```

### Coverage Report
Not measured. The repository's Node test runner is run without coverage.

---

## Recommendations

### Immediate Actions (Blocking)
1. Fix TASK-334-001 and TASK-334-003, with tests.
2. Owner decision on the lint criterion (TASK-334-002).

### Short-term Actions (Non-Blocking)
1. Write the reviewed-blob object at stamp time, so criteria drift no longer depends on commit layout.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: The feature works and its tests are strong, but two reproduced defects in the new path and one unverifiable criterion remain.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: TASK-334-001 and -003 fixed; TASK-334-002 resolved by the owner.

---

**QA Report**: co-located at `task.334.qa.1.probe-fence-blocks-with-several-inputs.md`
**Gate File**: co-located at `task.334.gate.1.probe-fence-blocks-with-several-inputs.yml`
**Next Steps**: `/qa-fix` for TASK-334-001 and -003; the owner decides TASK-334-002.
