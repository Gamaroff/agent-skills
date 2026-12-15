# Sprint Review Summary - Close the low findings carried from task 370

**Story/Task ID:** task.371
**Completed Date:** 2026-12-15
**Completed By:** Lorien Gamaroff (develop-task pipeline)
**Pull Request:** [#1079](https://github.com/Gamaroff/agent-skills/pull/1079)

---

## Summary

A probe run record now stores an in-repo cases file as a repo-relative path even when the repository root is reached through a symlink. `probe-boundary-rule.md` §3.3 now says that a control's `executed` and `declined` counts are (case, shell) runs, not cases. Both were low findings carried over from task 370.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1. Under a symlinked root, an in-repo cases file is recorded relative for every mix of link and physical spellings.
- [x] #2. An in-repo symlink to a file outside the repository is recorded with an absolute path.
- [x] #3. The existing `casesSourceFor` test assertions pass unchanged.
- [x] #4. §3.3 says that `executed` and `declined` count (case, shell) runs. The rewording is owner-approved.
- [x] #5. Performance is not applicable: one `realpathSync` per path per run.
- [x] #6. The mutation proof is recorded in QA 1: putting the `resolve`-only comparison back turns the new test red.
- [x] #7. `npm run bundle:check` passes.
- [x] #8. The fast gate passes with `CI=true`; the PR's CI is green on `f9912040`.
- [x] #9. A CHANGELOG entry under `[Unreleased]` cites task 371.

### Key Features Implemented

- **Real-path containment**: `casesSourceFor` compares the real paths of the root and the file. A link that cannot be resolved (`realpathProvable` returns null) is recorded as an absolute path and is never treated as inside the repository.
- **§3.3 wording**: the rule's counts are now described in the unit the engine records them in.

---

## Technical Details

### Files Modified/Created

- `shared/resources/security-probe.mjs`: `realpathProvable` (new, not exported), and real-path containment in `casesSourceFor`.
- `shared/resources/tests/security-probe.test.mjs`: a new T370-CR-4 test; two stale comments reworded.
- `shared/resources/probe-boundary-rule.md`: §3.3 counts wording.
- `CHANGELOG.md`: the entry. Bundled `references/` copies refreshed.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None. Only one record shape changes: an in-repo symlink to an outside file is now recorded with an absolute path.

---

## Testing & Quality Assurance

- **Unit Tests:** the `cases source` tests in `shared/resources/tests/security-probe.test.mjs`. The re-run at head gives 3 passed, 0 failed.
- **Full suite:** PR CI is green at `f9912040` (6 checks).
- **QA:** 4 cycles, CONCERNS ×3 and then PASS (100). Cycle 3 halted for the owner's approval of the reworded criterion #4. The 5c PR review is CONCERNS: PC-2 was fixed and PC-1 is recorded.

---

## Security & Compliance

✅ Security: no secrets and no unsafe patterns. This is not a boundary (a recorded decision).
✅ Compliance: not applicable (internal tooling).

---

## Known Limitations & Future Work

- T371-QA-4 / T371-QA-5 (low): two line citations into `security-probe.mjs` in the task document have drifted (5198 should be 5229, and 3041 should be 3071).

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
