---
id: task.338
title: "red-first.js lists subtests declared after a runtime t.skip()"
type: task
description: "Keep every skipped or todo entry out of base subtraction, childless or not, so a subtest declared after a runtime t.skip() is listed and needs a proof."
tags: [qa-task, qa-story, red-first, qa-residual]
category: testing
status: accepted
priority: Medium
risk_level: low
created: 2026-11-29
updated: 2026-12-02
completed_date: 2026-12-02
estimated_effort_hours: 2
github_issue: 977
pr_number: 1003
---

# Technical Task: red-first.js lists subtests declared after a runtime t.skip()

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.338.review.1.red-first-runtime-skip-subtests.md` implemented 2026-12-02
**GitHub Issue**: [#977](https://github.com/Gamaroff/agent-skills/issues/977)

---

## 1. Overview

`red-first.js tap` lists the tests a branch adds. Since task 322, it never cancels a skipped or todo entry against the merge base when the entry reports no children. That rule misses one shape: a test that runs a subtest, then calls `t.skip()` and returns. Node reports that test as `# SKIP` *with* the subtest that ran, so the entry has a child, is cancelled against the base, and any subtest declared after the skip is never listed. `tap` exits 0.

**Scope**: one condition in `newTests`, one real-node test, one mutation, and the prose that states the rule.

**Key deliverables**:
- Every entry that carries a `# SKIP` or `# TODO` directive is kept from base subtraction.
- A real-node TAP test for the runtime `t.skip()`-then-return shape.

**Expected outcome**: the reproduction below lists `rs` (green, needing a proof) instead of nothing.

This is the QA residual T322-QA-22, accepted by the owner at task 322's gate 9 ([gate file](../task.322.review-evidence-is-complete-and-clean/task.322.gate.9.review-evidence-is-complete-and-clean.yml)).

## 2. Motivation

### Current Problems

- A subtest declared after a runtime `t.skip()` is missing from the new-test list, and `tap` exits 0. That is the silent under-list task 322 exists to prevent.
- The QA report's red-first table then has no row for the missing test, so `check` cannot ask for its proof.

### Benefits of keeping every skipped entry

- The skip-subtraction rule needs no child count. Any skipped or todo entry stands for a body that did not finish, so no run shows everything in it.
- It over-lists in the rare case where a skipped entry is unchanged since the base. That is the safe direction: an extra row needs a proof, and a missing row is invisible.

## 3. Technical Background

### Current Architecture

- `shared/resources/red-first.js:592` (`const unseen = l.directive && l.childless;`) in `newTests`: an entry skips base subtraction only when it carries a directive **and** has no child lines.
- `shared/resources/red-first.js:443` (`childless: i === 0 || out[i - 1].depth <= l.depth,`) in `parseTap`: an entry is childless when the line before it is not deeper. Node writes a line's children directly before it.
- `shared/resources/mutation-proving.md:575` (`subtests never ran, is listed even when the merge base has one of the same name,`): the procedure states the childless rule.
- The test that holds the current rule: `shared/resources/tests/red-first.test.mjs:709` (`real node TAP: a skipped describe is listed as one entry, …`).

**Reproduction** (node 26, measured on 2026-11-29 at task 322 gate 9):
- base `test("rs", async t => { await t.test("c", () => {}); })`
- head `test("rs", async t => { await t.test("c", () => {}); t.skip(); return; await t.test("c2", () => {}); })`
- the head's TAP: `    ok 1 - c` then `ok 1 - rs # SKIP`
- `red-first.js tap --file f.test.mjs --base-tap b.tap --head-tap h.tap --own-tap h.tap --out n.json` → rc 0, `0 new test(s)`, `n.json` holds `[]`. (`tap` refuses a call without `--out`, exit 2. Re-run on node v26.14.0 at review 1, 2026-12-02: `n.json` holds `[]`.)

### Target Architecture

