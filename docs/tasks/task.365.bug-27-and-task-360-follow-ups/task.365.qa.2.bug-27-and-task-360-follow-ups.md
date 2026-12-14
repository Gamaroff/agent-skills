# QA Report: Task 365 - Close the follow-ups from bug 27 and task 360 (cycle 2)

**Task**: [Link to task document](./task.365.bug-27-and-task-360-follow-ups.md)
**Gate File**: [task.365.gate.2.bug-27-and-task-360-follow-ups.yml](./task.365.gate.2.bug-27-and-task-360-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: PASS

---

## Executive Summary

Cycle 1's three findings are closed: the owner approved the reworded criterion 7 by name, and the two code findings were fixed with a mutation proof for each. The refute pass over the whole branch diff found one advisory cleanup and nothing that gates. The full suite on the LAN server shows the same 2 failures as a clean `develop`, now filed as bug 28.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Cycle 1 finding | Status | Evidence |
| --- | --- | --- |
| T365-QA-1 (criterion 7 reworded, no approver) | ✅ FIXED | `criteria-drift.js`: `#7` reworded, `approved: true`, approver Lorien Gamaroff. The two failing tests are filed as bug 28 |
| T365-QA-2 (population test passes `DOC_FILE="$DOC_FILE"`) | ✅ FIXED | Test now needs a `DOC_FILE=["']?{` line at or before the first read. Mutations A and B below went red |
| T365-QA-3 (a directory reads `PRIOR_DOD=0` at exit 0) | ✅ FIXED | Block tests `-f`/`-r` and HALTs on a grep status above 1. Mutation C went red; the fence probe rejects the directory case |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing (server run below)
- [x] Breaking changes: none
- [x] Code on feature branch with open PR (#1073, head `62ac735db`)

### Testing Approach

- [x] Automated Testing (full suite on the LAN server)
- [x] Regression Testing
- [x] Security Review (fence probe)
- [x] Code Review (refute pass)

### Review Methodology

Cycle 2: the whole branch diff, reviewed to refute (`REFUTE_PASS=true`). Diff review: code review. One read-only Explore subagent, dispatched with the shared prompt plus the refute directive. It returned in 26 s (`duration_ms` 26027).

Re-review scope: whole branch diff — cycle 2 always runs unscoped; the prior gate did not fail on a safety axis (`SAFETY_REPROBE=false`).

CI on `62ac735db5a4`: pending (recorded only; no QA cycle waits on CI).

Step 4b: the engine ran over `skills/finalise/SKILL.md` with the diff base. 3 changed blocks: 2 executed (the PRIOR_DOD block, clean in bash and zsh; the document-kind block at line 49), 1 refused as mutating (the Status History writer). The line-49 block exits 1 in both shells because its second slot is named `--bug when the invocation carried it, else empty`, and the engine's argument parser rejects a name that starts with `--` (`unknown argument`, tried as `--slot=` too). The block's own guard halts on the leftover placeholder, which is by design. This is a harness limit, the same one cycle 1 recorded. The executed tests in `finalise-bug-mode.test.mjs` run the real block with the slot substituted: 111 of 111 pass.

---

## New Findings This Cycle

- **[low]** `evals/shared/tests/finalise-bug-mode.test.mjs:2165` ⚠️ unverified anchor (text-mismatch: the reviewer named line 2174; `const isBinding` is at 2165) — the "bound" predicate is textual. A binding in a never-taken branch would satisfy it. Advisory cleanup, confidence low, not promoted. The executed-block tests are what hold the real behaviour.

The reviewer also asked that the population test skip comment lines when it looks for the first read. That only makes the test stricter, never looser: a comment that names the variable before the binding fails the test, it cannot pass it. No change needed.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| 1. Runner test and doc wording | PASS | Unchanged since cycle 1 |
| 2. `DOC_FILE` binding in `finalise` | PASS | PRIOR_DOD block now HALTs on an unreadable file or a grep status above 1 |
| 3. Tests | PASS | Population test requires the binding before the read; executed tests gained the directory and stub-`grep` cases |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| Runner test: `git ls-files` failing → exit 1, no `rsync`, lock released, message printed | `tests/test-remote-runner.test.js`; green in the server run | PASS |
| `PRIOR_DOD` gives one number, HALT for an unreadable file | Executed tests (bash, zsh); probe: 10 cases executed, 0 reproduced, directory now rejected | PASS |
| Both blocks HALT, changing nothing, on an unsubstituted or empty `DOC_FILE` | Executed tests (bash, zsh) | PASS |
| A test fails when a bash block reads `$DOC_FILE` without setting it, and when it finds none | Population test with a non-vacuity floor; red under mutations A and B | PASS |
| No measured performance change | None measured | PASS |
| Each mutation in section 8 turned a test red, recorded in the QA report | Cycle 1's five proofs, plus three re-runs below | PASS |
| Full suite passes (9,912 passed, 2 failed; both already red on `origin/develop`), `lint:shell` and `validate -- skills/finalise` pass | Server run this cycle: 9,917 tests, 9,912 pass, 2 fail (the same two colab tests, bug 28). `lint-shell`: shellcheck clean. `validate`: passes. Criterion 7's wording carries the owner's approval | PASS |
| `testing-remote.md` states the `--unlock` gap and the unreadable-lock refusal | Unchanged since cycle 1 | PASS |
| No "never removed" / "could never finish" wording | Unchanged since cycle 1 | PASS |
| `CHANGELOG.md` entry under `[Unreleased]` | `changelog-cites.sh task.365` exits 0 | PASS |

**Criteria drift** (`criteria-drift.js`, base: the reviewed blob): `reason: drift`. Criterion `#7` reworded, `approved: true`, approver Lorien Gamaroff (2026-12-14). Nothing else changed.

**Record criterion (`record_criteria`, location `qa-report`)**: "Each mutation in section 8 turned a test red, recorded in the QA report". Cycle 1's five proofs stand in [the cycle-1 report](./task.365.qa.1.bug-27-and-task-360-follow-ups.md). This cycle re-proves the fix to the code that cycle 1 changed.

### Mutation proofs (this cycle)

Run after the reviewer returned and with nothing else reading the tree (the server suite ran from a synced copy). `skills/finalise/SKILL.md` was snapshotted with `cp` and, after each mutation, restored and compared with `cmp` (identical each time). `git status` showed no change to `skills`, `evals`, `tests` or `scripts` at the end.

```
mutation-proven: moved the DOC_FILE= binding below the placeholder guard in the PRIOR_DOD block of skills/finalise/SKILL.md → "every bash block in finalise/SKILL.md that reads $DOC_FILE sets it first (task.365)", and the [bash] and [zsh] "PRIOR_DOD count block …" tests (3 red, 108 pass) → covered
mutation-proven: changed the PRIOR_DOD binding to DOC_FILE="$DOC_FILE" → the same population test and both executed tests (3 red, 108 pass) → covered
mutation-proven: removed the grep status check (back to `|| true`) → the [bash] and [zsh] "PRIOR_DOD count block …" tests, through the stub-grep case (2 red, 109 pass; the population test stays green, as it should) → covered
```

Three proofs, all `covered`. Baseline before the first: `finalise-bug-mode.test.mjs` 111 of 111; the restored tree is identical to the snapshot. Not proved this cycle: the `-f` guard alone. Cycle 1 showed that removing it stays green, because the grep status check also catches a directory. The two guards overlap by design.

---

## Breaking Changes Validation

None.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 (one advisory cleanup, above)

---

## NFR Assessment

### Performance — PASS
No measured path changes.

### Reliability — PASS
The block now HALTs on an unreadable file or a grep read error, rather than answering 0.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 10
- The PRIOR_DOD block is a fenced guard that HALTs on an empty, placeholder or unreadable `DOC_FILE`, so it is a boundary. The fence-form probe ran 5 cases under bash and zsh: 3 hostile (empty, missing file, directory), 2 legitimate (one PASSED section, none). Run record `task.365.qa.2.security.run.json`: `executed: 10`, `reproduced: 0`, `escaped: 0`. Cycle 1 reproduced the directory case (`reproduced: 2`); it is now rejected.
- `boundary_signals: ['never']`, and `boundary: true`.

### Maintainability — PASS
The population test now checks order and value, not only that a line exists. The `blockAround` helper asserts a single match.

---

## Code Review

Diff review: code review (refute pass, whole branch diff, 5 code files plus docs).

**Correctness bugs (0):** the reviewer probed the four transitions, the identity rules and the resource bounds for the new code and found none.

**Cleanups (1):**
- `evals/shared/tests/finalise-bug-mode.test.mjs:2165` ⚠️ unverified anchor (text-mismatch; the reviewer said 2174) — the bound predicate is textual → add executed-block tests for a conditional binding. Advisory.

The reviewer's own scope note says it did not examine the docs, gate, QA and CHANGELOG hunks. The claims in those were checked here instead: `criteria-drift.js`, `changelog-cites.sh`, `report-lint.js` (exit 0) and `bug-registry-drift.test.mjs` (4 of 4).

`set -e` check (by hand, bash and zsh): the PRIOR_DOD block run under `bash -e` or `zsh -e` on a document with no Definition of Done section exits 1 with no output, because `grep -c` returns 1 on a count of 0. The block does not rely on `-e`: every step is a plain command and the status is read into `GREP_RC`. A harness that ran it under `-e` would see the same exit 1 the original `|| true` form hid. Nothing in this repository runs a SKILL.md block under `-e`; recorded as information.

---

## Regression Testing

Server run (`CI=true npm run test:remote`, `ci:fast`, 60 minute budget): **9,917 tests, 9,912 pass, 2 fail**.

The two failures are `tests/test-colab-runner.test.js`: "a session name has one lock per store file, however the file is given, and one for each file" and "the suite script runs npm in the synced tree as colabrunner, bounds its workers, and returns npm's status". Both are red on a clean `origin/develop` in the same container (cycle 1 measured 9,911 tests, 9,906 pass, 2 fail). Provenance: pre-existing, outside this task, filed as bug 28.

---

## Test Artifacts

### Files Reviewed
`skills/finalise/SKILL.md`, `evals/shared/tests/finalise-bug-mode.test.mjs`, `tests/test-remote-runner.test.js`, `scripts/remote-test/run.sh`, `CHANGELOG.md`, the bug 1, 2 and 28 reports.

### Test Commands Executed
```bash
CI=true TEST_REMOTE_TIMEOUT_MIN=60 npm run test:remote
command node --test evals/shared/tests/finalise-bug-mode.test.mjs   # 111/111, and under 3 mutations
npm run -s validate -- skills/finalise
bash scripts/lint-shell.sh
npm run -s bundle:check
command node .agents/skills/qa-task/references/security-probe.mjs --entry 'fence:skills/finalise/SKILL.md#Step 2: Check for and Review QA Reports' --slot '{the document path argument}' --cases-file task.365.qa.2.security.cases.json --repo-root . --record task.365.qa.2.security.run.json --json
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/finalise/SKILL.md --diff-base <merge-base> --copy <seed dir> --copy-as skills:.agents/skills --slot 'the document path argument=t.md' --json
```

### Coverage Report
Not applicable: the change is runnable prose and tests; no coverage figure is claimed.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Bug 28: the two colab runner tests, red on the LAN server's container.
2. Optional: executed-block tests for a conditional `DOC_FILE=` binding (CR-1).
3. Optional: a neighbour of the same class, `CYCLES=$(grep -cE … || true)` near `skills/finalise/SKILL.md` line 2886, reads the implementation report with `2>/dev/null`. It is not part of any finding.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: All three cycle-1 findings are closed and proved. The refute pass found nothing that gates. The only red tests are the two pre-existing colab tests, tracked as bug 28.
**Quality Score**: 95/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.365.qa.2.bug-27-and-task-360-follow-ups.md`
**Gate File**: co-located at `task.365.gate.2.bug-27-and-task-360-follow-ups.yml`
**Next Steps**: PR review (Step 5c), then `/finalise`.
