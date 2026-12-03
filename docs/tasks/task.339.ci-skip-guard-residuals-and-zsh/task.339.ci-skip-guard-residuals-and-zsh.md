---
id: task.339
title: "CI skip guard: task 324 residuals and is_docs under zsh"
type: task
description: "Close the four items task 324 left open: the runner assumption in LIMITS, an accurate message for a non-misspelt key, any-case key matching only in env: maps, and is_docs agreeing with bash under zsh."
tags: [ci, docs-only-skip, check-ci-skip, qa-residual, zsh]
category: infrastructure
status: accepted
priority: Medium
risk_level: low
created: 2026-11-30
updated: 2026-12-03
completed_date: 2026-12-03
estimated_effort_hours: 4
pr_number: 1009
---

# Technical Task: CI skip guard: task 324 residuals and is_docs under zsh

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.339.review.1.ci-skip-guard-residuals-and-zsh.md` implemented 2026-12-03

---

## 1. Overview

Task 324 (PR #979) added `CODE_PATTERNS` exclusions to the docs-only CI skip templates, plus the wiring guard `check-ci-skip.mjs`. Four things were left open. The owner accepted three QA residuals at gate 9: TASK-324-QA-27, QA-28 and QA-29. `/finalise` deferred a fourth here: `is_docs` gives the wrong answer under zsh.

**Scope**: the guard's `LIMITS` and two of its key checks, `is_docs` in both classifier templates, the runbook, and their tests.

**Key deliverables**:
- `LIMITS` and the runbook state that rules 4 and 5 assume a Linux or macOS runner (QA-27).
- A key such as `DOCS_PATTERNS-x` gets a message that is true of it (QA-28).
- Any-case key matching applies to `env:` maps only, with the two missing tests (QA-29).
- `is_docs` gives the same answer under zsh as under bash, in both templates, kept identical.

**Expected outcome**: the guard's messages and limits are accurate, and re-running task 324's `/finalise` security probe on `is_docs` reproduces nothing under zsh.

## 2. Motivation

### Current Problems

- **QA-27 (medium):** the guard treats key case as significant because a Windows runner reads environment names without case. But it never reads `runs-on:`, and it searches values with case. The shipped snippet runs on `ubuntu-latest`, and `LIMITS` does not say the rules assume it.
- **QA-28 (low):** `DOCS_PATTERNS-x` matches `PATTERN_VARS` (`\b` matches at `-`), so it gets the `MISSPELT` message, "write it in upper case". It already is upper case.
- **QA-29 (low):** the any-case check runs on every map the walk visits, not only `env:` maps. So a `with:` input `docs_patterns`, which becomes `INPUT_DOCS_PATTERNS` and never the variable, is refused with exit 2. Two branches have no test: a lower-case key outside `env:`, and `MY_DOCS_PATTERNS` / `docs_patterns_x` passing.
- **zsh:** zsh does not word-split an unquoted parameter expansion, and does not read `$p` in a `case` pattern as a pattern. So `for p in ${DOCS_PATTERNS-…}` loops once over the whole list, and every path reads as code. This fails safe (CI runs, never skips), and it predates task 324: `origin/develop`'s classifier has the same loop. But `/finalise`'s probe engine always runs a zsh leg when zsh is installed, so it reproduced 8 low-severity cases. They were deferred to this task.

### Benefits

- The guard says what it assumes, and its refusals are true of the key they name.
- A valid workflow with a `with:` input named like a pattern key is no longer refused.
- The classifier behaves the same in either shell. The next `/finalise` probe of it holds without a deferral.

## 3. Technical Background

### Current state (grepped at `fb9563fb6`)

- `LIMITS` (`docs/examples/ci/github-actions/check-ci-skip.mjs:56`, *(`export const LIMITS = [`)*) has four entries. None names the runner.
- `PATTERN_VARS`, `PATTERN_KEY_ANY_CASE`, `PATTERN_KEY` and `MISSPELT` (`check-ci-skip.mjs:618-622`). The walk tests each key with `named = PATTERN_VARS.test(k) || PATTERN_KEY_ANY_CASE.test(k)` (`:730`), refuses a named key outside `allowedEnvs` (`:731-732`), and gives `MISSPELT` to every named key that is not `PATTERN_KEY` (`:733-734`). The workflow-level check uses `MISSPELT` too (`:753-755`).
- `is_docs()` is at `docs/examples/ci/github-actions/classify-changes.sh:74` and `docs/examples/ci/bitbucket-pipelines/classify-changes.sh:44`. The loops over `${CODE_PATTERNS-…}` and `${DOCS_PATTERNS-…}` are at `:78`/`:82` and `:48`/`:52`. Both files start `#!/usr/bin/env bash`.
- The two `is_docs` bodies must stay identical: `docs/examples/ci/bitbucket-pipelines/classify-changes.test.js` compares them.

### Measured (2026-11-30, at `fb9563fb6`)

Each path was run through `is_docs` after sourcing the GitHub template:

| Shell | `apps/web/README.md` | `scripts/README.md` | `docs/*` |
| --- | --- | --- | --- |
| bash | docs | code | — |
| zsh | **code** | code | — |
| zsh after `emulate sh; set -f` | docs | code | docs |

`emulate sh` sets `SH_WORD_SPLIT` and `GLOB_SUBST`, which is the bash behaviour `is_docs` relies on. Whether to put it at the top of each template (a guarded `[ -n "${ZSH_VERSION:-}" ] && emulate sh`) or inside `is_docs` is Phase 3's call. The `/finalise` probe calls the function after sourcing the file (`shell-fn:` form), so either has to work when the file is sourced.

### Target

- `LIMITS` gains one entry: rules 4 and 5 assume a Linux or macOS runner, as the shipped `ubuntu-latest` snippet does.
- The walk works out `named` and `misspelt` separately. `MISSPELT` is given only when `PATTERN_KEY_ANY_CASE` matches. Any other named key that is not exact is told it is not the exact name. The any-case test applies only where the map is an `env:` map.
- `is_docs` gives bash's answers under zsh, in both templates.

### Important Clarifications

- QA-27 needs a statement of the assumption, not Windows support. Refusing on a non-Linux `runs-on:` is the other option in the gate. It is out of scope unless the statement proves insufficient.
- Stating "bash only" instead of fixing zsh would leave the probe reproducing the 8 cases on every future `/finalise`, because the engine has no way to run a control under bash alone. So the fix is preferred.

## 4. Scope

**In scope**
- ✅ `docs/examples/ci/github-actions/check-ci-skip.mjs`: `LIMITS`, the key walk and its messages.
- ✅ `is_docs` in both `classify-changes.sh` templates, kept identical.
- ✅ `docs/runbooks/ci-docs-only-skip.md`: the runner assumption, under "What the guard promises".
- ✅ The tests beside each file.

**Out of scope**
- ❌ Windows support, or reading `runs-on:`.
- ❌ Anything the guard's claim already excludes: concealment, `container:`, symlinks and shell-startup variables (task 324, narrowed claim).
- ❌ A shell-selection flag for the `/finalise` probe engine. If that is wanted, it is its own task.

## 5. Breaking Changes

None. A workflow refused today only because of a `with:` key named like a pattern key now passes (QA-29). Every other verdict is unchanged. The zsh fix only changes runs under zsh, where every path read as code.

## 6. Implementation Plan

> Detailed implementation guide: [task.339.plan.ci-skip-guard-residuals-and-zsh.md](task.339.plan.ci-skip-guard-residuals-and-zsh.md)

### Phase 1: Guard messages and scope (QA-28, QA-29) — Risk: Low
- [x] Give `MISSPELT` only for a key that `PATTERN_KEY_ANY_CASE` matches; any other named key that is not exact says it is not the exact name.
- [x] Apply the any-case test only to `env:` maps: a map that is the value of an `env` key, found by passing the parent key down the walk (so a sibling step's, a `container:`'s or a service's `env:` still refuses a lower-case key, as today).
- [x] Tests: `DOCS_PATTERNS-x` message, a lower-case key outside `env:` (a `with:` input passes), `MY_DOCS_PATTERNS` and `docs_patterns_x` passing.

### Phase 2: The runner assumption (QA-27) — Risk: Low
- [x] Add the `LIMITS` entry and the runbook sentence.
- [x] A test asserts the entry is printed with the guard's limits.

### Phase 3: is_docs under zsh — Risk: Low
- [x] Make `is_docs` split and match the same way under zsh, in both templates, kept identical.
- [x] Tests: run `is_docs` under zsh over the 4 deferred inputs (`$(touch PWNED).md`, `docs/*`, `contest/a.md`, `apps/web/README.md`) and the classifier rows, in each template (8 deferred cases in all). Skipped with a stated reason where zsh is absent locally; CI installs zsh (`.github/workflows/test.yml` "Install awk variants and zsh"), and `tests/ci-tool-skips.test.js` fails a zsh skip under `CI=true`, so the probe must be a form that test sees (`command -v zsh`).
- [x] Re-run task 324's probe plan (`docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.dod.1.security.plan.json`) on the two `is_docs` entries: 0 overblocked and 0 reproduced. Task 324's record (`task.324.dod.1.security.run.json`) has `overblocked: 4` on each `is_docs` entry; those 8 are the deferred zsh cases (4 inputs × 2 templates).

## 7. Files Summary

- `docs/examples/ci/github-actions/check-ci-skip.mjs`: `LIMITS`, key walk
- `docs/examples/ci/github-actions/check-ci-skip.test.js`: Phase 1 and 2 tests
- `docs/examples/ci/github-actions/classify-changes.sh`: `is_docs`
- `docs/examples/ci/bitbucket-pipelines/classify-changes.sh`: `is_docs`, identical
- `docs/examples/ci/github-actions/classify-changes.test.js`, `docs/examples/ci/bitbucket-pipelines/classify-changes.test.js`: zsh tests
- `docs/runbooks/ci-docs-only-skip.md`: the runner assumption
- `CHANGELOG.md`: one entry

## 8. Testing Strategy

- **Unit**: the tests named in each phase, run by `npm test` on every PR (`docs/examples/ci/*/*.test.js`).
- **Mutation**: for each change, revert it and name the test that goes red. Remove the `env:`-only condition (the `with:` test goes red), restore the old `MISSPELT` branch (the `DOCS_PATTERNS-x` test), and drop the zsh fix (the zsh `is_docs` test). Record each in the QA report.
- **Probe**: the re-run of task 324's `is_docs` probe entries (Phase 3), with its record in the QA report.
- **Performance**: not applicable; no bound is claimed.

## 9. Success Criteria

### Functional
- [x] `DOCS_PATTERNS-x` is refused with a message that does not say "write it in upper case" (`check-ci-skip.test.js`).
- [x] A `with:` input `docs_patterns` passes; `MY_DOCS_PATTERNS` and `docs_patterns_x` pass (`check-ci-skip.test.js`).
- [x] `LIMITS` and the runbook state the Linux/macOS runner assumption.
- [x] Under zsh, `is_docs` gives bash's answer for every classifier row and the 8 deferred cases, in both templates (the zsh tests).
- [x] The two `is_docs` bodies are still identical (`classify-changes.test.js` parity test).

### Quality
- [x] Every mutation in § 8 is recorded in the QA report with the test it turned red.
- [x] The re-run of task 324's `is_docs` probe entries reports 0 overblocked and 0 reproduced cases on both entries, recorded in the QA report. (`reproduced` is already 0 in task 324's record; the 8 deferred zsh cases are its `overblocked` count, 4 per entry, so `overblocked` is the figure that must move.)
- [x] The PR head's `Test` and `ShellCheck` CI jobs pass.

### Migration
- [x] `CHANGELOG.md` `[Unreleased]` cites (task 339).

## 10. Risk Assessment

- **LOW — `emulate sh` changes more than splitting.** It also changes other zsh options for the rest of the script. Mitigation: the zsh tests run the whole classifier rows, not only `is_docs`. Under bash it is a no-op behind the `ZSH_VERSION` guard.
- **LOW — the `env:`-only rule lets a lower-case key slip through somewhere it matters.** Mitigation: the env context is the only place a name is read without case. The Phase 1 test pins that a lower-case key in an `env:` map is still refused.

## 11. Rollback Plan

- **Immediate**: revert the merge commit. Every change is in the guard, the templates and their docs, and nothing else reads them.
- **Trigger**: a template classifies differently under bash after the change, or the parity test fails.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-03
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.339.qa.1.ci-skip-guard-residuals-and-zsh.md](./task.339.qa.1.ci-skip-guard-residuals-and-zsh.md)
- **Gate File**: [task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml](./task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml)

