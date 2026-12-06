---
id: task.343
title: "roadmap-tick refuses a whitespace-padded none"
type: task
description: "roadmap-tick.js --change-log refuses, as usage (exit 2), a value that trims to the none keyword but is not exactly none (none␠, ␠none, NONE␠), which today is read as a path and, with a file of that name present, silently becomes the Change Log; also corrects the stated reason on task.342's Test D comment."
tags: [develop-next, develop-batch, tick, roadmap, security-review-follow-up]
category: infrastructure
status: accepted
priority: Low
risk_level: low
created: 2026-12-01
updated: 2026-12-06
completed_date: 2026-12-06
pr_number: 1033
assignee: Claude
estimated_effort_hours: 2
github_issue: 990
---

# Technical Task: roadmap-tick refuses a whitespace-padded none

**GitHub Issue**: [#990](https://github.com/Gamaroff/agent-skills/issues/990)

**Status:** Accepted

---

## 1. Overview

task.342 made a case variant of the `none` keyword (`NONE`, `None`) a `usage` refusal in
`roadmap-tick.js --change-log`. A **whitespace-padded** keyword still gets through: `none␠`, `␠none`
and `NONE␠` are not empty after trimming, so they pass the empty-value check, and they are not equal
to `none` when lower-cased, so they skip the keyword check. They then take the path branch. With a
file of that name present the file is used as the Change Log and the tick succeeds. This is the same
silent substitution task.342 closed for `NONE`.

This task widens the existing keyword refusal so that the comparison runs on the trimmed value. It
also corrects the stated reason in the comment on task.342's Test D (T342-CR-1).

**Deliverables:** the widened refusal in `shared/resources/roadmap-tick.js`; a mutation-proven test
in `shared/resources/tests/roadmap-tick.test.mjs`; the Test D comment corrected; the bundled copies
refreshed; the configuration row and CHANGELOG updated.

**Outcome:** any value whose trimmed, lower-cased form is `none` is refused unless it is exactly
`none`. Plain `none` behaves as before.

Source: the spec challenge in the task.342 DoD security review
(`../task.342.roadmap-tick-change-log-value-guards/task.342.dod.1.roadmap-tick-change-log-value-guards.md`,
§ Step 3 › Recommendations for the owner), and T342-CR-1 in the task.342 QA report and gate.

## 2. Motivation

**Current problems:**

- A padded keyword is read as a path. Measured on the engine at `develop` `59fcc8db7`, with
  `--check` and a file named `none␠` present: `--change-log "none "` answers `would-tick` (the file
  is the log). With no such file, `--change-log " none"` and `--change-log "NONE "` answer
  `unreadable` (exit 1), which names a file the operator never meant, rather than `usage`.
- One keyword ends up with two readings, which is the split task.342 set out to remove: the engine
  takes `none␠` as a path, while a reader of the config sees `none`.
- The Test D comment gives the wrong reason the test is Linux-only. It says `mkdirSync` throws
  `EEXIST` on a case-insensitive filesystem, but with `recursive: true` it never throws on an
  existing directory. A future reader would act on a reason that is not true.

**Benefits:**

- Every spelling of the keyword other than `none` itself is refused with a message that names the
  fix, so the keyword has one spelling at every layer.
- The test's comment describes the test.

## 3. Technical Background

### Current Architecture

All citations are against `develop` `59fcc8db7`. The code has moved since: at `6f1287362` the empty-value
check is `roadmap-tick.js:820`, the keyword refusal `:824–831`, `noLog` `:832`, the path branch `:881`,
Test D `roadmap-tick.test.mjs:1453–1461` (its comment `:1454–1455`), and the configuration row `:319`.
Find each by the quoted text, not the number.

- **Empty-value check:** `shared/resources/roadmap-tick.js:669` *(`if (o.changeLog !== undefined && !String(o.changeLog).trim())`)*.
  It trims, so a padded keyword passes it.
- **Keyword refusal (task.342):** `shared/resources/roadmap-tick.js:672–679`
  *(`o.changeLog !== "none" && String(o.changeLog).toLowerCase() === "none"`)*. It compares
  the **untrimmed** value, so `none␠` is not caught. Its message contains `the keyword is lower-case none`.
- **No-log decision:** `shared/resources/roadmap-tick.js:681` *(`const noLog = o.changeLog === "none";`)*,
  an exact match. It is unchanged by this task.
- **Path branch:** `path.resolve(root, o.changeLog)` near `:700` keeps the padding, so `none␠`
  names the file `none␠`.
- **How a padded value reaches the engine.** `shared/resources/yaml-subset.js:36`
  *(`parseScalar`: `const v = raw.trim()`)* trims an **unquoted** scalar, so
  `roadmapChangeLog: none ` reads as `none`. A **quoted** scalar keeps its padding
  (`"none "` → `none␠`, `" NONE"` → `␠NONE`). This was measured with `parseYamlSubset`. A direct CLI
  call passes the value as given. So the defect is reachable through a quoted config value or a
  hand-run command, but not through an unquoted one.
- **Call-site comparison:** `skills/develop-batch/SKILL.md:672`
  *(`case "<roadmapChangeLog>" in ""|none) ;; *) ADD+=…`)* compares `none` literally, which is why the
  keyword must have exactly one accepted spelling. This task changes no call site.
- **Test D:** `shared/resources/tests/roadmap-tick.test.mjs:1439–1447`. Its comment (`:1440–1441`)
  reads "Linux only: on a case-insensitive filesystem .GIT is the sandbox's .git, and mkdirSync would
  throw EEXIST. CI is Linux." The test calls `mkdirSync(path.dirname(target), { recursive: true })`,
  which does not throw on an existing directory. The test carries no `t.skip`.

### Target Architecture

- The keyword refusal compares the trimmed value. Any value that is not exactly `none` but whose
  trimmed, lower-cased form is `none` answers `usage`, exit 2, before anything is read or written,
  under a run and under `--check`. This **extends the one existing guard** instead of adding a
  second one beside it. The message keeps the phrase `lower-case none` (Test A matches it) and adds
  that the keyword has no surrounding spaces.
- `noLog` stays an exact match. Plain `none` still answers `ticked-no-log` / `would-tick-no-log`.
- The Test D comment states the real constraint. The test runs on any filesystem. On a
  case-sensitive one (CI is Linux), `.GIT` is a separate directory, so the test proves the segment
  compare is lower-cased. On a case-insensitive one, `.GIT` names the sandbox's `.git`, and the test
  no longer isolates that property. Whether `fs.realpathSync` keeps the given case there is
  (unverified): no case-insensitive host is available (task 210 waits on one).

## 4. Scope

### In Scope

- ✅ Widening the keyword refusal in `shared/resources/roadmap-tick.js` to the trimmed value.
- ✅ A new test for padded variants, mutation-proven, plus the existing controls.
- ✅ The Test D comment in `shared/resources/tests/roadmap-tick.test.mjs`.
- ✅ The two bundled copies (`npm run bundle`), the configuration row and CHANGELOG.

### Out of Scope

- ❌ Trimming every `--change-log` path value. A path with real leading or trailing spaces is a legal
  file name. Only values that trim to the keyword are refused.
- ❌ Other whitespace classes inside the value (`no ne`). These are not the keyword under trimming,
  so they stay paths.
- ❌ Call-site edits in `develop-next` / `develop-batch`. They compare `none` literally, and a
  refused value never reaches them.
- ❌ Making Test D skip or branch on case-insensitive filesystems. Only its comment is corrected.

## 5. Breaking Changes

### A padded keyword is `usage`

- **Before:** `--change-log "none "` with a file `none␠` present → `ticked` (or `would-tick`), logged
  into that file. Without the file → `unreadable`, exit 1.
- **After:** `usage`, exit 2, nothing read or written.
- **Who is affected:** a `skills-config.yaml` with a **quoted**, padded `roadmapChangeLog`
  (`"none "`), or a hand-run command. Unquoted values are trimmed by the reader and are not affected.
- **Migration:** write `none` with no surrounding spaces (or unquoted).

## 6. Implementation Plan

> Detailed implementation guide: [task.343.plan.roadmap-tick-padded-none-keyword.md](task.343.plan.roadmap-tick-padded-none-keyword.md)

### Phase 1: refuse a padded keyword (Risk: Low)

Files: `shared/resources/roadmap-tick.js`, `shared/resources/tests/roadmap-tick.test.mjs`.

- [x] Add Test G first and confirm it is red on the unchanged engine. Test G covers `none␠`, `␠none`,
      `NONE␠` and `\tnone`, each refused under a run and under `--check` through `assertRefused`,
      plus `none␠` again with a file of that name present (neither read nor written).
- [x] Change the keyword refusal to compare `String(o.changeLog).trim().toLowerCase() === "none"`,
      keeping `o.changeLog !== "none"`.
- [x] Extend the message so it states the keyword has no surrounding spaces, keeping
      `lower-case none` so Test A still matches.

### Phase 2: correct the Test D comment (Risk: Low; independent of Phase 1)

File: `shared/resources/tests/roadmap-tick.test.mjs`.

- [x] Replace the two-line comment at the top of Test D (`:1454–1455` at `6f1287362`) with the reason given in § 3 Target Architecture. Change
      no test code.

### Phase 3: docs and bundle (Risk: Low; after Phase 1)

- [x] `docs/reference/configuration.md` `developNext.roadmapChangeLog` row: the keyword is exactly
      `none`. A case variant or a padded one is `usage`, and a quoted value keeps its spaces.
- [x] `CHANGELOG.md` `[Unreleased]`: an entry citing `(task 343)`, flagged breaking.
- [x] `npm run bundle`, which refreshes `skills/develop-next/references/roadmap-tick.js` and
      `skills/develop-batch/references/roadmap-tick.js`.

## 7. Files Summary

**Core implementation:**

1. ✅ `shared/resources/roadmap-tick.js` — the keyword refusal (`:672–679` at `59fcc8db7`, `:824–831` at `6f1287362`).

**Tests:**

2. ✅ `shared/resources/tests/roadmap-tick.test.mjs` — new Test G; Test D comment.

**Generated (bundled copies):**

3. ✅ `skills/develop-next/references/roadmap-tick.js`
4. ✅ `skills/develop-batch/references/roadmap-tick.js`

**Documentation:**

5. ✅ `docs/reference/configuration.md` — the `developNext.roadmapChangeLog` row (`:318` at `59fcc8db7`, `:319` at `6f1287362`).
6. ✅ `CHANGELOG.md` — `[Unreleased]`.

## 8. Testing Strategy

**Unit:** `command node --test shared/resources/tests/roadmap-tick.test.mjs`.

- **Test G (new):** `none␠`, `␠none`, `NONE␠`, `\tnone` → `usage`, exit 2, a message matching
  `/lower-case none/`, roadmap byte-identical, under a run and `--check`. Also `none␠` with a file
  `none␠` holding a Change Log: the file is unchanged.
- **Controls (existing):** Test B (`none` → `ticked-no-log`) and Test A (`NONE`/`None`/`nOnE`) stay
  green. A control for a path with real padding that does not trim to `none` (`␠history.md`) still
  ticks. Add it to Test G so the refusal is shown not to trim every path.

**Mutations** (apply with the edit tool, run, revert, and confirm a clean `git diff`). Each must turn
red only the test named:

| Mutation | Red |
| --- | --- |
| drop `.trim()` from the widened compare | Test G only |
| compare `String(o.changeLog).trim()` without `.toLowerCase()` | Test A and Test G (`NONE␠`) |
| over-broad refusal, added beside the keyword term: `\|\| o.changeLog !== String(o.changeLog).trim()` (refuse any value with surrounding whitespace; replacing the whole compare would also red Test A) | Test G's `␠history.md` control only |

**Regression:** the full suite under `CI=true` via `npm run test:remote`.

## 9. Success Criteria

### Functional

- [x] F1: `--change-log` set to `none␠`, `␠none`, `NONE␠` or `\tnone` answers `usage`, exit 2, and writes nothing, under a run and under `--check`, including when a file named `none␠` exists (Phase 1).
- [x] F2: `none` still answers `ticked-no-log`; `NONE`/`None`/`nOnE` still answer `usage`; a path with padding that does not trim to `none` still ticks (controls).

### Performance

- [x] P1: no performance bound is claimed; the change adds one `trim()` to an existing string compare.

### Code Quality

- [ ] Q1: each mutation in § 8 turns red only the tests it names. Record each in the QA report's mutation table.
- [ ] Q2: `npm run bundle:check` is clean, and `npm run validate -- skills/develop-next` and `npm run validate -- skills/develop-batch` each exit 0. Record both in the QA report.
- [ ] Q3: the PR's CI run is green (CI-state criterion). Record the pre-push `CI=true npm run test:remote` result in the QA report.
- [x] Q4: the Test D comment no longer cites `EEXIST`, and no test code in Test D changed (Phase 2).

### Migration

- [x] M1: `docs/reference/configuration.md` states that the keyword is exactly `none` and a padded value is `usage`.
- [x] M2: `CHANGELOG.md` `[Unreleased]` has the entry, citing `(task 343)`.

## 10. Risk Assessment

### HIGH

None.

### MEDIUM

None.

### LOW

1. **A consumer quotes a padded `none` today.** Probability is very low, because only a quoted value
   keeps the padding. Impact: the next tick refuses with `usage`, and the message names the fix.
2. **Over-refusal of a real padded path.** Only values that trim to `none` are refused, and the
   `␠history.md` control and its mutation hold that line.

## 11. Rollback Plan

**Immediate rollback (< 1 hour):** revert the task's merge commit on `develop`. Trigger: a legitimate
configuration is now refused. Validation: `roadmap-tick.test.mjs` passes on the reverted tree.

**Partial rollback:** Phase 2 is a comment only and is independent. Revert Phase 1's lines alone if
the refusal misfires.

**Forward fix:** a problem with the message wording is fixed forward.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-06
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.343.qa.1.roadmap-tick-padded-none-keyword.md](./task.343.qa.1.roadmap-tick-padded-none-keyword.md)
- **Gate File**: [task.343.gate.1.roadmap-tick-padded-none-keyword.yml](./task.343.gate.1.roadmap-tick-padded-none-keyword.yml)

