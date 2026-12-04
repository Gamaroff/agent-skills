---
id: task.316
title: "qa-fix Step 4 guard looks inside nested gitlinks"
type: task
description: "Close the pre-existing false clean in the qa-fix Step 4 guard: a gitlink nested inside a checked-out gitlink is not looked into, so an untracked file two levels down reads clean."
tags: [qa-fix, develop-task, security, deferred-work]
category: refactoring
status: accepted
pr_number: 1028
priority: Low
created: 2026-11-21
updated: 2026-12-04
completed_date: 2026-12-04
estimated_effort_hours: 4
---

# Task 316: qa-fix Step 4 guard looks inside nested gitlinks

**Status:** Ready for Review

---

## 1. Overview

Task 286 made the qa-fix Step 4 guard look into each gitlink beneath a changed directory. It looks one level: a gitlink nested inside a checked-out gitlink is not listed, so an untracked file below it reads clean. QA gate 1 reproduced this and recorded it as pre-existing (the base had no gitlink look at all) and outside task 286's scope.

**Scope**: the gitlink look in the Step 4 fenced block of `skills/qa-fix/SKILL.md`, its prose, and `tests/qa-fix-step4-guard.test.js`.

**Key deliverables**:

1. Decide recursion versus a stated one-level limit, and record the decision.
2. If recursing: a changed directory over a gitlink that itself holds a gitlink with an untracked file is refused, with the path named.
3. Scenarios and mutants hold the decision.

**Depends on task 315.** Both edit the same gitlink look; this task recurses over the NUL-delimited read that task 315 introduces.

---

## 2. Motivation

### Current Problems

1. **One level is judged.** With an outer repository whose index holds gitlink `mid`, `mid` holding gitlink `inner`, and an untracked `mid/inner/untracked.txt`: `git -C mid ls-files --others --exclude-standard` lists nothing, and `git -C mid/inner ls-files --others --exclude-standard` lists `untracked.txt`. The guard asks only the first question of `mid` (`skills/qa-fix/SKILL.md:951`, `GU=$(git -C "$g" ls-files --others --exclude-standard …)`), so a changed directory above `mid` is admitted. Reproduced 2026-11-21 in a scratch repository; QA gate 1 reproduced it the same way.
2. **The gate's first remedy does not work on the shape the tests build.** Gate 1 offers `git submodule foreach --recursive`. In the scratch repository, whose gitlinks are plain nested repositories with no `.gitmodules` entry (the shape `gitlinkAt` builds at `tests/qa-fix-step4-guard.test.js:480`), it fails with `fatal: No url found for submodule path 'mid' in .gitmodules`. It visits registered submodules only, so on an unregistered gitlink it either errors or skips, and a skip reads clean. Reproduced 2026-11-21.

### Benefits

- The guard has no known input, at any depth it can reach, that reads an untracked file as absent.
- Or, if the decision is the stated limit, the prose says what is and is not judged, so no reader assumes more.

---

## 3. Technical Background

### Current Architecture

For each changed directory whose own top level is the repository's, the block lists gitlinks beneath it from the index (task 315 landed: a could-not-look gate at `skills/qa-fix/SKILL.md:943`, then the NUL-delimited read `GLBAD=$(git --literal-pathspecs ls-files -s -z -- "$p" … | while IFS= read -r -d '' rec`, `:944`) and, per gitlink, refuses when it is not its own top level (`:950`) or when `git -C "$g" ls-files --others --exclude-standard` lists a file (`:951`). Line numbers measured 2026-12-04 at `aeaf6bdf7`; find the clauses by `GLBAD=$(`, not by line. The listing inside a gitlink is never taken, so a gitlink one level further down is invisible. The prose already says "each is looked into" for the outer level only (`skills/qa-fix/SKILL.md:892`).

The block is held by `tests/qa-fix-step4-guard.test.js` (47 tests with `CI=true`). `git grep -n 'nested' -- tests/qa-fix-step4-guard.test.js` shows the nested-repository scenarios hold a nested repository as the path itself or beneath it, and none holds a gitlink inside a gitlink.

### Verified remedy (run 2026-11-21, scratch repository, `GIT_CONFIG_GLOBAL=/dev/null`)

