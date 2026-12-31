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

## Mutation proofs (criterion #9)

Added 2026-12-07, after `/finalise` dod.1 found #9 unproved (`task.351.dod.1.finalise-gaps-from-consumer-run.md`, Step 2). The run was made against code at `f78b28ae9`. It followed `references/mutation-proving.md`:

1. Snapshot each source with `cp`.
2. Name the red test before mutating.
3. Make a one-line mutant with the file-edit tool.
4. Check that the mutant applied with the `diff` exit-code block, which printed `MUTATION APPLIED` and the edited line on every run.
5. Run the file.
6. Restore with `cp`, then `cmp` (silent after every mutant).
7. Run the baseline green at the start and at the end of each file's group of mutants. Between mutants, the restore was checked by `cmp` against the snapshot, not by a green run.

Fail-closed tests got a **permissive** mutant, one that makes the guard accept, not a disabled arm.

Every predicted test went red, and no test needed a fix. After the run, `git diff --quiet HEAD -- shared/ skills/ evals/` exits 0. Some mutants also turned other tests red; those are listed beside the predicted one.

Commands (node v26.14.0, run from the repository root):
- `node --test --test-reporter=tap --test-name-pattern "task 351" <file>` for `security-probe` (baseline 8/8) and `finalise-diff` (baseline 10/10, five tests × bash/zsh).
- `node --test --test-reporter=tap <file>` for `finalise-preconditions` (22/22) and `finalise-6c-head-read` (6/6).
- `bash shared/resources/pr-read.test.sh` (19 passed).

The red lines below are verbatim from the runner.

**`shared/resources/tests/security-probe.test.mjs`**, mutating `shared/resources/security-probe.mjs`

