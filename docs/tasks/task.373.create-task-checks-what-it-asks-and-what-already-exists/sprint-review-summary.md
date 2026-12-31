# Sprint Review Summary - create-task checks what it asks and what already exists

**Story/Task ID:** task.373
**Completed Date:** 2026-12-26
**Completed By:** develop-task pipeline
**Pull Request:** [#1100](https://github.com/Gamaroff/agent-skills/pull/1100)

---

## Summary

`create-task` gained six authoring checks it lacked, so a new task is less likely to repeat existing work or carry a wrong estimate.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A split observation run seeds each task with its own entries only
- [x] The integration effort signal ignores the template's own text
- [x] A search lists open tasks that may already cover the goal
- [x] The effort and tracker answers are recorded before the registry row
- [x] A third prose copy of a procedure is a Critical item; a static guard must state its threat
- [x] `qa-task` records a concealment finding against an honest-mistakes guard as a limit

### Key Features Implemented

- **`planSeedRuns` / `findOverlappingTasks`**: two tested functions in `skills/create-task/scripts/lib.js`
- **Amend route**: an existing task can be amended instead of duplicated

---

## Technical Details

### Files Modified/Created

- `skills/create-task/SKILL.md`, `skills/create-task/scripts/lib.js`
- `skills/qa-task/SKILL.md`, `skills/create-story/SKILL.md`
- `shared/resources/effort-estimation-rubric.md` and its four bundled copies
- Tests: `from-observation`, `seed-step-block`, `overlapping-tasks`, `effort-rubric-template-signal`
- `CHANGELOG.md`

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none

---

## Testing & Quality Assurance

- Full suite: 10013 tests, 10010 pass, 0 fail, 3 skipped
- QA: 4 cycles, final gate PASS 100/100
- Security probe: 52 cases, 0 failures

---

## Known Limitations and Future Work

- The same checks are not yet in `review-task`, `create-story` or `create-epic` (observation #259)
- One low advisory: section seeding for an amended task (§ 1.1 step 3)
- `docs/reference/commands.md:43` wording about parked entries after an amend