| Command | Result |
| --- | --- |
| `git ls-files -s` in the outer repository | `160000 … mid` |
| `git -C mid ls-files -s` | `160000 … inner` (the nested gitlink is listed, so a second listing finds it) |
| `git -C mid ls-files --others --exclude-standard` | nothing |
| `git -C mid/inner ls-files --others --exclude-standard` | `untracked.txt` |
| `git submodule foreach --recursive 'echo x'` | `fatal: No url found for submodule path 'mid' in .gitmodules` |

So recursion works by listing the gitlinks inside each gitlink and applying the same two questions; `foreach --recursive` does not reach an unregistered gitlink.

### Target Architecture

A function (or loop) applied to a gitlink `g`: confirm it is its own top level; refuse on an untracked file; then list `git -C "$g" ls-files -s -z`, and apply the same function to each `160000` entry it holds, at a depth cap (a number the plan fixes, for example 8). Exceeding the cap refuses with "could not look". Phase 1 may instead decide to document the one-level limit; the success criteria below name both outcomes.

### Important Clarifications

- **Property claimed, then run.** Both the false clean and the failure of `foreach --recursive` were reproduced before being written down (table above).
- **Pre-existing.** The base guard had no gitlink look at all, so this is not a regression of task 286.
- **Boundary.** The block is a boundary, so QA runs the probe engine against it (`fence:` form) with task 286's cases file. A case fixture holds text files only and cannot hold a gitlink (task 286 Phase 3), so the nested case is held by the Node scenarios.

---

## 4. Scope

### In Scope

✅ The recursion (or the stated one-level limit) in the gitlink look, and the prose.
✅ A nested-gitlink refused scenario, a clean nested-gitlink admitted scenario and a depth-cap refusal scenario.
✅ One mutant per new clause.

### Out of Scope

❌ The quoted-path read (task 315, which lands first).
❌ Following a symlink out of a gitlink, which the existing boundary refusal already covers.

---

## 5. Breaking Changes

None. The guard becomes stricter only for an input it previously admitted wrongly.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.316.plan.qa-fix-step4-guard-looks-inside-nested-gitlinks.md](task.316.plan.qa-fix-step4-guard-looks-inside-nested-gitlinks.md)

### Phase 1: Reproduce and decide

**Risk**: Low

- [x] Re-run the table in Technical Background under bash and zsh. (Reproduced at review, 2026-12-04, under bash; the recursion scenarios run under both shells in `tests/qa-fix-step4-guard.test.js`.)
- [x] Decide recursion with a depth cap, or a stated one-level limit, and record the decision and the cap. Recommendation: recurse; the cost is one more listing per gitlink. **Decision: recurse, `GL_CAP=8`** (a literal in the block; a clean chain of 8 is admitted, 9 is refused).

### Phase 2: Recurse into nested gitlinks

**Risk**: Medium

- [x] Apply the two existing questions to each gitlink found inside a gitlink, to the depth cap, refusing on an untracked file, on "not its own top level" and on the cap.
- [x] Keep the block free of positional `$0`–`$9` tokens.
- [x] Update the literal copies the mutants revert by exact match in the same edit (`from:` strings in `tests/qa-fix-step4-guard.test.js` after `:890`).
- [x] Update the prose paragraph above the block.

### Phase 3: Hold it with tests

**Risk**: Low

- [x] Add a refused scenario: `mid` holding `inner` holding an untracked file, beneath a changed directory, with and without a trailing slash.
- [x] Add an admitted scenario: the same shape, clean.
- [x] Add a refused scenario for a chain deeper than the cap.
- [x] Add a refused scenario for a nested gitlink at a path git C-quotes (for example `mid/inné`, a non-ASCII byte): the listing inside each gitlink is NUL-delimited too (`ls-files -s -z`), or task 315's defect recurs one level down (review finding, 2026-12-04). Add a clean twin, admitted.
- [x] Add one mutant per new clause and confirm each turns a test red, including one that reverts the nested listing to the newline form (the quoted-path scenario must go red).
- [x] Re-run the probe engine with the task 286 cases file; the verdict stays `engages`. (`task.286.dod.3.security.cases.json`, verdict `engages`.)

---

## 7. Files Summary

Population measured with `git grep -ln 'Step 4: Validate' -- skills shared tests` at authoring time; the test records the count, not this prose.

Core implementation:
1. `skills/qa-fix/SKILL.md` — Step 4 block and prose. (Modified.)

