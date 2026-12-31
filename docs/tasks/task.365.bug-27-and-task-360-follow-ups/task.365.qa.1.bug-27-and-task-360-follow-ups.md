# QA Report: Task 365 - Close the follow-ups from bug 27 and task 360

**Task**: [Link to task document](./task.365.bug-27-and-task-360-follow-ups.md)
**Gate File**: [task.365.gate.1.bug-27-and-task-360-follow-ups.yml](./task.365.gate.1.bug-27-and-task-360-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: CONCERNS

---

## Executive Summary

All three phases are delivered. Every mutation named in section 8 turned a committed test red, and the full suite is at its server baseline. Two medium findings keep the gate at CONCERNS: success criterion 7 was reworded during develop to fit the evidence (no approver), and the new population test passes a block that assigns `DOC_FILE` to itself. One low finding (a directory passed as `DOC_FILE` reads as a count of 0) was reproduced by the probe engine.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes: none documented, none expected
- [x] Code on feature branch with open PR (#1073, open)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review (fence-form probe)
- [x] Code Review (diff review, one subagent)
- [ ] Manual Testing: not applicable
- [ ] Performance Testing: not applicable

### Review Methodology

Adaptive strategy override: lite mode is not set; this is a first review of a small task (3 phases, 9 changed files), so direct tools plus one read-only diff reviewer.

- Diff review: code review (the change set holds code paths: `skills/finalise/SKILL.md` blocks, two test files, `scripts/remote-test/run.sh`). First review, whole branch diff (`origin/develop...HEAD`, 1076 lines). Reviewer: one Explore subagent, dispatched 2026-12-14T08:49Z and returned within the run (`duration_ms` 63407). Anchors checked with `finding-anchors.js`: 7 of 7 `ok`.
- Step 4b: engine run over `skills/finalise/SKILL.md` with `--diff-base`. 54 bash blocks: 1 runnable, 1 placeholder, 52 mutating. Of the 3 blocks the change touched, 1 executed. Two `execution-failure` findings (line 49, bash and zsh, "identical in every shell") are the Document-kind block taking its own "unsubstituted placeholder" refusal: its `BUG_FLAG` slot name begins with `--` and the engine refuses it as a slot name, so that block cannot be filled this way. This is a harness limit, not a prose defect: the committed `finalise-bug-mode` tests run that block with both inputs substituted (111 of 111 pass). The two blocks this task adds are executed under bash and zsh by the committed tests, and the PRIOR_DOD block also by the probe below.
- CI on `fb29e3ae3f39`: pending (`qa-ci-read.sh`, read once). Nothing taken from it.
- Platform variance: this host's `os.tmpdir()` is `/tmp`, the CI value, and the change set passes no environment-derived path to a validating consumer. Not applicable.

---

## New Findings This Cycle

First review: every finding below is new.

- **[medium]** `docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.bug-27-and-task-360-follow-ups.md` — success criterion 7 reworded without an approver (T365-QA-1).
- **[medium]** `evals/shared/tests/finalise-bug-mode.test.mjs:2162` — the population test passes a self-assignment (T365-QA-2).
- **[low]** `skills/finalise/SKILL.md:353` — a directory as `DOC_FILE` prints `PRIOR_DOD=0` at exit 0 (T365-QA-3).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: hold the runner's stop when git cannot list ignored files | PASS | Verified | Characterization test only; the check already existed (task 363). Both mutations turned it red. |
| Phase 2: bind `DOC_FILE` in the two `/finalise` blocks | CONCERNS | Verified | Both blocks bind and HALT; the population test has a false-pass form (T365-QA-2) and a directory is read as 0 (T365-QA-3). |
| Phase 3: correct "never" and "could never finish" wording | PASS | Verified | No such phrase remains in `scripts`, `docs/contributing` or `SKILL.md`; the only hit is the CHANGELOG entry quoting the removed phrase. One CHANGELOG sentence overstates the engine path (CR-5). |

**Overall Phase Completion**: 3/3 delivered, 1 with concerns.

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| Runner test: `git ls-files` failing → exit 1, no `rsync`, lock released, message printed | `tests/test-remote-runner.test.js:478`; 70 of 70 pass; both mutations red | PASS |
| `PRIOR_DOD` gives one number, HALT for an unreadable file | Executed-block tests (bash, zsh) and the probe: 1, 0, HALT for empty and missing file. A **directory** reads 0 at exit 0 | PASS with T365-QA-3 |
| Both blocks HALT, changing nothing, on an unsubstituted or empty `DOC_FILE` | Executed-block tests (bash, zsh), the 7.3 test checks the bug report unchanged | PASS |
| A test fails when a bash block reads `$DOC_FILE` without setting it, and when it finds none | Population test with a non-vacuity assertion; red under mutations 3a and 3b. Passes a self-assignment | PASS with T365-QA-2 |
| No measured performance change | None measured | PASS |
| Each mutation in section 8 turned a test red, recorded in the QA report | See **Mutation proofs** below | PASS |
| Full suite passes, `lint:shell` and `validate` pass | Server run: 9,917 tests, 9,912 pass, 2 fail. The same 2 fail on a clean `origin/develop` worktree (9,911 tests, 9,906 pass). `lint:shell` clean; `validate -- skills/finalise` passes | **Unmet as reviewed** (T365-QA-1) |
| `testing-remote.md` states the `--unlock` gap and the unreadable-lock refusal | Read at both passages | PASS |
| Neither `run.sh` nor `testing-remote.md` says a live run's lock is "never removed", and `SKILL.md` does not say a run "could never finish" | Grep over `scripts`, `docs/contributing`, `skills/finalise/SKILL.md`: no hit | PASS |
| `CHANGELOG.md` has an entry under `[Unreleased]` | `changelog-cites.sh task.365` exits 0 | PASS |

**Criteria drift** (`criteria-drift.js`, base: the reviewed blob): `reason: drift`. Criterion `#7` reworded, `approved: false`. Recorded as T365-QA-1; the criterion was not edited back, because that belongs to the owner.

**Record criterion (`record_criteria`, location `qa-report`)**: "Each mutation in section 8 turned a test red, recorded in the QA report". The record follows.

### Mutation proofs

Run after the diff reviewer returned and with nothing else reading the tree. Each file was snapshotted with `cp`, mutated and restored with the file tool, and compared with `cmp` against the snapshot after each restore (all identical; `git status` showed only the implementation report modified at the end).

```
mutation-proven: removed the `|| { … return 1; }` after unsent_path_patterns in scripts/lib/sync-worktree.sh → "a failed git ls-files stops the run before any rsync, names the cause, and releases the lock (task.365)" in tests/test-remote-runner.test.js (red: AssertionError, fatal: stubbed ls-files failure) → covered
mutation-proven: removed the `|| exit 1` after sync_worktree_to_remote in scripts/remote-test/run.sh → the same test (red) → covered
mutation-proven: removed the DOC_FILE= line from the PRIOR_DOD block in skills/finalise/SKILL.md → "every bash block in finalise/SKILL.md that reads $DOC_FILE sets it first (task.365)", and the [bash] and [zsh] "PRIOR_DOD count block …" tests (3 red) → covered
mutation-proven: removed the DOC_FILE= line from the Step 7.3 Status History block → the same population test, and the [bash] and [zsh] "Step 7.3 Status History block …" tests (3 red) → covered
mutation-proven: changed `|| true` to `|| echo 0` on the PRIOR_DOD grep → the [bash] and [zsh] "PRIOR_DOD count block …" tests (2 red; the population test stays green, as it should) → covered
```

Five proofs, all five `covered`; the section lists four mutations (the `DOC_FILE=` one covers two lines). Baseline: `finalise-bug-mode.test.mjs` 111 of 111 and `test-remote-runner.test.js` 70 of 70 before the first mutation and again on the restored tree.

---

## Breaking Changes Validation

None documented, none expected. **Overall:** PASS.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (2)

**Issue: Success criterion 7 reworded to fit the evidence**
- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.365.bug.1.success-criterion-7-reworded-without-an-approver.md](./task.365.bug.1.success-criterion-7-reworded-without-an-approver.md)
- **Observation**: `criteria-drift.js` reports criterion `#7` reworded with no approver. The parenthesis states 2 failed tests inside "The full suite passes".
- **Impact**: the criterion as reviewed is not met; `/finalise` fails an unapproved edit.
- **Recommendation**: the owner restores the wording and records the two failures, or approves the new wording by name.
- **Priority**: P2

**Issue: The population test passes a block that assigns `DOC_FILE` to itself**
- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.365.bug.2.population-test-passes-a-block-that-assigns-doc-file-to-itself.md](./task.365.bug.2.population-test-passes-a-block-that-assigns-doc-file-to-itself.md)
- **Observation**: reproduced (see Code Review). The test stays green with `DOC_FILE="$DOC_FILE"`.
- **Impact**: a future third unbound block in that form is not caught.
- **Recommendation**: require the binding before the first read, with a `{placeholder}` value and the HALT guard.
- **Priority**: P2