- `newTests`: `const unseen = Boolean(l.directive);`. A skipped or todo entry is never subtracted, whether or not it has children.
- The `childless` field stays: `readTap` still uses it to decide which suite lines are entries (a skipped suite that reports no children).

### Important Clarifications

- A **passing** `# TODO` test that runs its subtests is also kept by this rule. It over-lists, and that is accepted: its row needs a proof like any skipped test.
- The children of a skipped entry are still subtracted as usual. Only the skipped entry itself is kept.

## 4. Scope

### In Scope

✅ The `unseen` condition in `newTests` (`shared/resources/red-first.js`)
✅ One real-node TAP test in `shared/resources/tests/red-first.test.mjs`
✅ The rule's prose in `shared/resources/mutation-proving.md`, the header doc in `red-first.js`, and `CHANGELOG.md`
✅ The bundled copies (`npm run bundle`)

### Out of Scope

❌ Any other TAP shape: QA finds those, and this task is limited to the accepted residual
❌ Changing which suite lines `readTap` treats as entries

## 5. Breaking Changes

None. `tap` may list one more entry for an unchanged skipped test, which asks for one more proof. No caller's interface changes.

## 6. Implementation Plan

> Detailed implementation guide: [task.338.plan.red-first-runtime-skip-subtests.md](task.338.plan.red-first-runtime-skip-subtests.md)

### Phase 1: The rule and its test

**Risk**: Low
**Files**: `shared/resources/red-first.js`, `shared/resources/tests/red-first.test.mjs`

- [x] Add a real-node TAP test for the reproduction. Confirm it is red first, against the current code.
- [x] Change `unseen` in `newTests` to `Boolean(l.directive)`, and update its comment.
- [x] Confirm the existing skipped-describe test still passes.

**Dependencies**: none.

### Phase 2: Prose, bundle and proof

**Risk**: Low
**Files**: `shared/resources/mutation-proving.md`, `CHANGELOG.md`, bundled `references/` copies

- [x] State the rule in the procedure and in `red-first.js`'s header doc: every skipped or todo entry is kept from base subtraction.
- [x] Add a CHANGELOG entry.
- [x] Run `npm run bundle`.
- [x] Mutation-prove the change: restore `l.directive && l.childless`, and confirm the new test turns red.

**Dependencies**: Phase 1.

## 7. Files Summary

### Files to Modify (Core Implementation)
1. ✅ `shared/resources/red-first.js`: the `unseen` condition and the header doc

### Files to Modify (Tests)
2. ✅ `shared/resources/tests/red-first.test.mjs`: the runtime `t.skip()` test

### Files to Modify (Dependencies)
None.

### Files to Modify (Documentation)
3. ✅ `shared/resources/mutation-proving.md`: the skip-subtraction rule
4. ✅ `CHANGELOG.md`
5. ✅ the bundled `skills/*/references/red-first.js` and `skills/*/references/mutation-proving.md` (generated by `npm run bundle`)

### Files to Delete
None.

## 8. Testing Strategy

### Unit Tests

- **Scope**: `red-first.js tap` over real node TAP.
- **Actions**: one test with the reproduction above (base `rs{c}`, head `rs{c, t.skip(), return, c2}`). It expects `rs` listed green.
- **Control**: the existing skipped-describe test, which must keep its current expectations.
- **Command**: `env -u NODE_TEST_CONTEXT "$(command -v node)" --test shared/resources/tests/red-first.test.mjs`

### Integration Tests

- The listing block's bash and zsh tests in `red-first.test.mjs` run unchanged.

### Contract Tests

None.

### Performance Tests

None. The change is one boolean.

### Consumer Tests

- `qa-task` and `qa-story` cite the procedure. `npm run bundle:check` confirms their copies match.

## 9. Success Criteria

### Functional
- [ ] The reproduction in § 3 lists `rs` with result `green`.
- [ ] A real-node TAP test in `shared/resources/tests/red-first.test.mjs` covers the runtime `t.skip()`-then-return shape, and was red before the change.
- [ ] Restoring `const unseen = l.directive && l.childless;` turns that test red (recorded in the QA report).

