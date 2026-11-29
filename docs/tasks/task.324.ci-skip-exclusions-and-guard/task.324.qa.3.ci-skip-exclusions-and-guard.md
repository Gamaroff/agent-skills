# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 3)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.3.ci-skip-exclusions-and-guard.yml](./task.324.gate.3.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Gate Status**: CONCERNS

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-3: sibling-step patterns, a false pass | ✅ FIXED | The `repro2.mjs` case now exits 1 (rule 4). Test `rule 4: a sibling step's DOCS_PATTERNS does not stand in for the classifier's`, mutation-proven |
| TASK-324-QA-4: escape refused on unread values | ✅ FIXED, one gap left | The other-workflow `\e` name now passes. The test is mutation-proven. A changes-job `run:` is still read eagerly: TASK-324-QA-8 |
| TASK-324-QA-5: no file or line | ✅ FIXED | The message now gives `ci.yml:N:` |
| TASK-324-QA-6: job plus step env refused | ✅ FIXED | Test `a job-level env: is read, and the classifier step's env: overrides it`, mutation-proven |
| CR-5: readdirSync | ✅ FIXED | Test `a .github/workflows that cannot be listed`, mutation-proven |

---

## Executive Summary

Cycle 2's single ordered resolution holds. The new way it picks the step that runs the classifier is too loose: it matches any step that names the script. Both reproduced findings fail safe (exit 2), so no false pass remains.

---

## Testing Scope

- **Re-review scope**: scoped to the 3 files changed since gate 2's head `a6f7d74` (`check-ci-skip.mjs`, its test, the runbook). The diff is 364 lines.
- **Reviewer**: an independent Explore agent, which returned after 85 s.
- **CI**: the PR head is `0b5af29`, but the local head is `bd2d1d2`. The fix commits were deferred by push-policy, so PR CI says nothing about this head and was not entered in the gate. The local fast gate passed at `bd2d1d2`: 9,261 tests, 9,258 pass, 0 fail.
- **Security**: no shell file changed since gate 2, so the cycle-2 probe record carries.

---

## New Findings This Cycle

- **[medium]** `check-ci-skip.mjs:624`: a step that names the classifier counts as running it. **TASK-324-QA-7**
- **[low]** `check-ci-skip.mjs:622`: every changes-job `run:` is unquoted. **TASK-324-QA-8**

---

## Issues Found

### MEDIUM (1)

**TASK-324-QA-7**: reproduced with `repro3.mjs` (session scratchpad):
```
C3 CR-1 shellcheck sibling: exit 2 :: cannot read: .github/workflows/ci.yml:5: 2 steps of the changes job run classify-changes.sh — the guard reads the patterns of exactly one
C3 CR-1 control: no sibling: exit 0 :: ok: every rule passed
```

### LOW (1)

**TASK-324-QA-8**: reproduced:
```
C3 CR-2 sibling run with \e: exit 2 :: cannot read: .github/workflows/ci.yml:8: the double-quoted string "printf \"\e[32mstart\"" is not readable as a JSON string (…)
C3 CR-2 control: same with \n: exit 0 :: ok: every rule passed
```

**Total**: HIGH 0, MEDIUM 1, LOW 1

---

## Code Review

Anchors were read at HEAD. Both findings were reproduced with a control, so under `code_review_blocking` both are promoted at any confidence.

- [medium/medium] `docs/examples/ci/github-actions/check-ci-skip.mjs:624`: substring runner match. **Promoted: TASK-324-QA-7**
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:622`: eager unquote of `run:`. **Promoted: TASK-324-QA-8**

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 85/100
**Next Steps**: `/qa-fix` cycle 3, then QA cycle 4.
