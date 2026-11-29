# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 7)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.7.ci-skip-exclusions-and-guard.yml](./task.324.gate.7.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Gate Status**: FAIL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-17: a mid-word quote hides an export | ✅ FIXED | Exit 2. Test `exit 2: DOCS_PATTERNS or CODE_PATTERNS anywhere but as an env: key`, mutation-proven |
| TASK-324-QA-18: an escaped key pads the count | ✅ FIXED | Exit 2. The count is gone and the tree walk decodes keys. Mutation-proven |
| TASK-324-QA-19: a backslash, heredoc or exec -a form accepted | ✅ FIXED | Exit 2. Only `bash <classifier>` is accepted. Mutation-proven |
| TASK-324-QA-20: if:/shell:/working-directory: not read | ✅ FIXED | Exit 2. Step keys are an allowlist. Mutation-proven |

---

## Executive Summary

The replacement holds against everything gate 6 found, and against the reviewer's attempts on the names themselves (flow maps, anchors, `\u` escapes, quoted keys, `;` after the path). Two new false passes remain. Neither depends on how `DOCS_PATTERNS` is written:
- `BASH_ENV` in an allowed `env:` makes bash source a file that sets the patterns;
- a trailing Unicode space survives into the path bash runs.

Since gate 3, each cycle has closed the channels found and the next review has found another. The guard is being asked to resist an author who is deliberately hiding things from it, and a static read cannot keep that promise. This is the last gate of the grant, so the loop escalates for a decision on the claim.

---

## Testing Scope

- **Re-review scope**: the 3 files changed since gate 6's head `559a113`, a 490-line diff.
- **Reviewer**: an independent Explore agent, 151 s. Its prompt listed the accepted shape exhaustively.
- **Fast gate at `7d00774`**: 9,269 pass. The one failure, a Change Log date check, was fixed before the commit.

---

## Issues Found

### HIGH (2)

Reproduced with the reviewer's fixture builder (`mk.sh`, session scratchpad). The baseline fixture exits 0.
```
--R1 BASH_ENV:                       EXIT 0
--R1 effect on is_docs src/a.js:     docs (with that BASH_ENV) / code (without)
--R2 NBSP:                           EXIT 0   (bash runs the planted "classify-changes.sh<NBSP>": EVIL-NBSP)
```

### MEDIUM (1)

The reviewer reported three more, which QA did not reproduce in effect: the symlink with `..`, the lower-case `docs_patterns` key (the guard exits 0, but how GitHub treats it is the reviewer's inference), and PATH, BASH_FUNC_* and container: (the same class as R1). There is also the deliberate trade from gate 6.

**Total**: HIGH 2, MEDIUM 1

---

## Code Review

- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:700`: **Promoted: TASK-324-QA-21**. Reproduced, control behaves.
- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:678`: **Promoted: TASK-324-QA-22**. Reproduced.
- [high/medium] `docs/examples/ci/github-actions/check-ci-skip.mjs:680`: folded into TASK-324-QA-23. Not reproduced.
- [high/low] `docs/examples/ci/github-actions/check-ci-skip.mjs:613`: folded into TASK-324-QA-23. Inference.
- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:700`: folded into TASK-324-QA-21.
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:721`: folded into TASK-324-QA-23. A recorded trade.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 65/100
**Next Steps**: Loop limit reached (gate 7 of 7). Escalate with a decision for the user: narrow the claim, or grant more cycles.
