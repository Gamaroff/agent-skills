# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.1.ci-skip-exclusions-and-guard.yml](./task.324.gate.1.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Testing Completed**: 2026-11-29
**Gate Status**: CONCERNS

---

## Executive Summary

All four phases are delivered. Every row of task § 8's two tables is held by a test, and every guard rule and exit-2 shape is mutation-proven. The independent diff review raised two defects in `check-ci-skip.mjs`, and QA reproduced both by execution, each with a control:

- Patterns set in the workflow-level `env` are read as unset.
- A YAML escape that JSON rejects crashes with exit 1.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — fix TASK-324-QA-1 and -2

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (Progress Tracking 11/11 ticked)
- [x] Tests passing
- [x] Breaking changes documented (CHANGELOG: `CODE_PATTERNS: ""` restores the old behaviour)
- [x] Code on feature branch with open PR (#979, OPEN)

### Testing Approach

- [x] Automated Testing (unit, against real temp git repositories)
- [x] Regression Testing (full suite on the CI-parity host)
- [x] Security Review (probe engine on `is_docs`)
- [x] Code Review (independent Explore reviewer)

### Review Methodology

Direct tools, plus one independent Explore reviewer for the diff (dispatched 18:44Z, 81 s by its completion notice). Rationale: 4 phases, one module family (`docs/examples/ci/`), medium risk.

- Diff review: code review (the guard and the test files are code).
- `CI on 0b5af29ac487: pending`. Nothing was entered in the gate for CI. CI is gated at `/finalise`.
- Step 4b: not applicable. The change set holds no runnable prose (no `SKILL.md` or `shared/resources/*.md` changed). The runbook's one bash block uses a `<ci-dir>` placeholder.
- Standards-named validation: `npm run validate -- skills/<changed-skill>/` was not run, because no skill changed.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: `CODE_PATTERNS` | PASS | Verified | Byte-identical `is_docs` in both templates; 13 new cases per template, red before the change |
| Phase 2: wiring rules | CONCERNS | Verified | Rules 1–3 and the reader hold; TASK-324-QA-2 (exit code on a parse error) |
| Phase 3: path rules | CONCERNS | Verified | Rules 4–5, accept list and `--self-test` hold; TASK-324-QA-1 (workflow-level patterns) |
| Phase 4: runbook and records | PASS | Verified | Input row, guard section with limits, adoption line, CHANGELOG |

**Overall Phase Completion**: 4/4 delivered, 2 with findings

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| 1 | Every row of the two § 8 tables holds in a test | Classifier table: `CODE_PATTERNS: …` rows in both `classify-changes.test.js` (9 rows + glob + first-file + sourced). Guard table: one test per row in `check-ci-skip.test.js` (47 tests). Checked row by row | PASS |
| 2 | `--self-test` exits 0, and exits 1 with any one rule disabled | `--self-test exits 0 on the shipped guard`; rule 1–5 mutations each gave `self-test exit 1` (Mutations below) | PASS |
| 3 | `is_docs` still identical | `is_docs is identical to the GitHub Actions template's, default and overridden`, extended with two `CODE_PATTERNS` cases; `diff` of the two function bodies is empty | PASS |
| 4 | Guard imports only Node built-ins | `every import specifier in the guard begins with node:` (asserts ≥ 1 specifier) | PASS |
| 5 | Performance | Not applicable: no bound claimed | N/A |
| 6 | Every § 8 mutation recorded with the test it turned red | Mutations below | PASS |
| 7 | PR head `Test`/`ShellCheck` pass; test:remote recorded | `npm run test:remote` (CI=true), run 2: 9,246 tests, 9,243 pass, 0 fail, ratchet ok. Run 2 was at the tree that became `0b5af29`, apart from the implementation report. `lint:shell` clean (150 scripts). PR CI: **pending** at `0b5af29` | unverified (CI pending) |
| 8 | No added line names a consumer | `git diff origin/develop...HEAD`, the 4 patterns of `tests/no-consumer-names.test.js`: 2,267 added lines, 0 hits. Calibrated: the same matcher catches a sample of each pattern (the samples are not quoted here, since quoting them would itself add a consumer name) | PASS |
| 9 | CHANGELOG names the new default and the restoring setting | `changelog-cites.sh task.324` → `cites (task 324)`; the entry names the default and `CODE_PATTERNS: ""` | PASS |
| 10 | The runbook states what the reader search cannot see | `docs/runbooks/ci-docs-only-skip.md` § "The guard", "What it cannot see" | PASS |

Criteria drift: `clean` (base: review commit). Boundary signals in the criteria: none.

---

## Breaking Changes Validation

### Breaking Change: the `CODE_PATTERNS` default turns some docs paths into code

- Documented: Yes (CHANGELOG, runbook input row)
- Migration Path Provided: Yes (`CODE_PATTERNS: ""`)
- Migration Tested: Yes (`CODE_PATTERNS: CODE_PATTERNS empty, scripts/README.md → code=false`)
- Consumer Code Updated: N/A (template; consumers copy it)
- Notes: The change is in the safe direction: CI runs where it used to skip.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: TASK-324-QA-1 — workflow-level patterns are read as unset**

- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `patternsFromWorkflow` walks only the `changes` job. With `env: {DOCS_PATTERNS: "*", CODE_PATTERNS: ""}` at workflow level, the guard prints `ok: every rule passed` (exit 0). The classifier the workflow runs inherits those values and reads `tests/a.test.js` as docs. Control: the same values at step level fail rule 4 (exit 1).
- **Impact**: A consumer who sets the patterns at workflow level gets a green guard over the wrong docs set. That is the false pass rules 4 and 5 exist to prevent.
- **Recommendation**: Merge the root `env` under the job and step values, or refuse with exit 2 when either variable is set outside the `changes` job. Test each level.
- **Priority**: P1

### LOW Severity Issues (1)

- **TASK-324-QA-2** — `unquote()` passes a double-quoted scalar to `JSON.parse`. On `run: "echo \e"` this throws `SyntaxError: Bad escaped character in JSON`, and the process exits 1, the rule-failed code. Control: `"echo \n"` passes (exit 0). An unreadable second workflow file in the rule-3 loop ends the same way. It is in `top_issues` because it is a high-confidence bug and QA reproduced it.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS

The guard over this repository's tree (10,458 tracked files, 647 readers) took 2.6 s. No bound is claimed.

### Reliability — CONCERNS

TASK-324-QA-2 breaks the 0/1/2 exit contract on an unexpected parse error. A test holds every documented exit-2 shape.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 22 (`totals.executed` of `task.324.qa.1.security.run.json`), escaped 0
- `is_docs` is the classifier boundary: its `false` makes CI run, its `true` lets CI skip. Probed with `security-probe.mjs --sink filename --entry 'shell-fn:docs/examples/ci/github-actions/classify-changes.sh#is_docs' --cases-file task.324.qa.1.is-docs.cases.json`.
- **bash** (the supported shell): 11/11 as the contract says. That includes `$(touch PWNED).md` (nothing ran) and `docs/*` (matched as text, not expanded).
- **zsh**: 4 disagreements. zsh does not word-split the unquoted pattern list, so no pattern matches and every path reads as code. The base copy behaves the same (measured: `docs/guide.md` → code under zsh, on both base and head). The templates are bash-only (`#!/usr/bin/env bash`, run as `bash …`, sourced by the guard through `bash -c`), and that direction fails safe. This is `pre-existing` and routed to `recommendations.future`.
- The guard (`check-ci-skip.mjs`) reads repository files the owner points it at in their own CI. It takes no untrusted input beyond what `is_docs` decides. Its own decisions are held by 47 tests and 18 mutations.

### Maintainability — PASS

The guard has no dependencies and imports only `node:` modules (a test holds this). Every rule is mutation-proven, and the runbook states the limits.

---

## Code Review

Reviewer: independent Explore agent, scoped to the whole branch diff (2,624 patch lines, 14 files). Anchors were checked with `finding-anchors.js --rev HEAD`: all `ok`. Blocking resolved to true (the pipeline's `code_review_blocking=true`).

**Correctness bugs (2):**

- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:604` — workflow-level `env` patterns read as unset → read the root `env` too, or refuse. **Promoted: TASK-324-QA-1.** Reproduced by QA with a control (`repro-cr.mjs` in the session scratchpad):
  ```
  CR-1 workflow-level env: exit 0 :: ok: every rule passed
  CR-1 control: step-level env: exit 1 :: rule 4 never docs: .github/workflows/ci.yml reads as docs | …
  ```
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:91` — `JSON.parse` on a YAML-valid escape crashes with exit 1 → map it to `Unreadable`. **Promoted: TASK-324-QA-2.** Reproduced:
  ```
  CR-2 yaml escape \e: exit 1 :: SyntaxError: Bad escaped character in JSON at position 7
  CR-2 control: json-valid escape \n: exit 0 :: ok: every rule passed
  ```

Provenance: `check-ci-skip.mjs` is new in this branch, so neither finding is pre-existing.

**Cleanups (1):**

- `docs/examples/ci/github-actions/check-ci-skip.mjs:768` — `raw.length - (raw.length - X)` is `X` → name it once.

**Boundary**: `boundary: true` (`is_docs`). `probes_executed: 22`, `escaped: 0` (see Security).

**Mutations** (guard mutations ran on a scratchpad copy through `CHECK_CI_SKIP_GUARD`; the `is_docs` ones were applied and reverted with Edit; `git status` unchanged afterwards):

- mutation-proven: rule 1 disabled → `rule 1: a heavy job with no if: fails, and is named` (+5), self-test exit 1 → covered
- mutation-proven: rule 2 disabled → `rule 2: the aggregate without one heavy job fails` (+4), self-test exit 1 → covered
- mutation-proven: rule 3 disabled → `rule 3: on: [push, pull_request] fails` (+8), self-test exit 1 → covered
- mutation-proven: rule 4 disabled → `rule 4: DOCS_PATTERNS='*' with CODE_PATTERNS empty makes tests and scripts docs` (+1), self-test exit 1 → covered
- mutation-proven: rule 5 disabled → `rule 5: a literal path is found, with reader and path named` (+6), self-test exit 1 → covered
- mutation-proven: raw-text search removed → 33 red, incl. `the shipped snippet passes` → covered
- mutation-proven: joined-text half removed → no test red → `no-red-dead`: an equivalent mutant. 0 of 27,277 findings differ over this repository's tree. The half was dropped and § 3 and § 8 corrected
- mutation-proven: stale accept line ignored → `rule 5: an accepted pair passes; an accept line that matches nothing fails` → covered
- mutation-proven: exit 2 → pass, flow jobs → `exit 2: flow-style jobs, with the line named` → covered
- mutation-proven: exit 2 → pass, anchor/alias → `exit 2: an alias in jobs:, with the line named` → covered (after retargeting; the first fixture was also caught by the indentation check)
- mutation-proven: exit 2 → pass, merge key → `exit 2: a merge key in jobs:, with the line named` → covered (after retargeting)
- mutation-proven: exit 2 → pass, tab → `exit 2: a tab in the indentation, with the line named` → covered
- mutation-proven: exit 2 → pass, duplicate key → `exit 2: a duplicate key, with the line named` → covered
- mutation-proven: exit 2 → pass, expression → `exit 2: an expression as DOCS_PATTERNS, with the line named` → covered
- mutation-proven: exit 2 → pass, reusable job → `exit 2: a reusable-workflow job, with the line named` → covered
- mutation-proven: exit 2 → pass, folded if → `exit 2: a folded if:, with the line named` → covered
- mutation-proven: exit 2 → pass, missing workflow → `exit 2: a missing workflow, with the file named` → covered
- mutation-proven: exit 2 → pass, no docs → `exit 2: no tracked docs file — the search looked at nothing` → covered
- mutation-proven: exit 2 → pass, no readers → `exit 2: no reader file at all — the search looked at nothing` → covered
- mutation-proven: a docs match decides before `CODE_PATTERNS` (list order) → 11 red, incl. `CODE_PATTERNS: a path on both lists is code → code=true` and `is_docs is identical to the GitHub Actions template's, default and overridden` → covered
- mutation-proven: noglob restore dropped on the early return → `is_docs restores noglob on the early CODE_PATTERNS return` → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Existing classifier tests (both templates, 71 before this change) | PASS, unchanged |
| `changes-job.test.js` (concurrency pin) | PASS |
| Docs-set parity (5 fixed paths) | PASS; divergence asserted path by path |
| Full suite (`test:remote`, CI=true) | PASS, 9,243 / 0 fail |

---

## Test Artifacts

### Files Reviewed

`docs/examples/ci/github-actions/{check-ci-skip.mjs, check-ci-skip.test.js, classify-changes.sh, classify-changes.test.js, docs-set-parity.test.js, changes-job.yml}`, `docs/examples/ci/bitbucket-pipelines/{classify-changes.sh, classify-changes.test.js, bitbucket-pipelines.yml}`, `docs/runbooks/ci-docs-only-skip.md`, `CHANGELOG.md`.

### Test Commands Executed

```bash
command node --test 'docs/examples/ci/*/*.test.js'          # 142 pass
CI=true npm run test:remote                                 # 9,243 pass, 0 fail
bash scripts/lint-shell.sh                                  # clean, 150 scripts
command node docs/examples/ci/github-actions/check-ci-skip.mjs --self-test --classifier <each template's classify-changes.sh>   # ok: 6 cases, both
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:docs/examples/ci/github-actions/classify-changes.sh#is_docs' --cases-file docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.qa.1.is-docs.cases.json --record docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.qa.1.security.run.json --json
```

### Coverage Report

Not measured: the suite has no coverage instrument for shell or for these templates. Coverage is argued from the § 8 tables and the mutations above.

---

## Recommendations

### Immediate Actions (Blocking)

1. TASK-324-QA-1 — read workflow-level patterns, or refuse them (P1).
2. TASK-324-QA-2 — exit 2 on an unexpected parse or read error (P2).

### Short-term Actions (Non-Blocking)

1. `is_docs` under zsh: say "bash only" or split portably (pre-existing).
2. CR-3: name the accepted count once.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: One medium and one low finding, both reproduced and both in the new guard. Everything else is delivered and proven.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: TASK-324-QA-1 and TASK-324-QA-2 fixed and re-gated.

---

**QA Report**: co-located at `task.324.qa.1.ci-skip-exclusions-and-guard.md`
**Gate File**: co-located at `task.324.gate.1.ci-skip-exclusions-and-guard.yml`
**Next Steps**: `/qa-fix` for the two findings, then QA cycle 2 (full refute pass).
