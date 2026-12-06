# QA Report: Task 353 - tick-in-pr answers a refused ref name with a reason of its own

**Task**: [Link to task document](./task.353.tick-in-pr-ref-name-refusal-reason.md)
**Gate File**: [task.353.gate.1.tick-in-pr-ref-name-refusal-reason.yml](./task.353.gate.1.tick-in-pr-ref-name-refusal-reason.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-06
**Gate Status**: PASS

---

## Executive Summary

`tick-in-pr.js` now answers a `--base` or `--branch` that `isRefName` declines with `ref-name-refused` (exit 2, unchanged) and a message that names the accepted set. The rule text lives once, as `REF_NAME_RULE` in `pipeline-answers.js`, and both refusal sites print it. No open finding.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

Direct tools only. The diff review was done inline: no review subagent was dispatched, so independent review did not run. Diff review: code review (the change set holds code). Step 4b: not applicable, no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` prompt changed).

CI on 601761e35f60: pending (read once, never waited on; `/finalise` gates CI on the final commit).

Re-review scope: first review, whole branch diff.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| 1: share the rule (`REF_NAME_RULE`, `conflictFor`) | PASS | Verified | `pipeline-answers.js` exports the constant; rendered conflict text unchanged. |
| 2: `RefNameRefused` and the `ref-name-refused` reason | PASS | Verified | Subclass of `UsageError`, one throw site, mapped in `run`; exit stays 2. |
| 3: tests, bundles, CHANGELOG, doc sweep | PASS | Verified | 7 bundle copies regenerated; `bundle:check` clean. |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| A refused ref name answers `ref-name-refused`, exit 2 | PASS | `tick-in-pr.test.mjs`, test "a git-valid name isRefName declines answers ref-name-refused…" (5 names x 3 call sites). |
| The message names the accepted set, from one shared text | PASS | `tick-in-pr.js:535` and `pipeline-answers.js` `conflictFor` both build from `REF_NAME_RULE`. |
| A generic malformed call still answers `usage` | PASS | Control in the same test (`probe --bogus`). |
| Tests in § 8 pass; each mutation turns the named test red | PASS | Record below. |
| Doc sweep done, output recorded | PASS | Record below. |
| CHANGELOG entry citing the task | PASS | `changelog-cites.sh task.353` prints `cites (task 353)`. |
| Criteria unchanged since review | PASS | `criteria-drift.js`: `clean` (base: reviewed-blob). |

### Record: mutation results (criterion 7)

Each source file was snapshotted with `cp`, mutated with the edit tool, run, restored, and checked with `cmp`. Baseline before and after: 91 tests, 91 pass, 0 fail, in `tick-in-pr.test.mjs` plus `pipeline-answers.test.mjs`.

Command for every row: `command node --test shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/pipeline-answers.test.mjs`

mutation-proven: `tick-in-pr.js` `run`, the `RefNameRefused` branch disabled (`if (false && …)`) → "ref names: a --base or --branch that is not a branch name exits 2 before any git call, and writes no ref (task.344)" and "ref names: a git-valid name isRefName declines answers ref-name-refused and names the accepted set (task.353)" (2 failed, 89 passed) → covered

mutation-proven: `tick-in-pr.js` guard message with `: ${REF_NAME_RULE}` removed → "ref names: a git-valid name isRefName declines answers ref-name-refused and names the accepted set (task.353)" → covered

mutation-proven: `pipeline-answers.js` `conflictFor` with a hand-written copy of the rule that ends `.lockfile` instead of `.lock` → "11a: the conflict for a refused name carries REF_NAME_RULE, the one wording the engine shares (task.353)" → covered

M4 (`tick-in-pr.js`, the second catch maps `RefNameRefused` too): no test, by construction. That catch cannot see the error, because the guard throws it in `parseArgs`, which the first catch handles; the task's § 8 asks for it to be recorded this way, not as a gap.

The third proof held only after the assertion was tightened during development: an `includes` check passed on the `.lockfile` copy because the longer text still contains the rule as a prefix. It is now exact equality in `pipeline-answers.test.mjs` and `endsWith` in `tick-in-pr.test.mjs`. All three proofs name committed tests. Three of three mutations proven, none skipped.

### Record: doc sweep (criterion 11)

Command (Phase 3): `git grep -n 'tick-in-pr' -- docs ':!docs/tasks'`

Output, trimmed to the path and the line number (full lines are in the task's Phase 3 note):

```
docs/development/project-completion-roadmap.md:109
docs/development/project-completion-roadmap.md:131
docs/development/project-completion-roadmap.md:135
docs/development/project-completion-roadmap.md:137
docs/development/project-completion-roadmap.md:359
docs/development/project-completion-roadmap.md:360
docs/reference/configuration.md:324
```

None restates the refusal's reason. The roadmap lines are the task rows and Change Log entries; `configuration.md:324` describes `developNext.tickVia`. A second sweep for the old wording, `git grep -n -E 'ref-name-refused|must be a branch name' -- . ':!docs/tasks' ':!skills/*/references'`, returns only `CHANGELOG.md`, the engine and its test. No in-repo consumer keys on `reason == "usage"` for this refusal: the three call sites in `develop-batch/SKILL.md` and `develop-next/SKILL.md` print the reason and HALT.

---

## Breaking Changes Validation

### Breaking Change: refusal reason `usage` → `ref-name-refused`
Documented: Yes (CHANGELOG, marked Breaking (narrow))
Migration Path Provided: Yes (match the new reason, or test the exit code)
Migration Tested: N/A (no in-repo caller matches the old reason; swept above)
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

HIGH: 0, MEDIUM: 0, LOW: 0.

---

## NFR Assessment

### Performance — PASS
A constant and an `instanceof` check on an error path.

### Reliability — PASS
`RefNameRefused extends UsageError`, so a catch for `UsageError` still sees it. The exit code is unchanged.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 26 (run record: `task.353.qa.1.tick-in-pr-ref-name-refusal-reason.security.run.json`, `escaped: 0`)
- `boundary_signals: ['refused']`, from `probe-boundary-signals.mjs`. The predicate `isRefName` is unchanged by this diff (identical on `origin/develop`); the diff changes what the refusal is called. I ran the `git-name` sink against it anyway. Two hostile cases came back `accepted`: `config-root` and `config-nested`. Both are file-path cases for a docs classifier (`skills-config.yaml`), and that string is a valid branch name, so the sink does not fit these two cases. Control: the same output on base, so per 5b they are `pre-existing` and are not gate entries. A future note is in the gate.

### Maintainability — PASS
One definition of the rule text. The tests follow the constant and compare exactly.

---

## Code Review

Reviewed inline (no subagent). Advisory unless a bug is reproduced.

**Correctness bugs (0):** none. Checked: the guard still runs before any git call; the `--json` flag is read the same way the existing `usage` branch reads it; the second catch is untouched; the new test's control (`probe --bogus`) still answers `usage`.

**Cleanups (0):** none.

Step 3b provenance and re-rating: nothing to attribute.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `tick-in-pr.test.mjs` + `pipeline-answers.test.mjs` | 91 / 91 pass |
| Full `ci:fast` on the LAN server, `CI=true` (run at Step 3) | 9585 tests, 0 fail |
| `npm run bundle:check` | 129 skills checked, 0 problems |
| `npm run validate -- skills/<s>/` for develop-next, develop-batch, develop-story, develop-task, develop-bug | all pass |

### Test Commands Executed
```bash
command node --test shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/pipeline-answers.test.mjs
npm run bundle:check
npm run validate -- skills/develop-next/   # and the four others
command node .agents/skills/qa-task/references/security-probe.mjs --sink git-name --entry 'shared/resources/pipeline-answers.js#isRefName' --json
```

Standards-named validation commands: `npm run validate` over each changed skill, run above.

Platform variance: no environment-derived path reaches a validator in this change set.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. A ref-name sink in the security corpus, so `isRefName` can be probed without reading two non-fitting cases by hand (pre-existing, in the gate).

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

**QA Report**: co-located at `task.353.qa.1.tick-in-pr-ref-name-refusal-reason.md`
**Gate File**: co-located at `task.353.gate.1.tick-in-pr-ref-name-refusal-reason.yml`
**Next Steps**: PR conformance review (Step 5c), then `/finalise`.
