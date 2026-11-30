# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 8)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.8.ci-skip-exclusions-and-guard.yml](./task.324.gate.8.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Gate Status**: CONCERNS

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-21: BASH_ENV sets the patterns | ✅ OUT OF SCOPE | The claim is narrowed. LIMITS and the runbook's "What the guard promises" name shell-startup variables, container: and symlinks |
| TASK-324-QA-22: Unicode trim | ✅ FIXED | NBSP and BOM forms exit 2. Mutation-proven |
| TASK-324-QA-23: `..` path; lower-case key | ✅ FIXED | `x/../`, `./` inside the path and `//` exit 2. `docs_patterns` in a step env: exits 2. Mutation-proven |

---

## Executive Summary

The narrowed claim holds. The reviewer found no input that makes the guard exit 0 while the shipped snippet is wired wrongly in scope: **HIGH 0**, the first since gate 3. Three small residuals remain, all in the new case check (see the gate). They are cheap to fix, but this was the last gate of the grant.

---

## Testing Scope

- **Re-review scope**: the 3 files changed since gate 7's head `7d00774`, a 128-line diff.
- **Reviewer**: an independent Explore agent, 67 s. It reviewed against the narrowed claim and also checked for honest workflows that are now wrongly refused.
- **Fast gate at `ac180f0`**: 9,271 pass, 0 fail.

---

## Issues Found

Reproduced with `mk.sh` (session scratchpad):
```
r9a  top-level env: docs_patterns: "*"          EXIT 0   (TASK-324-QA-24)
r9c  sibling run: cat ci/docs_patterns.txt      EXIT 2   (TASK-324-QA-26)
```

**Total**: HIGH 0, MEDIUM 2, LOW 1

---

## Code Review

- [medium/medium-high] `docs/examples/ci/github-actions/check-ci-skip.mjs:746`: **Promoted: TASK-324-QA-24**. Reproduced.
- [medium/medium] `docs/runbooks/ci-docs-only-skip.md`: **Promoted: TASK-324-QA-25**.
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:738`: **Promoted: TASK-324-QA-26**. Reproduced.
- Test gaps (low): no test for a lower-case name at workflow level, for one in a value, for a lower-case key in a sibling env, or for leading whitespace before `bash`. These are folded into the findings above.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 85/100
**Next Steps**: Loop limit reached (gate 8 of 8). The owner decides: accept the three residuals and proceed to 5c, or grant one cycle to fix them.
