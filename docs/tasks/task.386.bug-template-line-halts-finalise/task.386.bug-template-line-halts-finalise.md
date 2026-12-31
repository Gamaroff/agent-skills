---
id: task.386
title: "The bug template's own filler line stops halting finalise"
type: task
description: "Stop the bug report template from writing an instruction line nobody removes, clear it from reports already filed, and let one checker decide whether a leftover line fails the DoD."
tags: [create-bug-report, develop-bug, qa-fix, finalise, templates]
category: refactoring
status: accepted
priority: Medium
risk_level: low
created: 2026-12-25
updated: 2026-12-25
completed_date: 2026-12-25
assignee:
estimated_effort_hours: 4
github_issue: 1098
pr_number: 1099
---

# The bug template's own filler line stops halting finalise

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.386.review.1.bug-template-line-halts-finalise.md` implemented 2026-12-25
**GitHub Issue**: [#1098](https://github.com/Gamaroff/agent-skills/issues/1098)

---

## 1. Overview

**Description**: The bug report template writes the line `[This section will be filled by developer during fix process]` under `## Developer Fix Cycle`. No skill tells anyone to remove it. When it is still there at the end of a `/develop-bug` run, the `/finalise --bug` fix-evidence agent may grade it as a failed check, and the hands-free run halts on a line the template wrote itself.

**Scope**: the template, the matching inline copy in `qa-story`, the two skills that fill the fix cycle (`develop-bug` Step 3 and `qa-fix`), and the check that grades the result (`finalise-preconditions.js bug-iterations` and the fix-evidence prompt).

**Key deliverables**:

- A new bug report carries no filler line above `### Iteration 1`.
- A report filed before this change loses the line when its fix cycle is opened.
- `bug-iterations` is the only judge of a leftover line, so the same report always gets the same grade.

**Expected outcome**: a bug run no longer halts at Step 7 because of text the template supplied.

## 2. Motivation

### Current Problems

- **It halts finished work.** tinker-city's bug.196 (tinker-city PR #1465, 2026-12-25) had passed its verify loop with every CI lane green. `/finalise --bug` halted on this line as its only gap. The owner had to approve a one-line deletion, and finalise ran again.
- **It keeps happening.** In tinker-city, 11 DoD summaries list this line as an open gap. In three of them (tinker-city bug.166, bug.173 DoD 3 and bug.196) it was the only gap.
- **The grade depends on the agent.** Other runs saw the same line, deleted it during the run and recorded PASS. This repository's bug.25 and bug.26 are two of them. The same defect gets two different outcomes.
- **The designed escape cannot apply.** Step 8a (fix-and-recheck) exists for low findings, but it needs a test that goes red on revert. A deleted line of prose has none.

### Benefits of the change

- No halt, repeated DoD run or repeated CI wait for this cause.
- One deterministic answer in place of an agent's judgement.
- Bug reports read cleanly once they are closed.

## 3. Technical Background

All names below were read on `develop` at `9cbd63682` on 2026-12-25.

### Current Architecture

| Link in the chain | Where | What it does today |
| --- | --- | --- |
| Writer | `skills/create-bug-report/assets/bug-report-template.md:80` | Writes the filler line under `## Developer Fix Cycle`, above a complete `### Iteration 1` stub |
| Second writer | `skills/qa-story/SKILL.md:2911` | An inline copy of the template with a variant: `[Leave empty - Developer will fill in during fix process]` |
| Filler 1 | `skills/develop-bug/references/develop-bug-step-3-investigate-fix.md` § "Reproduce & open the Developer Fix Cycle" | Fills the `### Iteration {N}` subsections; never mentions the line above them |
| Filler 2 | `skills/qa-fix/SKILL.md` § "Starting Investigation (New/Reopened → In Progress)" | Same |
| Deterministic check | `bugIterations` in `shared/resources/finalise-preconditions.js` | Drops every line between the section heading and the first `### Iteration`, so it cannot see the filler |
| Agent check | `shared/resources/finalise-dod-fix-evidence-prompt.md` Step 4, "Bug report fix record" | Runs the check above and says a non-zero exit is a FAIL. It does not say what to do about text the check skips, so each agent decides for itself |

**The check really is blind to it.** Run on tinker-city's bug.196 report as it stood when finalise halted (tinker-city commit `712e27b05`, filler at line 88):

```
command node shared/resources/finalise-preconditions.js bug-iterations --file <copy> --json
→ "reason": "ok", "iterations": 3, "problems": [], "exitCode": 0
```

**Why Step 8a refused.** The bug.196 DoD records `Fix-and-recheck refused: inside-files-summary, mutation-proved`. Both are by design: `documentPath`, which puts the work item's own document in scope, is reserved for the docs-link clause (`skills/finalise/SKILL.md`, finding record in Step 8a), and a prose deletion has no test to go red.

