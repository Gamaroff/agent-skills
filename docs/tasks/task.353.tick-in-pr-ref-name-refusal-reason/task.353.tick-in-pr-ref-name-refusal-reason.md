---
id: task.353
title: "tick-in-pr answers a refused ref name with a reason of its own"
type: task
description: "tick-in-pr.js answers a --base or --branch that isRefName refuses with reason ref-name-refused (exit 2 unchanged) and a message that names the accepted character set, so develop-next and develop-batch no longer report a git-valid name such as fix/a+b as a plain usage error."
tags: [tick-in-pr, ref-name, develop-next, develop-batch, qa-residual]
category: infrastructure
status: accepted
priority: Low
risk_level: low
created: 2026-12-04
updated: 2026-12-06
completed_date: 2026-12-06
estimated_effort_hours: 4
github_issue: 1026
pr_number: 1035
---

# Technical Task: tick-in-pr answers a refused ref name with a reason of its own

**GitHub Issue**: [#1026](https://github.com/Gamaroff/agent-skills/issues/1026)

**Status:** Accepted

> Detailed implementation guide: [task.353.plan.tick-in-pr-ref-name-refusal-reason.md](task.353.plan.tick-in-pr-ref-name-refusal-reason.md)

---

## 1. Overview

Task 344 made `shared/resources/tick-in-pr.js` refuse a `--base` or `--branch` that `isRefName` rejects. It answers
`reason: "usage"`, exit 2. `isRefName` is deliberately narrower than git (`[A-Za-z0-9._/-]`), so it also refuses
names git accepts, such as `fix/a+b` and `feat/x@y`. For those names the answer `usage` reads as "you called the
tool wrongly". The name was fine for git. The tool declined it.

This task gives that refusal a reason of its own, `ref-name-refused`, and a message that names the accepted character
set. The exit code stays 2.

**Scope**: the reason and the message of one guard in one engine, one shared rule text, the tests that pin them, a
CHANGELOG entry and the refreshed bundled copies. It does not widen what `isRefName` accepts.

**Key deliverables**:

1. `tick-in-pr.js` answers a ref-name refusal with `reason: "ref-name-refused"`, exit 2.
2. The message names the accepted set, from one rule text shared with `pipeline-answers.js`.
3. Tests, a CHANGELOG entry and the two skills' bundled copies, all in step with the change.

**Expected outcome**: a HALT line from develop-next or develop-batch reads `tick-in-pr.js probe answered
ref-name-refused`, and the message beside it says which characters the tool accepts.

Source: task 344's QA gate 1 (`../task.344.tick-in-pr-ref-name-guard/task.344.gate.1.tick-in-pr-ref-name-guard.yml`,
`recommendations.future`, first action) and its QA report, Code Review CR-1. The action was carried as
`remedy: unverified`; § 3 › Remedy check records the run.

---

## 2. Motivation

### Current Problems

1. **A tool refusal reads as a caller error.** `tick-in-pr.js probe --branch 'fix/a+b' …` answers `usage` with
   `--branch must be a branch name (got "fix/a+b")`. `git check-ref-format --branch` accepts that name. A reader
   concludes the call is malformed, when the call is fine and the tool is narrower than git.
2. **The message does not say what is accepted.** It says "a branch name", which is wider than the rule. The reader
   cannot tell from the output which character was the problem.
3. **The rule's wording lives in one place only by luck.** `pipeline-answers.js` already spells the set out for its
   own refusal; `tick-in-pr.js` has no copy of it, and a third message written by hand would be a second
   definition that drifts.

### Benefits

1. **A HALT line that names its cause.** `ref-name-refused` separates "the tool declined this name" from a
   malformed call.
2. **A message that carries the rule.** The set is in the output, so the fix (rename the branch, or widen the rule)
   is visible.
3. **One definition of the rule's wording**, exported from `pipeline-answers.js` and used by both refusals.
4. **No behaviour change for any name the pipelines create.** Every name inside the set is accepted exactly as before.

---

## 3. Technical Background

### Current Architecture

- The guard sits in `parseArgs`, before any git call: `shared/resources/tick-in-pr.js:529` (`for (const k of
  ["base", "branch"])`), `:530` (`!isRefName(o[k])`), `:531-533` (`throw new UsageError(\`${flagOf(k)} must be a
  branch name (got …)\`)`). `isRefName` is required at `:73`.