### Test Coverage Summary
- **Tests Executed**: 174
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified. Five mutations each turned their named test red. Task 324's probe plan re-run: 75 executed, 0 reproduced, 0 overblocked, 0 escaped. CI on the head was pending at review; `/finalise` grades it.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.339.qa.1.ci-skip-guard-residuals-and-zsh.md`
**Gate File**: `task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** All 9 success criteria are met, #8 graded from CI on `d06228cb4`
✅ **Tests & PR Review:** PR #1009. The `/review-pr` report reads APPROVE. CI is SUCCESS over 5 checks.
✅ **Documentation:** The CHANGELOG cites task 339. The runbook states the runner assumption.
✅ **Security Review:** PASS. 81 probe cases across 3 controls: 0 reproduced, 0 escaped.
⚠️ **Compliance Review:** NOT_APPLICABLE (internal CI tooling)

**Task marked as ACCEPTED on:** 2026-12-03

**Detailed Verification Log:** See `task.339.dod.1.ci-skip-guard-residuals-and-zsh.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-30 | 1.0     | Initial draft — task 324 residuals QA-27..29 and the deferred zsh probe cases | create-task |
| 2026-12-03 | 1.1     | Review passed (8/10): probe criterion now names `overblocked` (the record already reads 0 reproduced); the 8 deferred cases stated as 4 inputs × 2 templates; zsh tests run on CI; `env:`-map test defined by the parent key | review-task |
| 2026-12-03 |         | Status → ready-for-development | review-task |
| 2026-12-03 |         | Implemented — 8 files, 9 tests (5 guard, 2 zsh × 2 templates); probe re-run 0 overblocked / 0 reproduced. Status → ready-for-review | develop |
| 2026-12-03 |         | QA gate PASS (100/100) — 0 findings; 5/5 mutations covered; probe 75 executed, 0 reproduced | qa-task |
| 2026-12-03 |         | Correction to the develop row: the branch adds 7 tests (5 guard, 1 zsh per template), not 9; `pr_number: 1009` recorded (PR review 1, PC-1/PC-2) | develop-task |
| 2026-12-03 | 1.2 | DoD passed — accepted (PR #1009) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: guard messages and scope
- [x] Phase 2: the runner assumption
- [x] Phase 3: is_docs under zsh

## References

- [Task 324 gate 9](../task.324.ci-skip-exclusions-and-guard/task.324.gate.9.ci-skip-exclusions-and-guard.yml): TASK-324-QA-27..29, accepted as residuals
- [Task 324 gate 10](../task.324.ci-skip-exclusions-and-guard/task.324.gate.10.ci-skip-exclusions-and-guard.yml): `recommendations.future`
- Task 324's `/finalise` probe record: `docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.dod.1.security.run.json` (8 zsh cases deferred here)

## Notes

- QA artifacts will land in this directory: `task.339.qa.{N}.*.md`, `task.339.gate.{N}.*.yml`, `task.339.bug.{N}.*.md`.
