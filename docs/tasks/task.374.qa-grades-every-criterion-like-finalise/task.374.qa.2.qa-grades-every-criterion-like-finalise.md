# QA Report: Task 374 - QA grades every criterion like finalise (cycle 2)

**Task**: [Task document](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.2.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.2.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: CONCERNS

---

## Executive Summary

The cycle-1 fixes hold on the cases they named. Two of them opened or left gaps: the path check for
`boundary: internal` now refuses valid entries and still lets three decorated disqualified entries
through, and a criteria section written as headings is still skipped.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Gate 1 | Finding | Now |
| --- | --- | --- |
| CR-1 (BUG-1) | `members` shapes misread | FIXED |
| CR-2 (BUG-2) | disqualified entry holds | PARTIAL: QA-1 and CR-2 below |
| CR-3 (BUG-3) | unreadable criteria skipped | PARTIAL: CR-1 below |
| QA-1 (BUG-4) | criterion 6 reworded | FIXED: `criteria-drift` reads `clean` |
| CR-4 | measured PASS cites any file | PARTIAL: CR-3 below |
| CR-5 | reversed line range | FIXED |

## New Findings This Cycle

- CR-4 and CR-5: two quadratic patterns in the check added by the cycle-1 fix.

---

## Testing Scope

### Review Methodology

Cycle 2: a full refute pass over the whole branch diff by one read-only reviewer, excluding the
generated `skills/*/references/` copies and `docs/tasks/`, plus a re-run of the security probe with
added hostile and legitimate cases. Diff review: code review.

CI on fea2de332898: pending

**Step 4b (documented commands)**: the cycle-1 fix changed no fenced block, only one comment block in
each QA skill's gate template.

---

## Success Criteria Verification

Each criterion's grade and citations are in the gate's `criteria_grades`. Criterion 7 is graded
FAIL: it says an entry outside the table raises no problem, and `pages/[slug].tsx#getStaticProps`
does. The records the criteria name are below.

### Performance record (criterion 11)

Command, run on the LAN server `ci@192.168.1.249` over a copy of the working tree at head
`fea2de332898` plus this cycle's QA files (documentation only):
`node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`,
timed with `date +%s%N` around each run.

- run 1: 1421 ms, uptime load 1.83, 6.38, 10.69, exit 0
- run 2: 1410 ms, uptime load 1.83, 6.38, 10.69, exit 0
- run 3: 1249 ms, uptime load 1.83, 6.38, 10.69, exit 0
- run 4: 1211 ms, uptime load 1.84, 6.31, 10.64, exit 0
- run 5: 1180 ms, uptime load 1.84, 6.31, 10.64, exit 0
- median 1249 ms (1.2 s), under the 10 s bound

### Mutation record (criterion 13)

Run at head `fea2de332898`, each on a scratch copy of `shared/resources/`:

- M1, coverage loop dropped: red, "a missing index is named, and grading all of them is clean"
- M2, empty `test_citation` accepted: red, "a behaviour PASS with an empty test_citation is a problem"
- M3, member status ignored: red, "a set criterion PASS with 7 of 10 members PASS names the other three"
- M4, citation resolve skipped: red, "a citation into an untracked file, or past the end, is a problem"
- M5, disqualified table not read: red, "an empty, a prose-led and a disqualified reason are refused"
- M6, read-back internal call removed: red, "task.374: boundary: internal with a prose-led reason halts"
- M7, story dispatch token dropped: red, "both variants' dispatches carry record_criteria"
- M8, verdict agreement dropped: red, "a FAIL grade beside a gate that leaves the loop is a problem"

### Validate record (criterion 14)

- `npm run validate -- skills/qa-task/`: exit 0
- `npm run validate -- skills/qa-story/`: exit 0
- `npm run validate -- skills/finalise/`: exit 0

---

## Issues Found

### MEDIUM Severity Issues (2)

- [BUG-2](./task.374.bug.2.disqualified-entry-bypass.md), reopened (QA-1): `_report-lint.js#lintReport`, `-report-lint.js#lintReport` and `@report-lint.js#lintReport` hold.
- [BUG-3](./task.374.bug.3.unreadable-criteria-skipped.md), reopened (CR-1): criteria written as headings are skipped as graded.

### LOW Severity Issues (4)

- CR-2: `pages/[slug].tsx#getStaticProps`, `app/routes/users.$id.tsx#loader` and `scripts/check-thing#main` are refused.
- CR-3: a measured PASS accepts `bug.24.dod.1.security.cases.json` and the probe wrapper `.js`.
- CR-4: the comment strip takes 3.5 s on 40,000 unclosed openers.
- CR-5: the blank-line pattern takes 2.1 s on 40,000 spaces.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 4

---

## NFR Assessment

### Performance — CONCERNS

CR-4 and CR-5. The measured read-back time is above.

### Reliability — CONCERNS

CR-1: a silent skip reported as success.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 26
- `boundary: true`. `internalReasonProblems`: `present-but-inert`, 3 reproduced, 0 escaped, and 3
  legitimate cases refused (`task.374.qa.2.security.run.json`, cases in
  `task.374.qa.2.security.cases.json`).

### Maintainability — PASS

Two advisory cleanups from cycle 1 remain.

---

## Code Review

Five reviewer findings, all bugs, each reproduced by QA with a control. All enter `top_issues[]`
(`code_review_blocking=true`), with the probe's QA-1.

---

## Regression Testing

`npm run ci:fast` on the LAN server over the fix tree: 10053 pass, 0 fail. One earlier run failed a
load-sensitive timing test in `call-sites.test.mjs`, which this change does not touch.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix QA-1 and CR-1, then the four low findings.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two MEDIUM findings, no HIGH.
**Quality Score**: 85/100
**Deployment Recommendation**: CONDITIONAL