- `UsageError` is declared at `shared/resources/tick-in-pr.js:79` (`class UsageError extends Error {}`). `run` maps it
  to `{ reason: "usage", exitCode: 2 }` at two catch sites: `:550-556` (around `parseArgs`) and `:569-570` (around the
  command). The guard throws only from `parseArgs`. The second site sees the exec-time refusals at `:140` (`not a git
  repository`) and `:154` (`--file … is outside the repository`).
- `emit` prints `tick-in-pr: <reason> — <message>` (after `run`, from about `:576`; measure with `git grep -n 'function emit' -- shared/resources/tick-in-pr.js`), so the human-facing line reads `usage` today.
- `isRefName` is `shared/resources/pipeline-answers.js:133`, exported at `:863`. Its doc comment (above `:133`) says
  "Narrower than git, on purpose".
- `pipeline-answers.js` refuses the same names in `conflictFor` (`:275`, text at `:277`:
  `"${value}" is not a branch name this pipeline will pass to git (letters, digits, . _ - / only; no leading -, no ..,
  no .lock)`), reached from `:505` and `:521`. No test pins that text
  (`git grep -n 'letters, digits' -- shared/resources/tests` returns nothing).
- The tests that pin today's answer: `shared/resources/tests/tick-in-pr.test.mjs:310` (the task.344 test), asserting
  `reason === "usage"` at `:335`, `/must be a branch name/` at `:336` and a message starting with the flag at `:337`.
  `:304` asserts `usage` for generic malformed calls and is correct as it stands.
- The callers print the reason and decide nothing on it: `skills/develop-next/SKILL.md:482` (`HALT: tick-in-pr.js
  probe answered $(… .reason …) — the owner decides`) and `skills/develop-batch/SKILL.md:218`. Measure with
  `git grep -n 'usage' -- skills/develop-next/SKILL.md skills/develop-batch/SKILL.md`: the hits are about
  `roadmap-tick.js` and a generic note, not a branch on this reason.

### Remedy check (the gate marked the action `remedy: unverified`)

Both candidate remedies were weighed against a run, on git 2.56.0, with `isRefName` and `git check-ref-format
--branch` over the same names:

| Name | `isRefName` | git-valid |
| --- | --- | --- |
| `fix/a+b`, `feat/x@y`, `feat/ä`, `topic/c++`, `a=b` | refuses | yes |
| `develop:refs/heads/main`, `-m`, `a..b`, `foo.lock`, `a b` | refuses | no |
| `+develop`, `@{-1}`, `@` | refuses | yes |

Two facts follow. First, a refusal of a git-valid name does exist today, so the problem is real. Second, **the
engine cannot split "git-valid but declined" from "git-invalid" without running git** (`git check-ref-format`), and
task 344's criterion P1 holds that the guard adds no git process. A split would also have no reader: both cases
want the same remedy (pass a plain branch name). So the remedy this task takes is one reason for every `isRefName`
refusal, with a message that names the set. It is not "usage for git-invalid names, a new reason for git-valid
ones".

### Target Architecture

```javascript
// tick-in-pr.js — a subclass, so the one throw site stays one throw site
class RefNameRefused extends UsageError {}

// parseArgs guard (message carries the shared rule text)
throw new RefNameRefused(
  `${flagOf(k)} must be a branch name this tool accepts (got ${JSON.stringify(o[k])}): ${REF_NAME_RULE}`,
);

// run(): the catch around parseArgs
if (e instanceof RefNameRefused)
  return { reason: "ref-name-refused", exitCode: 2, message: e.message, json: argv.includes("--json") };
if (e instanceof UsageError) return { reason: "usage", … };   // unchanged
```

`REF_NAME_RULE` is a string exported from `pipeline-answers.js`:
`letters, digits, . _ - / only; no leading -, no .., no .lock`. `conflictFor` builds its message from it, so the two
refusals state one rule. `conflictFor`'s text stays byte-identical.

### Important Clarifications

- The message keeps the flag first (`--branch must be a branch name …`) and the phrase `must be a branch name`, so
  the two existing assertions at `:336` and `:337` stay true. Only `:335` (the reason) changes.
- Only the catch around `parseArgs` can see a `RefNameRefused`. The second catch (`:562`) is left alone.
- The exit code stays 2. A caller that tests `$RC -eq 0` (every in-repo caller does) is unaffected.

---

## 4. Scope

### In Scope

✅ **The reason**: a ref-name refusal in `tick-in-pr.js` answers `ref-name-refused`, exit 2.
✅ **The message**: names the accepted set, from `REF_NAME_RULE`, exported by `pipeline-answers.js`.
✅ **Tests**: the task 344 test's reason assertion, the new case for the git-valid names, and the one-definition check.
✅ **Docs and bundles**: a CHANGELOG entry; `npm run bundle` for the two skills.

