# Task Review Report: Task 386 - The bug template's own filler line stops halting finalise

**Reviewed:** 2026-12-25
**reviewed_blob:** 3fb47f0c86495e4c63e3857071334820dcb5303b
**Review Depth:** Standard
**Task Status:** planned (promoted to ready-for-development by this review)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 2 recommendations implemented — 2026-12-25

---

## Executive Summary

The task is accurate and well scoped. Every file, line anchor and count it cites was checked against the tree and held. Two Important gaps were fixed in place: an integration test that depended on a tinker-city commit this repository does not have, and a `qa-fix` instruction site the plan named only once of two.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions (pipeline run, autonomous)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

**Independence note:** the two pre-pass Explore agents were not dispatched; both passes were done in-line by the reviewer, so there was no independent read of the architecture or codebase axes.

---

## User Decisions & Clarifications

None asked. Run under `--defaults` from `/develop-next`; review-task Step 0, 8.5 and 9 auto-answered per the pipeline defaults (Comprehensive report; apply critical + important fixes; fixes complete).

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections present; frontmatter carries `type`, `description`, `tags`, `github_issue`.
- Card preflight: `3 card blocks resolve` (Summary, Success Criteria, Breaking Changes). Exit 0.
- Relative links: `ok doc-links: 2 relative link(s) ... resolve`.
- Change Log present with four columns. Sign-off not enabled.
- Optional: `estimated_effort_hours: 4` is plausible for 6 modified files and 3 phases.

---

## 2. Technical Accuracy

**Status:** ACCURATE. **Hallucinations Detected:** 0

Architecture axes (`prepass-axes.js`, source `architecture`): What this repo produces; SKILL.md authoring; File naming; Status lifecycle; Cross-skill resources; Platform branching; Plan files; Registries; Validation before commit; Do not. The task is aligned with each it touches (shared resources edited at source, bundle run, no hand edit of `references/`).

Verified, with the command:

| Claim | Check | Result |
| --- | --- | --- |
| Filler at `bug-report-template.md:80` | `grep -n 'This section will be filled'` | line 80 |
| `qa-story` variant at `SKILL.md:2911` | `grep -n 'Leave empty - Developer'` | line 2911 |
| 9 agent-skills reports hold the line | `git grep -l '^\[This section will be filled...\]$' -- docs \| wc -l` | 9 |
| Only these two files carry the filler literal outside `docs/` | `git grep -n -E '<both spellings>' -- skills shared tests evals` | template and `qa-story` only |
| `bugIterations` drops lines above the first iteration | read `finalise-preconditions.js` lines 355-420 | confirmed: lines are pushed only once `iters.length > 0` |
| `isTemplatePlaceholder` does not match the filler, and must not be reused | ran its patterns against the line | does not match; it flags `{…}` and `[Name]`, which an author may write above the first iteration |
| Planned `FIX_CYCLE_FILLER` regex matches both spellings and nothing else | `node -e` over 5 lines | true, true, false (`[Investigation notes, ...]`), false (author note), false (`[Will be completed when bug is closed]`) |
| `[Will be completed ...]` is a different stub | read Step 7 B1 | expected present at finalise |
| CHANGELOG has an `[Unreleased]` heading above the releases | `grep -n '^## \[' CHANGELOG.md` | line 5, first release at 428 |

Check 15 (removed-literal sweep): the removed literals are the two filler spellings. `git grep` over `tests`, `evals` and every `*.test.*` finds no test that pins either. `status-history-cli.test.mjs` reads the template as a fixture and does not assert the line. Check 25: no new member of an enumerated class. Check 26: no consumer-banned name in the prescribed literals (`tests/no-consumer-names.test.js` bans a different consumer's names; `tinker-city` is cited in `CHANGELOG.md` and `docs/`, both outside its scope). Check 18: the only test edited is an existing file the runner already reaches.

### Issues

#### Important

- **I-1. The integration test cannot run in this repository.**
  - **Location:** § 8 Testing Strategy, Integration Tests.
  - **Issue:** it names a copy of tinker-city's bug.196 report at commit `712e27b05`. `git cat-file -t 712e27b05` answers `fatal: Not a valid object name`, so the input is not obtainable here, and a test that cannot be run passes by not running.
  - **Fix applied:** the section now reproduces the bug.196 shape from the unit-test fixture (three complete iterations, filler above `### Iteration 1`) and records the before/after exit codes. The tinker-city commit stays as the source of the shape only.
- **I-2. The "two skills that fill the fix cycle" list carries no search, and `qa-fix` has two sites, not one.**
  - **Location:** § 6 Phase 2, and the plan's Phase 2.
  - **Issue:** `git grep -ln 'Developer Fix Cycle' -- skills shared` lists 13 files. Reading each, only `develop-bug` Step 3 and `qa-fix` open or continue a cycle. But `skills/qa-fix/SKILL.md` starts an investigation twice: the outline at line 1041 and the detailed "Updating Bug Reports" section at line 1565. The plan named one "Starting Investigation" section, so a developer would edit one and leave the other telling the agent to add notes without clearing the line.
  - **Fix applied:** Phase 2 and the plan name both `qa-fix` sites, and the task records the search beside the list.

#### Optional

- **O-1.** The Phase 2 criterion ("both say to delete a known filler line") is a documentation criterion. No test executes a prose instruction, so the guarantee that old reports get cleaned is the Phase 3 detector, not Phase 2. That is a sound design (the detector is the backstop) but the task could say so in one sentence. Left as is.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE. File changes are specific; the plan carries code for Phase 3 and the test cases (catch, leave alone, template check with a heading-found assertion).

## 4. Consistency & Completeness

**Status:** CONSISTENT. Success criteria map to phases; the mutation proof (remove the detection branch, restore the filler to the template) is named and its record location is the QA report. Phase 3 depends on Phases 1 and 2 shipping in the same PR and says so.

## 5. Risk & Rollback

**Status:** ADEQUATE. Risks are Low and rated honestly; the one verdict change (`ok` to `missing` for a leftover filler) is named under Breaking Changes with a migration path.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 2, both applied

1. Replace the tinker-city-commit integration input with an in-tree fixture (I-1).
2. Name both `qa-fix` sites and record the writers search (I-2).

### Consider (Optional) - 1

1. Say in one sentence that Phase 3's detector is the guarantee and Phase 2 the clean-up (O-1).

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 10/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** no Critical issues; both Important issues were fixed in the document during this review.

---

## Review Metadata

- **Reviewer:** review-task (develop-task pipeline, Step 2)
- **Review Date:** 2026-12-25
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.386.bug-template-line-halts-finalise/task.386.bug-template-line-halts-finalise.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md
