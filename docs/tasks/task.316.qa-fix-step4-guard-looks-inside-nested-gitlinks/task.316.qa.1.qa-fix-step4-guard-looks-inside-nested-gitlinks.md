# QA Report: Task 316 - qa-fix Step 4 guard looks inside nested gitlinks

**Task**: [Link to task document](./task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md)
**Gate File**: [task.316.gate.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml](./task.316.gate.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-04
**Testing Completed**: 2026-12-04
**Gate Status**: CONCERNS

---

## Executive Summary

The qa-fix Step 4 guard now looks inside gitlinks nested in gitlinks, to a cap of 8, and refuses what it cannot look into. The behaviour holds: 36 of 36 probes engaged under bash and zsh, 69 of 69 scenarios pass, and the fast gate passed on the LAN server. Two findings keep the gate at CONCERNS: six success criteria were edited without an approver, and the cap value is not pinned by a test.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (3 of 3)
- [x] Tests passing
- [x] Breaking changes: none
- [x] Code on feature branch with open PR (#1028)

### Testing Approach

- [x] Automated Testing (the guard test file, the probe engine)
- [x] Regression Testing
- [x] Security Review (boundary probes)
- [x] Code Review

### Review Methodology

Direct tools, plus one read-only Explore subagent for the diff review (dispatched and returned within budget; no review outstanding when the gate was written). First review, so the whole branch diff was reviewed.

Diff review: code review.

Step 4b: the engine ran over `skills/qa-fix/SKILL.md` under bash and zsh. The one changed block (line 910) was refused as `unrecognised-command: <unparseable> (fail-closed)`, so the engine executed 0 changed blocks. That is the engine declining, not a pass. The block is executed instead by the committed `fence:` harness (69 scenarios, bash and zsh) and by the probe engine run below.

CI on 2080637f3f24: pending (undecided, recorded and nothing gated on it).

---

## New Findings This Cycle

Not a re-review.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Reproduce and decide | PASS | Verified | Recursion chosen, cap 8 recorded in the task |
| Phase 2: Recurse into nested gitlinks | PASS | Verified | `look_gitlinks` helper in the Step 4 block, prose updated, no positional tokens |
| Phase 3: Hold it with tests | PASS | Verified | 4 admitted and 5 refused scenarios, 8 new mutants |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Untracked file two gitlinks down is refused in bash and zsh | PASS | `nested-gitlink-untracked`, `-trailing-slash`, `-three-deep`; removing the recursion verdict turned five scenarios red |
| Same shape, clean, is admitted | PASS | `nested-gitlink-clean`, `-clean-siblings` |
| Chain beyond the cap refused, chain at the cap admitted | PASS | `nested-gitlink-beyond-cap`, `-clean-at-cap` (boundary held relative to the cap; its value is T316-QA-2) |
| Quoted (non-ASCII) nested path admitted and refused | PASS | `nested-gitlink-non-ascii-clean`, `-untracked` |
| Each new clause has a mutant | PASS | 8 mutants in `DIRECT_MUTANTS` |
| `validate` and `ci:fast` pass | PASS | `validate`: qa-fix passes; `ci:fast` on the LAN server 9536 tests, 0 failed |
| CHANGELOG entry citing (task 316) | PASS | `changelog-cites.sh`: cites (task 316) |

**Record criterion (record_criteria).** The one listed criterion has no named location, so no extra record was written.

**Criteria drift.** `criteria-drift.js` (base: reviewed blob) reports criteria #1, #2, #3, #4, #6 and #7 reworded with no approver. Each change is an appended evidence note and none relaxes its bound (`relaxes: false`). Recorded as T316-QA-1.

---

## Breaking Changes Validation

None documented, none introduced. PASS.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: criteria edited without an approver (T316-QA-1)**
- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: Six success criteria carry evidence notes appended to their text. The notes are accurate; the problem is that the reviewed wording is no longer the wording that stands.
- **Recommendation**: Move each note into the Implementation Summary and restore the criteria, keeping the `[x]` tick.

### LOW Severity Issues (1)

**Issue: cap value not pinned (T316-QA-2)**
- Reproduced: changing `GL_CAP=8` to `GL_CAP=7` in `skills/qa-fix/SKILL.md` and running `tests/qa-fix-step4-guard.test.js` gave 69 of 69 passing. The test parses `GL_CAP` from the file and builds its chains from it, and the cap-value mutants edit an in-memory copy. Control: with `GL_CAP=8` the file is green too, so the boundary is held relative to the cap and the value is not.
- Recommendation: one assertion that the parsed cap equals 8 (or the number the prose names), mutation-proven by editing the on-disk literal.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
One extra listing per gitlink, capped at 8 levels, once per fix cycle.

### Reliability — PASS
A gitlink that cannot be looked into, or a chain past the cap, is refused as "could not look". Each recursion runs in a command substitution so zsh cannot clobber the caller's variables.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 36
- `boundary: true`. `boundary_signals: ['refused', 'is refused']`. Run record: `task.316.qa.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.security.run.json` (`executed 36, reproduced 0, escaped 0`; 36 passed under bash and zsh, 0 overblocked, 0 declined, verdict `engages`). Command: `command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' --slot '{changed-paths}' --cases-file task.286.dod.3.security.cases.json --repo-root "$PWD" --record task.316.qa.1.….security.run.json --json`.
- Note: task 286's cases file has no nested-gitlink case. The new behaviour is held by the committed scenarios above, not by this record.

### Maintainability — PASS
One helper, each clause appears once. See T316-QA-2.

---

## Code Review

Reviewer: 1 file group (3 files), by inspection.

**Correctness bugs (1):**
- [low/low] `skills/qa-fix/SKILL.md:933` ⚠️ unverified anchor (text-mismatch; the reviewer named line 942, the line is 933) — the could-not-look gate runs a separate non-NUL listing as a proxy for the NUL listing that is parsed, so a failure of only the second call would read clean → make the helper report a failed NUL listing itself.
  - Provenance (5b): the same two-call shape is on the base branch (`git show origin/develop:skills/qa-fix/SKILL.md`, the outer block at lines 943 and 944). Pre-existing, so not in `top_issues[]`; routed to the gate's `recommendations.future`. The recursion repeats it at each level.

**Cleanups (0):** none.

mutation-proven: removed the recursion verdict (`if [ -n "$GN" ]` made `if false`) → `nested-gitlink-untracked`, `-trailing-slash`, `-three-deep`, `-non-ascii-untracked`, `-beyond-cap` and six mutant tests went red → covered
mutation-proven: `GL_CAP=8` made `GL_CAP=7` on disk → nothing went red (69 of 69 pass) → no-red-untested (T316-QA-2)

The tree was restored after each mutation: `cmp` against the snapshot printed nothing and `git status` showed no change under `skills` or `tests`.

---

## Regression Testing

The qa-fix guard test file (69 tests) and the full fast gate (9536 tests, 0 failed, run on the LAN server before the commit; the committed code is unchanged since). PASS.

---

## Test Artifacts

### Test Commands Executed
```bash
CI=true node --test tests/qa-fix-step4-guard.test.js
npm run test:remote -- --timeout-min 75
npm run validate -- skills/qa-fix/
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'fence:skills/qa-fix/SKILL.md#Step 4: Validate' ...
```

---

## Recommendations

### Immediate Actions (Blocking)
1. Restore the six criteria to their reviewed wording (T316-QA-1).
2. Pin the cap value with one assertion (T316-QA-2).

### Short-term Actions (Non-Blocking)
1. CR-1: let the helper report a failed NUL listing itself (pre-existing shape).

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Behaviour is proven; two small findings in the work's own documents and tests keep it from PASS.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: Close T316-QA-1 and T316-QA-2.

---

**QA Report**: co-located at `task.316.qa.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.md`
**Gate File**: co-located at `task.316.gate.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml`
**Next Steps**: `/qa-fix` cycle 1, then re-review.
