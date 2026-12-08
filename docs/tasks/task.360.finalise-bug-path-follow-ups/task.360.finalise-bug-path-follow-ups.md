---
id: task.360
title: "finalise bug-path follow-ups from task 359"
type: task
description: "Four follow-ups from task 359's QA gate 5: /finalise HALTs on a bug report run without --bug before writing anything, the 7.4 table stops calling the hint a warning and stops relaying the engine's fix-the-status advice, and both 7.4 registry calls refuse an unsubstituted {document-path} and route a non-zero exit."
tags: [finalise, bug-registry, follow-up]
category: refactoring
status: planned
priority: Medium
created: 2026-12-08
updated: 2026-12-08
assignee:
estimated_effort_hours: 4
github_issue: 1051
---

# Technical Task: finalise bug-path follow-ups from task 359

**Status:** Planned
**GitHub Issue**: [#1051](https://github.com/Gamaroff/agent-skills/issues/1051)

## 1. Overview

Task 359's last QA gate (`task.359.gate.5.finalise-bug-stages-registry-row.yml`,
`recommendations.future`) recorded four follow-ups on `/finalise`'s bug path. Two of them predate
task 359. This task closes all four in `skills/finalise/SKILL.md` and its tests.

**Key deliverables:**

1. `/finalise <bug-report>` without `--bug` HALTs in the Document-kind block, before any agent
   runs or anything is written, and names the `--bug` re-run. It no longer prints a hint and
   continues as a task.
2. The 7.4 `not-a-lifecycle-status` row describes what is still reachable (a bug-mode run on a bug
   whose status is outside the lifecycle). It no longer calls the hint a warning, and it says the
   engine's "Fix the file's status" advice is for the bug's status owner, not for `/finalise`.
3. Both 7.4 `registry-tick.js` calls refuse an unsubstituted `{document-path}`, and the step routes a
   non-zero exit or an empty payload.

**Expected outcome:** a bug report run without `--bug` stops at the first block with nothing
written, and every 7.4 call either reports a `reason` or HALTs.

## 2. Motivation

### Current Problems

- **A run that cannot finish writes `accepted` first (pre-existing).** The Document-kind block
  (`skills/finalise/SKILL.md:76`, `echo "hint: … is a bug report — run \`/finalise --bug …\` …;
  continuing in $DOC_KIND mode as invoked"`) lets a bug report run as a task. Step 7.2 then writes
  `status: accepted`, which is not a bug status, and 6a commits and pushes it. Only 7.7's 6b block
  (`skills/finalise/SKILL.md:2813`, `bug.[0-9]*|*.bug.[0-9]*) [ "$DOC_KIND" = "bug" ] || { echo
  "HALT: STEM ${STEM} is a bug prefix but DOC_KIND is ${DOC_KIND} …`) refuses, after the bad commit
  is already on the branch. Since that 7.7 guard landed (task 125), no bug report run without
  `--bug` can complete, so the hint-and-continue path only produces a bad commit.
- **The 7.4 row misdescribes the hint.** The `not-a-lifecycle-status` row says the task-mode path is
  "the unsupported path the Document-kind block warns about". The block prints a `hint:` line and
  continues. After item 1 the task-mode path no longer reaches 7.4 at all.
- **The engine's advice contradicts the table (pre-existing).** `registry-tick.js:832` ends its
  `not-a-lifecycle-status` message with "Fix the file's status". The 7.4 table says "never edit the
  status (finalise does not own a bug's status)". An agent reading the payload gets two instructions.
- **The 7.4 calls have no input guard.** Both `registry-tick.js` calls in 7.4
  (`skills/finalise/SKILL.md:2074-2075`, the task tick, and `:2146-2147`, the bug-registry stage)
  pass `--file "{document-path}"` with no unsubstituted-placeholder HALT. Every other Step 7 block
  carries one. Neither table has a row for a non-zero exit or an empty payload (task 359 cycle-2
  CR-4).

### Benefits

- A mistaken run stops before any DoD agent runs and before anything is committed.
- One instruction per outcome in 7.4. The table and the engine no longer disagree.
- 7.4 fails loudly on a bad call instead of logging a `reason` that was never printed.

## 3. Technical Background

### Current Architecture

- **Document-kind block** (`skills/finalise/SKILL.md`, § "Document kind — story, task, or bug"): it
  resolves `DOC_KIND` from `--bug` or the basename. A basename matching `(^|\.)bug\.[0-9]+\.`
  without the flag prints the hint (`:76`) and keeps `DOC_KIND=task` (or `story` for
  `story.….bug.N.…`). The prose under it says "`--bug` is opt-in, and the hint is all the path check
  does" (`:81`).
- **Test held decision:** `evals/shared/tests/finalise-bug-mode.test.mjs:348-392` runs the block in
  bash and zsh over a case table (`{ args: ["docs/bugs/bug.14.x/bug.14.name.md"], kind: "task",
  hint: true }`, `{ args: ["docs/x/story.7.4.bug.4.name.md"], kind: "story", hint: true }`). It
  asserts that every input resolves to a defined kind and that only a bug path without `--bug`
  hints. This task changes that decision, by the owner's choice (2026-12-08, recorded in the Change
  Log): the bug-path cases become HALT cases.
