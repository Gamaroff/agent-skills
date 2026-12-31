# Task Review Report: Task 355 - qa-fix Step 4 guard reports a failed NUL listing

**Reviewed:** 2026-12-07
**reviewed_blob:** cfac99044c6d3789299ac295eb9dee5a8a211b19
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 2 recommendations implemented — 2026-12-07

---

## Executive Summary

The task is tightly scoped, its defect is reproduced, and every line anchor it cites resolves. Two gaps were fixed in place: the plan did not list two existing mutants whose `from` text is the very line the fix rewrites, and it named the wrong refusal text for the new scenario.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (autonomous develop-task run; no ambiguity needed a human)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Run inside `develop-task` Step 2 (autonomous, invoked by `develop-next`). Output format "Comprehensive report", Step 8.5 "apply all critical + important fixes" and Step 9 "fixes complete" were auto-answered per the pipeline defaults. No finding required a choice between options.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections present; frontmatter carries `type: task`, `description`, `tags`.
- Card preflight (`sync-jira-task.js --check-card`): no problems, 3 card blocks resolve.
- Change Log present; currency restored by this review's rows.
- Tracker linkage: no `github_issue`. Not flagged as a fix in this run: the autonomous pipeline makes no remote changes the operator has not asked for; the task is standalone and tracked on the roadmap (T355).
- Sign-off: not enabled in `skills-config.yaml` — not checked.

---

## 2. Technical Accuracy

**Status:** ACCURATE (after fixes)
**Hallucinations Detected:** 0

- Line anchors verified with `grep -n`: `GL_CAP=8` at 930, `look_gitlinks` at 931, the proxy at 932, the parsed listing at 933, recursion at 943, outer call at 965, prose at 900. All resolve.
- `tests/qa-fix-step4-guard.test.js` is 1216 lines; `nested-gitlink-beyond-cap` at 769, the could-not-look mutant at 1058, `runDirect` at 442, `SHELLS` at 412. All resolve.
- `doc-links.js`: 1 relative link resolves.
- Check 18 (test reach): `tests/*.test.js` is in `test:suite`, so the file is reached.
- Check 4 platform (obs #279): CI's `test.yml` installs zsh, so the zsh arm runs per PR.

#### Important

- **Check 15 — removed literal still pinned by tests.** Two existing mutants, `the NUL-delimited gitlink read` and `the nested NUL-delimited read` (`tests/qa-fix-step4-guard.test.js` ~1074–1089, found by `git grep -n 'ls-files -s -z' -- tests/`), use line 933's pipe text as their `from`. Any mechanism that rewrites that line (candidate 1 replaces the pipe with a file read) leaves their `from` unmatched and fails them as "not found". **Fixed:** listed in Phase 2, the plan and the Files Summary.
- **Check 10 — outcome reachability of the refusal text.** Phase 2 said the scenario is "refused with the could-not-look message". `look_gitlinks` returns `1` into `GLBAD`, which adds the path to `BOUNDARY`, and the block prints the boundary refusal (`sit below a symlink or a nested repository`), not `git ls-files could not look`. **Fixed:** Phase 2 names the boundary refusal; the plan's regex already accepted both.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Three phases, each with files, changes and dependencies. Mechanism choice is deliberately deferred to a measured Phase 1, with the reproduction as the check it must flip.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Success criteria: behaviour criteria each name a planned scenario or mutant; the mutant criterion names its record location (the QA report). The performance criterion is an explicit "not applicable".
- Temp directory: the plan requires a `finally` for the shim directory (check 28).

#### Optional

- The mechanism candidates are unverified by design; Phase 1 measures them. Recorded, not a defect.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The change only widens what the guard refuses. Shell portability is the named medium risk, mitigated by measuring in both shells and running the scenario under both.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Recommendation:** ✅ READY TO IMPLEMENT

---

## Review Metadata

- **Reviewer:** review-task (Claude, develop-task Step 2)
- **Review Date:** 2026-12-07
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md
- **Pre-pass:** Agents B and C not dispatched — performed inline (independence loss recorded); scope is one helper in one file.