**Population**, measured 2026-12-25:

| What | tinker-city | agent-skills |
| --- | --- | --- |
| Reports that still hold the line | 44 (40 closed, 4 new) | 9 (all closed) |
| DoD summaries that list it as an open gap | 11 | 0 |

The first row is `git grep -l '^\[This section will be filled by developer during fix process\]$' -- docs`. The second is `git grep -l -E '^- \[ \].*(This section will be filled by developer|template placeholder line)' -- 'docs/**/*.dod.*.md'`.

### Target Architecture

- **The template carries no filler line.** The `### Iteration 1` stub under the heading already shows what to fill in.
- **The fillers clear old reports.** `develop-bug` Step 3 and `qa-fix` delete a filler line above the first `### Iteration` when they open or continue the fix cycle. This covers reports filed before the change.
- **`bug-iterations` is the one grader.** It reads the lines between `## Developer Fix Cycle` and the first `### Iteration`, and reports a known filler line as a problem. The prompt tells the agent to take that answer and not to grade the same text separately.

### Important Clarifications

- `isTemplatePlaceholder` already exists in the same file. It recognises placeholders inside an iteration's subsections. The new check sits beside it because it reads a different region (above the first iteration) and matches a whole line rather than a fragment. It must not reuse that function: the function also flags `{…}` and `[Name]`, and an author may legitimately write such text in a preamble.
- Only the two known filler forms are matched. A sentence the author wrote above the first iteration is allowed.
- `[Will be completed when bug is closed]` under `## Resolution Summary` is a different stub. `develop-bug` Step 7 B1 replaces it after the DoD, so it is expected to be present when finalise runs.

## 4. Scope

### In Scope

- ✅ Removing the filler from the template and from `qa-story`'s inline copy
- ✅ The removal instruction in `develop-bug` Step 3 and `qa-fix`
- ✅ Detection in `bug-iterations`, its rendered message, and the fix-evidence prompt wording
- ✅ Tests, `npm run bundle` and a CHANGELOG entry

### Out of Scope

- ❌ Editing closed bug reports, here or in tinker-city. They are history and nothing reads them again.
- ❌ Loosening Step 8a's preconditions. They are right for code findings.
- ❌ The template path at `skills/qa-story/SKILL.md:2851` (`docs/templates/bug-report-template.md`), which does not exist in this repository. It is a separate defect; record it as an observation if it is still there.
- ❌ Re-vendoring into tinker-city. That follows a release.

## 5. Breaking Changes

None for the CLI: the commands, flags and exit codes of `finalise-preconditions.js` stay the same, and `problems[]` keeps its shape with one added optional key.

One verdict changes on purpose. `bug-iterations` answers `missing` (exit 1) for a report that still holds the filler, where it answers `ok` today.

- **Who is affected**: anyone who runs `/finalise --bug` directly on an old report that did not go through `develop-bug` Step 3 or `qa-fix` after this change.
- **Migration path**: delete the named line. The message gives the file and the line number.

## 6. Implementation Plan

> Detailed implementation guide: [task.386.plan.bug-template-line-halts-finalise.md](task.386.plan.bug-template-line-halts-finalise.md)

### Phase 1: Stop writing the line

**Risk**: Low

- [x] Delete the filler line from `skills/create-bug-report/assets/bug-report-template.md`
- [x] Delete the variant from the inline template in `skills/qa-story/SKILL.md`

### Phase 2: Clear it from reports already filed

**Risk**: Low

- [x] `develop-bug` Step 3: when opening the fix cycle, delete a filler line above the first `### Iteration`, in both spellings
- [x] `qa-fix`: the same instruction at both places it starts an investigation: the outline (`skills/qa-fix/SKILL.md`, "Starting Investigation" at line 1041) and the detailed "Updating Bug Reports" section (line 1565)

> Site search: `git grep -ln 'Developer Fix Cycle' -- skills shared` lists 13 files. Only `develop-bug` Step 3 and `qa-fix` open or continue a fix cycle; the others (`develop-bug` Steps 0, 5-6 and 7, `review-bug`, `create-bug-report`'s workflow prose, `qa-story`'s template) read the section or fill later subsections and do not touch the line above `### Iteration 1`.

### Phase 3: One grader

**Risk**: Low
**Dependencies**: ships in the same PR as Phases 1 and 2. Alone, it would make every old report fail.

