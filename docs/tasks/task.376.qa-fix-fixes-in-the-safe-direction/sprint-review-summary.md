# Sprint Review Summary - qa-fix fixes in the safe direction

**Story/Task ID:** task.376
**Completed Date:** 2026-12-29
**Pull Request:** [#1106](https://github.com/Gamaroff/agent-skills/pull/1106)

---

## Summary

`qa-fix` now points a fix toward the safe side. Four earlier QA loops lost cycles because a fix corrected the direction its finding named and moved the rule the unsafe way.

---

## What Was Delivered

- A fix to a rule whose two errors cost differently now asserts that each previously restrictive input stays restrictive. The one exception is an input the finding shows was wrongly restricted.
- A new automatic recovery acting on shared state defaults to a HALT that prints both sides. The fix summary names a `Recovery arms:` block.
- History-following git lookups (`git log --follow`, rename and copy detection) are treated as identity rules in `qa-fix`, `qa-task` and `qa-story`.

---

## Technical Details

- **Files:** `skills/qa-fix/SKILL.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `shared/resources/code-review-prompt.md` and its bundled copies, three test files, `CHANGELOG.md`
- **Dependencies added:** none
- **Breaking changes:** none

---

## Testing & Quality Assurance

- **Tests:** 5 new tests in `tests/qa-fix-safe-direction.test.js`, each mutation-proven; `tests/identity-rule-probe.test.js` extended
- **QA:** 3 cycles, final gate PASS (100/100)
- **PR review:** APPROVE (the host requires no human review)
- **Security:** pass. **Compliance:** not applicable

---

## How to Verify

1. Read `skills/qa-fix/SKILL.md` Step 3 (shared-state HALT) and Step 3.5 (costly-side rule, identity probe).
2. Run `command node --test tests/qa-fix-safe-direction.test.js tests/identity-rule-probe.test.js`. All tests pass.

---

## Known Limitations & Future Work

- No test pins the tool names (`git log --follow`, rename or copy detection) in the `qa-fix` identity probe.
- The owed-blocks check before posting a fix summary does not list `Recovery arms:`.
- The control case found a recovery gap in task.375's wrapper (observation #278), not fixed here.

---

**Status:** ✅ **ACCEPTED**
