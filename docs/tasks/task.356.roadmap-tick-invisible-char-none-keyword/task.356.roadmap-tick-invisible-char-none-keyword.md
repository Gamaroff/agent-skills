---
id: task.356
title: "roadmap-tick refuses a none carrying an invisible character"
type: task
description: "Widen the roadmap-tick --change-log keyword refusal so a none carrying a zero-width or other format character (U+200B and its kin) answers usage instead of being read as a file path."
tags: [roadmap-tick, develop-next, change-log, input-guard]
category: refactoring
status: accepted
priority: Low
created: 2026-12-06
updated: 2026-12-07
completed_date: 2026-12-07
pr_number: 1038
assignee:
estimated_effort_hours: 2
github_issue: 1034
---

# Technical Task: roadmap-tick refuses a none carrying an invisible character

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.356.review.1.roadmap-tick-invisible-char-none-keyword.md` implemented 2026-12-07
**GitHub Issue**: [#1034](https://github.com/Gamaroff/agent-skills/issues/1034)

---

## 1. Overview

`roadmap-tick.js --change-log` refuses a value that trims to `none` without being exactly `none` (task.342, task.343). The trim is JavaScript's `String.prototype.trim()`, which does not strip the zero-width and other format characters (Unicode category `Cf`: U+200B zero-width space, U+200C, U+200D, U+2060, U+00AD and others). A `none` carrying one still falls through to the path branch. This task makes the guard fold those characters away before it compares.

**Scope**: the guard in `shared/resources/roadmap-tick.js`, one new test beside Test G, one sentence in `docs/reference/configuration.md`, a CHANGELOG entry, and the two bundled copies.

**Origin**: the owner challenge recorded in task.343's DoD (`../task.343.roadmap-tick-padded-none-keyword/task.343.dod.1.roadmap-tick-padded-none-keyword.md`, Step 3, Recommendations for the owner). **Decision taken (2026-12-06): refuse invisible characters plus `none`; a file named `none.md` stays a valid path.**

---

## 2. Motivation

### Current Problems

1. **A value that looks like `none` is read as a path.** `"none​"` prints as `none`. It passes the guard (`"none​".trim().toLowerCase() === "none"` is `false`) and reaches the path branch.
2. **The failure is quiet in the wrong way.** With no file of that name the engine answers `unreadable` (exit 1), which names a path the author cannot see. With a file of that name it reads that file as the Change Log and writes a row into it.
3. **The guard's own message promises more than it holds.** It says the keyword is "lower-case none, with no surrounding spaces", which is true of spaces and silent on invisible characters.

### Benefits

- One spelling of the keyword holds for every character a reader cannot see.
- The refusal is `usage` (exit 2) with a message that names the cause, before any file is read.
- No legitimate path changes meaning: a value is refused only when it folds to `none`.

---

## 3. Technical Background

### Current Architecture

- The guard sits in `main` at `shared/resources/roadmap-tick.js:829` *(`String(o.changeLog).trim().toLowerCase() === "none"`)*, after the empty-value check and before `const noLog = o.changeLog === "none"`.
- The call sites compare the keyword literally: `.agents/skills/develop-next/SKILL.md:1024` *(`case "$CL" in ""|none) ;;`)*. A value the engine does not refuse is therefore handled as a path by the engine and as non-`none` by the caller.
- Test G (`shared/resources/tests/roadmap-tick.test.mjs:1492`) holds four padded spellings through `assertRefused` and a control that a padded real path still ticks. Test A (`:1423`) holds the case variants.
- Measured on Node in this checkout (2026-12-06), `trim().toLowerCase() === "none"` for `none` followed by: U+200B `false`, U+200C `false`, U+200D `false`, U+2060 `false`, U+200E `false`, U+00AD `false`, U+00A0 `true`, and a leading U+FEFF `true`. The command: `command node -e 'for (const [n,s] of Object.entries({zwsp:"none​",nbsp:"none ",bom:"﻿none"})) console.log(n, s.trim().toLowerCase()==="none")'`.
- `/[\p{Cf}]/u` matches U+200B and U+00AD (checked with `command node -e`), so the class that already names the invisible characters needs no hand-written list.

### Target Architecture

One fold, used only for the comparison: delete every `\p{Cf}` character, trim whitespace, lower-case. The value is refused when the fold equals `none` and the value is not exactly `none`. The value itself is never rewritten: a path keeps its characters.

```js
const keywordFold = (v) => String(v).replace(/\p{Cf}/gu, "").trim().toLowerCase();
if (o.changeLog !== undefined && o.changeLog !== "none" && keywordFold(o.changeLog) === "none")
  return usage(/* the message names invisible characters as well as spaces */);
