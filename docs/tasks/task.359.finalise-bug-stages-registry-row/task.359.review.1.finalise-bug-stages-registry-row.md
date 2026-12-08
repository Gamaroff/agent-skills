# Task Review Report: Task 359 - finalise --bug stages the bug registry row

**Reviewed:** 2026-12-08
**reviewed_blob:** a8fbfb330d029ceda09824c575d0ae63effa7348
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 3 recommendations implemented — 2026-12-08

---

## Executive Summary

The task is small, well-grounded and its central claim holds: `registry-tick.js --bug-status --stage`
already does the work, and a scratch-repo check backs it. The review found one real gap the document
missed: 6a's commit-message suffixes know only the task registry, so a staged bug row would be
reported as 5c-carried content. It also replaced a caller-side `{DOC_KIND}` guard with an
unconditional call. Both are fixed in the task and plan.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 (develop-task pipeline run: autonomous defaults, no questions asked)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No questions were asked. This review ran as Step 2 of an autonomous `/develop-task --defaults` run
(dispatched by `/develop-next`). Every fix below follows from the code as read. None is a choice
between valid designs.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections are present, plus Progress Tracking and References. No placeholders.
- OKF frontmatter: `type: task`, `description`, `tags` present.
- Tracker: `github_issue: 1049`, issue OPEN; body link `[#1049]` matches.
- Card preflight (`sync-jira-task.js --check-card`): no problems; 3 card blocks resolve.
- `doc-links.js`: 2 relative links resolve.
- Change Log present (`change-log.enforcement` unset → advisory); rows 1.1 and the status row added
  by this review. Sign-off not configured, so not checked.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Pre-pass Agents B and C were not dispatched. The architecture and codebase checks ran inline in
this session, so there was no independent pre-pass. `PREPASS_B` / `PREPASS_C`: not run.

Verified:

- `skills/finalise/SKILL.md` Step 7.4 (lines 2066–2139) holds the task call and the bug-mode marker
  quoted in § 3. 6a (lines 2240–2375) holds `ADD_PATHS=("{document-path}" "$DOD_PATH")` for a bug
  and the "no-op because the tick answered `not-a-task`" note.
- `shared/resources/registry-tick.js` header documents `--bug-status` (task 219) and `--stage`
  (task 245), including `not-a-general-bug` and the `stageReason` values.
- `finalise-6a-registry-staging.test.mjs` has the `SHELLS` loop, `SELECTOR_REL`, `NEWEST_REL` and
  the 6a slice the plan reuses, and it removes every scratch repo in `finally` (check 28).

Invariant run (check 11), 2026-12-08:

```
registry-tick.js --bug-status --stage --file docs/tasks/task.359…/task.359….md --json
  → reason: not-a-general-bug, staged: false, stageReason: not-attempted
registry-tick.js --bug-status --stage --file docs/tasks/task.110…/task.110.bug.10.….md --json
  → reason: not-a-general-bug, staged: false, stageReason: not-attempted
git status --porcelain → no change to any registry
```

### Important

- **I-1 — 6a misreports the staged bug row as 5c-carried (check 10).** At `SKILL.md:2311` and `:2317`,
  `REG_SUFFIX` and `EXPECTED` name only `docs/tasks/task-registry.md`. With the new 7.4 call staging
  `docs/bugs/bug-registry.md`, that path is in the index but not in `EXPECTED`, so `CARRIED` holds it
  and the bug acceptance commit's subject gains `; 5c review carried`. The task said "6a is unchanged
  apart from its comments", which was wrong.
  **Fix applied:** § 3 Target Architecture, Scope, Phase 2, Success Criteria and Files Summary now
  change both lines. `EXPECTED` adds the bug registry, and `REG_SUFFIX` reads `; registry mirrored`.
  A Phase 1 assertion and a functional criterion pin the subject.
- **I-2 — the 7.4 call was gated by a caller-side `{DOC_KIND}` test.** The plan's
  `if [ "{DOC_KIND}" = "bug" ]` would skip the stage silently if the placeholder were left
  unsubstituted. It also breaks 7.4's own rule: "call it unconditionally … the guard belongs in the
  writer". The engine already answers `not-a-general-bug` for every non-general-bug document (run
  above).
  **Fix applied:** the call is unconditional in the task and the plan. A task-run control criterion
  was added.

### Removed-literal sweep (check 15)

| Literal removed or rewritten | Hits in tests |
| --- | --- |
| "The registry check is a no-op because the tick answered `not-a-task`" | 0 |
| "stages the DoD file and the bug report" (skip-table text) | 0 |
| "is written by develop-bug Part B3, not here" | 0 |
| `REG_SUFFIX` / `EXPECTED` lines (6a) | pinned by behaviour only: `acceptance-commit-carries-5c.test.mjs` (`; 5c review carried`), `finalise-post-merge-bug-route.test.mjs:168` (bug subject, nothing staged), `finalise-6a-registry-staging.test.mjs` (`; registry ticked`). All three keep their subjects under the fix, because none stages the bug registry. Listed in Files Summary 3a. |

`finalise-bug-mode.test.mjs` holds the skip table and its markers in both directions, and the verb
stays `run`.

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Three phases, each naming its files. The executed test comes first and is shown to fail on today's
tree. The plan names its slice marker and its fixture.

## 4. Consistency & Completeness

**Status:** CONSISTENT (after fixes)

- Control cases (obs #176) are present: a different shape (`in-progress` row), a correct instance
  (`already`), out of population (a task bug), and a mutation.
- **O-1 (Optional, fixed):** the Performance criteria stated no bound a test held. They now say
  "exactly one `--bug-status` invocation in Step 7.4", asserted by the executed test on the sliced
  block.
- Every criterion names its evidence: an executed test or the QA report (the mutation proof).

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Low risk: one engine call that already exists, and every outcome exits 0. The rollback is a
`git revert` plus a bundle.

---

## Summary of Recommendations

### Must Fix (Critical) — 0

### Should Fix (Important) — 2 (both applied)

1. Add `docs/bugs/bug-registry.md` to 6a's `EXPECTED` and give `REG_SUFFIX` a `; registry mirrored` arm (I-1).
2. Call `--bug-status --stage` unconditionally in 7.4 (I-2).

### Consider (Optional) — 1 (applied)

1. Hold the Performance criterion with an assertion on the sliced block (O-1).

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 7/10 (I-1 missed by the author; now fixed)
- Implementation Clarity: 9/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues. Both important issues are fixed in the document, and the
engine behaviour the task depends on was run, not inferred.

---

## Review Metadata

- **Reviewer:** review-task (develop-task Step 2, autonomous)
- **Review Date:** 2026-12-08
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.359.finalise-bug-stages-registry-row/task.359.finalise-bug-stages-registry-row.md
- **Architecture Docs Consulted:** none needed. The task changes skill prose and one test, and
  touches no runtime stack.
- **Review Duration:** (not measured)
