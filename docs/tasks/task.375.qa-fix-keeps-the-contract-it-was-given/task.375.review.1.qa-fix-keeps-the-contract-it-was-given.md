# Task Review Report: Task 375 - qa-fix keeps the contract it was given

**Reviewed:** 2026-12-27
**reviewed_blob:** 6e25140d868772dccacb081b540aced6c1324fb9
**Review Depth:** Standard
**Task Status:** Planned (before review)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All critical and important recommendations implemented — 2026-12-27

---

## Executive Summary

The task's claims about the code hold. One planned check would have passed a fix that deletes the whole criteria section. Several success criteria could not have been proven at acceptance. Both are corrected in the task and plan.

**Critical Issues:** 0 🚨
**Important Issues:** 5 ⚠️
**Optional Improvements:** 5 💡
**User Clarifications:** 0 (autonomous run)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## Findings

### Important

1. **Step 5a failed open (check 10).** `criteria-drift.js` answers `no-criteria` (exit 1) both for a document that never had a criteria section and for one whose section was removed or renamed. The plan's block passed every exit 1. Fixed: the block reads `HEAD` to tell them apart; a test case and a mutation row were added.
2. **Criteria 1–4 mixed two kinds.** Each joined a statement about the skill's text with a replay recorded in the QA report. `/finalise` grades these differently. Fixed: split into a documentation criterion and a record criterion each.
3. **Criteria with no evidence.** "No more fast-gate runs", "no network call" and "no consumer action" named no test and no bound. `npm run test:remote passes` is CI state. Fixed: rescoped to a named test, the PR's CI run, or the CHANGELOG entry.
4. **Empty-list reset not in the task's tests.** `git reset -q --` with an empty list resets the whole index (run in a scratch repository: a staged file was unstaged). The plan guards it; the task's test list and mutation table did not hold it. Fixed.

5. **Bundling covered qa-fix only.** Phase 3 edits the QA loop document, which is bundled into the develop skills, so `bundle:skill skills/qa-fix` would leave their copies stale and fail `bundle:check`. Fixed: `npm run bundle`. (Pre-pass Agent B.)

### Optional

1. Line numbers in the QA loop document drifted by about 19 since `7a6a97d2b` (`:966` is now `:985`, `:1887` is `:1906`). Noted in § Technical Background. The `skills/qa-fix/SKILL.md` anchors still resolve.
2. The wrapper used plain pathspecs. A file name holding a glob could match other paths. Added `--literal-pathspecs`.
3. `-- <gate command>` would run only the first part of a compound gate inside the wrapper. Changed to `-- bash -c "<gate>"`.
4. `qa-read-back.js` already stages QA's artifacts and does not reset them; the task did not name it. Added beside the second-mechanism check, and the Expected outcome now claims only what the wrapper does. (Pre-pass Agent C.)
5. ShellCheck and `format:check` were not in Phase 6. Added. (Pre-pass Agent B.)

Pre-pass: Agent B `drift`, axes checked from the architecture documents (What this repo produces; SKILL.md authoring; File naming; Status lifecycle; Cross-skill resources; Platform branching; Plan files; Registries; Validation before commit; Do not). Agent C `none` implemented.

---

## Technical Accuracy

Run in scratch repositories:

- `criteria-drift.js --doc … --base HEAD --json`: tick only → `clean`; same-line note → `reworded`; continuation-line note → `appended`; a bound changed inside a continuation line → `reworded`; unreadable base → exit 2; no section → exit 1. All exits 0 for `clean` and `drift`.
- The plan's wrapper script: untracked files listed during the run and `??` after it, including names with a space and brackets; command exit 3 passed through; a directory outside the repository → exit 2.

No existing `Step 2b` or `Step 5a` heading in qa-fix. All three new test files are reached by `test:suite` globs. `tests/qa-fix-structural-move.test.js` pins the Step 2.6 move rows; Phase 4 must keep them matching.

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Confidence:** High

---

## Review Metadata

- **Review Date:** 2026-12-27
- **Task File:** `docs/tasks/task.375.qa-fix-keeps-the-contract-it-was-given/task.375.qa-fix-keeps-the-contract-it-was-given.md`
