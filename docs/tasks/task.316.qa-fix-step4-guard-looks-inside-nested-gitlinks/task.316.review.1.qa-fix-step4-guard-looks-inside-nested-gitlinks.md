# Task Review Report: Task 316 - qa-fix Step 4 guard looks inside nested gitlinks

**Reviewed:** 2026-12-04
**reviewed_blob:** 2269c12445fa63aecceab062ea95127baa04440a
**Review Depth:** Standard (pipeline run, non-interactive)
**Task Status:** Planned (promoted to Ready for Development by this review)
**Overall Assessment:** GOOD

---

## Executive Summary

The task is well-specified. Its one factual claim was run, not read: in a scratch repository `git -C mid ls-files --others --exclude-standard` lists nothing, `git -C mid/inner ...` lists `untracked.txt`, and `git submodule foreach --recursive` fails with `No url found for submodule path 'mid' in .gitmodules`. Task 315, the stated dependency, is `accepted` and landed (`77b05d794`). One gap was found and fixed: the nested listing must be NUL-delimited too, or task 315's quoted-path defect recurs one level down.

**Critical Issues:** 0
**Important Issues:** 1
**Optional Improvements:** 2

**User Clarifications:** 0 questions asked (autonomous pipeline run)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None. The develop-task pipeline runs this review non-interactively; Step 8.5 auto-answered "Yes, apply all critical + important fixes" and Step 9 auto-answered "Yes, fixes complete".

---

## 1. Template Structure Compliance

**Status:** PASS

- All mandatory sections present; no placeholders; frontmatter carries `type: task` and `description`.
- Tracker card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve, no findings.
- Change Log present (4 columns); `doc-links.js` resolves 5 links in the task and 1 in the plan.
- No `sign-off` configuration; no tracker issue linked (the task carries no `github_issue` or `jira_key`), so no linkage check applied.

## 2. Technical Accuracy

**Status:** ACCURATE (one Important gap, fixed)
**Hallucinations Detected:** 0

Verified by running, not reading:

| Claim | Evidence |
| --- | --- |
| One level is judged | scratch repo run: `mid` others `[]`, `mid/inner` others `[untracked.txt]` |
| `foreach --recursive` does not reach an unregistered gitlink | `fatal: No url found for submodule path 'mid' in .gitmodules` |
| Task 315 landed | `git log -- skills/qa-fix/SKILL.md` → `77b05d794`; task.315 `status: accepted` |
| Tests reach the file | `tests/qa-fix-step4-guard.test.js` exists and is the only test pinning the block |

- **[Important, fixed] Nested listing not NUL-delimited.** Phase 2 recurses over `ls-files -s -z`, but no scenario or mutant held the quoted-path case at the nested level. Added: a nested-gitlink-at-quoted-path scenario (refused and admitted twin), a mutant reverting the nested listing to the newline form, and a success criterion. The plan now states the NUL read explicitly.
- **[Optional, fixed] Line anchors drifted after task 315.** `GLIST` (`:939`) no longer exists; the clauses are `GLBAD=$(` (`:944`), the top-level test (`:950`) and `GU=` (`:951`). Re-measured and noted as "find by `GLBAD=$(`".
- **[Optional, fixed] Cap boundary stated one-sided.** The plan said a chain deeper than the cap is refused. Now states depth 1 = outer gitlink, a clean chain of `GL_CAP` is admitted, `GL_CAP + 1` is refused, and the success criterion holds both sides.

Check 15 (removed-literal sweep): literals removed or rewritten are `if [ -n "$GU" ]; then echo 1; break; fi` and `if [ -z "$GP" ] || [ "$GT" != "$GP" ]; then echo 1; break; fi` (each pinned by one mutant `from` in `tests/qa-fix-step4-guard.test.js`, lines 920 and 927) and the NUL-read mutant's two-line `from`; the prose "each is looked into" is pinned by no test (`git grep 'looked into'` outside the skill: 0 hits). The plan already instructs updating these `from` strings in the same edit.

Check 25: no new member of an enumerated class (no new file, workflow or skill).

## 3. Implementation Plan Completeness

**Status:** COMPLETE. Phases have a purpose, risk level and concrete changes; the plan file gives the helper's shape, the positional-token constraint and the mutant revert rule.

## 4. Consistency & Completeness

**Status:** CONSISTENT. Success criteria name committed scenarios (behaviour criteria hold a planned test); the Performance criterion is an explicit not-applicable line; the final criteria are `ci:fast` and a CHANGELOG entry (a re-run and a documentation criterion). Scope is three small phases.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. One Medium risk (over-refusing a deep clean tree) with a mitigation held by the clean-nested admitted scenario; rollback is a revert.

---

## Summary of Recommendations

### Must Fix (Critical) - 0
### Should Fix (Important) - 1 (applied)
1. Hold the NUL-delimited read at the nested level with a quoted-path scenario, mutant and criterion.
### Consider (Optional) - 2 (applied)
1. Re-measured line anchors.
2. Cap boundary held on both sides.

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** Every factual claim reproduced, the dependency landed, and the one real gap was closed in the document before development.

---

## Review Metadata

- **Reviewer:** review-task (develop-task Step 2)
- **Review Date:** 2026-12-04
- **Pre-pass:** performed inline (no Explore subagents dispatched; independent pre-pass did not run)
- **Task File:** docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md