- **7.7 guard** (`skills/finalise/SKILL.md:2813`): it stays, as the backstop for a block run with a
  stale kind.
- **Engine message** (`shared/resources/registry-tick.js:832`): ``message: `bug ${bugId} reads
  \`${status || "(no status)"}\` — outside the bug lifecycle (…). Fix the file's status` ``. The
  other caller, develop-bug (`skills/develop-bug/SKILL.md:278`, "set the
  `docs/bugs/bug-registry.md` row to `closed` with the same `registry-tick.js --bug-status` call"),
  owns the bug's status, so the advice is right for that caller. No test asserts the message text
  (`git grep -n "Fix the file's status" -- '*.test.*'` returns nothing). **Decision:** the engine is
  not changed. The 7.4 table says the advice is addressed to the status owner.
- **Existing 7.4 tests** (`shared/resources/tests/finalise-6a-registry-staging.test.mjs`): the QA-5
  case at `:722-726` ("a general bug finalised without --bug (DOC_KIND=task, 7.2 accepted)") runs
  the 7.4 and 6a blocks on a task-mode bug. It asserts that the row action matches `/unstaged row/`
  and `/never edit the status/` and does not match `/re-run/`. After item 1 that path is unreachable
  through the documented flow, but the case still guards the 6a classification for a hand-run block,
  so it stays. Its row assertions must still hold against the rewritten row.

### Target Architecture

- The Document-kind block replaces the hint with
  `echo "HALT: $(basename "$DOC_FILE") is a bug report — re-run as /finalise --bug $DOC_FILE"; exit 1`
  for a bug basename without the flag. A story or task basename is unchanged, as is any `--bug` run.
- The `:81` prose says the path check refuses a bug report without `--bug`, and why: 7.2 would write
  a non-bug status that 7.7 then refuses.
- The 7.4 `not-a-lifecycle-status` row reads: the bug file's status is outside the bug lifecycle →
  the **unstaged row** case. Never edit the status. The engine's "Fix the file's status" is advice
  for the bug's status owner (develop-bug), not an action for `/finalise`.
- Both 7.4 calls bind `DOC_PATH="{document-path}"` first, then
  `case "$DOC_PATH" in *'{'*|'') echo "HALT: …"; exit 1 ;; esac`, the shape every other Step 7 block
  uses. Each table gains a row: a non-zero exit or a payload with no `reason` → HALT, showing the
  engine's stderr.

### Important Clarifications

- **The remedies came from a gate and are marked `remedy: unverified` (obs #86).** Item 1's "HALT it
  before 7.2" is narrowed here to the Document-kind block, by the owner's choice. Item 2's two
  options (change the engine or note the exception) are settled on the table note, for the reason
  above. Run the Phase 1 red tests before building on either.

## 4. Scope

### In Scope

✅ The Document-kind block, its `:81` prose, and the bug-mode table rows that describe the
hint-and-continue path
✅ The 7.4 `not-a-lifecycle-status` row
✅ The placeholder guard and the exit routing for both 7.4 calls
✅ `finalise-bug-mode.test.mjs` and `finalise-6a-registry-staging.test.mjs` cases, and the CHANGELOG
entry

### Out of Scope

❌ Changing `registry-tick.js` or its message: develop-bug relies on it
❌ Removing the 7.7 guard: it stays as the stale-kind backstop
❌ Other skills' handling of bug paths

## 5. Breaking Changes

**`/finalise <bug-report>` without `--bug` now HALTs.** Before, it printed a hint, ran the task DoD,
committed `status: accepted` and HALTed at 7.7. After, it HALTs at the first block with nothing
written. **Migration:** re-run with `--bug`, as the HALT says. develop-bug already passes `--bug`
(`skills/develop-bug/SKILL.md:274`), so no pipeline caller changes.

## 6. Implementation Plan

> Detailed implementation guide: [task.360.plan.finalise-bug-path-follow-ups.md](task.360.plan.finalise-bug-path-follow-ups.md)

### Phase 1: Red tests first (Risk: Low)

- [ ] `finalise-bug-mode.test.mjs`: turn the bug-path-without-flag cases into HALT cases (exit 1,
      `^HALT: .*--bug` on stdout, no `DOC_KIND` resolved). Keep the non-bug and `--bug` cases as they
      are. Run them: red.
- [ ] `finalise-6a-registry-staging.test.mjs`: add executed cases for each 7.4 call with an
      unsubstituted `{document-path}` (expect HALT, engine never run), and a row-text assertion that
      the not-a-lifecycle-status row does not say "warns" and names the status owner. Run them: red.

### Phase 2: The SKILL.md changes (Risk: Medium)

- [ ] Document-kind block: hint → HALT; rewrite the `:81` paragraph.
- [ ] 7.4: placeholder guard on both calls, plus the non-zero-exit / empty-payload row in each table.
- [ ] 7.4 `not-a-lifecycle-status` row rewritten. The QA-5 case's `/unstaged row/` and
      `/never edit the status/` assertions still hold.
- [ ] Sweep the other prose that describes hint-and-continue (the 6a `BUG_REG` comment, the
      bug-mode note, the Step 7 checklist) with `grep -n "hint\|without \`--bug\`\|task mode" skills/finalise/SKILL.md`.

### Phase 3: Bundle, mutation proofs, CHANGELOG (Risk: Low)

- [ ] `npm run bundle`; `npm run bundle:check` clean.
- [ ] Mutation-prove: restore the hint → the HALT cases go red; drop each placeholder guard → its
      case goes red.
- [ ] CHANGELOG `[Unreleased]` entry citing (task 360).

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/finalise/SKILL.md`: Document-kind block and prose, 7.4 blocks and tables, swept prose

### Files to Modify (Tests)

2. ✅ `evals/shared/tests/finalise-bug-mode.test.mjs`: bug-path cases become HALT cases
3. ✅ `shared/resources/tests/finalise-6a-registry-staging.test.mjs`: placeholder-guard cases and row text

### Files to Modify (Documentation)

4. ✅ `CHANGELOG.md`
5. ✅ `skills/*/references/` bundled copies, via `npm run bundle` only

### Read, not changed

- `shared/resources/registry-tick.js`, `skills/develop-bug/SKILL.md`

## 8. Testing Strategy

### Unit / executed tests

- The Document-kind block, run in bash and zsh, over the existing case table with the bug-path cases
  flipped to HALT. Control: a `--bug` bug path and a plain task path still resolve.
- Both 7.4 blocks sliced and run in a scratch repo with `{document-path}` left in place: exit 1 and
  a HALT line; the engine is never invoked. Control: the substituted block still answers `reason`.
- Temp directories are removed with `t.after` or the file's existing helper (`scripts/test-tmpdir.mjs`
  rejects new leaking prefixes).

### Regression

- The full `finalise-bug-mode.test.mjs` and `finalise-6a-registry-staging.test.mjs`, plus
  `npm run ci:fast` on the LAN server.

## 9. Success Criteria

### Functional

- [ ] `/finalise` on a bug report path without `--bug` exits 1 in the Document-kind block with a HALT
      naming `/finalise --bug <path>`, in bash and zsh (executed test).
- [ ] A `--bug` run and a story/task path resolve as before (executed test).
- [ ] Each 7.4 `registry-tick.js` call HALTs on an unsubstituted `{document-path}` without running the
      engine (executed test).
- [ ] Each 7.4 table routes a non-zero exit or a payload without `reason` to a HALT.

### Performance

- [ ] None: no runtime path changes.

### Code Quality

- [ ] `npm run bundle:check` clean. The mutation proofs are recorded in the QA report, each naming
      the test that went red.
- [ ] `npm run ci:fast` green.

### Migration

- [ ] CHANGELOG `[Unreleased]` cites (task 360).
- [ ] No prose in `skills/finalise/SKILL.md` still says the path check only hints, or that the
      Document-kind block "warns".

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **A caller relies on hint-and-continue.** Probability: low; develop-bug passes `--bug`. Impact:
   that caller HALTs. Mitigation: grep for `/finalise` invocations on bug paths in Phase 2. Rollback:
   revert the block change.
2. **A prose sweep misses a stale sentence.** Mitigation: the Migration criterion's grep, and the
   QA gate.

### Low Risk Areas

1. The QA-5 case's row assertions break when the row is rewritten. Mitigation: Phase 2 keeps both
   phrases.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers:** a pipeline HALTs at the Document-kind block on a run that passed `--bug`.
- **Steps:** revert the task's merge commit on `develop`, `npm run bundle`, push.
- **Validation:** `finalise-bug-mode.test.mjs` green at the reverted head.

### Partial Rollback

- Revert only the Document-kind change. The 7.4 guards and row text are independent.

### Forward Fix

- Wording issues in the swept prose are fixed forward.

## Change Log

<!-- change-log-start -->
| Date       | Version | Description | Author      |
| ---------- | ------- | ----------- | ----------- |
| 2026-12-08 | 1.0     | Initial draft. Carded from task 359 gate 5 `recommendations.future` (4 items). Owner chose the Document-kind block as the HALT site. | create-task |
<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1
- [ ] Phase 2
- [ ] Phase 3

## References

- `docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.gate.5.finalise-bug-stages-registry-row.yml` (`recommendations.future`)
- `docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.qa.5.finalise-bug-stages-registry-row.md`

## Notes

- QA artifacts will be co-located here: `task.360.qa.{N}.*.md`, `task.360.gate.{N}.*.yml`, and bug
  reports `task.360.bug.{N}.*.md`.
