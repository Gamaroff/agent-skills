---
id: task.342
title: "roadmap-tick refuses a .git log path and a mis-cased none"
type: task
description: "roadmap-tick.js refuses, as usage (exit 2) before any read or write, a --change-log path with a .git segment and a case variant of the none keyword; today the first ticks with an unstaged log row and the second fails unreadable, or silently logs into a file named NONE."
tags: [develop-next, develop-batch, tick, roadmap, security-review-follow-up]
category: infrastructure
status: accepted
priority: Medium
risk_level: low
created: 2026-12-01
updated: 2026-12-01
completed_date: 2026-12-01
pr_number: 989
assignee: Claude
estimated_effort_hours: 4
github_issue: 987
---

# Technical Task: roadmap-tick refuses a .git log path and a mis-cased none

**GitHub Issue**: [#987](https://github.com/Gamaroff/agent-skills/issues/987)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.342.review.1.roadmap-tick-change-log-value-guards.md` implemented 2026-12-01

---

## 1. Overview

`roadmap-tick.js --change-log <value>` (task.341) accepts two values it should refuse. This task makes
both a `usage` refusal (exit 2) raised before anything is read or written:

- **A path with a `.git` segment** (`.git/info/history.md`, `sub/.git/h.md`, or a symlink that
  resolves into one). Today it passes the containment check, so the engine writes the log row where
  `git add` never stages it. The tick reports `ticked`, but the log row is never committed.
- **A case variant of `none`** (`NONE`, `None`). Today it is read as a path. It fails `unreadable`
  (exit 1), and if a file of that name exists it is **used as the log** and the tick succeeds.

**Deliverables:** the two guards in `shared/resources/roadmap-tick.js`; tests in
`shared/resources/tests/roadmap-tick.test.mjs` that are mutation-proven; the configuration reference
and CHANGELOG updated.

**Outcome:** neither of these two values reaches a write any more. Each is refused with a message
that names the fix. (Gitignored and submodule paths are out of scope: see § 4.)

Source: the two owner questions in the task.341 DoD security review
(`../task.341.roadmap-tick-change-log-mode/task.341.dod.1.roadmap-tick-change-log-mode.md`,
§ "Recommendations for the owner").

## 2. Motivation

### Current Problems

All three are measured by running the engine (probe in § 3, run on 2026-12-01 at `develop` `5e9ea1e70`):

| `--change-log` value | Today | Problem |
| --- | --- | --- |
| `.git/info/history.md` | `ticked`, exit 0, roadmap ticked | the log row is written inside `.git/`, where no commit can carry it; the run reports success |
| `NONE`, `None` | `unreadable`, exit 1 | the message blames a missing file, not the spelling |
| `NONE`, with a file named `NONE` present | `ticked`, exit 0 | an arbitrary file becomes the Change Log, silently |

### Benefits

- A tick that reports success always leaves a committable log row, or none by request.
- A configuration typo gets a `usage` message naming the keyword, at the first tick, with nothing written.
- The engine's accepted spelling matches the call sites, which compare `none` literally (§ 3).

## 3. Technical Background

### Current architecture (each name grepped)

- The keyword test is exact: `const noLog = o.changeLog === "none";` at `shared/resources/roadmap-tick.js:670`.
  Any other value goes down the path branch.
- The path branch (`roadmap-tick.js:705-727`) resolves the value against `repoRoot(...)`
  and refuses it as `usage` when `!inside(realish(root), realish(abs))` (`:712`). `realish` (`:823`)
  resolves symlinks via the nearest existing ancestor; `inside` (`:834`) is a `path.relative` test. Nothing looks
  at the segments inside the repository, so `.git/...` is "inside".
- The empty-value refusal is `:668` (`--change-log needs a path or none`).
- The call sites compare the keyword literally and case-sensitively. Witnesses:
  `skills/develop-next/SKILL.md:177` and `:1015`, `skills/develop-batch/SKILL.md:672`
  (`case "<roadmapChangeLog>" in ""|none)`), `skills/develop-next/SKILL.md:450` (`[ "$CL" = none ]`),
  and `skills/develop-next/SKILL.md:754`. Line 754 is the merge-refusal arm. It runs only once a tick
  commit is recorded, so the engine has already refused the value.
  Each of these treats `NONE` as a path: it would pass `--log-file NONE` and stage `NONE`.
  Search: `git grep -nE '(roadmapChangeLog|\$CL|CHANGE_LOG)[^|]*\bnone\b|""\|none\)' -- 'skills/*/SKILL.md' 'shared/resources/*.md' 'shared/resources/*.js'`
  (excluding `references/` copies).
- The develop-next Step 0 dirty check (`SKILL.md:177-179`) runs `git diff --quiet HEAD --` on the
  value. Measured: it exits 0 for `NONE`, `.git/info/history.md` and `docs/x/.git/h.md`. So it raises
  no false "uncommitted" HALT, and the engine is the first place either value is refused.
- task.341 recorded the case rule (`task.341…md:125`: "`none` is case-sensitive; any other non-path value is a
  usage error"). The engine implements only the first half: a non-path spelling of the keyword reaches the
  path branch.

### Probe (run, not inferred)

A scratch copy of the test sandbox (a `.git` directory, a roadmap with no Change Log, the real CLI) at `develop` `5e9ea1e70`:

```
.git/info/history.md: reason=ticked exit=0 roadmapTicked=true
NONE: reason=unreadable exit=1 roadmapTicked=false
None: reason=unreadable exit=1 roadmapTicked=false
NONE (file named NONE exists): reason=ticked exit=0 roadmapTicked=true
```

### Target architecture

Two refusals, both `usage`, exit 2, before the log file is read and before anything is written:

1. **Keyword spelling.** Right after the empty-value check (`:668`): if the value is not `none` and its
   lower-case form is `none`, refuse it with ``--change-log NONE: the keyword is lower-case `none` …``.
   **Decision: refuse, don't accept case-insensitively.** If the engine accepted `NONE`, the call sites
   above would still treat it as a path, passing `--log-file NONE` to `tick-in-pr.js` and staging
   `NONE`. The classifier and the writer would then read one value two ways. Refusing keeps a single
   spelling, so the call sites need no change.
2. **`.git` segment.** In the path branch, after the containment refusal (`:712`) and before
   `sameFile` and the read: compute `path.relative(realish(root), realish(abs))`, split it into
   segments, and refuse when any segment lower-cased is `.git`. The check reads the **resolved** path,
   so a symlink into `.git` is caught too. It compares lower-case, because `.GIT` is the same directory
   on a case-insensitive filesystem (macOS default). `.github/`, `git/` and `.gitignore-notes.md` are
   not `.git` segments and stay accepted.

### Other mechanisms that do this job

The containment refusal (`:712`) is the only path guard. The new segment check sits beside it and does
not replace it: containment answers "outside the repository", the segment check answers "inside, but
somewhere git does not track". A linked worktree's git directory lies outside the worktree root, so
containment already refuses it.

## 4. Scope

### In Scope

✅ The two refusals in `shared/resources/roadmap-tick.js`, plus its header comment's `usage` line (`:80`),
which today lists only the outside-the-repository refusal.
✅ Tests in `shared/resources/tests/roadmap-tick.test.mjs`, with controls.
✅ `docs/reference/configuration.md` (`developNext.roadmapChangeLog` row) and `CHANGELOG.md` `[Unreleased]`.
✅ `npm run bundle` to refresh the bundled `references/roadmap-tick.js` copies.

### Out of Scope

❌ `tick-in-pr.js --log-file`. It receives only values the call sites pass after the engine has
accepted them. A guard there would be a second definition of the rule.
❌ A Step 0 configuration check in develop-next. The engine refusal at the first tick writes nothing and names the fix.
❌ T341-QA-10 and T341-QA-11 (task.341 Deferred Work, low wording findings). They concern different text.
❌ Editing the accepted task.341 document.
❌ A gitignored path, or a path inside a submodule. The log row is not staged there either, but
`git add` fails loudly, so the failure is not silent.

## 5. Breaking Changes

Two values that were accepted now exit 2:

- A `--change-log` path with a `.git` segment. Before: `ticked`, with the log row inside `.git/`.
  After: `usage`. Migration: point `developNext.roadmapChangeLog` at a tracked file, or set it to `none`.
- `NONE` or another case variant, when a file of that name exists. Before: that file was used as the
  log. After: `usage`. Migration: write `none`, or rename the file and give its path.

No other value changes outcome, and unset mode is untouched.

## 6. Implementation Plan

> Detailed implementation guide: [task.342.plan.roadmap-tick-change-log-value-guards.md](task.342.plan.roadmap-tick-change-log-value-guards.md)

### Phase 1: refuse a mis-cased keyword (Risk: Low)

- [x] Add the refusal after `:668`. Its message names the lower-case keyword.
- [x] Add the mis-cased keyword to the header comment's `usage` line (`:80`).
- [x] Test A: `NONE`, `None` and `nOnE` → `usage`, exit 2, roadmap byte-identical, under a real run
      and under `--check`. Include the case where a file named `NONE` is present, which must not be
      read or written.
- [x] Test B (a separate `test()`), the control: `none` still answers `ticked-no-log`.

### Phase 2: refuse a `.git` segment (Risk: Low; independent of Phase 1)

- [x] Add the segment check after the containment refusal, on the `realish` paths.
- [x] Add the `.git` segment to the header comment's `usage` line (`:80`).
- [x] Four refusal tests and one control test, each its own `test()`, so each § 8 mutation turns one
      named test red. Every refusal answers `usage`, exit 2, with the roadmap byte-identical and the
      target file unchanged or not created:
  - Test C: `.git/info/history.md` and a nested `sub/.git/h.md`.
  - Test D: `.GIT/h.md`. Linux only: on a case-insensitive filesystem `mkdirSync(".GIT")` throws
    EEXIST beside the sandbox's `.git`. CI is Linux.
  - Test E: a symlink `logs → .git`, used as `logs/history.md`.
  - Test F (the control): `.github/history.md`, `git/history.md` and `.gitignore-notes.md`, each with a
    Change Log table, each tick.

### Phase 3: docs and bundle (Risk: Low; after Phases 1–2)

- [x] `docs/reference/configuration.md`: in the `developNext.roadmapChangeLog` row, add that a path
      under any `.git` directory is refused as `usage`, and that the keyword is lower-case `none`
      (a case variant is `usage`).
- [x] `CHANGELOG.md` `[Unreleased]` is empty today: create a `### Changed` subsection (this is a
      breaking change, § 5) with one entry citing `(task 342)`.
- [x] `npm run bundle`, then `npm run bundle:check` clean.

## 7. Files Summary

Core implementation:
1. ✅ `shared/resources/roadmap-tick.js`: the two refusals, and the header comment's `usage` line (`:80`).

Tests:
2. ✅ `shared/resources/tests/roadmap-tick.test.mjs`: Phase 1 and 2 tests, with controls.

Documentation:
3. ✅ `docs/reference/configuration.md`
4. ✅ `CHANGELOG.md`

Generated (by `npm run bundle`, not edited by hand):
5. ✅ `skills/*/references/roadmap-tick.js`: the bundled copies.

## 8. Testing Strategy

**Unit tests** (`command node --test shared/resources/tests/roadmap-tick.test.mjs`): the cases in
§ 6. Every refusal asserts four things: reason `usage`, exit 2, a message naming the cause, and no
write (the roadmap is byte-identical, the target file unchanged or absent). Each test creates its temp
paths through `sandbox()`, which removes them in `t.after`. The symlink is created inside the sandbox.

**Second layer of defence.** The segment check sits behind containment. A `.git` path inside the
repository already **passes** containment, so every `.git` test reaches the segment check on its own:
containment never fires on it.

**Mutations** (record each in the QA report, naming the test that went red):

| Mutation | Test that must go red |
| --- | --- |
| delete the keyword refusal | Test A only (`unreadable`, or `ticked` with the file present) |
| delete the segment check | Tests C, D and E |
| run the segment check on the unresolved path (`abs`, not `realish`) | Test E only (the symlink) |
| compare segments without lower-casing | Test D only (`.GIT`) |
| match `.git` as a prefix, not a whole segment | Test F only (the `.github` / `.gitignore-notes.md` controls) |

The review probe ran each mutation over these inputs. Each is caught by the input named above.

**Regression:** the full suite under `CI=true` via `npm run test:remote`.

## 9. Success Criteria

### Functional

- [x] F1: `--change-log` set to `NONE`, `None` or `nOnE` answers `usage`, exit 2, and writes nothing, under a run and under `--check`, including when a file of that name exists (Phase 1).
- [x] F2: `--change-log` set to a path with a `.git` segment (direct, nested, `.GIT`, or through a symlink) answers `usage`, exit 2, and writes nothing (Phase 2).
- [x] F3: `none`, an ordinary path, `.github/…`, `git/…` and `.gitignore-notes.md` behave exactly as before (controls).

### Performance

- [x] P1: no performance bound is claimed; the checks are a string compare and one `path.relative`.

### Code Quality

- [x] Q1: each mutation in § 8 turns red only the tests it names (Tests A–F). Record each result in the QA report's mutation table.
- [x] Q2: `npm run bundle:check` is clean, and `npm run validate -- skills/develop-next` and `npm run validate -- skills/develop-batch` each exit 0. Run bare, `npm run validate` exits 1 with a usage message. Record both results in the QA report.
- [ ] Q3: the PR's CI run is green (CI-state criterion). Also record the result of the pre-push `CI=true npm run test:remote` run in the QA report.

### Migration

- [x] M1: `docs/reference/configuration.md` states both refusals.
- [x] M2: `CHANGELOG.md` `[Unreleased]` has the entry, citing `(task 342)`.

## 10. Risk Assessment

### HIGH

None.

### MEDIUM

1. **A consumer already points the key at a path under `.git` or at a file named `NONE`.**
   - Probability: low. Both are recent (task.341 merged 2026-12-01), and neither produces a committed log row.
   - Impact: the next tick refuses with `usage`.
   - Mitigation: the message names the fix, and the CHANGELOG entry states the change.

### LOW

1. **A segment check that over-matches** (`.github`, `.gitkeep`). Held by the prefix mutation and its controls.
2. **A Windows separator.** The check splits `path.relative` output on `path.sep`, the same separator `inside` uses.

## 11. Rollback Plan

**Immediate rollback (< 1 hour):** revert the task's merge commit on `develop`. Trigger: a legitimate
configuration now refused. Validation: `roadmap-tick.test.mjs` passes on the reverted tree.

**Partial rollback:** the two guards are independent (Phases 1 and 2), so revert the lines of the one
that misfires and keep the other.

**Forward fix:** a message wording problem is fixed forward.

## Implementation Summary

**Completion Date:** 2026-12-01

**Approach.** The tests went in first. Tests A, C, D and E were red on the unchanged engine, and the
controls B and F were green. Then the two refusals went into `roadmap-tick.js`'s CLI entry, as the
plan gave them:

- The keyword refusal sits directly after the empty-value check. Any value that is not `none` but
  lower-cases to `none` is `usage`. `noLog` is unchanged.
- The segment check sits directly after the containment refusal. The two `realish` results are
  bound once (`realRoot`, `realLog`), and both checks read them. Any segment of
  `path.relative(realRoot, realLog)` that lower-cases to `.git` is `usage`.
- The header comment's `usage` line names both refusals.

**Testing Results.**

- `roadmap-tick.test.mjs`: 65/65 pass (6 new: Tests A–F, each its own `test()`, sharing an
  `assertRefused` helper that checks reason, exit 2, message, the roadmap byte-identical and the
  target unchanged, under a run and under `--check`).
- The § 8 mutations were applied with the edit tool and reverted. Each turned red only the test it names:

| Mutation | Red |
| --- | --- |
| keyword refusal never matches | Test A only |
| segment check never matches | Tests C, D, E |
| segments compared without lower-casing | Test D only |
| `.git` matched as a prefix | Test F only |
| check on the unresolved `abs` | Test E only |

- `npm run bundle` refreshed `skills/develop-next/references/roadmap-tick.js` and
  `skills/develop-batch/references/roadmap-tick.js`. `npm run bundle:check` reports 129 skills and 0
  problems. `npm run validate -- skills/develop-next` and `-- skills/develop-batch` both exit 0.
- `changelog-cites.sh task.342` exits 0.
- `CI=true npm run test:remote` (`ci:fast` on the LAN server): 9383 tests, 9380 pass, 0 fail, 3
  skipped. The first run failed `format:check` on the test file, and `prettier --write` fixed it.
  Q3's PR-CI half is graded at the PR.

**Deferred Work.** None.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-01
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.342.qa.1.roadmap-tick-change-log-value-guards.md](./task.342.qa.1.roadmap-tick-change-log-value-guards.md)
- **Gate File**: [task.342.gate.1.roadmap-tick-change-log-value-guards.yml](./task.342.gate.1.roadmap-tick-change-log-value-guards.yml)

### Test Coverage Summary
- **Tests Executed**: 65
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No open findings. The probe engine executed 11 cases (`engages`, 0 escaped; the base engine reads `absent`), and the 5 of 5 § 8 mutations each redden only the named test. One advisory cleanup (T342-CR-1): the Test D comment gives the wrong reason it is Linux-only.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.342.qa.1.roadmap-tick-change-log-value-guards.md`
**Gate File**: `task.342.gate.1.roadmap-tick-change-log-value-guards.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 9/9 — F1–F3, P1, Q1–Q2, M1–M2 with code and test evidence; Q3 graded from CI reading 1 (SUCCESS @ `0e03ed357162`, 6 checks)
✅ **Tests:** Tests A–F in `shared/resources/tests/roadmap-tick.test.mjs` (65/65), each § 8 mutation reddens only its named test
✅ **PR Review:** PR #989; Step 5c review APPROVE, 0 findings
✅ **Documentation:** `docs/reference/configuration.md` row and `CHANGELOG.md` `[Unreleased]` entry citing `(task 342)`
✅ **Security Review:** ✅ PASS — boundary probed, 25 cases across a run and a `--check` control, 0 reproduced, 0 escapes
⚠️ **Compliance Review:** NOT_APPLICABLE — internal CLI validation, no personal, payment, UI or health data

**Owner recommendations (not gaps):** T342-CR-1 (Test D comment reason); a whitespace-padded `none ` still takes the path branch — consider trimming before the keyword test.

**Detailed Verification Log:** See `task.342.dod.1.roadmap-tick-change-log-value-guards.md` for complete verification evidence and timestamps.

**Task marked as ACCEPTED on:** 2026-12-01
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0     | Initial draft | create-task |
| 2026-12-01 | 1.1     | Review passed (9/10): tests split so each mutation reddens one test; validate names its two skills; CI criterion graded on the PR's CI; header line :80, `### Changed`, :754 witness and its grep added; gitignored/submodule paths out of scope | review-task |
| 2026-12-01 |         | Status → ready-for-development | review-task |
| 2026-12-01 |         | Implemented — 6 files (2 bundled copies), 6 tests; status → ready-for-review | develop |
| 2026-12-01 |         | QA gate PASS (100/100) — 0 findings, 1 advisory cleanup | qa-task |
| 2026-12-01 | 1.2 | DoD passed — accepted (PR #989) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: mis-cased keyword refused
- [x] Phase 2: `.git` segment refused
- [x] Phase 3: docs and bundle

QA artifacts will land in this directory: `task.342.qa.{N}.roadmap-tick-change-log-value-guards.md`,
`task.342.gate.{N}.roadmap-tick-change-log-value-guards.yml`, and bug reports as
`task.342.bug.{N}.{name}.md`.

## References

- task.341 DoD security review: `../task.341.roadmap-tick-change-log-mode/task.341.dod.1.roadmap-tick-change-log-mode.md`
- task.341 task document: `../task.341.roadmap-tick-change-log-mode/task.341.roadmap-tick-change-log-mode.md`
- PR #986 (task.341, merged 2026-12-01)

## Notes

Cut from the two "Recommendations for the owner" in task.341's DoD. Both were confirmed by running the
engine (§ 3). The third case, a present file named `NONE` being used as the log, was found by that probe.
