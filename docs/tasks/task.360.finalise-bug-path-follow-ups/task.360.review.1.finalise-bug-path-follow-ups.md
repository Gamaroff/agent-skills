# Task Review Report: Task 360 - finalise bug-path follow-ups from task 359

**Reviewed:** 2026-12-10
**reviewed_blob:** 1796a2c3e4e19e8cb7497243a49a4640286ace73
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 5 important recommendations and 2 of 3 optional ones implemented — 2026-12-10. The effort estimate is left for the owner.

---

## Executive Summary

The task is small and its claims about the current code hold: every line anchor resolves, and both 7.4
calls do exit 2 with empty stdout on an unsubstituted path. The review found five gaps, all in what the
plan did not list: a second document and a second test that pin the old behaviour, a HALT planned as
prose no test could run, a criterion with nothing holding it, and test constraints the new block must
meet. All five are fixed in the task and plan.

**Critical Issues:** 0 🚨
**Important Issues:** 5 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 1 design question asked and answered
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

**Q1: How should the 7.4 HALT on a non-zero engine exit be built?** The plan had it as a table row, and
Step 7.4 says "Every outcome exits 0 — never block acceptance on it".

- **User Decision**: HALT in the bash block.
- **Impact**: both calls end `|| { echo "HALT: …"; exit 1; }`, with an executed test. The two "Every outcome
  exits 0" sentences now say that a `reason` never blocks and a non-zero exit is not an outcome.

The other answers were about the review itself: save a report, apply all critical and important fixes, and
post the summary on issue #1051.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections are present, plus Progress Tracking and References. No placeholders.
- OKF frontmatter: `type: task`, `description` and `tags` present.
- Tracker: `github_issue: 1051`, issue OPEN; the body link `[#1051]` matches.
- Card preflight: no problems; 3 card blocks resolve. Omitted behind a "+N more" link: 2 summary sentences,
  5 success criteria, 2 breaking-change sentences.
- `doc-links.js`: the one relative link in each of the two documents resolves.
- Change Log present. Sign-off is not configured, so it was not checked.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

**Pre-pass:** both agents ran. `PREPASS_B`: `drift`, two low findings (`source: architecture`; axes checked:
What this repo produces, SKILL.md authoring, File naming, Status lifecycle, Cross-skill resources, Plan files,
Registries, Validation before commit, Do not). `PREPASS_C`: `not-implemented`; it independently found
important issues 1, 2 and 5 below.

Verified:

- Anchors `SKILL.md:76`, `:81`, `:2074-2075`, `:2146-2147`, `:2813`; `registry-tick.js:832`;
  `develop-bug/SKILL.md:274`, `:278`; and both test ranges.
- The premise of item 3: `registry-tick.js --file "{document-path}" --stage --json`, with and without
  `--bug-status`, gives rc 2, empty stdout, and "--file not found" on stderr.
- The planned shapes, run in bash and zsh. The kind block HALTs on a general, task and story bug name and
  resolves `task.125.name.md` and `task.9.fix-bug.3.md`. The 7.4 block (with `--dry-run`) HALTs on the
  placeholder, an empty path and a missing file, and prints a `reason` at rc 0 for a real bug and a real task.
- The outcome in success criterion 1 is the branch the planned Phase 2 adds. CI installs zsh
  (`.github/workflows/test.yml:40`), so the zsh arm runs per PR.

**Removed literals, searched across tests and shipped prose** (check 15):

