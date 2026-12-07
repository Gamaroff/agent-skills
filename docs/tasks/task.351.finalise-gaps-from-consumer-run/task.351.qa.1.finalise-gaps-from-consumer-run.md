# QA Report: Task 351 - Close four /finalise gaps found running it in a large consumer monorepo

**Task**: [Link to task document](./task.351.finalise-gaps-from-consumer-run.md)
**Gate File**: [task.351.gate.1.finalise-gaps-from-consumer-run.yml](./task.351.gate.1.finalise-gaps-from-consumer-run.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Testing Completed**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

This first QA review covers PR #1039 at head `8650ed0a0`: the Phase 1 residual test, Phase 3 (the security probe's returns-the-offending-key adapter and the `payload-key` sink) and Phase 4 (`/finalise` on Bitbucket without `gh`). Phases 2 and 2b shipped earlier. Every success criterion was verified from evidence: a committed test, a measured probe run, or a performance figure re-measured at this head. The independent diff review returned one low-confidence robustness gap and one cleanup. Both are advisory.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (21/21 plan checkboxes)
- [x] Tests passing (`npm run test:remote`: 9625 pass, 0 fail)
- [x] Breaking changes documented (one narrow GitHub behaviour change, under Changed in CHANGELOG)
- [x] Code on feature branch with open PR (#1039 → develop)

### Testing Approach

- [x] Automated Testing (unit, executed-prose, git-fixture)
- [x] Performance Testing (paired, interleaved runs against v0.74.0)
- [x] Regression Testing (full `ci:fast` suite)
- [x] Security Review (probe engine, measured)
- [x] Code Review (independent Explore subagent)

### Review Methodology

Direct tools, plus one dispatched diff reviewer (an Explore subagent): 4 phases across several modules, medium risk. The reviewer was dispatched at 12:15:51Z and returned after 86462 ms (`duration_ms` from the completion notice).

Diff review: code review. The bundled `skills/*/references/` copies were left out of the reviewer's patch because they are generated copies of `shared/resources/`. The scope was `origin/develop...HEAD`, 29 files.

CI_SUMMARY: `CI on 8650ed0a0c7f: pending`. This is recorded only; the gate does not wait on CI.

Step 4b ran on the 7 changed runnable-prose files. `skills/finalise/SKILL.md` has 3 changed blocks, and all 3 were classified `mutating` (they call `gh` or `curl`), so none was executed. That is by design, and the engine cannot be configured to run them. The same blocks are executed against stub forges by committed tests: `finalise-preconditions.test.mjs` (Step 0b), `finalise-6c-head-read.test.mjs` (Steps 3a and 6c) and `finalise-diff.test.mjs` (Step 3a's diff lines). The engine's file-level `zero-blocks-executed` finding comes from 2 placeholder blocks the change did not touch, so it is not counted against this change. The six changed `shared/resources/*.md` prompts contain no changed fenced bash. zsh is available.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: bounded git reads | PASS | Verified | Residual: `criteria-drift.js` >1 MiB test (`git-output-bounded.test.mjs`); shipped in v0.75.0 |
| Phase 2 / 2b: compliance deferral | PASS | Verified | Shipped in #1015 and #1020; CHANGELOG entry added now |
| Phase 3: probe refusal adapter + `payload-key` | PASS | Verified | `security-probe.test.mjs` 352/352; measured probe run below |
| Phase 4: finalise on Bitbucket without `gh` | PASS | Verified | `pr-read.test.sh` 19/19, `finalise-diff.test.mjs` 45/45, `finalise-preconditions.test.mjs` 22/22, `finalise-6c-head-read.test.mjs` 6/6 |
| Phase 5: docs and follow-up | PASS | Verified | CHANGELOG, `configuration.md` row, task 357 |

**Overall Phase Completion**: 5/5

---

## Success Criteria Verification

**Functional:**

| Criterion | Evidence | Status |
| --- | --- | --- |
| Bounded git reads on a >1 MiB path list | `git-output-bounded.test.mjs`, >1 MiB cases (incl. `criteria-drift.js`) | PASS |
| Deferred compliance check reads DEFERRED, never PASS | Phase 2 tests, merged in #1015 and #1020 | PASS |
| No false overblock on a `string \| null` predicate | `security-probe.test.mjs` "task 351" cases, plus this cycle's measured run: 9 executed, 0 misjudged | PASS |
| `/finalise` on Bitbucket without `gh` resolves PR state | `finalise-preconditions.test.mjs` task 351 Bitbucket case (no `gh` call; MERGED → ok, DECLINED → missing pr-closed) | PASS |

**Performance:**

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| `finalise-rerun-scope.js merge` vs v0.74.0 | median ratio ≤ 1.10 | 1.046 at head `8650ed0a0` | PASS | Measured this cycle at this head; the earlier pre-commit run was 0.955 |
| No extra network call when `gh` is present | 0 `curl` calls on GitHub | 0 | PASS | `finalise-preconditions.test.mjs` and `finalise-6c-head-read.test.mjs` GitHub cases |

The Performance 1 record (the criterion asks for it in this report):

```
command node docs/tasks/task.351.finalise-gaps-from-consumer-run/perf/measure-rerun-scope-merge.mjs "$PWD" "$S" docs/tasks/task.351.finalise-gaps-from-consumer-run/task.351.finalise-gaps-from-consumer-run.md
# head 8650ed0a0c7f35fbdffcff1c94292f10dc982c58
# uptime before: 14:16:46 up 4:15, load average: 4.74, 3.55, 3.11
pair 1: v0.74.0 151.7 ms, head 117.4 ms, ratio 0.774
pair 2: v0.74.0 137.0 ms, head 121.3 ms, ratio 0.885
pair 3: v0.74.0 129.8 ms, head 136.6 ms, ratio 1.052
pair 4: v0.74.0 129.4 ms, head 124.1 ms, ratio 0.959
pair 5: v0.74.0 127.9 ms, head 144.5 ms, ratio 1.130
pair 6: v0.74.0 130.1 ms, head 136.2 ms, ratio 1.047
pair 7: v0.74.0 124.6 ms, head 165.9 ms, ratio 1.331
pair 8: v0.74.0 328.1 ms, head 152.9 ms, ratio 0.466
pair 9: v0.74.0 302.8 ms, head 343.4 ms, ratio 1.134
pair 10: v0.74.0 300.0 ms, head 313.3 ms, ratio 1.044
median per-pair ratio: 1.046 (within the 10% bound)
# uptime after: 14:16:50 up 4:16, load average: 5.16, 3.66, 3.15
```

`$S` holds `git archive v0.74.0 shared/resources` extracted to `$S/v074`, a `scope --head HEAD` output per version, and an all-PASS agent YAML of the 12 criteria. The harness and both runs are committed in [perf/result.md](./perf/result.md). The machine was loaded while this ran, so individual pairs varied widely (0.466 to 1.331). The criterion uses the median of interleaved pairs precisely so that this kind of noise does not decide the result.

**Code Quality:**

| Criterion | Evidence | Status |
| --- | --- | --- |
| `npm test` and `ci:fast` pass | `npm run test:remote` at the final tree: 9625 pass, 0 fail | PASS |
| `bundle --check` 0 problems | bundler report at commit: every skill in sync | PASS |
| Every new test is mutation-proved | 12 development proofs (implementation report), plus 1 re-run this cycle (below) | PASS |
| Standards-named validation | `npm run validate -- skills/finalise/` ✓ | PASS |

**Migration:**

| Criterion | Evidence | Status |
| --- | --- | --- |
| No consumer action beyond `--update` | No config key or file format changed; the new flags are optional with null defaults | PASS |
| CHANGELOG records each fix | `changelog-cites.sh task.351` → `cites (task 351)` | PASS |
| Deferral key documented | `docs/reference/configuration.md`, `finalise.deferralApprover` row | PASS |

Criteria drift: `clean`. The reviewed blob was compared and no criterion has changed.

---

## Breaking Changes Validation

### Breaking Change: a merged GitHub PR is read from its merge commit
Documented: Yes (CHANGELOG `[Unreleased]` → Changed)
Migration Path Provided: Yes. Nothing to do: the names list still holds bundled copies, and only the patch leaves them out, as the merge-base route already did.
Migration Tested: Yes (`finalise-diff.test.mjs` "a merged GitHub PR whose merge commit is here is read from it, not the forge")
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (2, advisory, from the diff review)

- **CR-1**: a merged PR whose merge commit is not in the checkout reads `unresolved` without fetching `origin/<base>` first. It fails closed, so the result is never wrong, only a missed recovery. Routed to the gate's `recommendations.future` and to task 357.
- **CR-2**: a cleanup. The JS-entry-only rule for `--refusal` and `--input-shape` is checked in three places.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

---

## NFR Assessment

### Performance — PASS
Median ratio 1.046 at this head, inside the bound. No extra network call on GitHub.

### Reliability — PASS
Every new route fails closed with a named reason (`unresolved: …`). A missing `pr-read.sh` stops the Step 3a and Step 6c blocks rather than reading an empty value as a match (`finalise-6c-head-read.test.mjs` "a failed read HALTs").

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 9 (the run record's `totals.executed`); **escaped**: 0
- Boundary: true. The criteria carry one boundary signal (`never`). The delivered boundary is the probe's new refusal adapter. Command:
  `node shared/resources/security-probe.mjs --sink payload-key --entry 'shared/resources/tests/fixtures/security-probe/payload-key-control.mjs#offendingKey' --refusal non-null --input-shape object-key --repo-root "$PWD" --record docs/tasks/task.351.finalise-gaps-from-consumer-run/task.351.qa.1.security.run.json --json`
  → `engages`, all 3 hostile keys rejected and all 6 legitimate keys accepted. The default reading of the same control returns `unverifiable`, which is the backwards reading the phase fixes.
- The `finalise-diff.sh` merge-commit guard (two parents, second parent prefix-matches the PR head) is a repo-state boundary. The engine has no fixture form for a remote-backed git history, so it is held by five executed git-fixture tests and mutation-proven this cycle.

### Maintainability — PASS
The new blocks are tested where they ship (cut from SKILL.md and executed). One advisory cleanup (CR-2).

---

## Code Review

**Correctness bugs (1):**
- [low/low] `shared/resources/finalise-diff.sh:171`: the merge-commit arm looks the merge commit up locally only, and `origin/<base>` is fetched only when the PR head is in the checkout. A merged Bitbucket PR whose branch was never fetched therefore stays `unresolved`. → When MERGED and the merge commit is not found, fetch `origin/<base>` and look again. Confirmed by reading lines 150–196, not reproduced by execution, so it does not gate. It fails closed (`unresolved: … not in this checkout`). Not `pre-existing`, because the arm is new in this change, so it is routed to `recommendations.future` with task 357 named.

**Cleanups (1):**
- `shared/resources/security-probe.mjs:5767`: the JS-entry-only check for the new flags duplicates the `--args-json` check, and `runProbeSpec` checks it again. → Use one `isJsEntry` helper.

Anchors: `finding-anchors.js` → `ok` for both findings.

mutation-proven: merge-commit arm disabled (`MERGED` → `MERGED-MUTANT`, `finalise-diff.sh:170`) → `finalise-diff.test.mjs` "task 351: a merged Bitbucket PR is read from its merge commit, with no gh call" and 7 more (8 failed in total) → covered. Restored from a `cp` snapshot; `cmp` reported no difference.

The 12 development-time proofs, each of which turned a committed test red, are listed in the implementation report's Step 3 Decisions Log.

---

## Regression Testing

The full `ci:fast` suite passed in a CI-parity container (9625/0). The adjacent areas — `qa-read-back`, `finalise-rerun-scope`, the `unbound-default-reads` lint and the bundled-copy checks — all passed.

---

## Test Artifacts

### Files Reviewed
`shared/resources/{security-probe.mjs, security-input-corpus.mjs, pr-read.sh, finalise-diff.sh, finalise-dod-ac-prompt.md}`, `skills/finalise/SKILL.md` (Steps 0b, 3a, 3b, 6c) and their tests.

### Test Commands Executed
```bash
npm run test:remote
command node --test shared/resources/tests/finalise-diff.test.mjs
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.351
npm run validate -- skills/finalise/
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file <changed> --diff-base <merge-base> --copy-as skills:.agents/skills --json
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1039
```

### Coverage Report
Not instrumented. This repository's suites are behaviour tests without a coverage tool.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. CR-1: fold the base fetch before the merge-commit lookup into task 357.
2. CR-2: collapse the JS-entry check into one helper.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion has evidence, and every new test has been seen to fail with the behaviour removed. No high or medium issue was found.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.351.qa.1.finalise-gaps-from-consumer-run.md`
**Gate File**: co-located at `task.351.gate.1.finalise-gaps-from-consumer-run.yml`
**Next Steps**: Step 5c review-pr, then /finalise.
