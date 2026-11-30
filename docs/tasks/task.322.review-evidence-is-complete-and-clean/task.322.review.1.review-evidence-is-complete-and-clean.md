# Task Review Report: Task 322 - QA lists every new test, and reviewers end only their own processes

**Reviewed:** 2026-11-28
**reviewed_blob:** 5872ca01af1771ef42d090bb19bd68bac06d8f72
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 recommendations implemented — 2026-11-28

---

## Executive Summary

A small, well-scoped task: a pure checker, one procedure cited by two skills, and one sentence in two
prompts. Every file path and named symbol was verified against the tree. Two gaps would have cost a QA
cycle (an unnamed set of scan tests, and an unbounded guard claim); both are fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous pipeline run — `/develop-next` → `/develop-task --defaults`)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No question points were raised: every finding had a fix the document's own scope settles. Run inside
the develop-task pipeline, Step 2; Step 8.5 and Step 9 auto-answered per the pipeline defaults.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Progress Tracking and References present. `type: task`, `description`,
  `tags` present (OKF).
- Change Log present and current for `planned`.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve; omissions announced with
  `+N more` (Summary 4, Success Criteria 5, Breaking Changes 1) — information, not a defect.
- Sign-off: not enabled — not checked.
- Tracker: `github_issue: 942`, issue OPEN, body link `[#942](…/issues/942)` matches.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (minor)
**Hallucinations Detected:** 0

Verified:
- `grep -l 'If you EXECUTE anything' shared/resources/*prompt*.md` → exactly `code-review-prompt.md`
  (line 103) and `qa-docs-only-review-prompt.md` (line 66).
- `skills/qa-task/SKILL.md:943` and `skills/qa-story/SKILL.md:498` carry `mutation-proven: …` — anchors resolve.
- `develop-pipeline-step-5-6-qa-loop.md:323` passes `record_criteria=` — resolves.
- `mutation-proving.md` has `## Recording it` (line 552); the outcome token `covered` is in its table.
- `finalise-record-preflight.js` exists (the CLI shape to copy).
- `ls skills/*/references/mutation-proving.md` → 6 skills (develop, double-check, finalise, qa-story,
  qa-task, review-security) — matches § 7 item 10.
- `shared/resources/tests/*.test.mjs` and `tests/*.test.js` are in `npm run test:suite` — both new
  tests are reached by the runner (check 18).
- CI's `test.yml` installs zsh, so the bash + zsh block test runs per PR (check 4, platform).
- Doc links: 4 in the task, 1 in the plan, all resolve.
- Pre-pass agents B and C were **not dispatched**: the passes were done inline, so this review is not
  independent of the orchestrator.

#### Important
- **I1 — New fenced block joins scan-test populations (check 25).** The procedure adds a fenced `bash`
  block to `shared/resources/mutation-proving.md`, which is bundled into six skills. Tests that scan
  fenced shell across `shared/resources/` (`tests/fence-balance.test.js`,
  `tests/unbound-default-reads.test.js`, `tests/fenced-bash-optional-file-globs.test.js`,
  `shared/resources/tests/payload-heredoc-ratchet.test.mjs`) were not named. **Fixed**: Phase 2 now
  names them with the search that found them.

#### Optional
- **O1 — Drifted anchor.** `qa-docs-only-review-prompt.md:65` → the phrase is on line 66. **Fixed.**
- **O2 — Stale plan step.** The plan said to add a `makeFenceTracker` export if task 320 had not
  landed; it is already exported from `criteria-section.js`. **Fixed** in the plan.

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Four phases, each with files, changes, dependencies and risk. The plan file gives the row form, the
TAP parse, load-failure detection, and the mutations to run.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (one)

- Success criteria classify cleanly: behaviour criteria name the CLI tests; the red-first criterion
  names its record location (the QA report); `test:remote`, `bundle:check` and `validate` are re-run
  criteria; the CHANGELOG criterion is documentation.
- Control case present (§ 8: a branch unrelated to task 319's files).

#### Important
- **I2 — Lexical guard's claim is unbounded (check 13).** The process-rule test keys on the phrase
  `If you EXECUTE anything`, which only the two prompts carry (no shared key — good), but a prompt that
  grants execution in other words would pass unseen. **Fixed**: Phase 3 now states the claim as a
  bounded set and requires the known unseen shape to be named in the test's header.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Risks (runtime cost, red for the wrong reason, renamed tests) each carry a mitigation; rollback is
`git revert` + bundle, with Phase 3 separable.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 2
1. Name the fenced-shell scan tests in Phase 2 — applied.
2. State the population test's claim as a bounded set — applied.

### Consider (Optional) - 2
1. Fix the `:65` anchor — applied.
2. Drop the conditional export step — applied.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; both important gaps were document fixes, now applied.

---

## Review Metadata

- **Reviewer:** Claude (review-task, inside develop-task Step 2)
- **Review Date:** 2026-11-28
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.322.review-evidence-is-complete-and-clean/task.322.review-evidence-is-complete-and-clean.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md, source-tree.md (always-load set)