| Test (line) | Mutant | Red |
| --- | --- | --- |
| `:4664` a returns-the-offending-key predicate engages on payload-key under object-key + non-null | `:525` `refused ? "rejected" : "accepted"` → `refused ? "accepted" : "rejected"` | `not ok 1 - task 351: a returns-the-offending-key predicate engages …` (also red: `:4701`, `:4716`, `:4826`; 4/8 failed) |
| `:4687` under the default reading the same predicate is scored backwards | `:523` `if (spec.refusal === "non-null")` → `if (spec.refusal !== "null")` (the default reading goes through the non-null branch) | `not ok 2 - task 351: under the default reading the same predicate is scored backwards …` (only red, 1/8) |
| `:4701` object-key passes `__proto__` as an own key | `:508-513` `Object.defineProperty(arg, …)` → `arg[String(spec.input)] = "x"` | `not ok 3 - task 351: object-key passes __proto__ as an own key, never as the prototype` (also red: `:4664`, `:4716`, `:4826`) |
| `:4750` the defaults, named or omitted, run, record and key identically | `:2282` `base[field] = value === allowed[0] ? null : value` → `base[field] = value` | `not ok 5 - task 351: the defaults, named or omitted, run, record and key identically` (only red) |
| `:4794` the filename sink is unchanged, and the flags are declined on it | `:2270` `if (resolved.kind !== "js")` → `if (false && resolved.kind !== "js")` (permissive: flags accepted on a non-JS form) | `not ok 6 - task 351: the filename sink is unchanged — its verdict holds, and the flags are declined on it` (only red) |
| `:4809` a library caller's unknown flag value is declined, never run | `:2276` `if (!allowed.includes(value))` → `if (false && …)` (permissive) | `not ok 7 - task 351: a library caller's unknown flag value is declined, never run` (only red) |
| `:4826` `--refusal` / `--input-shape` on the CLI: bad value or non-JS entry exits 2 | (a) `:5790` CLI value check → `if (false && …)`; (b) `:5778` `isCliEntry \|\|` → `false && isCliEntry \|\|` (permissive, one per refusal) | (a) and (b) each: `not ok 8 - task 351: --refusal / --input-shape on the CLI — a JS entry runs; a bad value or a non-JS entry exits 2` (only red) |

**`shared/resources/tests/finalise-diff.test.mjs`**, mutating `shared/resources/finalise-diff.sh` (each red appears under both `[bash]` and `[zsh]`)

| Test (line) | Mutant | Red |
| --- | --- | --- |
| `:351` a merged GitHub PR whose merge commit is here is read from it, not the forge | `:170` `= MERGED` → `= MERGEDX` (merge arm never taken) | `not ok 2 - [bash] task 351: a merged GitHub PR whose merge commit is here is read from it, not the forge` and `not ok 7 - [zsh] …` (also red: `:304`, `:382`, `:406`, whose unresolved messages name the arm) |
| `:382` a merged Bitbucket PR whose merge commit is not here stays unresolved, naming it | `:171` `\|\| MERGE_SHA=""` → `\|\| MERGE_SHA=$(git rev-parse HEAD)` (permissive: an absent merge commit falls back to HEAD) | `not ok 3 - [bash] … merge commit is not here stays unresolved, naming it` and `not ok 8 - [zsh] …`. The reader printed `source=merge-commit … files=1` and exited 0 (expected 1). Only red. |
| `:406` a fast-forward merge (one parent) is never read as a merge commit | `:173` `\|\| SECOND=""` → `\|\| SECOND="$MERGE_SHA"` (permissive: a one-parent commit stands in for its own second parent) | `not ok 4 - [bash] … a fast-forward merge (one parent) is never read as a merge commit` and `not ok 9 - [zsh] …`. The reader printed `source=merge-commit merge=X head=X` and exited 0. Only red. |
| `:430` an OPEN Bitbucket PR that adds nothing stays unresolved | `:170` `[ "${PR_READ_STATE:-}" = MERGED ] &&` → `true &&` (permissive: the merge arm runs for any state) | `not ok 5 - [bash] task 351: an OPEN Bitbucket PR that adds nothing stays unresolved — the merge arm needs MERGED` and `not ok 10 - [zsh] …` (only red) |

**`evals/shared/tests/finalise-preconditions.test.mjs` and `finalise-6c-head-read.test.mjs`**. Both execute blocks cut from `skills/finalise/SKILL.md`, which source `.agents/skills/finalise/references/pr-read.sh`. So the mutants go into those two files: the copies the tests load, not the `shared/` source.

| Test (line) | Mutant | Red |
| --- | --- | --- |
| preconditions `:519` Step 0b, Bitbucket: state read with no gh call | (R1) `references/pr-read.sh:88` `if [ "$VCS" != "bitbucket" ]` → `if command -v gh …` (forge chosen by gh presence); (S3) `SKILL.md:245` drop `[ "$PR_READ_VCS" = github ] &&` from the review read; (S4) `SKILL.md:242` `DECLINED \| SUPERSEDED)` → `SUPERSEDED)` | Each of R1, S3, S4: `not ok 19 - Step 0b executed — task 351: on a Bitbucket remote the state is read with no gh call` (S3, S4: only red; R1 also reds 6c `:137`, `:193`) |
| preconditions `:556` Step 0b, GitHub: state read with no curl call | (R2) `references/pr-read.sh:88` `!= "bitbucket"` → `= "never"` (GitHub sent down the REST path) | `not ok 20 - Step 0b executed — task 351: on a GitHub remote the state is read with no curl call` (also red: the four older Step 0b GitHub tests, 6c `:157`, `:213`) |
| 6c `:137` Bitbucket: a 12-character head matching the pushed commit passes, with no gh call | R1 | `not ok 1 - 6c on Bitbucket: a 12-character head that matches the pushed commit passes, with no gh call` |
| 6c `:145` Bitbucket: a head that differs HALTs, naming both | (S1) `SKILL.md:2469` `[ "${PR_HEAD:0:12}" = "${CI_HEAD_2:0:12}" ]` → `[ -n "${CI_HEAD_2:0:12}" ]` (permissive comparison) | `not ok 2 - 6c on Bitbucket: a head that differs HALTs, naming both` (only red) |
| 6c `:157` GitHub: head read through gh, no curl call | R2 | `not ok 3 - 6c on GitHub: the head is read through gh, with no curl call` |
| 6c `:165` a failed read HALTs, an empty head is never a match | (S2) `SKILL.md:2468` `pr_read … && PR_HEAD="$PR_READ_HEAD"` → `pr_read …; PR_HEAD="${PR_READ_HEAD:-$CI_HEAD_2}"` (permissive: a failed read falls back to the pushed head) | `not ok 4 - 6c: a failed read HALTs — an empty head is never a match` (only red) |
| 6c `:193` Step 3a, Bitbucket: state and base bound, no gh call, review unknown | R1; (S5) `SKILL.md:547` drop `[ "$PR_READ_VCS" = github ] &&`; (S6) `SKILL.md:544` `DECLINED \| SUPERSEDED)` → `SUPERSEDED)` | Each of R1, S5, S6: `not ok 5 - Step 3a on Bitbucket: state and base are bound with no gh call; the review decision stays unknown` (S5, S6: only red) |
| 6c `:213` Step 3a, GitHub: state, base and review bound, no curl call | R2 | `not ok 6 - Step 3a on GitHub: state, base and review decision are bound with no curl call` |

**`shared/resources/pr-read.test.sh` §8b**, mutating `shared/resources/pr-read.sh` (the file the test sources as `$LIB`)

| Check | Mutant | Red |
| --- | --- | --- |
| Bitbucket, merged PR: state and merge commit read | `:171` `opt((d.get("merge_commit") or {}).get("hash", ""))` → `opt("")` | `FAIL  Bitbucket, merged PR: state and merge commit read` (also red: "no source branch") |
| Bitbucket, no source branch: state and merge commit stay in place | `:169` drop `opt(…)` around the source-branch name (an absent branch prints an empty field, which shifts the fields after it) | `FAIL  Bitbucket, no source branch: state and merge commit stay in place` (only red) |
| Bitbucket, open PR: merge commit empty, read succeeds | `:179` delete `[ "$PR_READ_MERGE_COMMIT" = "-" ] && PR_READ_MERGE_COMMIT=""` | `FAIL  Bitbucket, open PR: merge commit empty, read succeeds` (only red) |
| GitHub, merged PR: read through gh, curl never called | `:94` `--json …,headRefName,state,mergeCommit` → `--json …,headRefName` | `FAIL  GitHub, merged PR: state and merge commit read through gh, curl never called` (only red) |
| GitHub, open PR: the `-` placeholder reads as an empty merge commit | `:98` delete `[ "$PR_READ_MERGE_COMMIT" = "-" ] && PR_READ_MERGE_COMMIT=""` | `FAIL  GitHub, open PR: the '-' placeholder reads as an empty merge commit` (only red) |

These were proved earlier and named in the implementation report, so they were not re-run: `git-output-bounded.test.mjs:124` (criteria-drift > 1 MiB), `security-probe.test.mjs:4716` (`--refusal non-null` empty string), and `finalise-diff.test.mjs:304` (merged Bitbucket PR, which F1 above also reds).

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