Tests:
2. `tests/qa-fix-step4-guard.test.js` — scenarios and mutants. (Modified.)

Bundled copies: `npm run bundle:check` reports no copy of this block (129 skills, 0 problems); nothing to commit.

Documentation:
3. `CHANGELOG.md` — an `[Unreleased]` entry citing (task 316). (Modified.)

Incidental: `docs/development/project-completion-roadmap.md` — commit `aeaf6bdf7` (roadmap rows for tasks 353 and 354) was unpushed on local `develop` when this branch was cut, so PR #1028 carries it. It is not part of this task's work.

Created: none. Deleted: none.

---

## 8. Testing Strategy

### Unit Tests

- Scope: the Step 4 block run under bash and zsh by `tests/qa-fix-step4-guard.test.js`.
- Command: `CI=true node --test tests/qa-fix-step4-guard.test.js`
- Target: every new branch held by a scenario and a mutant that turns it red.

### Integration Tests

- The probe engine against the block: `command node shared/resources/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' --slot '{changed-paths}' --cases-file <cases.json> --repo-root "$(git rev-parse --show-toplevel)" --json`, with the cases file from task 286.
- `npm run ci:fast`.

### Performance Tests

None.

### Consumer Tests

- `npm run bundle:check` for bundled copies.

---

## 9. Success Criteria

### Functional

- [x] A changed directory over a gitlink that holds a gitlink with an untracked file is refused in bash and zsh, naming the path, held by a committed scenario. (If Phase 1 decides the one-level limit instead, this criterion is replaced by one stating the limit in the prose, with the decision recorded in the Change Log.)
- [x] The same shape, clean, is admitted, held by a committed scenario.
- [x] A chain deeper than the cap is refused as "could not look", held by a committed scenario; a chain of exactly the cap is admitted when clean (the cap's boundary is held on both sides).
- [x] A clean and an untracked-file nested gitlink at a quoted (non-ASCII) path are admitted and refused respectively, held by committed scenarios.
### Performance

- [x] No performance criterion applies; the block runs once per fix cycle. (Not applicable: no bound to meet.)

### Code Quality

- [x] Each new clause has a mutant that turns a committed test red.
- [x] `npm run validate -- skills/qa-fix/` and `npm run ci:fast` pass.
### Migration

- [x] CHANGELOG.md has an `[Unreleased]` entry citing (task 316).

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **Over-refusing a deep clean submodule tree.**
   - Risk: a project with nested submodules is blocked on a changed directory above them.
   - Probability: Low. Impact: Medium.
   - Mitigation: refuse only on an untracked file, on "not its own top level" and on the cap; hold the clean nested case with an admitted scenario.
   - Rollback: revert the commit.

### Low Risk Areas

1. **Another neighbouring shape.** Task 285 took five QA cycles, each finding a neighbour. Mitigation: the probe corpus is re-run and QA's safety re-probe applies as before.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- Triggers: the guard refuses a legitimate path in a consumer repository.
- Steps: revert the task's commit; re-run `npm run bundle`.
- Validation: `CI=true node --test tests/qa-fix-step4-guard.test.js` passes.

### Partial Rollback (1-2 hours)

- Revert the depth-cap clause alone and keep the recursion.

### Forward Fix (< 4 hours)

- Raise the cap, or narrow the recursion to refuse only on an untracked file.

### Rollback Triggers

- Critical: a legitimate fix cycle is blocked by the guard.
- Non-critical: a documentation gap; fix forward.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-04
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.316.qa.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.md](./task.316.qa.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.md)
- **Gate File**: [task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml](./task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml)

