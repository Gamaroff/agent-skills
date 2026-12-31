# Task Review Report: Task 351 - Close four /finalise gaps found running it in a large consumer monorepo

**Reviewed:** 2026-12-07
**reviewed_blob:** d88261ff12910356f403688f879add0911a89d00
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 9 recommendations implemented — 2026-12-07

---

## Executive Summary

Phases 1, 2 and 2b shipped through their own PRs (#1013, #1015, #1020); phases 3 and 4 are open. The
review found no hallucination, but four success criteria could not pass `/finalise` as written, Phase 4's
evidence paragraph asked for more than its checklist, one Phase 4 bullet is a no-op, and phases 1 and 2
never reached the CHANGELOG. All are fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 7 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 asked — autonomous run (develop-next); 3 decisions taken on the plan's recommended options, recorded as assumptions below
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No user was present (develop-next → develop-task, `--defaults`). Each decision below takes the option the
plan or the task already recommends, and is recorded as an **assumption**, not a confirmation.

### Question Point 1: Structure & Scope

**Q1: Phase 4's evidence paragraph asks for a merged-PR route, a gh-free Step 6c and a decision on CI
reading 2 for a merged PR; its checklist names three items. Which scope?**
- **Assumed decision**: fold into the checklist what has a fail-closed answer today (a merged-PR diff
  route through the merge commit, a gh-free Step 6c head read through `pr-read.sh`); defer the two that
  need an owner decision — CI reading 2 on an already-merged PR, and the resolver's body rung on a merged
  PR — to a follow-up task filed during Step 3. Both fail closed today (6c HALTs on a head it cannot
  read; the body rung refuses the PR), so deferring them loses nothing.
- **Impact**: Phase 4 checklist rewritten; Notes carry the deferral.

### Question Point 2: Technical & Implementation

**Q2: Phase 3 — which of the three asks?**
- **Assumed decision**: the plan's recommendation — adapter options on the JS-export form
  (`--refusal null|non-null`, `--input-shape string|object-key`), both defaulting to today's behaviour,
  plus a new `payload-key` corpus sink. The `filename` sink is not touched.
- **Impact**: Phase 3 checklist and Files Summary name the flags, the sink and the regression test.

**Q3: Phase 4 — branch on `gh` being installed, or on `VCS`?**
- **Assumed decision**: on `VCS` from `resolve-platform.sh`, the repository's convention: `gh` cannot
  address a Bitbucket remote even when installed. This also makes "no extra network call when `gh` is
  present" true on GitHub by construction.
- **Impact**: Target Architecture item 4 and Breaking Changes reworded.

---

## 1. Template Structure Compliance

**Status:** PASS

All 11 numbered sections, frontmatter with `type: task` and `description`, Change Log (current, v1.5),
Progress Tracking and References are present. `doc-links.js`: 2 relative links resolve. Card preflight:
3 card blocks resolve. Sign-off and change-log enforcement are not configured in `skills-config.yaml`.
GitHub issue #1011 exists and the body link matches.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND
**Hallucinations Detected:** 0

Architecture alignment (inline — no pre-pass agents dispatched; independence loss recorded): the change
stays inside `shared/resources/` engines, their bundled copies and `skills/finalise/SKILL.md`, the
tech-stack's Node + bash surface. `aligned`, axes checked: Node ESM/CJS engines, bash sourcing
conventions, bundling, test runner reach.

#### Important

- **Phase 4 "source `bitbucket-auth.sh` before `resolve-pr-number.sh`" is a no-op.** `resolve-pr-number.sh`
  reads through `pr_read` (`shared/resources/pr-read.sh`), which already sources `bitbucket-auth.sh`
  itself, and that script only reads the environment. The consumer's "no Bitbucket credential" on every
  rung was the credential missing from the environment. → bullet replaced: Step 0b reads the PR through
  `pr-read.sh` on both forges, and the resolver's miss lines (which name the credential variables) are
  already printed.
- **`pr-read.sh` is the existing two-forge reader and the plan did not name it** (same-class inventory,
  check 6). It already returns head, base and head branch on GitHub and Bitbucket; Phase 4 extends it
  (`PR_READ_STATE`, `PR_READ_MERGE_COMMIT`) rather than adding a second Bitbucket REST call in the prose.
- **qa-read-back's ENOBUFS came through `criteria-drift.js`**, the CLI it spawns (`qa-read-back.js:259`);
  its own git helper is bounded and runs only `rev-parse` and `add`. The functional criterion's
  qa-read-back half is held by a >1 MiB test on `criteria-drift.js`'s git read, which the Phase 1 test
  file does not have yet (it covers `finalise-rerun-scope`, `finalise-record-preflight`, `doc-links`).

#### Optional

- The Current Architecture line numbers are a consumer's; the Notes already say so.

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

#### Important

- **Phase 4 checklist vs its evidence paragraph** (Q1): fixed.
- **Phase 3 had no named contract** (Q2): fixed — flags, defaults, sink, regression test named.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important

- **Performance "membership-test replacements do not read the whole path list"** cannot be met: Phase 1
  chose no membership-test rewrite (its own checklist says so). → struck as not applicable, with the reason.
- **Performance "no measurable change in runtime"** states no bound and no instrument — finalise fails it
  as a measured criterion. → numeric bound (within 10%, paired interleaved runs v0.74.0 vs head), the
  command, and its record location (the QA report).
- **Performance "no extra network call when `gh` is present"** had no planned test. → held by the Phase 4
  stub test, which counts `gh`/`curl` calls on a GitHub remote.
- **Migration "the CHANGELOG records each of the four fixes"**: phases 1 and 2 have no CHANGELOG entry
  (`grep -niE 'maxbuffer|enobufs' CHANGELOG.md` → none; only Phase 2b at line 138, v0.75.1). → entries for
  phases 1, 2 (late), 3 and 4 under `[Unreleased]` (Files Summary).
- **Migration "deferral record's new key documented"**: `docs/reference/configuration.md`'s
  `finalise.deferralApprover` row names only security-probe cases. → row to name compliance check ids.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Phase 3 changes what a refusal means — a widening of the engine's acceptance reading. Mitigated: both
flags default to today's behaviour, and a regression test pins the `filename` sink's verdicts. Phase 4's
merged-PR diff route is new acceptance input: it engages only when the PR reads `MERGED` and the merge
commit is in the checkout, else today's `unresolved`.

---

## Summary of Recommendations

### Should Fix (Important) - 7 issues

1. Rewrite Phase 4's checklist per Q1/Q3; drop the no-op `bitbucket-auth.sh` bullet; name `pr-read.sh`.
2. Name Phase 3's contract per Q2.
3. Hold qa-read-back's half of Functional 1 with a >1 MiB `criteria-drift.js` test.
4. Strike Performance 2 with the reason.
5. Give Performance 1 a bound, a command and a record location.
6. Hold Performance 3 with the Phase 4 stub test.
7. CHANGELOG entries for all four phases; configuration.md row for compliance ids.

### Consider (Optional) - 2 items

1. Re-measure the consumer line numbers before editing (already in Notes).
2. File the Phase 4 follow-up before PR so the Notes can cite its number.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 7/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** Medium-High

**Recommendation:** ✅ **READY TO IMPLEMENT** — every important finding is fixed in the document.

---

## Review Metadata

- **Reviewer:** Claude (review-task, autonomous)
- **Review Date:** 2026-12-07
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.351.finalise-gaps-from-consumer-run/task.351.finalise-gaps-from-consumer-run.md
- **Architecture Docs Consulted:** docs/architecture/concepts/tech-stack.md, coding-standards.md, source-tree.md (headings)
- **Pre-pass agents:** not dispatched — performed inline; independent review did not run