- [x] `bugIterations`: report a known filler line between the section heading and the first `### Iteration`, outside fenced code, with its line number
- [x] `render`: name the line in the text output
- [x] Fix-evidence prompt Step 4: `bug-iterations` decides; text above the first iteration that it does not name is not a finding
- [x] Tests, mutation proof, `npm run bundle`, CHANGELOG

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `skills/create-bug-report/assets/bug-report-template.md` — remove the line
2. `skills/qa-story/SKILL.md` — remove the variant
3. `skills/develop-bug/references/develop-bug-step-3-investigate-fix.md` — removal instruction
4. `skills/qa-fix/SKILL.md` — removal instruction
5. `shared/resources/finalise-preconditions.js` — detection and message
6. `shared/resources/finalise-dod-fix-evidence-prompt.md` — one grader

### Files to Modify (Tests)

7. `shared/resources/tests/finalise-bug-iterations.test.mjs` — detection cases and the template check

### Files to Modify (Dependencies)

None.

### Files to Modify (Documentation)

8. `CHANGELOG.md`
9. Bundled copies from `npm run bundle`: `skills/finalise/references/finalise-preconditions.js` and `skills/finalise/references/finalise-dod-fix-evidence-prompt.md`

### Files to Delete

None.

## 8. Testing Strategy

### Unit Tests

- Scope: `bugIterations` and the CLI, in `shared/resources/tests/finalise-bug-iterations.test.mjs`. Reuse its `makeIteration` and `withTempDir` helpers, which already clean up.
- Must catch: a complete report with the template's filler above `### Iteration 1`; the same report with the `qa-story` variant.
- Must leave alone: a sentence the author wrote above `### Iteration 1`; the filler quoted inside a fenced block; a complete report with no filler.
- Template check: read the shipped template's `## Developer Fix Cycle` section and assert that no known filler stands above its first `### Iteration`. It must assert that both headings were found, so a renamed heading fails the test instead of passing on nothing.
- Command: `command node --test shared/resources/tests/finalise-bug-iterations.test.mjs`

### Integration Tests

Reproduce the bug.196 shape in-tree: the complete-report fixture from the unit tests (three finished iterations, the filler on its own line above `### Iteration 1`). Run the CLI on it before and after Phase 3: before, `reason: "ok"`, exit 0 (the known failure); after, `reason: "missing"`, exit 1, naming the filler's line. The tinker-city commit `712e27b05` is not in this repository (`git cat-file -t 712e27b05` fails), so it is the source of the shape only, never an input.

### Performance Tests

Not applicable: one extra pass over a few lines.

### Consumer Tests

`npm run bundle:check`, the fast gate, and `npm run validate` on each skill whose `SKILL.md` changes.

## 9. Success Criteria

### Functional

- [x] The shipped template and `qa-story`'s inline copy hold no filler line between `## Developer Fix Cycle` and `### Iteration 1`
- [x] For an otherwise complete report that holds either known filler above its first iteration, `bug-iterations` answers `reason: "missing"`, exit 1, and gives the line number (the branch is added in Phase 3)
- [x] For an otherwise complete report whose text above the first iteration was written by its author, `bug-iterations` answers `reason: "ok"`, exit 0
- [x] `develop-bug` Step 3 and `qa-fix` both say to delete a known filler line when they open or continue the fix cycle
- [x] The fix-evidence prompt names `bug-iterations` as the only judge of text above the first iteration

### Performance

- [x] Not applicable

### Code Quality

- [x] Removing the new detection branch turns the filler test red, and restoring the filler to the template turns the template test red; both runs are recorded in the QA report
- [x] The existing `finalise-bug-iterations` tests pass unchanged
- [x] `npm run bundle:check`, the fast gate and `npm run validate -- skills/qa-story/` and `-- skills/qa-fix/` pass

### Migration

- [x] CHANGELOG entry under `[Unreleased]` cites task 386 and says what to do with an old report

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

None.

### Low Risk Areas

1. **The new check fails old reports that skip Step 3**
   - Risk: a resumed run whose Step 3 finished before the upgrade reaches finalise with the line still present, and now always halts.
   - Probability: Low. Only a run that was in progress during the upgrade is exposed.
   - Impact: Low. The halt names the line to delete.
   - Mitigation: the message gives the line number, and the CHANGELOG names the case.
2. **An author's text is mistaken for filler**
   - Risk: a real note above the first iteration is flagged.
   - Probability: Low. Only a whole line in square brackets that starts with one of the two known phrases matches.
   - Impact: Low.
   - Mitigation: the "must leave alone" tests.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- Triggers: `bug-iterations` fails a report that holds no filler line.
- Steps: revert the merge commit, then run `npm run bundle`.
- Validation: `npm run bundle:check` and the `finalise-bug-iterations` tests pass.

### Partial Rollback (1-2 hours)

- When to use: only the detection misbehaves. Revert Phase 3 and keep Phases 1 and 2, which are safe alone and still remove the cause.

### Forward Fix (< 4 hours)