### Out of Scope

❌ **Widening `isRefName`** to accept `fix/a+b` and the like. Task 344 chose one conservative rule for every caller,
and the doc comment says why: a refused name costs one question, an accepted hostile one costs an argument injection.
❌ **Telling git-valid from git-invalid names**: it needs a git process (see § 3 › Remedy check).
❌ **Other `usage` answers** in `tick-in-pr.js` and any other engine.
❌ **The callers' HALT wording.** They already print the reason; the new one shows up without an edit.

---

## 5. Breaking Changes

### Breaking Change 1: the reason of a ref-name refusal

**What Changed**: `reason` is `ref-name-refused`, not `usage`, when `--base` or `--branch` fails `isRefName`.

**Before**:
```json
{"reason":"usage","message":"--branch must be a branch name (got \"fix/a+b\")"}
```

**After**:
```json
{"reason":"ref-name-refused","message":"--branch must be a branch name this tool accepts (got \"fix/a+b\"): letters, digits, . _ - / only; no leading -, no .., no .lock"}
```

**Impact**: narrow. A consumer that matches `reason == "usage"` to detect this refusal stops matching it. No in-repo
caller does (§ 3). The exit code, 2, is unchanged.

**Migration Path**: match `ref-name-refused`, or test the exit code. State it in the CHANGELOG entry.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.353.plan.tick-in-pr-ref-name-refusal-reason.md](task.353.plan.tick-in-pr-ref-name-refusal-reason.md)

### Phase 1: The shared rule text and the new reason

**Risk Level**: Low

**Files**:
- `shared/resources/pipeline-answers.js`
- `shared/resources/tick-in-pr.js`

**Changes**:
- [x] Export `REF_NAME_RULE` from `pipeline-answers.js` and build `conflictFor`'s message from it. The resulting text
      is byte-identical to today's.
- [x] Add `class RefNameRefused extends UsageError {}` beside `UsageError` in `tick-in-pr.js`.
- [x] Throw it from the `parseArgs` guard, with the message in § 3 › Target Architecture.
- [x] In `run`'s catch around `parseArgs`, answer `reason: "ref-name-refused"`, exit 2, before the generic
      `UsageError` branch. Leave the second catch as it is.

**Dependencies**: none.

---

### Phase 2: Tests

**Risk Level**: Low

**Files**:
- `shared/resources/tests/tick-in-pr.test.mjs`
- `shared/resources/tests/pipeline-answers.test.mjs`

**Changes**:
- [x] Change `:335` to assert `ref-name-refused`.
- [x] Add a test for the five git-valid names in § 3 (`fix/a+b`, `feat/x@y`, `feat/ä`, `topic/c++`, `a=b`) at the
      three call sites of the task 344 test: each answers `ref-name-refused`, exit 2, and a message that contains
      `REF_NAME_RULE` as imported from `pipeline-answers.js`.
- [x] Keep `:304`: a generic malformed call still answers `usage`.
- [x] Add the one-definition test: `conflictFor`'s message, reached through the resolver (`:505`), also contains
      `REF_NAME_RULE`.
- [x] Mutation-prove each (§ 8).

**Dependencies**: Phase 1.

---

### Phase 3: CHANGELOG and bundles

**Risk Level**: Low

**Files**:
- `CHANGELOG.md`
- `skills/develop-next/references/tick-in-pr.js`, `skills/develop-next/references/pipeline-answers.js`
- `skills/develop-batch/references/tick-in-pr.js`, `skills/develop-batch/references/pipeline-answers.js`
- `skills/develop-story/references/pipeline-answers.js`, `skills/develop-task/references/pipeline-answers.js`,
  `skills/develop-bug/references/pipeline-answers.js` — `pipeline-answers.js` is bundled into five skills, not two
  (review finding: measure with `git ls-files 'skills/*/references/pipeline-answers.js'`). Run `npm run bundle` for
  all skills, not `bundle:skill` for two, or `bundle:check` fails on the three stale copies.

**Changes**:
- [x] A `[Unreleased]` › Changed entry, flagged `Breaking (narrow)`, citing `(task 353)`, with the migration line
      from § 5. Read the entry task 344 wrote and keep its shape.
- [x] `npm run bundle` (all skills: `pipeline-answers.js` is bundled into five), then `npm run bundle:check`.
- [x] Doc sweep: `git grep -n 'tick-in-pr' -- docs ':!docs/tasks'`. Update any hit that restates the refusal's reason.
      Expected: the one `developNext.tickVia` row in `docs/reference/configuration.md`, which does not.

