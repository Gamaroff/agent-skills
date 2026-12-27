# Task Review Report: Task 374 - QA grades every criterion the way finalise does

**Reviewed:** 2026-12-26
**reviewed_blob:** 33eadfd311d319d719875425d2b93ccfec92ec5d
**Review Depth:** Standard
**Task Status:** Planned (at review start)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 important recommendations implemented — 2026-12-26

---

## Executive Summary

The task is well sourced and its core claims hold in the tree. Four gaps would have failed it later, and all four are now fixed in the task and plan documents. None of them was critical.

**Critical Issues:** 0 🚨
**Important Issues:** 4 ⚠️ (all fixed)
**Optional Improvements:** 3 💡

**User Clarifications:** 0 questions. Autonomous pipeline run (`/develop-next`).
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None asked. Step 8.5 was auto-answered "apply all critical + important fixes" and Step 9 "fixes complete".

---

## 1. Template Structure Compliance

**Status:** PASS

- All mandatory sections present. Frontmatter carries `type`, `description`, `tags`.
- Card preflight (`sync-jira-task.js --check-card`): exit 0, 3 card blocks resolve.
- `doc-links.js` on the task and the plan: exit 0 each.
- GitHub issue #1094 linked in frontmatter and body. Board priority `P2 Medium` matches.
- Sign-off: not enabled. Change Log present.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)

Pre-pass: Agent B `drift`, axes `source: architecture` (library; what this repo produces; SKILL.md authoring; file naming; status lifecycle; cross-skill resources; plan files; validation before commit; do not; API contract; security). Agent C `not-implemented`, no findings.

Verified by running or reading:

| Claim | Check | Result |
| --- | --- | --- |
| `yaml-subset.js` reads the planned `criteria_grades` shape, nested `members` and `[]` | ran `parseYamlSubset` | holds |
| 220 criteria in tasks 353 to 372, 60 matched by the draft set pattern | re-ran the measurement | holds (64 with continuation lines) |
| Preflight entries carry `index`, `location`, `locations`, `artifacts` | read `finalise-record-preflight.js` `classify` | holds |
| `npm run validate` exits 0 for qa-task, qa-story, finalise | ran | holds today |
| `qa-story` has no `record_criteria` | `grep -c` | 0, holds |

### Important (all fixed)

1. **A `PASS` gate could carry a `FAIL` grade.** The six planned checks never compared grades with the gate decision, so a gate `/finalise` would fail could still read clean. Fixed: check 7 (verdict agreement), a success criterion, and plan check 8.
2. **Three tests pin text the task moves, and the plan did not name them:** `finalise-dod-prompt-contract.test.mjs:762`, `qa-measured-figure-parity.test.mjs:172`, `record-criteria-dispatch.test.mjs:186`. The first two are under `evals/`, which `ci:fast` does not run. Fixed: § 7 items 17 to 19 and a Phase 4 step.
3. **The set flag read only a criterion's first line.** A quantifier on a continuation line was missed. Fixed: the flag reads the whole criterion.
4. **An unquoted `path#export` loses its export.** `parseYamlSubset` returns `skills/x/references/a.js` for `internal_reason: skills/x/references/a.js#fn — …`. A correct reason would be refused. Fixed: schemas show it quoted.

### Optional

- QA does not apply finalise's execution rule (the cited test must run per PR). Recorded under Out of Scope.
- `UNVERIFIED` is a QA-only status. Finalise returns `PASS`, `FAIL` or `DEFERRED-CI`. Check 7 treats it as `FAIL`.
- Five line anchors had drifted (`qa-task/SKILL.md`). Corrected.

## 3. Implementation Plan Completeness

**Status:** COMPLETE after fixes. Added: `locations` (not only `location`) decides the record check; literal pathspec in `resolve`; `generate-catalog`.

## 4. Consistency & Completeness

**Status:** CONSISTENT. Each success criterion names a test or a record location. Four phases, 16h.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. The main risk is stated: work in flight halts at its next QA cycle until the gate carries `criteria_grades`. This run's own QA cycle is one such case.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 9/10
- Consistency: 8/10
- Risk Management: 8/10

**Recommendation:** ✅ READY TO IMPLEMENT

---

## Review Metadata

- **Reviewer:** review-task (develop-task pipeline)
- **Task File:** `task.374.qa-grades-every-criterion-like-finalise.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/`