| Literal | Tests | Shipped prose |
| --- | --- | --- |
| `hint: ` (finalise's) | `finalise-bug-mode.test.mjs:388`, `:1456` | `finalise/SKILL.md:76` |
| `continuing in` (finalise's) | `finalise-bug-mode.test.mjs:395` | `finalise/SKILL.md:76` |
| `the hint is all the path check does` | 0 | `finalise/SKILL.md:81` |
| `nothing that calls this skill` | 0 | `finalise/SKILL.md:82` |
| `continues as a TASK` | 0 | `finalise/SKILL.md:69` |
| `Document-kind block warns` | 0 | `finalise/SKILL.md:2162` |
| `prints a hint` | `finalise-bug-mode.test.mjs:1457` | `develop-bug-step-7-close-bug.md:43` |
| `Every outcome exits 0` (finalise's) | 0 | `finalise/SKILL.md:2126`, `:2154` |

### Issues

#### Important

1. **A second document describes the old behaviour.** `develop-bug-step-7-close-bug.md:43` says the flagless
   run "prints a hint naming the mode" and then runs the story/task DoD. The plan's sweep covered only
   `finalise/SKILL.md`, and its pattern also missed the `:68-69` comment there. **Fixed:** the file is in
   scope, the Files Summary and Phase 2, and the sweep is wider.
2. **A second test pins the hint.** `finalise-bug-mode.test.mjs:1447-1459` asserts `/hint: .*bug report/`.
   It would have gone red unplanned. **Fixed:** added to Phase 1.

#### Optional

1. "Every other Step 7 block carries" a placeholder guard is not true. The 7.3 `status-history.js` block
   (`:2055-2059`) has none and reads an unbound `$DOC_FILE`. **Fixed:** the claim names the guarded blocks,
   and that block is listed as out of scope, to be filed separately.

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

#### Important

3. **The non-zero-exit HALT was prose only, and contradicted the step around it.** **Fixed** per Q1.
5. **The plan did not list what the existing tests require of the 7.4 block.** The guard must sit after the
   block's marker; the block may not contain `if` or `DOC_KIND`; and the JSON must stay on stdout. The plan
   also said to slice "each 7.4 block the way the existing cases do", but the task-tick block has no marker
   and no slicer. A stub engine would also have been written through a symlink into the real source file.
   **Fixed:** all of these are in the plan.

#### Optional

2. The plan omitted `npm run validate` for the touched skills, which `ci:fast` does not run. **Fixed.**
   `generate-catalog` is not needed: no `description` changes.
3. `estimated_effort_hours: 4` is half the rubric's bucket of 8h (about 11h computed: 10 success criteria,
   12 plan tasks and 6 file entries after this review). Not changed. Confirm or adjust.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important

4. **The Migration criterion had nothing holding it.** "No prose … still says the path check only hints" is a
   claim over a population, and `/finalise` fails such a criterion without a test. **Fixed:** it names a scan
   over two files for five phrases, with the five pre-change sentences as its non-vacuity case. Each phrase
   was checked to match exactly once today. The claim is bounded to those phrases.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

- Added one risk: a 7.4 HALT stops the run after 7.2 wrote `accepted`. The edit is still uncommitted at that
  point, so substituting the path and running the block again recovers it.
- The rollback plan covers both halves independently.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 5 issues, all fixed

1. Bring `develop-bug-step-7-close-bug.md:43` into scope and widen the sweep.
2. Plan the second hint pin at `finalise-bug-mode.test.mjs:1447`.
3. HALT in the bash block on a non-zero engine exit, and reword "Every outcome exits 0".
4. Hold the Migration criterion with a bounded scan test.
5. List the 7.4 block's test constraints, and add a marker and slicer for the task-tick block.

### Consider (Optional) - 3 items

1. Correct the "every other Step 7 block" claim (fixed).
2. Run `npm run validate` on both skills (fixed).
3. Confirm the 4h estimate (open).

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

**Justification:** The premises were run, not only read. The gaps were omissions, and all five are closed.

---

## Next Steps

1. Run `/develop-task` on this task.
2. File the 7.3 `status-history.js` block's missing binding and guard as its own small item.

---

## Review Metadata

- **Reviewer:** review-task
- **Review Date:** 2026-12-10
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.360.finalise-bug-path-follow-ups/task.360.finalise-bug-path-follow-ups.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/coding-standards.md`, `docs/architecture/concepts/tech-stack.md`