- When to use: a third spelling of the filler turns up. Add it to the pattern with a test.

### Rollback Triggers

- Critical: a complete report with no filler is graded FAIL.
- Non-critical: wording of the message.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-25
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.386.qa.1.bug-template-line-halts-finalise.md](./task.386.qa.1.bug-template-line-halts-finalise.md)
- **Gate File**: [task.386.gate.1.bug-template-line-halts-finalise.yml](./task.386.gate.1.bug-template-line-halts-finalise.yml)

### Test Coverage Summary
- **Tests Executed**: 15
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified. Two low-confidence cleanups are recorded as future recommendations.
## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.386.qa.1.bug-template-line-halts-finalise.md`
**Gate File**: `task.386.gate.1.bug-template-line-halts-finalise.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review**: `task.386.pr-review.1.bug-template-line-halts-finalise.md` — APPROVE

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 10/10 met (criterion #9 graded from CI)
✅ **Tests and PR:** PR #1099, 9 new tests in `shared/resources/tests/finalise-bug-iterations.test.mjs`, CI green on `2f253179dffd`
✅ **Documentation:** CHANGELOG entry, skill and reference docs, fix-evidence prompt
✅ **Security Review:** PASS — `bugIterations` recorded as an internal boundary with its reason
⚠️ **Compliance Review:** not applicable (pipeline tooling)

**Detailed Verification Log:** See `task.386.dod.1.bug-template-line-halts-finalise.md` for the full evidence.

**Task marked as ACCEPTED on:** 2026-12-25

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-25 | 1.0     | Initial draft — cut from the finalise halt on tinker-city's bug.196 | create-task |
| 2026-12-25 | 1.1     | Review passed (9/10) — integration test no longer depends on a tinker-city commit absent from this repo; qa-fix names both of its investigation sites; site search recorded | review-task |
| 2026-12-25 |         | Status → ready-for-development | review-task |
| 2026-12-25 |         | Implemented all three phases; fast gate 9995 pass / 0 fail; status → ready-for-review | develop |
| 2026-12-25 |         | QA gate PASS (100/100) — 0 findings, 2 advisory cleanups | qa-task |
| 2026-12-25 | 1.2 | DoD verified and accepted (PR #1099) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Stop writing the line
- [x] Template
- [x] `qa-story` inline copy

### Phase 2: Clear it from reports already filed
- [x] `develop-bug` Step 3
- [x] `qa-fix`

### Phase 3: One grader
- [x] Detection and message
- [x] Prompt wording
- [x] Tests, mutation proof, bundle, CHANGELOG

---

## References

- Source: tinker-city `docs/bugs/bug.196.random-spawn-on-player/bug.196.dod.1.random-spawn-on-player.md` (the halt) and `bug.196.dod.2.random-spawn-on-player.md` (the accepted re-run); tinker-city PR #1465, commit `7767eadd3` (the one-line deletion)
- [Task 361](../task.361.develop-bug-reenter-after-dod-gaps/task.361.develop-bug-reenter-after-dod-gaps.md), which added `bug-iterations`

## Implementation Summary

**Completed**: 2026-12-25

**Approach**: removed the filler at both writers; added the removal instruction at the three places that open a fix cycle; made `bugIterations` collect a known filler line above the first `### Iteration` (outside fences) and report it as `{iteration: null, missing: ["filler-line-removed"], leftoverLines: [N]}`; `render` prints `template filler left at line N — delete it`.

**Testing results**: `command node --test shared/resources/tests/finalise-bug-iterations.test.mjs` 15 pass (9 new). Three mutations each turned a test red and were reverted: delete the `leftover.push` (2 red), drop the fence guard (1 red), restore the filler to the template (1 red). Before/after on a bug.196-shaped report: old checker `ok` exit 0; new checker `missing` exit 1, line 5. Fast gate (`npm run test:remote`): 9995 pass, 0 fail, 3 skipped. `bundle:check` and `validate` on `qa-story` and `qa-fix` pass.

**Files**: modified `bug-report-template.md`, `qa-story/SKILL.md`, `develop-bug-step-3-investigate-fix.md`, `qa-fix/SKILL.md`, `finalise-preconditions.js`, `finalise-dod-fix-evidence-prompt.md`, `finalise-bug-iterations.test.mjs`, `CHANGELOG.md`; regenerated `skills/finalise/references/finalise-preconditions.js` and `finalise-dod-fix-evidence-prompt.md`.

**Deferred Work**: none. The criterion that both mutation runs are recorded in the QA report is held by the QA step.

## Notes

QA artefacts will land in this directory: `task.386.qa.{N}.*.md`, `task.386.gate.{N}.*.yml`, and any `task.386.bug.{N}.*.md`.
