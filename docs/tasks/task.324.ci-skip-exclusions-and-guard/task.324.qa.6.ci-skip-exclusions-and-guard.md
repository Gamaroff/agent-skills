# QA Report: Task 324 - CI skip: CODE_PATTERNS exclusions and a wiring guard (cycle 6)

**Task**: [Link to task document](./task.324.ci-skip-exclusions-and-guard.md)
**Gate File**: [task.324.gate.6.ci-skip-exclusions-and-guard.yml](./task.324.gate.6.ci-skip-exclusions-and-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-11-29
**Gate Status**: FAIL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| TASK-324-QA-12: a dash-line runner is not counted | ✅ FIXED | The repro now reads the right step (exit 1, rule 4). Test `the gate-5 false pass: a runner written on its dash line is the one read`, mutation-proven |
| TASK-324-QA-13: the chosen step is not tied to outputs | ✅ FIXED | `make classify` next to a preview step exits 2. Mutation-proven |
| TASK-324-QA-14: patterns set outside env: | ⚠️ PARTIAL | The literal forms are refused. A counting trick hides one: TASK-324-QA-17 and -18 |
| TASK-324-QA-15: quote-unaware split | ⚠️ PARTIAL | Quotes are handled. Backslashes and heredocs are not: TASK-324-QA-19 |
| TASK-324-QA-16: basename vs path | ✅ FIXED | `bash tools/classify-changes.sh` exits 2 |

---

## Executive Summary

The guard now reads the step it should. What it still gets wrong is what it accepts: it decides acceptance by parsing shell and counting raw text, and both can be fooled. **Every false pass from cycle 3 to cycle 6 sat where a parser said yes.** `check-ci-skip.mjs` has had a HIGH in gates 4, 5 and 6, which is a third strike, so the next change must replace those parsers. Acceptance becomes an exact match:
- the classifier step has a fixed shape;
- the pattern names may appear only as `env:` keys.

---

## Testing Scope

- **Re-review scope**: the 3 files changed since gate 5's head `8f2ec14`, a 481-line diff.
- **Reviewer**: an independent Explore agent, 198 s. Its prompt asked explicitly for exit-0 false passes.
- **CI**: PR CI is not counted. The PR head is still `f460222`, while the local head is `559a113`. Local fast gate at `559a113`: 9,269 pass. The one failure was the load-sensitive timing test, which passed when re-run alone.

---

## Issues Found

### HIGH (2)

Both reproduced with `repro3.mjs c6` (session scratchpad):
```
C6 CR-1 mid-word quote hides export: exit 0 :: ok: every rule passed
C6 CR-1 control: plain export: exit 2 :: … (1 mentions, 0 env: keys) …
C6 CR-2 escaped key hides GITHUB_ENV: exit 0 :: ok: every rule passed
C6 CR-2 control: literal quoted key: exit 2 :: … (2 mentions, 1 env: keys) …
```

### MEDIUM (2)

```
C6 CR-3 backslash-escaped ;: exit 0 :: ok: every rule passed
C6 CR-5 if: false on the step: exit 0 :: ok: every rule passed
```
The heredoc case (CR-4) and the `exec -a` case (CR-6) are the reviewer's. QA did not reproduce them, and they are folded into TASK-324-QA-19.

**Total**: HIGH 2, MEDIUM 2

---

## Code Review

- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:744`: **Promoted: TASK-324-QA-17**. Reproduced, control behaves.
- [high/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:750`: **Promoted: TASK-324-QA-18**. Reproduced, control behaves.
- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:639`: **Promoted: TASK-324-QA-19**. Reproduced.
- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:615`: folded into TASK-324-QA-19. Not reproduced.
- [medium/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:726`: **Promoted: TASK-324-QA-20**. Reproduced.
- [low/high] `docs/examples/ci/github-actions/check-ci-skip.mjs:665`: folded into TASK-324-QA-19. Not reproduced.

**Third strike**: `docs/examples/ci/github-actions/check-ci-skip.mjs` (gates 4, 5, 6). The permitted move is **replace**.

---

## Final Assessment

**Gate Status**: FAIL
**Quality Score**: 60/100
**Next Steps**: `/qa-fix` cycle 6 (a replacement), then gate 7, the last in the grant.