**Dependencies**: Phase 1.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/tick-in-pr.js` - `RefNameRefused`, the guard's throw, the reason mapping
2. ✅ `shared/resources/pipeline-answers.js` - export `REF_NAME_RULE`; `conflictFor` uses it

### Files to Modify (Tests)

3. ✅ `shared/resources/tests/tick-in-pr.test.mjs` - the reason at `:335`, the git-valid names case
4. ✅ `shared/resources/tests/pipeline-answers.test.mjs` - one-definition check

### Generated (by `npm run bundle`, never by hand)

5. ✅ the seven bundled copies named in Phase 3 (two `tick-in-pr.js`, five `pipeline-answers.js`). Re-measure with
   `git ls-files 'skills/*/references/tick-in-pr.js' 'skills/*/references/pipeline-answers.js'`.

### Files to Modify (Documentation)

6. ✅ `CHANGELOG.md` - `[Unreleased]` entry

---

## 8. Testing Strategy

### Unit Tests

**Scope**: the engine's answer for a refused ref name, and the one rule text.

**Actions**:
- [x] The five git-valid names answer `ref-name-refused`, exit 2, message contains `REF_NAME_RULE`, at `needs-rebase
      --base`, `refusal --base` and `probe --branch`.
- [x] Every value in the task 344 test's `BAD` list answers `ref-name-refused` too (they are `isRefName` refusals).
- [x] A generic malformed call (`:304`) still answers `usage`.
- [x] `conflictFor`'s message contains `REF_NAME_RULE`.

**Command**: `command node --test shared/resources/tests/tick-in-pr.test.mjs shared/resources/tests/pipeline-answers.test.mjs`

### Mutation proof

| # | Mutation | Test that must turn red, and only because of it |
| --- | --- | --- |
| M1 | the catch answers `usage` for a `RefNameRefused` | the git-valid names case and the `:335` assertion |
| M2 | the message drops `REF_NAME_RULE` | the message assertion of the git-valid names case |
| M3 | `conflictFor` carries a hand-written copy of the rule, reworded | the one-definition test |
| M4 | the second catch maps `RefNameRefused` too | none: that site cannot see it. Record this as "no test, by construction", not as a gap |

**Where recorded**: the QA report, with the name of the test that went red for each.

### Consumer Tests

`command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`
(the blocks that call the engine) must stay green without an edit.

---

## 9. Success Criteria

### Functional

- [x] `tick-in-pr.js probe --branch 'fix/a+b' …` answers `reason: "ref-name-refused"`, exit 2. The branch that
      returns it is the one Phase 1 adds in `run`'s catch around `parseArgs`.
- [x] The same holds for `--base` at `needs-rebase` and `refusal`, and for every value in the task 344 test's `BAD` list.
- [x] A generic malformed call still answers `usage`; a name inside the set (`epic/1.2.x`) is accepted as before.
- [x] The message names the set: it contains the text `REF_NAME_RULE` exports.

### Performance

- [x] No git process is added: the guard stays a pure string check (task 344 P1). Held by the existing test that the
      refusal happens before `makeExec` builds an exec, which must stay green.
- [x] `run`'s answer time for a refused name is not measured: the change adds one `instanceof` test.

### Code Quality

- [x] The tests in § 8 pass, and each mutation turns the named test red; the result is recorded in the QA report.
- [x] `npm run -s bundle:check` reports 0 problems, and `npm run -s validate -- skills/develop-next/` and
      `skills/develop-batch/` exit 0.
- [x] `conflictFor`'s message is byte-identical to today's (`git diff` on the two lines shows only the interpolation).

### Migration

- [x] CHANGELOG `[Unreleased]` entry cites `(task 353)`, is flagged `Breaking (narrow)` and gives the migration line.
- [x] The doc sweep in Phase 3 is done, with the command's output recorded in the QA report.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

None.

### Low Risk Areas

**1. A consumer matching `usage`**
- **Risk**: an out-of-repo caller reads `usage` to detect this refusal.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: the CHANGELOG entry is flagged breaking and gives the migration; the exit code is unchanged.
- **Rollback**: revert the commit.

**2. A reworded `conflictFor` message**
- **Risk**: building the message from `REF_NAME_RULE` changes one character.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: the byte-identical criterion in § 9, checked with `git diff`.
- **Rollback**: revert Phase 1's `pipeline-answers.js` hunk.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- A caller in `develop-next` or `develop-batch` stops halting correctly on a refused name.
- `bundle:check` fails after the bundle step and cannot be cleared by re-running it.

**Steps**:
1. `git revert` the task's merge commit on `develop`.
2. `npm run bundle` and `npm run bundle:check`.

**Verification**: `tick-in-pr.js probe --branch 'fix/a+b' …` answers `usage` again, and the task 344 test is green.

### Partial Rollback (1-2 hours)

**When to Use**: the shared `REF_NAME_RULE` causes the trouble, not the reason.

**Steps**: revert the `pipeline-answers.js` hunk, and give `tick-in-pr.js` its own copy of the text until a later
task shares it.

### Forward Fix (< 4 hours)

**When to Use**: a wording problem in the message.

**Approach**: change the one constant; both refusals follow.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- A refused name is accepted, or an accepted name is refused, where it was not before.

**Non-Critical (Forward Fix)**:
- A message wording issue.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-06
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.353.qa.1.tick-in-pr-ref-name-refusal-reason.md](./task.353.qa.1.tick-in-pr-ref-name-refusal-reason.md)
- **Gate File**: [task.353.gate.1.tick-in-pr-ref-name-refusal-reason.yml](./task.353.gate.1.tick-in-pr-ref-name-refusal-reason.yml)

### Test Coverage Summary
- **Tests Executed**: 91 in the two touched files; ci:fast 9585, 0 fail
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified. Three mutations each turn a committed test red; the doc sweep found no restatement of the old reason.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.353.qa.1.tick-in-pr-ref-name-refusal-reason.md`
**Gate File**: `task.353.gate.1.tick-in-pr-ref-name-refusal-reason.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** all 11 success criteria met (code and test evidence, or the process, measured and documentation kinds for #6-#8, #10-#11)
✅ **Tests & PR Review:** 91/91 in the two touched files; PR review report APPROVE; CI green on the PR head (6 checks)
✅ **Documentation:** CHANGELOG entry cites (task 353) as Breaking (narrow) with a migration line; the doc sweep found no restatement of the old reason
✅ **Security Review:** the boundary held, 17 candidates executed, 0 reproduced, 0 escaped
✅ **Compliance Review:** not applicable (an internal CLI error-reason rename)

**Task marked as ACCEPTED on:** 2026-12-06

**Detailed Verification Log:** See `task.353.dod.1.tick-in-pr-ref-name-refusal-reason.md` for complete verification evidence and timestamps.

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-04 | 1.0     | Initial draft | create-task |
| 2026-12-06 | 1.1     | Review passed (9/10) — corrected 5 drifted line anchors; `pipeline-answers.js` is bundled into five skills, so Phase 3 now runs `npm run bundle` | review-task |
| 2026-12-06 |         | Status → ready-for-development | review-task |
| 2026-12-06 |         | Implemented in one inline pass; ci:fast green (9585 tests, 0 fail); status → ready-for-review | develop |
| 2026-12-06 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-06 | 1.2 | DoD passed — accepted (PR #1035) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: The shared rule text and the new reason
- [x] `REF_NAME_RULE` exported, `conflictFor` uses it
- [x] `RefNameRefused` thrown and mapped to `ref-name-refused`

### Phase 2: Tests
- [x] Reason assertion updated, git-valid names case added
- [x] One-definition check added
- [x] M1-M3 mutation-proven, results in the QA report

### Phase 3: CHANGELOG and bundles
- [x] CHANGELOG entry
- [x] Bundles refreshed, `bundle:check` clean
- [x] Doc sweep done

---

## References

- **Source**: `../task.344.tick-in-pr-ref-name-guard/task.344.gate.1.tick-in-pr-ref-name-guard.yml` (`recommendations.future`)
- **QA report**: `../task.344.tick-in-pr-ref-name-guard/task.344.qa.1.tick-in-pr-ref-name-guard.md` (Code Review, CR-1)
- **Related**: [task.354](../task.354.ref-name-corpus-sink/task.354.ref-name-corpus-sink.md), filed with this one; independent of it
- **Engine**: `shared/resources/tick-in-pr.js`; rule: `shared/resources/pipeline-answers.js` `isRefName`

---

## Notes

### Important Reminders

- Edit `shared/resources/` only. The `skills/*/references/` copies are generated, and `npm run bundle` reverts a hand edit.
- Do not widen `isRefName` here. If a team wants `fix/a+b`, that is its own decision with its own security review.

### Future Improvements

- If a name outside the set keeps reaching the engine from real branches, widen the rule in `isRefName` with a
  measured list of the names, and run the ref-name sink from task 354 over the wider rule.

---

**Status:** Ready for Review

**Next Steps**:
1. Implement according to the implementation plan
2. Mark checkboxes as completed
3. Hand off to QA when complete
