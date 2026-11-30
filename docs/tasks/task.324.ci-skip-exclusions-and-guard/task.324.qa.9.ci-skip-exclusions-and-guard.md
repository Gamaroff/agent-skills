# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 9)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.9.ci-skip-exclusions-and-guard.yml](./task.324.gate.9.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-30
**Gate Status**: CONCERNS

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-24: workflow env: not case-checked | ✅ FIXED | A top-level `docs_patterns` exits 2. Mutation-proven |
| TASK-324-QA-25: case wording | ✅ FIXED | The wording now names the `${{ env.* }}` context and Windows runners |
| TASK-324-QA-26: lower-case text refused | ✅ FIXED | `cat ci/docs_patterns.txt` passes. Mutation-proven |

---

## Executive Summary

**HIGH 0** for the second gate running. The narrowed claim holds on the shipped `ubuntu-latest` snippet. Three small residuals remain:
- the guard does not model Windows runners;
- one message gives wrong advice;
- a lower-case `with:` input is refused.

None makes the guard pass a broken snippet on a Linux or macOS runner. This is the last gate of the grant.

---

## Issues Found

Reproduced with `mk.sh` (session scratchpad):
```
f8  sibling: echo "docs_patterns=src/**" >> "$GITHUB_ENV"   EXIT 0  (TASK-324-QA-27; correct on Linux)
g2  step env DOCS_PATTERNS-x: a                             EXIT 2, "write it in upper case"  (TASK-324-QA-28)
f4  with: docs_patterns: x                                  EXIT 2  (TASK-324-QA-29)
```

**Total**: HIGH 0, MEDIUM 1, LOW 2

---

## Code Review

- [medium/low] `docs/examples/ci/github-actions/check-ci-skip.mjs:618`: **Promoted: TASK-324-QA-27**. The exit 0 is reproduced; the Windows effect is inference.
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:733`: **Promoted: TASK-324-QA-28**. Reproduced.
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:730`: **Promoted: TASK-324-QA-29**. Reproduced.
- [low/high] test gaps: folded into TASK-324-QA-29.

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 88/100
**Next Steps**: Loop limit reached (gate 9 of 9). The owner decides: accept the residuals and proceed to 5c, or grant a cycle.
