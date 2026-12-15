# Task Review Report: Task 371 - Close the low findings carried from task 370

**Reviewed:** 2026-12-15
**reviewed_blob:** bdad22fd39d9750b846a55a8e2df256d386d67c2
**Review Depth:** Standard
**Task Status:** Planned (promoted to Ready for Development by this review)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 3 recommendations implemented — 2026-12-15

---

## Executive Summary

A small, well-scoped task. Every line anchor and claim it makes about the current code checks out. Running the plan's logic on a scratch symlink tree found two gaps: the planned test did not include the exact CR-4 reproduction, and the task claimed no shipped record changes when one shape (an in-repo symlink to an outside file) does. Both are fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (autonomous pipeline run; no ambiguity needed the author)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Invoked by `/develop-task` Step 2 inside a `/develop-next` run: output format, Step 8.5 and Step 9 were auto-answered (Comprehensive report; apply all critical + important fixes; fixes complete). No finding needed an author decision: both Important findings are measured facts, and the fix follows the document's own Target Architecture.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking, References and Notes present. No placeholders.
- OKF frontmatter: `type: task`, `description`, `tags` present.
- Tracker linkage: `github_issue: 1078`, body link matches.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve, no findings. "+N more" counts: Summary 3, Success Criteria 4, Breaking Changes 1.
- `doc-links.js`: 1 relative link, resolves.
- Sign-off: `sign-off.enabled` not set — not checked.

## 2. Technical Accuracy

**Status:** ACCURATE (after fixes)
**Hallucinations Detected:** 0

Anchors verified by reading the lines:

| Claim | Evidence |
| --- | --- |
| `casesSourceFor` at `security-probe.mjs:5116` | `grep -n 'export function casesSourceFor'` → 5116 |
| `realpathSync` imported at `:373`, `isWithin` at `:399` | `sed -n '373p;399p'` |
| real-path containment at `:2448` | `if (!isWithin(root, realpathSync(abs)))` |
| §3.3 sentence at `probe-boundary-rule.md:179` | line 179 reads "`executed` and `declined` say how many of them ran" |
| `probe-boundary-rule.md:357` "each (case, shell) run is one executed probe" | grep hit |
| stale comment at `security-probe.test.mjs:11242` | grep hit |

Pre-pass Agent B (architecture alignment): `aligned`; axes checked: What this repo produces, File naming, Cross-skill resources, Plan files, Registries, Validation before commit, Do not (`prepass-axes.js` source: `architecture`). Pre-pass Agent C (codebase scan): `not-implemented`, no findings.

**Check 11 (invariant run).** The plan's before and after containment logic was run on a scratch tree (`real/t/x.json`, `link -> real`, `outside/y.json`, `real/t/y.json -> outside/y.json`), importing `isWithin` from `qa-execute-snippets.mjs`:

| casesFile | repoRoot | before | after |
| --- | --- | --- | --- |
| link/t/x.json | link | `t/x.json` | `t/x.json` |
| link/t/x.json | real | absolute | `t/x.json` |
| real/t/x.json | link | absolute | `t/x.json` |
| real/t/y.json (→ outside) | real | `t/y.json` | absolute |
| repo/nope.json (non-existent) | repo | `nope.json` | `nope.json` |

#### Important

- **I-1: the planned test missed the CR-4 reproduction.** Plan step 2 tested `casesFile` under `link` with `repoRoot: link` (passes before the fix too) and under `link` with `repoRoot: real`. The reproduction the task cites is the file spelled physically with the root through the link (row 3). Fixed: the test now covers all three spellings, and the mutation proof says which calls go red.
- **I-2: "Breaking Changes: None … records written by the shipped call sites are unchanged" was false for one shape.** Row 4: an in-repo symlink to an outside file is recorded relative today and absolute after the change, even with a physical root. This is the intended change (Target Architecture, third bullet), but the document said nothing changes, and the Rollback trigger "any shipped call site records a different path" would have fired on it. Fixed: Technical Background and Breaking Changes state the shape and its measurement; the trigger is scoped to non-symlink files. No tracked cases file is a symlink (`git ls-files -s -- '*cases*.json' | grep -c '^120000'` → 0 of 704).

#### Optional

- **O-1: a second stale comment.** `security-probe.test.mjs:11256` "keep the path as given" describes the same pre-T370-CR-2 behaviour. Added to the cleanup list.

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Three phases, each with files, concrete changes and checkboxes. Code given before and after. Effort 2h; rubric agrees (Low risk, 3 phases, 3 files).

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Check 15 (removed literals): only test comments are reworded; no assertion pins them.
- Check 18 (runner reach): `shared/resources/tests/*.test.mjs` is in the `test:suite` globs; the new case goes in an existing file.
- Check 28 (temp dirs): the plan removes its temp tree in a `finally`.
- Check 22 (records): the mutation proof names the QA report as its location.
- Existing assertions: the non-existent-path rows keep their results (table row 5), so "pass unchanged" is reachable.
- Engine call sites of `casesSourceFor`: one, `security-probe.mjs:5952` (`grep -n 'casesSourceFor('`), passing `casesFile` after the file has been read, which supports the Risk section's "the file exists".

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Low risk, correctly rated. Rollback trigger now scoped (I-2).

---

## Summary of Recommendations

### Should Fix (Important) - 2 issues

1. Test every spelling mix, including the CR-4 reproduction — applied.
2. State the in-repo-symlink-to-outside record change; scope the rollback trigger — applied.

### Consider (Optional) - 1 item

1. Reword the second stale comment at `:11256` — applied.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 9/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT** — no Critical issues; both Important issues fixed in the document.

---

## Review Metadata

- **Reviewer:** Claude (review-task, develop-task Step 2)
- **Review Date:** 2026-12-15
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.371.task-370-probe-follow-ups/task.371.task-370-probe-follow-ups.md`
- **Architecture Docs Consulted:** via pre-pass Agent B (`docs/architecture/concepts/`)