### Test Coverage Summary
- **Tests Executed**: 85
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No issues identified. All three mutations turn red exactly the tests they name. Q3 (PR CI green) was pending at review and is graded by `/finalise` at the final commit.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.343.qa.1.roadmap-tick-padded-none-keyword.md`
**Gate File**: `task.343.gate.1.roadmap-tick-padded-none-keyword.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** all nine met (F1, F2, P1, Q1–Q4, M1, M2); Q3 graded from CI reading 1
✅ **PR Review:** `task.343.pr-review.1.roadmap-tick-padded-none-keyword.md` — APPROVE
✅ **CI:** reading 1 SUCCESS on `7e909efe2604` (all six checks)
✅ **Documentation:** `docs/reference/configuration.md` and `CHANGELOG.md` updated
✅ **Security Review:** PASS — 9 probes executed, 0 reproduced; one spec challenge left to the owner (values `trim()` does not strip, such as U+200B)
⚠️ **Compliance Review:** not applicable (developer-tooling CLI guard)

**Detailed Verification Log:** See `task.343.dod.1.roadmap-tick-padded-none-keyword.md` for the evidence.

**Task marked as ACCEPTED on:** 2026-12-06

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0     | Initial draft | create-task |
| 2026-12-06 | 1.1     | Review passed (9/10) — re-anchored four line citations that had drifted since `59fcc8db7`; no other changes required | review-task |
| 2026-12-06 |         | Status → ready-for-development | review-task |
| 2026-12-06 |         | Implemented: padded `none` refused in `roadmap-tick.js`, Test G, Test D comment, docs, bundle | develop |
| 2026-12-06 |         | Status → ready-for-review | develop |
| 2026-12-06 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-06 | 1.2 | DoD passed — accepted (PR #1033) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: refuse a padded keyword
- [x] Phase 2: correct the Test D comment
- [x] Phase 3: docs and bundle

## References

- task.342 DoD security spec challenge: `../task.342.roadmap-tick-change-log-value-guards/task.342.dod.1.roadmap-tick-change-log-value-guards.md`
- T342-CR-1: `../task.342.roadmap-tick-change-log-value-guards/task.342.qa.1.roadmap-tick-change-log-value-guards.md` § Code Review
- task.341 (`--change-log` path mode): `../task.341.roadmap-tick-change-log-mode/`

## Implementation Summary

**Completion date:** 2026-12-06 (develop step; QA, finalise and merge follow).

**Approach.** Test G was written first and confirmed red on the unchanged engine (`unreadable`
where `usage` was expected). The keyword refusal in `shared/resources/roadmap-tick.js` now compares
`String(o.changeLog).trim().toLowerCase()`, keeping `o.changeLog !== "none"`; the message uses
`JSON.stringify` so the padding is visible, and keeps `lower-case none` for Tests A and G. `noLog`
is unchanged. The Test D comment now gives the real constraint. The configuration row and CHANGELOG
are updated and `npm run bundle` refreshed both bundled copies.

**Testing results.** `command node --test shared/resources/tests/roadmap-tick.test.mjs`: 85 pass, 0 fail.
`npm run bundle:check`: 129 skills, 0 problems. `npm run validate` on `develop-next` and
`develop-batch`: both pass. Fast gate on the LAN server: see the implementation report.

**Mutations** (Edit tool, reverted after each, `git diff` clean afterwards):

| Mutation | Red |
| --- | --- |
| drop `.trim()` | Test G only |
| drop `.toLowerCase()` (compare `.trim() === "none"`) | Test A and Test G, as predicted |
| add the over-broad term `|| o.changeLog !== String(o.changeLog).trim()` beside the keyword term | Test G only (its ` history.md` control) |

The task's § 8 wrote the third mutation as a replacement of the whole compare. That also removes the
keyword term, so Test A goes red too and the control is not isolated. The additive form above is the
one that isolates it.

**Deferred work:** none.

## Notes

- QA report: `task.343.qa.{N}.roadmap-tick-padded-none-keyword.md`; gate: `task.343.gate.{N}.roadmap-tick-padded-none-keyword.yml`; bugs: `task.343.bug.{N}.{name}.md`, all co-located here.
