# Sprint Review Summary - review-bug stale pre-pass diffs the files a bug names

**Story/Task ID:** task.372
**Completed Date:** 2026-12-15
**Completed By:** Lorien Gamaroff (develop-task pipeline)
**Pull Request:** [#1083](https://github.com/Gamaroff/agent-skills/pull/1083)

---

## Summary

When a bug report names files, `review-bug`'s already-fixed pre-pass now gets a deterministic first look. A new engine, `bug-moved-since.js`, lists the commits that changed those files since the bug was filed. Agent B reads those diffs before it falls back to reading the current code. Before this, an already-fixed bug could come back `reproduces: unknown` and pass as READY TO FIX (bug.28, observation #254).

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1. The engine answers `moved` with exactly the changing commit, `unmoved` for unrelated changes, and nothing from before the baseline.
- [x] #2. An uncommitted bug uses its `created` date from local midnight, and the output names the baseline source.
- [x] #3. Only exact tracked files count as named files (directories, globs and `.` never match; `file:N` counts).
- [x] #4. A shallow clone answers `shallow` with exit 1.
- [x] #5. `review-bug` Phase 1.5 runs the engine before the dispatch, and Agent B reads the listed diffs first.
- [x] #6. An engine failure leaves the pre-pass running as before (`{MOVED_SINCE}` = `unavailable: {reason}`).
- [x] #7. The Consumption rules are unchanged.
- [x] #8. Performance: not applicable.
- [x] #9. All three § 8 mutations turn a test red, recorded in QA 1 and QA 2.
- [x] #10. `bundle:check`, `validate` and `prettier --check` are clean.
- [x] #11. `CI=true npm run test:remote` is green on the LAN server: 9962 tests, 0 failed.
- [x] #12. The CHANGELOG `[Unreleased]` entries cite task 372.
- [x] #13. No consumer action is needed.

### Key Features Implemented

- **`bug-moved-since.js`**: takes the bug's add commit as the baseline (falling back to the `created` date for an uncommitted bug) and lists the commits in `<baseline>..<head>` that touched the named files. A rename is followed only while the bug keeps its own id. Every git call uses an argv array with literal pathspecs.
- **review-bug Phase 1.5 wiring**: Agent B receives `{MOVED_SINCE}` and reads `git show <sha> -- <file>` for each listed commit before the static trace.

---

## Technical Details

### Files Modified/Created

- `shared/resources/bug-moved-since.js` (new) and `shared/resources/tests/bug-moved-since.test.mjs` (new).
- `skills/review-bug/SKILL.md` Phase 1.5; `skills/review-bug/references/review-bug-prepass-prompts.md` (Agent B, Variables).
- `skills/review-bug/tests/review-bug.test.js`; bundled copies under `skills/review-bug/references/`.
- `CHANGELOG.md`: two `(task 372)` entries.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

- **Unit Tests:** `shared/resources/tests/bug-moved-since.test.mjs` and `skills/review-bug/tests/review-bug.test.js`, both in the per-PR `npm test` lane.
- **Full suite:** LAN `CI=true npm run test:remote` reported 9962 tests, 0 failed. PR CI is green at `220c94469` (6 checks).
- **QA:** 3 cycles: PASS with 3 LOW findings, CONCERNS (80) with 2 MEDIUM findings, then PASS (100). The 5c PR review returned APPROVE with 0 findings.

---

## Security & Compliance

✅ Security: a boundary. The `--head` ref guard was probed with 27 cases: 0 reproduced, 0 escaped. No secrets and no shell.
✅ Compliance: not applicable (internal tooling).

---

## Known Limitations & Future Work

- The named-file filter is covered by unit tests but not probed. No probe form reaches it without a committed `--fixture-setup` script.
- The § 8 mutation proofs were last recorded at `ed7341109`. Cycle 2 did not touch the mutated sites.

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