### Test Coverage Summary
- **Tests Executed**: 70
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No open findings. Both cycle 1 findings are closed. One pre-existing low-confidence note is recorded as a future recommendation.
## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.316.qa.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.md`
**Gate File**: `task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review**: `task.316.pr-review.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.md` is APPROVE

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** all 8 met (#7 regraded from head evidence: `validate` and `format:check` at HEAD, CI `test` SUCCESS on `b69f20f66`)
✅ **Tests:** 70 of 70 guard tests, 9536 on the LAN server at the develop step, CI green on PR #1028
✅ **Documentation:** CHANGELOG entry citing (task 316); Step 4 prose names the recursion and the cap of 8
✅ **Security Review:** 36 probes executed, 0 reproduced, 0 escaped
✅ **Compliance Review:** not applicable (no data, UI, payment or health surface)

**Detailed Verification Log:** See `task.316.dod.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.md` for the evidence and timestamps.

**Task marked as ACCEPTED on:** 2026-12-04

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-21 | 1.0     | Initial draft — cut from task 286 QA gate 1 `recommendations.future` (nested gitlink); the `foreach --recursive` remedy measured and rejected | create-task |
| 2026-12-04 | 1.1     | Review passed (9/10) — line anchors re-measured after task 315; nested listing must be NUL-delimited (scenario, mutant, criterion added); cap boundary held both sides | review-task |
| 2026-12-04 |         | Status → ready-for-development | review-task |
| 2026-12-04 |         | Implemented — 3 files (SKILL.md, test, CHANGELOG), 5 refused + 4 admitted scenarios, 8 mutants | develop |
| 2026-12-04 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-04 |         | QA findings fixed — 2 of 2, 1 iteration | qa-fix |
| 2026-12-04 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-04 | 1.2 | DoD passed — accepted (PR #1028) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

- [x] Phase 1: Reproduce and decide
- [x] Phase 2: Recurse into nested gitlinks
- [x] Phase 3: Hold it with tests

---

## References

- [Task 286](../task.286.qa-fix-step4-guard-looks-beneath-gitlinks/task.286.qa-fix-step4-guard-looks-beneath-gitlinks.md)
- [Task 286 gate 1](../task.286.qa-fix-step4-guard-looks-beneath-gitlinks/task.286.gate.1.qa-fix-step4-guard-looks-beneath-gitlinks.yml) (`recommendations.future`)
- [Task 286 QA report 1](../task.286.qa-fix-step4-guard-looks-beneath-gitlinks/task.286.qa.1.qa-fix-step4-guard-looks-beneath-gitlinks.md)
- [Task 315](../task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md)

---

## Implementation Summary

**Completion Date:** 2026-12-04

**Approach.** The per-gitlink look in the qa-fix Step 4 block is now a recursive helper, `look_gitlinks`, defined once in the block. The outer level calls it at depth 1 with the changed directory as the pathspec. For each gitlink it finds, it asks the same two questions as before (is it its own top level; does it hold an untracked file), then calls itself on that gitlink's own index, to `GL_CAP=8` gitlinks. A record found deeper than the cap refuses ("could not look"). Each clause appears once in the block, so each mutant's `from` string matches exactly once. The recursion runs in a command substitution so its variables never leak into the caller, which zsh would otherwise allow (it runs the last pipeline stage in the current shell). The nested listing is NUL-delimited, as task 315 reads the outer one.

**Files changed.**
- `skills/qa-fix/SKILL.md` — the block (helper plus the outer call) and the prose paragraph above it.
- `tests/qa-fix-step4-guard.test.js` — `gitlinkChainAt` builder; 4 admitted scenarios (clean, clean at the cap, clean siblings, clean non-ASCII) and 5 refused scenarios (untracked two deep, trailing slash, three deep, non-ASCII untracked, beyond the cap); 8 new mutants; the NUL-read mutant's `from` updated; the could-not-look mutant gained an `also` edit and the runner supports it.
- `CHANGELOG.md` — an `[Unreleased]` entry citing (task 316).

**Testing Results.** `CI=true node --test tests/qa-fix-step4-guard.test.js`: 70 tests, 0 failed after QA cycle 1 added the cap-value pin (69 before; the task recorded 47 at authoring). The probe engine with task 286's cases file: verdict `engages`. `npm run bundle:check`: 129 skills, 0 problems. `npm run validate -- skills/qa-fix/`: ✓. `ci:fast` on the LAN server: 9536 tests, 0 failed.

**Decisions.** Recursion with a cap of 8, rather than a stated one-level limit. The could-not-look mutant needed a second edit (`also`) because, with that clause removed, an empty unchecked-out directory lists itself as a gitlink and recurses until the cap refuses it: an accidental backstop that made the single-edit mutant equivalent.

**Deferred Work.** None.

---

## Notes

QA artifacts will be created in this directory: `task.316.qa.{N}.*.md`, `task.316.gate.{N}.*.yml`, bug reports `task.316.bug.{N}.*.md`.
