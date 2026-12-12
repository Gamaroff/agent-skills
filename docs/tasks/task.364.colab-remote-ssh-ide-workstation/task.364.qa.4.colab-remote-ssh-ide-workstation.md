# QA Report: Task 364 - Remote IDE and agent workstation over colab ssh (cycle 4)

**Task**: [task.364.colab-remote-ssh-ide-workstation.md](./task.364.colab-remote-ssh-ide-workstation.md)
**Gate File**: [task.364.gate.4.colab-remote-ssh-ide-workstation.yml](./task.364.gate.4.colab-remote-ssh-ide-workstation.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-12
**Testing Completed**: 2026-12-12
**Gate Status**: CONCERNS

---

## Executive Summary

This is the re-review of PR #1066 at `64b6a62d2`. Both cycle 3 findings are fixed. The scoped re-review found one new defect, which QA reproduced. The new `colab:up` connect branch matches ssh-config's state word on stdout and stderr merged together. So a stderr line printed before that word, such as a bash locale warning, sends a configured block to the "not set up" branch.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T364-QA-7: hint offered on refused states | ✅ FIXED | State-word branch; the refused-state test goes red under mutation. A new edge in the same branch is T364-QA-9 |
| T364-QA-8: spelling test fails where `realpath` has no `-m` | ✅ FIXED | `realpathFolds` guard (skips where `-m` is absent); fallback test red under mutation |

## New Findings This Cycle

- **[medium]** `scripts/colab/dev-up.sh:340`: the state word is matched on stdout and stderr merged → match on stdout only (T364-QA-9)

---

## Testing Scope

### Review Methodology

This is re-review cycle 4. One read-only Explore reviewer checked only the files changed since gate 3's head (`dev-up.sh`, `run.sh` and the workstation tests, 1808 lines of diff). It was dispatched at 2026-12-12T05:25:08Z, and its completion notice gave `duration_ms` 65891. Diff review: code review. The anchors were checked with `finding-anchors.js --rev HEAD`, and all three are `ok`.

Re-review scope: files changed since gate 3 (head 4ea9fa30a0c3; 3 code files) — default

CI on 64b6a62d28b6: pending

Step 4b: not applicable — no runnable prose in the change set.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0 | PASS | Verified live (cycle 1) | |
| Phase 1: ssh-config | PASS | Verified | |
| Phase 2: workstation and Drive | PASS | Verified | |
| Phase 3: provisioner | CONCERNS | Verified | T364-QA-9 |
| Phase 4: teardown guard | PASS | Verified | |
| Phase 5: scripts and docs | PASS | Verified | |

**Overall Phase Completion**: 5/6 passed, 1 with concerns

---

## Success Criteria Verification

The cycle 3 table still stands. Criteria drift: `clean` (base: reviewed-blob). The CHANGELOG cites the task (`cites (task 364)`). Boundary signals: `never`, `Fail-closed`.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**T364-QA-9**: the branch reads stderr as if it were the state line. Reproduced with a throwaway `HOME`, a key and an applied block, using dev-up's own `case`:

```text
control (no stderr)                      → connect
LC_ALL=xx_XX.UTF-8 (startup warning)     → not set up: bash: warning: setlocale: LC_ALL: cannot change locale …
same environment, stdout only            → connect
```

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 0

---

## NFR Assessment

### Performance — PASS
No change.

### Reliability — CONCERNS
T364-QA-9; CR-2 advisory.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 62 (36 `colab_valid_name`, 26 `colab_config_safe`): 0 reproduced, 0 escaped. Records: `task.364.qa.4.security.run.json`, `task.364.qa.4.security-config-safe.run.json`.

### Maintainability — PASS
CR-3 cleanup.

---

## Code Review

**Correctness bugs (2):**
- [medium/medium] `scripts/colab/dev-up.sh:340`: merged stdout and stderr decide the branch → match on stdout only. **Reproduced by QA → T364-QA-9** (origin: code-review, reproduced by QA; confidence recorded unchanged).
- [low/low] `scripts/colab/run.sh:158`: the store is now read and named through its resolved path → keep the canonical path for the lock key only. Not reproduced; advisory.

**Cleanups (1):**
- [low] `tests/test-colab-workstation.test.js:477`: the test title says the block writes, but the test only prints it.

Boundary: `boundary: true`; `probes_executed: 62`, `escaped: 0`.

Mutation proofs (qa-fix cycle 3, each reverted):
- mutation-proven: every state given the hint → `dev-up: a state --apply would refuse gets ssh-config's own reason, not the --apply hint` → covered
- mutation-proven: the `realpath` fallback dropped → `ssh-config: where realpath has no -m, a store is hashed as typed and the block still writes` → covered
- mutation-proven: an inline default store in run.sh → a runner lock test → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Colab suites (`CI=true`, `colab` off `PATH`) | 102/102, 0 skipped |
| `ci:fast` on the LAN server at `64b6a62d2` | 9879 tests, 9876 pass, 0 fail, 3 skipped; tmp-leak ratchet ok |

---

## Test Artifacts

### Test Commands Executed
```bash
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.364
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1066
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:scripts/colab/colab-lib.sh#<fn>' --cases-file <cases> --record <task-dir>/task.364.qa.4.<name>.run.json --json
HOME=<tmp> [LC_ALL=xx_XX.UTF-8] bash scripts/colab/ssh-config.sh --check --host colab-dev --session agent-skills --identity <key> 2>&1   # T364-QA-9
```

---

## Recommendations

### Immediate Actions (Blocking)
1. T364-QA-9: match the state word on stdout only.

### Short-term Actions (Non-Blocking)
1. CR-2: keep the canonical store for the lock key only.
2. CR-3: make the fallback test apply and check the block.
3. File the follow-up task for the live push and Drive checks.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding, no high; reliability CONCERNS.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T364-QA-9 fixed.