### LOW Severity Issues (1)

- A directory passed as `DOC_FILE` prints `PRIOR_DOD=0` at exit 0 (T365-QA-3, below).

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
No measured path changes.

### Reliability — PASS
The runner refuses to sync, and releases its lock, when git cannot list ignored files. Mutation-proved.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10 (5 cases under bash and zsh), **escaped**: 0, reproduced: 2 (the one directory case, under both shells)
- **Boundary**: true. The `PRIOR_DOD` block is a fenced bash guard that HALTs on an empty, placeholder or unreadable `DOC_FILE`. Run record: `task.365.qa.1.security.run.json`, cases `task.365.qa.1.security.cases.json`.
- **Boundary signals** (`probe-boundary-signals.mjs`): `["never"]`. That phrase is the wording criterion about removed text, not an input gate; the boundary is the block, decided above.
- Results: empty value and a missing file refused with the block's own HALT output; a directory accepted (T365-QA-3); two legitimate documents accepted with the right count. The Step 7.3 block is covered by the committed executed-block tests rather than by this probe.

### Maintainability — CONCERNS
The population test has a false-pass form (T365-QA-2), and criterion 7 was reworded (T365-QA-1).

---

## Code Review

Diff review: code review, first review, whole branch diff. `boundary: true` (see Security). `probes_executed: 10`, `escaped: 0`.

