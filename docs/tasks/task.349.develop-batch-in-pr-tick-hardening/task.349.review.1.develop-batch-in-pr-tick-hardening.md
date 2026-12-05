# Task Review Report: Task 349 - develop-batch in-PR tick hardening

**Reviewed:** 2026-12-05
**reviewed_blob:** 7c58799ec6831ac361d7aec02c994fab278b05f1
**Review Depth:** Standard (pipeline mode: no interactive questions; output format auto-answered "Comprehensive report")
**Task Status:** planned
**Overall Assessment:** GOOD

---

## Executive Summary

The task's citations all resolve against the tree: five `--git-common-dir` hits (one exception, four deriving blocks), six per-item run-state writes, and no existing `length == 1` check. The three gaps are real and each has a named test and mutation. No critical findings.

**Critical Issues:** 0
**Important Issues:** 0
**Optional Improvements:** 2

**User Clarifications:** 0 (pipeline run; none needed — no ambiguity blocks implementation)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## 1. Template Structure Compliance

**Status:** PASS

- Frontmatter carries `type: task`, `description`, `tags`, `github_issue: 1006`.
- Tracker card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve (Summary, Success Criteria, Breaking Changes).
- `doc-links.js`: 1 relative link, resolves.

## 2. Technical Accuracy

**Status:** ACCURATE. Hallucinations: 0.

Verified by command on branch `feature/task.349.develop-batch-in-pr-tick-hardening` (base `60a3f12ae`; the task cites `69cbbaa0c`, and the line numbers still hold):

| Claim | Command | Result |
| --- | --- | --- |
| Five `--git-common-dir` hits; `:257` is the `info/exclude` write | `git grep -n -- '--git-common-dir' skills/develop-batch/SKILL.md` | `:257`, `:537`, `:583`, `:615`, `:843` — as stated |
| Six per-item writes | `git grep -n 'select(.id == \$id)\|ITEM_Q' skills/develop-batch/SKILL.md` | writes at `:209`, `:215`, `:667`, `:863`, `:873`, `:932`; reads at `:851`, `:860` — as stated |
| No existing id-uniqueness check | `git grep -n 'length == 1' skills/develop-batch/SKILL.md` | no output |
| CR-1 scan reads the fixed `blocks()` map, floor 4 | read `tick-in-pr-batch-blocks.test.mjs:366` | `Object.entries(blocks()).filter(...)`, `deriving.length >= 4`; `allBlocks()` at `:67` |

Check 10/11 (reachability, invariant): the jq behaviour is the task's own measured result; it is simple enough to re-run in Phase 3's tests.
Check 14 (call-site population): not applicable — no engine call-site enumeration.
Check 15 (removed literals): the plan changes the 0.1 selection filter and adds shell guards; it removes no literal. Developer should still run `git grep` for the old reconcile jq text across tests before editing.
Check 18 (test reach): the target test already exists and is reached by the runner (shipped with task 336).
Pre-pass subagents (architecture alignment, codebase scan) were not dispatched: the task is a docs-and-test change inside one skill file and one test, and every claim was checked directly. Independent review did not run.

## 3. Implementation Plan Completeness

**Status:** COMPLETE. Four phases, each with files, checkboxes and a mutation or test per fix.

## 4. Consistency & Completeness

**Status:** CONSISTENT.

## 5. Risk & Rollback

**Status:** ADEQUATE for a Low-risk change. Behaviour change: a run state with a duplicate or missing id now HALTs; documented under Breaking Changes.

---

## Summary of Recommendations

### Optional - 2 items

1. **Phase 3: pick one HALT wording and test it once.** The guard message `HALT: run state holds {n} entries for $ID — nothing written` should be asserted by the tests, so a reworded message does not pass vacuously.
2. **Phase 2: keep the `// "roadmap"` default under test.** The legacy case (no `source` field) is listed; make sure it is a behaviour test that runs the block, not a grep for the string.

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 10/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Recommendation:** ✅ READY TO IMPLEMENT — no critical or important findings; both optional items are test-quality notes for the developer.

## Review Metadata

- **Reviewer:** review-task (run inside develop-task Step 2)
- **Review Date:** 2026-12-05
- **Task File:** docs/tasks/task.349.develop-batch-in-pr-tick-hardening/task.349.develop-batch-in-pr-tick-hardening.md
- **Architecture Docs Consulted:** none (change is inside one skill file and its test)
