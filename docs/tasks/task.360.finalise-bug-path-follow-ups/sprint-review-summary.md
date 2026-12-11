# Sprint Review Summary - finalise bug-path follow-ups from task 359

**Story/Task ID:** task.360
**Completed Date:** 2026-12-10
**Pull Request:** [#1060](https://github.com/Gamaroff/agent-skills/pull/1060)
**Issue:** [#1051](https://github.com/Gamaroff/agent-skills/issues/1051)

---

## Summary

Running `/finalise` on a bug report without `--bug` now stops at the first block and names the right command. Before, it printed a hint and carried on as a task run, which for a story or task bug could commit a wrong `accepted` status. Both registry calls in Step 7.4 now also stop on a bad path or a failed engine run.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A bug report path without `--bug` exits 1 with a HALT naming `/finalise --bug <path>`, in bash and zsh
- [x] A `--bug` run and a story or task path resolve as before
- [x] Each Step 7.4 registry call HALTs on an unsubstituted path, before the engine runs
- [x] Each Step 7.4 block HALTs when the engine exits non-zero, and its table says so
- [x] No runtime path changes
- [x] The bundle check is clean and the mutation proofs are recorded
- [x] `ci:fast` is green
- [x] The CHANGELOG cites the task, and a test keeps the old hint-and-continue wording out

---

## Technical Details

### Files Modified/Created

- `skills/finalise/SKILL.md`: the Document-kind block, the Step 7.4 blocks and tables, and the prose around them
- `skills/develop-bug/references/develop-bug-step-7-close-bug.md`: one sentence on the run without `--bug`
- `evals/shared/tests/finalise-bug-mode.test.mjs`: HALT cases and the stale-prose scan
- `shared/resources/tests/finalise-6a-registry-staging.test.mjs`: placeholder and engine-failure cases
- `CHANGELOG.md`: `[Unreleased]` entry (task 360)

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** `/finalise <bug-report>` without `--bug` now HALTs. Re-run it with `--bug`. No pipeline caller changes, because `/develop-bug` already passes the flag.

---

## Testing & Quality Assurance

- **Tests:** 15 new cases and 3 rewritten; 156 pass in the two changed files
- **Mutation proofs:** 7, recorded in QA report 1
- **Security probe:** 24 cases executed, 0 reproduced
- **QA Gate:** PASS 100/100 after 3 cycles
- **PR review:** APPROVE
- **CI:** SUCCESS on 6 checks, after one re-run of a test outside this change

## Demo Notes

1. Run `/finalise docs/bugs/bug.N.name/bug.N.name.md` without `--bug`.
2. It stops at once, names `/finalise --bug <path>`, and writes nothing.

## Known Limitations and Future Work

- T360-QA-6 (low): the HALT text, one paragraph and the CHANGELOG say a run without `--bug` "can never finish". That is too strong when the run uses the parent's id.
- The Step 7.3 `status-history.js` block reads a variable it does not set. This predates the task.
- `scripts/remote-test/lockctl.sh` is not atomic with the `mkdir` on CI's Ubuntu 26.04 image. This predates the task and caused the CI re-run.

---

**Status:** ✅ **ACCEPTED**
