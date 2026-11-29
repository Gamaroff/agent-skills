# Task Review Report: Task 323 - The QA loop's globs have a command, and a skill load leaves a record

**Reviewed:** 2026-11-29
**reviewed_blob:** ce9af07e92e2dcb4846e1eb1d0301272de07019c
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 5 important recommendations implemented — 2026-11-29

---

## Executive Summary

The task is well grounded: every file, function and line anchor it names was found at the cited place,
and its new test file is reached by the test runner. The review found no critical issue. It found five
important ones, all about where an edit lands or what the design claims, and all were fixed in the
document.

**Critical Issues:** 0 🚨
**Important Issues:** 5 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous pipeline run: `/develop-task --defaults`, invoked by `/develop-next`)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No questions were asked. The review ran inside the develop-task pipeline (Step 2), where Step 0's output
format ("Comprehensive report"), Step 8.5 ("apply all critical + important fixes") and Step 9 ("fixes
complete") are auto-answered. Every finding below had one fix that the code settles, so none needed an
owner's decision.

**Pre-pass**: Agents B and C were **not dispatched**; both passes were performed inline by the
reviewing agent. The architecture and codebase reads are therefore not independent of the main review.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking and References are present. No placeholders.
- OKF frontmatter: `type: task`, `description` and `tags` present.
- Tracker: `github_issue: 943`, body link `[#943](…/issues/943)` matches.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve. Summary `+4 more`, Success
  Criteria `+6 more`, Breaking Changes `+2 more` (information, not defects).
- Relative links (`doc-links.js`): 4 of 4 resolve.
- Change Log: present; currency was fine at `planned`. Review row and status row added.
- Sign-off: not enabled — not checked.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (no hallucinations)

Verified at `9a359900b`:

- `develop-pipeline-step-5-6-qa-loop.md:758`, `:769`, `:1102`, `:1116` hold the table rows and the two
  parses the task describes (`JSON.parse` that throws; `catch { … = []; }`).
- `advance-pipeline-lock.sh`: `clear_pause` (`:608`, writes `jq 'del(.paused)'`), `restore_lock`
  (`:473`), the finalise hold (`:807-825`, the four arms the plan names, the last being "does not read
  ACCEPTED").
- PreCompact hook writes `paused: {at, step, reason}` with `date -u +"%Y-%m-%dT%H:%M:%SZ"` (whole seconds),
  so the plan's string comparison of `at` values is sound.
- `skill-resolution.js` `NAME_PATTERN` is `^[A-Za-z0-9][A-Za-z0-9._-]*$`: it refuses `__proto__` and
  admits `constructor`, as the plan says.
- `set-waiting-on.sh:97` carries the `bundle-dependency` comment the plan copies.
- `b2561e9ef` is the commit that removed the `PostToolUse:Skill` hook; the note is at
  `develop-pipeline-hooks.md:34`.
- `skill-resolution.js` and `advance-pipeline-lock.sh` are both bundled into `develop-task`,
  `develop-story` and `develop-bug`, so the sibling call has its target in every shipped copy that runs `check`.
- Test reach (check 18): `package.json` `test:suite` globs `shared/resources/tests/*.test.mjs` and
  `evals/shared/tests/*.test.mjs`, and runs `advance-pipeline-lock.test.sh` by name.

### Important

- **I1 — The wiring test runs the first bash block, not the second** (check 10/15). The plan said "put
  the binding in its own fenced block above, and let the wiring test run the second block as it does
  now". `qa-narrowing-offer-wiring.test.mjs` `bashBlock()` is `text.match(/```bash\n([\s\S]*?)\n```/)`
  over the section under `#### Narrowing-residue offer`: the **first** block. A binding block added
  inside that section would be the block the test runs, and the cases would no longer reach
  `classifyNarrowingResidue`. **Fixed**: Phase 1 and the plan now say to make the extractor select the
  block that calls `classifyNarrowingResidue`.
- **I2 — develop-bug's Step 7 checklist is not in `SKILL.md`.** It is
  `skills/develop-bug/references/develop-bug-step-7-close-bug.md:127`, authored in the skill (no
  `shared/resources/` source), first item "`/finalise --bug` invoked — DoD satisfied". **Fixed** in
  Phase 3, Scope and Files Summary.
- **I5 — `develop-pipeline-pause.md` was edited by the plan but listed nowhere.** The plan's Phase 2 says
  to update "the lock's field table in `develop-pipeline-pause.md`"; the task's Phase 2 files and Files
  Summary omitted it. **Fixed**.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE after fixes

### Optional

- **O1 — Step 8's checklist has no `- [ ]` items.** `## Step 8 Completion Checklist` is a paragraph and a
  numbered bash block. **Fixed** in the plan: the new item is one line between the paragraph and the block.
- **O2 — Anchor `develop-pipeline-step-7-finalise.md:551`** points at the checklist heading; its first
  item is at `:555`. The claim is true; left as is.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND → fixed

- **I4 — Tests that enumerate what the task adds were not named** (check 25). Read and named in the
  Testing Strategy: `tests/unbound-default-reads.test.js`, `tests/fenced-bash-optional-file-globs.test.js`
  (both read the fenced bash of the step documents) and `tests/shared-script-literals.test.js` (fails on a
  `shared/resources/<script>` literal in shared prose, so the new reader is cited by bare filename).
- Success criteria: each behaviour criterion names a test; the mutation criterion names its record (the QA
  report). Performance is stated not applicable. No criterion needs a post-merge event.
- Removed literals (check 15): "`/finalise` skill was invoked (not inlined with `Write`)" —
  `git grep -n 'not inlined' -- '*.test.*' 'evals/**' 'tests/**'` → 0 hits;
  "`/finalise --bug` invoked — DoD satisfied" → 0 test hits. `step-8-completion-checklist.test.mjs`
  slices Step 8 by `## Invoke /commit-changes` → `## Step 8 Completion Checklist` and by the checklist
  heading; the new item goes after the heading and outside the bash block, which keeps both slices.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE after one disclosure

- **I3 — Compaction detection depends on the PreCompact hook.** The task's "It works in any agent. No
  hook is added." is true of the record, but a compaction makes a record invalid only through the
  hook's `paused` mark. Without the hooks installed, a compaction leaves the record valid, which is the
  obs #179 case. **Fixed**: "What it proves, and what it does not" states it, and the plan has
  `skill-resolution.md` § "The record" say so.
- Lock-write race and false `not-recorded` are rated and mitigated; rollback is a revert and a bundle.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 5 issues (all applied)

1. I1 — extractor selects the `classifyNarrowingResidue` block.
2. I2 — `develop-bug-step-7-close-bug.md:127`, not `SKILL.md`.
3. I3 — state the hook dependency of compaction detection.
4. I4 — name the enumerating tests.
5. I5 — list `develop-pipeline-pause.md`.

### Consider (Optional) - 2 items

1. O1 — placement of Step 8's item (applied in the plan).
2. O2 — Step 7 anchor `:551` is the heading (not changed).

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

**Justification:** No critical issue; the five important ones were wrong targets or missing disclosures,
each fixed in the document with the code as evidence.

---

## Review Metadata

- **Reviewer:** review-task (Claude, autonomous pipeline)
- **Review Date:** 2026-11-29
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.323.pipeline-inputs-and-loads-have-a-check/task.323.pipeline-inputs-and-loads-have-a-check.md
- **Architecture Docs Consulted:** none read in full (inline pre-pass; the task touches pipeline scripts and step documents only)