```

### Important Clarifications

- A path that contains a format character but does not fold to `none` (`hist​ory.md`) is unchanged: it is read as a path.
- `none.md` and `none/log.md` do not fold to `none` and stay paths.
- Interior format characters are folded too (`no​ne`), because they are as invisible as a trailing one.

---

## 4. Scope

### In Scope

✅ The guard and its message in `roadmap-tick.js`
✅ A new Test H, and the Test G message regex kept passing
✅ `docs/reference/configuration.md` (`developNext.roadmapChangeLog`) and `CHANGELOG.md`
✅ The bundled copies in `skills/develop-next/references/` and `skills/develop-batch/references/`

### Out of Scope

❌ Refusing visible look-alikes of `none` (Cyrillic `nоne`): a different class, owner decision, not raised by the challenge
❌ Changing how the callers compare `none` in prose
❌ Normalising any other flag value (`--item`, `--pr-url`)

---

## 5. Breaking Changes

### Breaking Change 1: a none carrying a format character is refused

- **Before**: `--change-log "none​"` was read as a path.
- **After**: it answers `usage`, exit 2, nothing read, nothing written.
- **Affected**: a consumer whose `developNext.roadmapChangeLog` is a path whose name folds to `none` (a file literally named `none` plus invisible characters). No such file is known.
- **Migration**: write `none` to skip the log row, or rename the file.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.356.plan.roadmap-tick-invisible-char-none-keyword.md](task.356.plan.roadmap-tick-invisible-char-none-keyword.md)

### Phase 1: the guard

**Risk**: Low
**Files**: `shared/resources/roadmap-tick.js`

- [x] Add the fold and replace the `trim().toLowerCase()` compare with it
- [x] Reword the message: lower-case none, no surrounding spaces or invisible characters (keep the phrase `lower-case none`, which Test G matches)
- [x] Update the guard's comment to name the `Cf` class

### Phase 2: tests

**Risk**: Low
**Files**: `shared/resources/tests/roadmap-tick.test.mjs`

- [x] Test H: U+200B, U+200C, U+200D, U+2060, U+00AD trailing, a leading one and an interior one (`no​ne`) are refused under a run and under `--check`, with a file of that name neither read nor written
- [x] Controls: `hist​ory.md` ticks; a file named `none.md` ticks; plain `none` still ticks without a log row

### Phase 3: docs and bundle

**Risk**: Low
**Files**: `docs/reference/configuration.md`, `CHANGELOG.md`, bundled copies

- [x] Extend the keyword sentence in `developNext.roadmapChangeLog`
- [x] Add an `[Unreleased]` entry citing `(task 356)`, flagged Breaking (narrow)
- [x] `npm run bundle`, then `npm run bundle:check`

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `shared/resources/roadmap-tick.js` - guard fold and message

### Files to Modify (Tests)

2. `shared/resources/tests/roadmap-tick.test.mjs` - Test H

### Files to Modify (Dependencies)

None.

### Files to Modify (Documentation)

3. `docs/reference/configuration.md` - keyword sentence
4. `CHANGELOG.md` - `[Unreleased]` entry
5. `skills/develop-next/references/roadmap-tick.js`, `skills/develop-batch/references/roadmap-tick.js` - generated by `npm run bundle`

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- **Scope**: Test H as above, through the existing `assertRefused` and `tick` helpers.
- **Command**: `npm run test:remote` (the fast gate on the LAN server).
- **Mutation proof** (each recorded by name in the QA report, not the implementation report):
  1. Revert the fold to `trim().toLowerCase()`: Test H goes red, Test G stays green.
  2. Fold whitespace only (drop the `\p{Cf}` delete): Test H goes red.
  3. Refuse any value that contains a `Cf` character: the `hist​ory.md` control goes red.
  4. Drop the `!== "none"` exactness: Test B (`--change-log none` → `ticked-no-log`), Test H's plain-`none` control and every other test that ticks with `--change-log none` go red. Test A stays green: it holds only refusals, and they stay refused.

### Integration, Contract, Performance, Consumer Tests

None. The guard is one regex over a short string; no performance bound is claimed.

---

## 9. Success Criteria

### Functional

- [x] F1: `none` with U+200B, U+200C, U+200D, U+2060 or U+00AD (leading, trailing or interior) answers `usage`, exit 2, under a run and under `--check`, and writes nothing
- [x] F2: plain `none` still ticks without a log row; `none.md` and `hist​ory.md` still tick as paths

### Performance

- [x] P1: no performance bound is claimed

### Code Quality

- [ ] Q1: each Section 8 mutation turns red the tests it names, with the red test names recorded in the QA report
- [x] Q2: `npm run bundle:check` is clean and `validate` is clean for `develop-next` and `develop-batch`
- [ ] Q3: PR CI is green on the head

### Migration

- [x] M1: `docs/reference/configuration.md` states that invisible characters are refused with the keyword
- [x] M2: CHANGELOG `[Unreleased]` carries an entry citing `(task 356)`

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

None.

### Low Risk Areas

1. **A path whose name folds to `none`**
   - Risk: such a file becomes unusable as a Change Log path.
   - Probability: Low. Impact: Low.
   - Mitigation: the refusal message tells the author to write `none` or rename the file.
2. **`\p{Cf}` is broader than the five named characters**
   - Risk: an unexpected format character (a bidi control) also folds.
   - Mitigation: that is intended: all are invisible. Test H names five, and the control keeps a non-folding path working.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: a consumer reports a legitimate path refused.
- **Steps**: revert the merge commit; run `npm run bundle`; confirm `npm run bundle:check`.
- **Validation**: Test G and Test A stay green on the reverted tree.

### Partial Rollback (1-2 hours)

Revert Phase 1 and 2 only and keep the docs wording out; not expected.

### Forward Fix (< 4 hours)

Narrow the class from `\p{Cf}` to the named five if a legitimate format character is reported.

### Rollback Triggers

- **Critical**: a legitimate Change Log path refused.
- **Non-critical**: message wording, fixed forward.

---

## Progress Tracking

- [x] Phase 1: the guard
- [x] Phase 2: tests
- [x] Phase 3: docs and bundle

## Implementation Summary

**Completed**: 2026-12-07

- **Summary**: the `--change-log` keyword guard in `roadmap-tick.js` now compares a fold of the value (format characters `\p{Cf}` deleted, whitespace trimmed, lower-cased) with `none`, so a `none` carrying a zero-width or other invisible character is refused as `usage` before anything is read. The refusal message names invisible characters and prints each one as an escape (`"none\u{200B}"`), since `JSON.stringify` leaves it invisible.
- **Approach**: Phase 1 added `keywordFold` beside the guard and kept the `!== "none"` exactness; Phase 2 added Test H after Test G, with every value written as a `\u` escape; Phase 3 extended the `developNext.roadmapChangeLog` row in `docs/reference/configuration.md`, added a Breaking (narrow) `[Unreleased]` entry, and regenerated the two bundled copies with `npm run bundle`.
- **Testing**: `command node --test --test-name-pattern='Test [A-H] ' shared/resources/tests/roadmap-tick.test.mjs` → 8/8 pass; `npm run bundle:check` → 0 problems; `quick_validate.py` clean for `develop-next` and `develop-batch`. The fast gate result is recorded in the implementation report; the four mutation proofs run in QA and are recorded in the QA report.
- **Deferred work**: none. Owner note from review 1: a value made only of format characters (`"​"`) folds to an empty string, not `none`, so it is still read as a path (out of scope).

## References

- task.343 DoD, Step 3 "Recommendations for the owner": `../task.343.roadmap-tick-padded-none-keyword/task.343.dod.1.roadmap-tick-padded-none-keyword.md`
- task.343: `../task.343.roadmap-tick-padded-none-keyword/task.343.roadmap-tick-padded-none-keyword.md`

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-07
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md](./task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md)
- **Gate File**: [task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml](./task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml)

### Test Coverage Summary
- **Tests Executed**: 86
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified. Cycle 2 confirms the 5c fix (Test H inputs are escapes, 0 literal format characters). One advisory cleanup: the U+FEFF comment at `roadmap-tick.js:827` (CR-1).

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md`
**Gate File**: `task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review (5c)**: `task.356.pr-review.2.roadmap-tick-invisible-char-none-keyword.md`, APPROVE

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 8/8 met. F1, F2, P1, Q1, Q2, M1 and M2 are backed by code, test or record evidence. Q3 passed on CI reading 1 (SUCCESS over 6 checks @ `63d2c297732e`).
✅ **Tests:** Test H in `shared/resources/tests/roadmap-tick.test.mjs` (86/86 pass), run on every PR by `test.yml`; the fold mutation turns it red.
✅ **PR Review:** PR #1038; the host requires no review, so the 5c `/review-pr` APPROVE report stands in.
✅ **Documentation:** `docs/reference/configuration.md:319` and the CHANGELOG `[Unreleased]` entry citing (task 356); bundled copies regenerated.
✅ **Security Review:** ✅ PASS. An executed probe ran 9 cases with 0 reproduced and 0 escaped (`task.356.dod.1.security.run.json`).
✅ **Compliance Review:** NOT_APPLICABLE (internal CLI input guard).

**Task marked as ACCEPTED on:** 2026-12-07

**Detailed Verification Log:** See `task.356.dod.1.roadmap-tick-invisible-char-none-keyword.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-06 | 1.0 | Initial draft | create-task |
| 2026-12-07 | 1.1 | Review passed (9/10) — corrected mutation proof 4's red set (Test A stays green; Test B and the `--change-log none` ticks go red) and Q1's wording | review-task |
| 2026-12-07 |  | Status → ready-for-development | review-task |
| 2026-12-07 |  | Implemented — 5 files (engine, Test H, configuration reference, CHANGELOG, plan) plus 2 bundled copies; 1 test added | develop-task (inline) |
| 2026-12-07 |  | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-07 |  | QA findings fixed — 5c review PC-1 (Test H values as `\u{…}` escapes) and PC-2 (claim now true), 1 iteration | qa-fix |
| 2026-12-07 |  | QA gate PASS (100/100) — 0 findings (1 advisory cleanup) | qa-task |
| 2026-12-07 | 1.2 | DoD passed — accepted (PR #1038) | finalise |
<!-- change-log-end -->

