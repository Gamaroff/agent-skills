# QA Report: Task 375, cycle 7

**Task**: [task.375](./task.375.qa-fix-keeps-the-contract-it-was-given.md)
**Gate**: [CONCERNS](./task.375.gate.7.qa-fix-keeps-the-contract-it-was-given.yml)
**Date**: 2026-12-28
**Head reviewed**: `06af36c1f`
**PR**: #1103

## Executive Summary

The wrapper fix is correct. The work item correction is almost complete: three lines still differ
from what shipped, so T375-CR6-1 is partly fixed. This is the last gate in the budget.

## Testing Scope

### Prerequisites Verified

Open PR, status `ready-for-review`, all phases checked.

### Testing Approach

Full suite on the LAN server at the fix commit: 10,145 tests, 10,142 pass, 0 fail, 3 skipped. The
security probes ran again. Skill validation and `bundle:check` pass.

### Review Methodology

Adaptive strategy: re-review, direct tools and one code reviewer.
Diff review: code review, scoped to the files changed since gate 6.

## Re-Review Context

| Previous finding | Status | Evidence |
| --- | --- | --- |
| T375-CR6-1 (medium) | ⚠️ PARTIAL | Lines 100, 148 and 190 of the work item still differ from the shipped behaviour |
| T375-CR6-2 (low) | ✅ FIXED | `run-with-untracked-visible.sh:112` uses `--literal-pathspecs`; the new test failed before the change and passes after |

## New Findings This Cycle

None beyond the remainder of T375-CR6-1.

## Implementation Verification

All six phases pass.

## Success Criteria Verification

Criteria 1 to 13, 16 and 17 pass. Criteria 14 and 15 are CI state, deferred to `/finalise`.
Criterion 9 was reworded with the owner's approval (`approved by Lorien Gamaroff`).

## Breaking Changes Validation

No change since gate 6.

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**T375-CR6-1**, partly fixed.

- **Line 100** says "to the places qa-fix may edit; the rest are listed". Shipped Step 2a lists the
  others that a search finds. The cycle corrected this same claim elsewhere in the document.
- **Line 148** (a plan step) says the trap "resets exactly those". The script also resets paths a
  killed run staged, and marks intent-to-add files again.
- **Line 190** (a plan step) says "tick-and-continuation-line shape". Shipped Step 5 puts evidence
  after the criterion's last indented line.

Line 100 is the clear one. Lines 148 and 190 are plan steps and are borderline.

**Two claims in the cycle 6 fix summary were wrong.** It marked "every sentence that overstates" as
built, and said a second audit found none left. The edit list came from two audits, not from the
fragment search Step 2a prescribes, and both audits passed over line 100.

### LOW Severity Issues (0)

## NFR Assessment

### Performance — PASS

The gate runs once, through the wrapper.

### Reliability — PASS

One wrapper line changed since gate 6, with its test.

### Security — PASS

Measured: 48 probes, none escaped, under bash and zsh.

### Maintainability — CONCERNS

Three lines of the work item still differ from the shipped behaviour.

## Code Review

One finding, CR-1 (low, medium confidence): line 100. It is the same defect as T375-CR6-1, so it is
recorded there and not filed twice. The reviewer checked five files.

`boundary: true`, `probes_executed: 48`, `escaped: 0`.

## Regression Testing

No regression found.

## Test Artifacts

- `task.375.qa.7.security.run.json`, with its cases and setup files.

## Recommendations

### Immediate Actions (Blocking)

The owner decides T375-CR6-1: grant one more cycle to correct the three lines, or accept them.

### Short-term Actions (Non-Blocking)

The two recommendations in the gate, on Step 3's re-read wording and the unmet-bound pointer.

## Final Assessment

CONCERNS, 90/100. The loop limit of seven gates is reached.