### Performance
- Not applicable — no performance criterion and no performance test: the change is one boolean condition in an existing loop.

### Code Quality
- [ ] `npm run test:remote` passes.
- [ ] `npm run bundle:check` passes.
- [ ] `prettier --check` passes on the changed files.

### Migration
- [ ] `mutation-proving.md` and `CHANGELOG.md` state the rule.

## 10. Risk Assessment

### High Risk Areas
None.

### Medium Risk Areas
None.

### Low Risk Areas

1. **Over-listing**
   - Risk: an unchanged skipped test is listed and asks for a proof.
   - Probability: Low (skipped tests are rare in a branch's changed files).
   - Impact: Low (one extra table row).
   - Mitigation: accepted by design; it is the safe direction.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)
- **Triggers**: the new rule makes `check` refuse a QA report that should pass.
- **Steps**: revert the commit, then `npm run bundle`.
- **Validation**: `red-first.test.mjs` passes.

### Forward Fix
- Preferred for any over-listing complaint, since over-listing is the intended trade.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-02
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.338.qa.1.red-first-runtime-skip-subtests.md](./task.338.qa.1.red-first-runtime-skip-subtests.md)
- **Gate File**: [task.338.gate.1.red-first-runtime-skip-subtests.yml](./task.338.gate.1.red-first-runtime-skip-subtests.yml)

### Test Coverage Summary
- **Tests Executed**: 33
- **Phases Verified**: 2/2
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified. The new test was red on the merge base and is the only test the mutation turns red. Two low diff-review findings about todo parents are advisory.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.338.qa.1.red-first-runtime-skip-subtests.md`
**Gate File**: `task.338.gate.1.red-first-runtime-skip-subtests.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 7/7 met (the reproduction lists `rs` green; real-node test red on the merge base; mutation recorded)
✅ **Tests:** 1 new real-node TAP test, runs per PR; CI green on `9e14afc6f945`
✅ **PR Review:** PR #1003 — `/review-pr` APPROVE, 0 findings (the repository requires no reviews)
✅ **Documentation:** `mutation-proving.md`, the `red-first.js` header doc and CHANGELOG state the rule
✅ **Security Review:** PASS — not a boundary; no secrets, unsafe patterns or dependency changes
✅ **Compliance Review:** not applicable (internal tooling)

**Task marked as ACCEPTED on:** 2026-12-02

**Detailed Verification Log:** See `task.338.dod.1.red-first-runtime-skip-subtests.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-29 | 1.0     | Initial draft — task 322 QA residual T322-QA-22 | create-task |
| 2026-11-29 |         | GitHub issue created (#977)                     | sync-github-task |
| 2026-12-02 | 1.1     | Review passed (9/10) — reproduction re-run and confirmed; added the missing `--out` to its command; Performance criterion rescoped to not applicable | review-task |
| 2026-12-02 |         | Status → ready-for-development                  | review-task |
| 2026-12-02 |         | Implemented — 4 source files (+ 8 bundled copies), 1 test; status → ready-for-review | develop |
| 2026-12-02 |         | QA gate PASS (100/100) — 0 findings in gate; 2 low advisory | qa-task |
| 2026-12-02 | 1.2 | DoD passed — accepted (PR #1003) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: the rule and its test
- [x] Phase 2: prose, bundle and proof

## References

- [Task 322 gate 9](../task.322.review-evidence-is-complete-and-clean/task.322.gate.9.review-evidence-is-complete-and-clean.yml): T322-QA-22, accepted as a residual
- `shared/resources/mutation-proving.md` § Red-first evidence for every new test

## Notes

- QA artifacts will land in this directory: `task.338.qa.{N}.*.md`, `task.338.gate.{N}.*.yml`, `task.338.bug.{N}.*.md`.
