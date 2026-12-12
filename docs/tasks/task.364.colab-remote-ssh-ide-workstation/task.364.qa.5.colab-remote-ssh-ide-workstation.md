# QA Report: Task 364 - Remote IDE and agent workstation over colab ssh (cycle 5)

**Task**: [task.364.colab-remote-ssh-ide-workstation.md](./task.364.colab-remote-ssh-ide-workstation.md)
**Gate File**: [task.364.gate.5.colab-remote-ssh-ide-workstation.yml](./task.364.gate.5.colab-remote-ssh-ide-workstation.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-12
**Testing Completed**: 2026-12-12
**Gate Status**: PASS

---

## Executive Summary

This cycle re-reviewed PR #1066 at `26d3606ac`. T364-QA-9 is fixed: the `colab:up` connect branch now reads ssh-config's state from stdout only. No high or medium finding remains.

One low finding is open, and QA reproduced it (T364-QA-10). When ssh-config prints nothing on stdout, the displayed reason can be shell startup noise instead of ssh-config's own line. The branch taken is still right. Under the deterministic rules, a gate whose only open finding is low is a PASS. The finding stays in `top_issues` as a known residual, and it is also listed for follow-up.

This is the fifth gate, the last the loop's budget allows. No fix is made after it, so the code under review is exactly what this gate judged.

**Overall Assessment**: PASS
**Deployment Recommendation**: READY

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T364-QA-9: connect state read from stdout and stderr merged | ✅ FIXED | The state is read from stdout; the `BASH_ENV` noise test went red under the merged-capture mutation. A narrower edge in the empty-stdout fallback is T364-QA-10 |

## New Findings This Cycle

- **[low]** `scripts/colab/dev-up.sh:349`: when stdout is empty, the fallback shows the first non-blank stderr line, which can be shell noise → prefer the `✗`-marked line (T364-QA-10)

---

## Testing Scope

### Review Methodology

Re-review, cycle 5. One read-only Explore reviewer ran over the files changed since gate 4's head (`colab-lib.sh`, `dev-up.sh`, `run.sh` and the workstation tests; a 1919-line diff). It was dispatched at 2026-12-12T05:49:43Z, and its completion notice gave `duration_ms` 46329. Diff review: code review. The anchor was checked with `finding-anchors.js --rev HEAD`: `ok`.

Re-review scope: files changed since gate 4 (head 64b6a62d28b6; 4 code files) — default

CI on 26d3606ac755: pending

Step 4b: not applicable — no runnable prose in the change set.

Quality score: `100 − 20 × FAILs − 10 × CONCERNS`, counted over the NFR statuses as in gates 1–4. Each of those had one NFR at CONCERNS, giving 90. This gate has none, giving 100.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0 | PASS | Verified live (cycle 1) | |
| Phase 1: ssh-config | PASS | Verified | |
| Phase 2: workstation and Drive | PASS | Verified | |
| Phase 3: provisioner | PASS | Verified | T364-QA-10 (low) open |
| Phase 4: teardown guard | PASS | Verified | |
| Phase 5: scripts and docs | PASS | Verified | |

**Overall Phase Completion**: 6/6 passed

---

## Success Criteria Verification

The cycle 3 table stands. The criterion "one master per session" passes: the default store, whether named or left implicit, gives one socket. Criteria drift: `clean` (base: reviewed-blob). CHANGELOG: `cites (task 364)`. Boundary signals: `never`, `Fail-closed`.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

**T364-QA-10**: the empty-stdout fallback can show noise. Reproduced with a throwaway `HOME`, a key and an unreadable `~/.ssh/config`, using dev-up's own `sed`:

```text
BASH_ENV noise : bash: warning: injected
control        : ✗ …/.ssh/config is not a readable file
```

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
No change.

### Reliability — PASS
The connect branch is now decided by stdout alone. T364-QA-10 affects only the reason text shown in a rare state.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 62 (36 `colab_valid_name`, 26 `colab_config_safe`), 0 reproduced, 0 escaped. Records: `task.364.qa.5.security.run.json`, `task.364.qa.5.security-config-safe.run.json`.

### Maintainability — PASS
The default store is named once.

---

## Code Review

**Correctness bugs (1):**
- [low/high] `scripts/colab/dev-up.sh:349`: the empty-stdout fallback can show shell noise → prefer the `✗`-marked stderr line. **Reproduced by QA → T364-QA-10** (severity low; gate rules leave it non-blocking).

**Cleanups (0)**

Boundary: `boundary: true`; `probes_executed: 62`, `escaped: 0`.

Mutation proofs (qa-fix cycle 4, each reverted):
- mutation-proven: merged `2>&1` capture → `dev-up: a stderr line ahead of ssh-config's state word does not decide the connect line` → covered
- mutation-proven: empty stderr fallback → the same test → covered
- mutation-proven: raw `STORE` lock key → a runner lock test → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Colab suites (`CI=true`, `colab` off `PATH`) | 103/103, 0 skipped |
| `ci:fast` on the LAN server at `26d3606ac` | 9880 tests, 9877 pass, 0 fail, 3 skipped; tmp-leak ratchet ok |

---

## Test Artifacts

### Test Commands Executed
```bash
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.364
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1066
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:scripts/colab/colab-lib.sh#<fn>' --cases-file <cases> --record <task-dir>/task.364.qa.5.<name>.run.json --json
HOME=<tmp> [BASH_ENV=<noise>] bash scripts/colab/ssh-config.sh --check --host colab-dev --session agent-skills --identity <key> 2><err>   # T364-QA-10
```

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. T364-QA-10: prefer the `✗`-marked stderr line in the fallback, and add noise to the unreadable leg of the test.
2. One liveness probe; one `absolute_path`.
3. File the follow-up task for the live push and Drive checks.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no high or medium finding, and every NFR is PASS. One low finding is open and recorded.
**Quality Score**: 100/100

**Deployment Recommendation**: READY
