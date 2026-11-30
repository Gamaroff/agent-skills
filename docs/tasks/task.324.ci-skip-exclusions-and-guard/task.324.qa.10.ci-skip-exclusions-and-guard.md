# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 10)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.10.ci-skip-exclusions-and-guard.yml](./task.324.gate.10.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Gate Status**: PASS

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-27..29 (gate 9) | ⏭ ACCEPTED | Owner waiver on gate 9, carried to a follow-up task |
| PR review PC-1: Expected outcome states the old claim | ✅ FIXED | The Expected outcome and a new §3 bullet state the narrowed claim |
| PR review PC-2: no pr_number | ✅ FIXED | `pr_number: 979` |
| PR review PC-3: QA section reads CONCERNS | ✅ FIXED | This gate rewrites the section |
| PR review PC-4: CHANGELOG omits the claim | ✅ FIXED | One clause and a runbook pointer |

---

## Executive Summary

This cycle changed documents only. No code changed since gate 9 (`git diff 892c09507..HEAD` outside `docs/tasks` is `CHANGELOG.md` only). QA checked each claim the new text makes against the shipped text. One sentence in the first draft said `LIMITS` and the runbook state the Linux/macOS assumption. They do not, because that is the accepted residual QA-27, so the sentence was corrected before this gate. Every claim now points at text that exists.

**Independent code review**: not run. No code changed, so the cycle-9 review of `892c09507` still covers every line of code on the branch.

---

## Testing Scope

- **Fast gate at `8045601`** (code-identical to the head): 9,272 pass, 1 fail. The failure is the `roadmap-tick.test.mjs` parseHeading ceiling, self-labelled LOAD-SENSITIVE (335 ms against 250). It is unrelated, and passed 33/33 three times when run alone.
- **At the head**: `work-item-artifact-naming` and `executable-instructions` pass, 11/11.
- **Criterion 7, at the PR head `339c1e4c7`**: `CI=true npm run test:remote` was last run at `8045601`, which has the same code as the head (only documents changed after it): 9,272 pass, 1 load-sensitive fail, which passed when run alone (above).
- **Criterion 8, re-scanned at `/finalise`**: `git diff origin/develop...339c1e4c7`, the 4 patterns of `tests/no-consumer-names.test.js`: 5,482 added lines, 1 hit. The hit was QA report 1 quoting the calibration samples by name. It was redacted at `/finalise`, which leaves 0 hits. Calibrated: the same matcher finds 3 of 4 planted samples, the fourth being a word that only contains a pattern and must not match.

---

## Issues Found

None.

**Total**: HIGH 0, MEDIUM 0, LOW 0

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 92/100
**Next Steps**: 5c, a re-run of the PR conformance review.
