---
id: task.344
title: "tick-in-pr refuses a --base or --branch that is not a branch name"
type: task
description: "tick-in-pr.js refuses, as usage (exit 2) and before any git call, a --base or --branch value that is not a plain branch name, reusing pipeline-answers.js isRefName; today a refspec value (develop:refs/heads/main) makes git fetch write a local ref, and a single-dash value (-m) is read by git fetch as an option."
tags: [develop-next, develop-batch, tick, tick-in-pr, security-review-follow-up]
category: infrastructure
status: accepted
priority: Low
risk_level: low
created: 2026-12-01
updated: 2026-12-04
assignee: Claude
estimated_effort_hours: 2
github_issue: 992
completed_date: 2026-12-04
pr_number: 1025
---

# Technical Task: tick-in-pr refuses a --base or --branch that is not a branch name

**GitHub Issue**: [#992](https://github.com/Gamaroff/agent-skills/issues/992)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.344.review.1.tick-in-pr-ref-name-guard.md` implemented 2026-12-04

---

## 1. Overview

`shared/resources/tick-in-pr.js` passes `--base` and `--branch` to `git fetch -q origin <value>`
without checking that the value is a branch name. The only guard is that a value must not start
with `--`. A refspec value such as `develop:refs/heads/main` makes the fetch **write a local ref**.
A single-dash value such as `-m` is read by `git fetch` as an option. Both values come from trusted
config or run state, so the risk is low, but the engine is the one place that can refuse them.

This task adds a parse-time check: a `--base` or `--branch` value that is not a plain branch name
answers `usage`, exit 2, before any git command runs. It reuses the repository's existing
branch-name rule, `isRefName` in `shared/resources/pipeline-answers.js`, rather than writing a
second one.

**Deliverables:** the check in `parseArgs`; a mutation-proven test that also proves no ref is
written; the bundled copies refreshed; a CHANGELOG entry.

**Outcome:** every value `tick-in-pr.js` hands to `git fetch` as a ref is one `isRefName` accepts.
Every branch name the pipelines use today is still accepted.

Source: the two spec challenges in the task.335 DoD 1 security review
(`../task.335.develop-next-ticks-inside-the-item-pr/task.335.dod.1.develop-next-ticks-inside-the-item-pr.md`,
§ Step 3, the `--base 'develop:refs/heads/main'` and `--branch '-m'` bullets). The item was carried
in gate 7's `recommendations.future` as `remedy: unverified`. The remedy was run for this task; see
§ 3 › Remedy check.

## 2. Motivation

**Current problems:**

- A refspec `--base` writes a ref. This was measured end to end in a scratch clone:
  `tick-in-pr.js needs-rebase --base 'develop:refs/heads/main' --file roadmap.md --json` answered
  `unknown`, exit 1. It failed closed, but **`refs/heads/main` had been created** by the fetch.
- A single-dash value is an option to git. `--base '-m'` answered `unknown`, exit 1 ("no
  merge-base between HEAD and origin/-m"). `git fetch -q origin -m` itself exits 0, because git
  reads `-m` as `--multiple`. The engine reaches the right answer only by accident, one step later.
- The `/^--/` guard in `parseArgs` stops only double-dash values. Every other malformed name
  (`a..b`, `foo.lock`, `@{`, a space, `refs/../x`) is accepted and passed on.

**Benefits:**

- A malformed value is refused with a message that names the flag and the value. The run is
  answered `usage`, not `unknown`, and nothing in the repository changes.
- One branch-name rule serves both `pipeline-answers.js` and `tick-in-pr.js`. A future change to it
  reaches both.

## 3. Technical Background

### Current Architecture

Citations were taken against `develop` `b90998e01` and re-anchored on 2026-12-04 against
`0101183a4` (task.336 had moved them by six lines).

- **The only value guard:** `shared/resources/tick-in-pr.js:492`
  *(`if (v === undefined || /^--/.test(v))`)* in `parseArgs` (`:480`). It refuses a missing value
  or one starting with `--`, and nothing else for `--base` or `--branch`.
- **`--base` reaches git** in `needsRebase` (`:166`): `exec("git", ["fetch", "-q", "origin", base])`
  at `:169`, then `merge-base HEAD origin/${base}` and `diff … origin/${base}`. `needsRebase` is
  called by the `needs-rebase` command (in `run`) and by `refusal` (both its Bitbucket and GitHub
  arms).
- **`--branch` reaches git** in `probe` (`:223`): `exec("git", ["fetch", "-q", "origin", o.branch])`
  at `:250`, then `refs/remotes/origin/${o.branch}` and `refs/heads/${o.branch}`.
- **`--pr-base`** is only compared with `--base` in `decideRoute` (`:80`) and printed. It never
  reaches git.
- **The existing rule:** `shared/resources/pipeline-answers.js:133` *(`function isRefName(value)`)*.
  It is git's ref-name rules narrowed to `[A-Za-z0-9._/-]`. It refuses an empty value, a leading `-`
  or `/`, a trailing `/` or `.`, a `.lock` suffix, `..`, `//`, and a component starting with `.`. It
  is exported at `:863`, and held by `shared/resources/tests/pipeline-answers.test.mjs:554`
  (*11b: isRefName accepts the branch shapes the pipelines use*). Loading the module has no side
  effects: its `main` runs only under `require.main === module` (`:849`). It takes 2 ms to load.
- **Bundling:** the bundler follows sibling `require("./x.js")`
  (`skills/create-skill/scripts/bundle_skill.py:96`, `JS_SIBLING_RE`). A new
  `require("./pipeline-answers.js")` in `tick-in-pr.js` therefore adds `pipeline-answers.js` to the
  `develop-next` and `develop-batch` closures. Neither skill bundles it today (`ls
  skills/develop-{next,batch}/references | grep pipeline-answers`: no match).

### Remedy check (the gate's remedy was unverified)

These were run on 2026-12-01 against `develop` `b90998e01`.

| Value | `git check-ref-format --branch` | `isRefName` | `tick-in-pr.js parseArgs` today |
| --- | --- | --- | --- |
| `a..b` | 128 (refused) | false | accepted |
| `-x` | 128 | false | accepted |
| `foo.lock` | 128 | false | accepted |
| `@{` | 128 | false | accepted |
| `a b` | 128 | false | accepted |
| `refs/../x` | 128 | false | accepted |
| `develop:refs/heads/main` | 128 | false | accepted |
| `+develop:refs/heads/main` | 128 | false | accepted |
| `-m` | 128 | false | accepted |
| `@{-1}` | **0 inside a repo** (prints the previous branch), 128 outside | false | — |
| `` (empty) | 128 | false | usage (required) |
| `develop`, `feature/task.335.develop-next-ticks-inside-the-item-pr`, `epic/1.2.name`, `hotfix/v0.73.1` | 0 | true | accepted |

Commands: `git check-ref-format --branch "$v"; echo $?` over the values, and
`command node -e 'require("./shared/resources/pipeline-answers.js").isRefName(v)'` and
`parseArgs(["needs-rebase","--base",v,"--file","x"])` for each. The end-to-end proof is in § 2.

**What the check shows:** the gate's suggested remedy, `git check-ref-format --branch`, has a trap.
Inside a repository it **resolves** `@{-N}` to a real branch and exits 0, so its exit code alone is
not a validator. `isRefName` is pure, refuses everything the table lists, and accepts every branch
shape the pipelines use. It is also the rule the repository already holds with a test. This task
uses it and spawns no extra `git`.

### Target Architecture

- `parseArgs` refuses a `--base` or `--branch` value for which `isRefName` is false. It answers
  `usage`, exit 2, with a message naming the flag and the value (`JSON.stringify`), for example
  `--base must be a branch name (got "develop:refs/heads/main")`. The check sits beside the existing
  `--tick-via`, `--skill`, `--source` and `--pr` value checks (`:500–516`), for every command that
  takes the flag. `route` takes `--base` too, and is checked the same way.
- Because `parseArgs` runs before `makeExec` (`run`, `:528–542`), no git command runs for a refused
  value. That includes the fetch that writes the ref.
- The `/^--/` guard stays. It is the generic "flag with no value" check, and it covers flags
  `isRefName` does not read (`--file`, `--item`).

## 4. Scope

### In Scope

- ✅ The `--base` and `--branch` value check in `shared/resources/tick-in-pr.js` `parseArgs`,
  reusing `isRefName`.
- ✅ A new test in `shared/resources/tests/tick-in-pr.test.mjs`, mutation-proven, including a
  no-ref-written assertion.
- ✅ The bundled copies (`npm run bundle`) and `CHANGELOG.md`.

### Out of Scope

- ❌ `--pr-base`. It is compared, never passed to git (§ 3), and comes from the forge's
  `baseRefName`.
- ❌ Other engines that fetch a configured base (`tick-pr.sh`, `roadmap-tick.js`). That is another
  audit, and not what the spec challenge named.
- ❌ Moving `isRefName` into its own module to keep the closures smaller. One extra bundled file is
  the cost of reuse. See Risk L2.
- ❌ Call-site edits in `develop-next` / `develop-batch`. They pass config and run-state values,
  which are valid names.

## 5. Breaking Changes

### A non-branch-name `--base` / `--branch` is `usage`

- **Before:** accepted. The engine fetched it, could write a local ref, and usually answered
  `unknown`, exit 1.
- **After:** `usage`, exit 2, before any git command.
- **Who is affected:** only a caller that passes such a value. Both pipelines pass
  `developNext.baseBranch` and the item branch, which are valid names. A hand-run command with a
  refspec is the realistic case.
- **Migration:** pass the plain branch name (`develop`, not `develop:refs/heads/develop`).

## 6. Implementation Plan

> Detailed implementation guide: [task.344.plan.tick-in-pr-ref-name-guard.md](task.344.plan.tick-in-pr-ref-name-guard.md)

### Phase 1: refuse a non-branch-name value (Risk: Low)

Files: `shared/resources/tick-in-pr.js`, `shared/resources/tests/tick-in-pr.test.mjs`.

- [x] Add the new test first and confirm it is red on the unchanged engine. It covers
      `needs-rebase --base`, `refusal --base` and `probe --branch`, with the hostile values from
      § 3. Include the two that pass the existing `/^--/` guard and were confirmed harmful:
      `develop:refs/heads/main` and `-m`.
- [x] In the same test, run `needs-rebase --base 'develop:refs/heads/main'` in the fixture and
      assert that `refs/heads/main` does not exist afterwards (`git rev-parse -q --verify` fails).
      This is the behaviour the guard exists for, not only its exit code.
- [x] Import `isRefName` from `./pipeline-answers.js` and add the check for `o.base` and `o.branch`
      in `parseArgs`.

### Phase 2: bundle and docs (Risk: Low; after Phase 1)

- [x] `npm run bundle`. This refreshes `tick-in-pr.js` in `skills/develop-next/references/` and
      `skills/develop-batch/references/`, and adds `pipeline-answers.js` to both. Commit the new
      copies (the pre-commit hook refuses an untracked generated copy).
- [x] `CHANGELOG.md` `[Unreleased]`: an entry citing `(task 344)`, flagged breaking.

## 7. Files Summary

**Core implementation:**

1. ✅ `shared/resources/tick-in-pr.js` — `parseArgs` (`:486`), plus the `require`.

**Tests:**

2. ✅ `shared/resources/tests/tick-in-pr.test.mjs` — the new ref-name test.

**Generated (bundled copies):**

3. ✅ `skills/develop-next/references/tick-in-pr.js`
4. ✅ `skills/develop-batch/references/tick-in-pr.js`
5. ✅ `skills/develop-next/references/pipeline-answers.js` (new)
6. ✅ `skills/develop-batch/references/pipeline-answers.js` (new)

**Documentation:**

7. ✅ `CHANGELOG.md` — `[Unreleased]`.

**Reused, unchanged:** `shared/resources/pipeline-answers.js` (`isRefName`, `:133`).

## 8. Testing Strategy

**Unit:** `command node --test shared/resources/tests/tick-in-pr.test.mjs`.

- **New test:** for each of `develop:refs/heads/main`, `+develop:refs/heads/main`, `-m`, `a..b`,
  `foo.lock`, `a b` and `@{-1}`, check `needs-rebase --base`, `refusal --base` and `probe --branch`
  (with the other required flags valid). Each answers `usage`, exit 2, with a message matching
  `/must be a branch name/`. After the `develop:refs/heads/main` run, `refs/heads/main` does not
  exist in the fixture clone.
- **Second layer, standing alone (obs #154):** `-m` and `develop:refs/heads/main` both pass the
  existing `/^--/` guard. A test of `--x` alone would go through that guard and stay green with
  the new check removed, so the test must include these two.
- **Controls (existing):** every current test passes `--base develop` and `--branch
  feature/task.1.x` (`ITEM_BRANCH`, `:40`). They must stay green. The route test's `epic/1.2.x` is a
  `--pr-base` value, which this task does not check, so it is not a control. Add `epic/1.2.x` and
  `hotfix/v0.73.1` as accepted `--base` values to the new test (through `route`, which takes
  `--base` and touches no git), so a slash name and a dotted version name are both covered.
- **Rule held elsewhere:** `pipeline-answers.test.mjs` 11b stays green, unchanged.

**Mutations** (apply with the edit tool, run, revert, and confirm a clean `git diff`). Each must turn
red only the test named:

| Mutation | Red |
| --- | --- |
| delete the `o.base` check | the new test's `--base` cases only |
| delete the `o.branch` check | the new test's `--branch` cases only |
| replace `isRefName(o.base)` with `!/^-/.test(o.base)` (a leading-dash check only) | the new test's refspec, `a..b`, `foo.lock`, space and `@{-1}` cases, and the no-ref-written assertion |

**Regression:** the full suite under `CI=true` via `npm run test:remote`.

## 9. Success Criteria

### Functional

- [ ] F1: `needs-rebase --base`, `refusal --base` and `probe --branch`, each given
      `develop:refs/heads/main`, `+develop:refs/heads/main`, `-m`, `a..b`, `foo.lock`, `a b` or
      `@{-1}`, answer `usage`, exit 2, with a message naming the flag (Phase 1).
- [ ] F2: after `needs-rebase --base 'develop:refs/heads/main'`, the clone has no `refs/heads/main`
      (Phase 1).
- [ ] F3: `develop`, `feature/task.1.x`, `epic/1.2.x` and `hotfix/v0.73.1` are still accepted as
      `--base` or `--branch`, and
      every existing `tick-in-pr.test.mjs`, `tick-in-pr-blocks.test.mjs` and
      `tick-in-pr-batch-blocks.test.mjs` test passes.

### Performance

- [ ] P1: no performance bound is claimed. The check is a pure string test, and no git process is
      added.

### Code Quality

- [ ] Q1: each mutation in § 8 turns red only the tests it names. Record each in the QA report's
      mutation table.
- [ ] Q2: `npm run bundle:check` is clean, and `npm run validate -- skills/develop-next` and
      `npm run validate -- skills/develop-batch` each exit 0. Record both in the QA report.
- [ ] Q3: the PR's CI run is green (CI-state criterion). Record the pre-push
      `CI=true npm run test:remote` result in the QA report.
- [ ] Q4: `tick-in-pr.js` takes its branch-name rule from `pipeline-answers.js`: the file
      `shared/resources/tick-in-pr.js` says `require("./pipeline-answers.js")` and calls
      `isRefName` for `o.base` and `o.branch` (documentation criterion). The behaviour is held by
      § 8's third mutation, which swaps `isRefName` for a regex and turns the new test red.

### Migration

- [ ] M1: `CHANGELOG.md` `[Unreleased]` has the entry, citing `(task 344)`, with the migration note
      from § 5.

## 10. Risk Assessment

### HIGH

None.

### MEDIUM

None.

### LOW

1. **L1: a legitimate branch name is refused.** `isRefName` is narrower than git: it refuses, for
   example, a name with `+` or `@`. No pipeline in this repository uses such a name, and 11b lists
   the shapes they do use. Impact: the tick step refuses with `usage` and names the value.
   Mitigation: the `hotfix/v0.73.1` and `epic/1.2.x` controls. Rollback: revert.
2. **L2: closure growth.** `pipeline-answers.js` (868 lines) joins two skills' `references/`. It
   only `require`s `node:fs` (`:730`, `:776`), so nothing else comes with it. The bundler prints the
   closure change, and the pre-commit hook catches an uncommitted copy.

## 11. Rollback Plan

**Immediate rollback (< 1 hour):** revert the task's merge commit on `develop`. Trigger: a pipeline
run refuses a branch name it used before. Validation: `tick-in-pr.test.mjs` passes on the reverted
tree, and `npm run bundle:check` is clean.

**Partial rollback:** none needed. The change is one check and its bundle.

**Forward fix:** if a real branch shape is refused, widen `isRefName` with a test case in 11b. That
reaches both callers.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-04
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.344.qa.1.tick-in-pr-ref-name-guard.md](./task.344.qa.1.tick-in-pr-ref-name-guard.md)
- **Gate File**: [task.344.gate.1.tick-in-pr-ref-name-guard.yml](./task.344.gate.1.tick-in-pr-ref-name-guard.yml)

### Test Coverage Summary
- **Tests Executed**: 147
- **Phases Verified**: 2/2
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No open issues. Three of three named mutations are covered. One advisory code-review finding: `isRefName` is narrower than git, which is by design per § 3, so it goes to future recommendations. PR CI is pending and is graded at `/finalise`.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.344.qa.1.tick-in-pr-ref-name-guard.md`
**Gate File**: `task.344.gate.1.tick-in-pr-ref-name-guard.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 9/9 met (F1–F3, P1, Q1–Q4, M1; Q3 graded from CI reading 1, SUCCESS @ `30d6df0548a6`)
✅ **Tests:** task.344 test in `shared/resources/tests/tick-in-pr.test.mjs`; suites 28/37/23/59 pass; 3/3 named mutations red
✅ **PR Review:** PR #1025; `/review-pr` 5c verdict APPROVE (no host review required)
✅ **Documentation:** CHANGELOG `[Unreleased]` entry cites (task 344), flagged breaking, with migration note
✅ **Security Review:** PASS — boundary probed by /finalise, 35 candidates executed, 0 reproduced, 0 escaped
✅ **Compliance Review:** not applicable (developer-tooling CLI guard)

**Task marked as ACCEPTED on:** 2026-12-04

**Detailed Verification Log:** See `task.344.dod.1.tick-in-pr-ref-name-guard.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0     | Initial draft | create-task |
| 2026-12-01 | 1.1 | Effort lowered from 8h (rubric) to 2h: one reused validator and two call sites (approved by the owner) | owner amendment |
| 2026-12-04 | 1.2 | Review passed (9/10) — Q4 rescoped to a documentation criterion held by § 8's third mutation; line anchors re-measured after task.336; F3 names the batch-blocks suite | review-task |
| 2026-12-04 |  | Status → ready-for-development | review-task |
| 2026-12-04 |  | Implemented — 7 files (engine, test, 4 bundled copies, CHANGELOG), 1 test; Status → ready-for-review | develop |
| 2026-12-04 |  | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-04 | 1.3 | DoD passed — accepted (PR #1025) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: refuse a non-branch-name value
- [x] Phase 2: bundle and docs

## References

- task.335 DoD 1 security spec challenges: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.dod.1.develop-next-ticks-inside-the-item-pr.md`
- task.335 gate 7 `recommendations.future`: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml`
- task.201 (`isRefName` origin): `shared/resources/pipeline-answers.js`

## Notes

- QA report: `task.344.qa.{N}.tick-in-pr-ref-name-guard.md`; gate: `task.344.gate.{N}.tick-in-pr-ref-name-guard.yml`; bugs: `task.344.bug.{N}.{name}.md`, all co-located here.
- task.336 also edited `tick-in-pr.js` (`route`) and merged first (`cdfa5a112`); this branch is cut
  after it, so no rebase is owed.