**Correctness bugs (4):**
- [medium/medium] `evals/shared/tests/finalise-bug-mode.test.mjs:2162` — the population test counts any `DOC_FILE=` line as a binding. **Reproduced by QA**: with the PRIOR_DOD line changed to `DOC_FILE="$DOC_FILE"`, `--test-name-pattern='every bash block in finalise/SKILL.md that reads'` reports `pass 1, fail 0`. Control: removing the line, or the 7.3 binding, turns it red (mutations 3a, 3b). Promoted to the gate as T365-QA-2 (`origin: code-review, reproduced by QA`); the reviewer's confidence is recorded unchanged.
- [medium/medium] `evals/shared/tests/finalise-bug-mode.test.mjs:2137` — the fence parser reads only bash and sh fences. **Not reproduced, advisory.** Measured on `skills/finalise/SKILL.md`: 54 bash fences, 9 untagged, 19 markdown, 2 json, 1 yaml, none of the non-bash fences reads `$DOC_FILE`, 0 tilde fences, and the fence count is even. A hardening gap, not a current defect.
- [low/medium] `evals/shared/tests/finalise-bug-mode.test.mjs:2173` — `blockAround` takes the first occurrence of its needle and nothing asserts it is unique. Advisory.
- [low/medium] `skills/finalise/SKILL.md:353` — `[ -r ]` is true for a directory and `|| true` swallows grep's exit 2. **Reproduced by QA**: the probe's directory case is accepted under both shells (`PRIOR_DOD=0`, rc 0, `grep: d: Is a directory` on stderr), while the empty and missing-file cases are refused and the legitimate cases pass. Promoted as T365-QA-3, severity low (the reviewer's), which does not move the gate.

**Cleanups (3):**
- `CHANGELOG.md:13` — says both blocks "run the engine from `.agents/skills/finalise/references/`"; only the Step 7.3 block calls an engine. Verified by reading the entry and both blocks. Advisory.
- `skills/finalise/SKILL.md:87` — the 7.7 sentence cites QA T360-QA-6 as executed behaviour that this task did not re-run. Advisory.
- `tests/test-remote-runner.test.js:492` — the git stub matches `ls-files` in any argument, so the test could pass on an earlier `ls-files` call. The mutation proofs show the asserted behaviour is held, so this is hardening. Advisory.

---

## Regression Testing

| Area | Command | Result |
| --- | --- | --- |
| `/finalise` bug-mode and Step 7 tests | `command node --test evals/shared/tests/finalise-bug-mode.test.mjs` (`CI=true`) | 111 of 111 pass |
| Remote runner | `command node --test tests/test-remote-runner.test.js` (`CI=true`) | 70 of 70 pass |
| Skill validation | `npm run validate -- skills/finalise` | passes |
| Shell lint | `npm run lint:shell` | clean (168 scripts) |
| Bundle freshness | `npm run bundle:check` | 130 skills, 0 problems |
| CHANGELOG citation | `changelog-cites.sh task.365` | exit 0 |
| Full suite, server | `npm run test:remote` (develop's run 3) | 9,917 tests, 9,912 pass, 2 fail; baseline on clean `origin/develop`: 9,911, 9,906, the same 2 |

---

## Test Artifacts

### Files Reviewed
`skills/finalise/SKILL.md`, `evals/shared/tests/finalise-bug-mode.test.mjs`, `tests/test-remote-runner.test.js`, `scripts/remote-test/run.sh`, `scripts/lib/sync-worktree.sh`, `docs/contributing/testing-remote.md`, `CHANGELOG.md`, and the task, plan, review and implementation documents.

### Test Commands Executed
```bash
command node --test evals/shared/tests/finalise-bug-mode.test.mjs
command node --test tests/test-remote-runner.test.js
npm run -s validate -- skills/finalise
npm run -s lint:shell
npm run -s bundle:check
command node .agents/skills/qa-task/references/security-probe.mjs --entry 'fence:skills/finalise/SKILL.md#Step 2: Check for and Review QA Reports' --slot '{the document path argument}' --cases-file task.365.qa.1.security.cases.json --repo-root . --record task.365.qa.1.security.run.json --json
```

### Coverage Report
Not collected: the change set is prose, shell and node test files; no coverage tool is configured for them.

---

## Recommendations

### Immediate Actions (Blocking)
1. T365-QA-1: the owner restores criterion 7 or approves the new wording by name.
2. T365-QA-2 and T365-QA-3: fix in the fix loop and mutation-prove each.

### Short-term Actions (Non-Blocking)
1. CR-2, CR-3, CR-5, CR-6, CR-7 (see the gate's `recommendations.future`).
2. File a bug for the 2 tests red on `origin/develop` in `tests/test-colab-runner.test.js`.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: delivered and mutation-proved, with two medium findings open.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T365-QA-1 resolved by the owner; T365-QA-2 and T365-QA-3 fixed and re-gated.

---

**QA Report**: co-located at `task.365.qa.1.bug-27-and-task-360-follow-ups.md`
**Gate File**: co-located at `task.365.gate.1.bug-27-and-task-360-follow-ups.yml`
**Next Steps**: `/qa-fix` for T365-QA-2 and T365-QA-3; T365-QA-1 needs the owner.
