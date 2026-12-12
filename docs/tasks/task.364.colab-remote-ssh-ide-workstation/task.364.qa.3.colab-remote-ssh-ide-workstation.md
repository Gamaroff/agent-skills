# QA Report: Task 364 - Remote IDE and agent workstation over colab ssh (cycle 3)

**Task**: [task.364.colab-remote-ssh-ide-workstation.md](./task.364.colab-remote-ssh-ide-workstation.md)
**Gate File**: [task.364.gate.3.colab-remote-ssh-ide-workstation.yml](./task.364.gate.3.colab-remote-ssh-ide-workstation.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-12
**Testing Completed**: 2026-12-12
**Gate Status**: CONCERNS

---

## Executive Summary

This is the re-review of PR #1066 at `4ea9fa30a`. All three cycle 2 findings are fixed. The scoped re-review found two new defects, and QA reproduced both. First, the `colab:up` connect hint is offered on ssh-config states that `--apply` refuses. Second, the spelling test fails wherever `realpath` has no `-m`.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T364-QA-4: default store, two sockets | ✅ FIXED | `colab_store_path`; the default-store assertions go red under mutation |
| T364-QA-5: the hint drops the run's options | ✅ FIXED | The printed hint, run through bash, configures the block; a new edge in the same hint is T364-QA-7 |
| T364-QA-6: spellings normalised before the script | ✅ FIXED | Concatenated spellings; with `realpath` removed, 7 spellings give 6 sockets |

## New Findings This Cycle

- **[medium]** `scripts/colab/dev-up.sh:338`: the `--apply` hint prints for every non-zero `--check` result, including the exit 2 states that `--apply` refuses → print it only on exit 1 (T364-QA-7)
- **[low]** `tests/test-colab-workstation.test.js:447`: the spelling test holds only where `realpath -m` works → skip it where `-m` does not work, and assert the fallback (T364-QA-8)

---

## Testing Scope

### Review Methodology

Re-review, cycle 3. One read-only Explore reviewer ran over the files changed since gate 2's head (`git diff origin/develop...HEAD` limited to `colab-lib.sh`, `dev-up.sh`, `run.sh` and the workstation tests, 1805 lines). It was dispatched at 2026-12-12T04:59:19Z, and its completion notice gave `duration_ms` 87960. Diff review: code review. The anchors were checked with `finding-anchors.js --rev HEAD`, and all three read `ok`.

Re-review scope: files changed since gate 2 (head e1c2eaef5ef4; 11 files, 4 of them code) — default

CI on 4ea9fa30a0c3: pending

Step 4b: not applicable — the change set has no runnable prose.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0 | PASS | Verified live (cycle 1) | |
| Phase 1: ssh-config | PASS | Verified | |
| Phase 2: workstation and Drive | PASS | Verified | |
| Phase 3: provisioner | CONCERNS | Verified | T364-QA-7 |
| Phase 4: teardown guard | PASS | Verified | |
| Phase 5: scripts and docs | PASS | Verified | |

**Overall Phase Completion**: 5/6 passed, 1 with concerns

---

## Success Criteria Verification

The cycle 2 table stands. The "one master per session" criterion now passes: the default store, whether named or left implicit, gives one socket. Criteria drift is `clean` (base: reviewed-blob). CHANGELOG: `cites (task 364)`. Boundary signals: `never`, `Fail-closed`.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**T364-QA-7**: the hint is offered on states `--apply` refuses. Reproduced with a throwaway `HOME` and key:

```text
user 'Host colab-dev' stanza : --check rc=2 (unmanaged-host-conflict)   --apply rc=2 (refused)
control, no block            : --check rc=1 (absent)                    --apply rc=0 (applied)
```

dev-up prints the same `--apply` hint for both.

### LOW Severity Issues (1)

**T364-QA-8**: platform variance. With a `realpath` stub that refuses `-m` first on `PATH`, two spellings of one file give `afd8a574` and `26b2877c`. With the real `realpath`, both give `26b2877c`.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
No change.

### Reliability — CONCERNS
T364-QA-7.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 62 (36 `colab_valid_name`, 26 `colab_config_safe`), 0 reproduced, 0 escaped. Records: `task.364.qa.3.security.run.json`, `task.364.qa.3.security-config-safe.run.json`.

### Maintainability — PASS
T364-QA-8 (low); CR-3 cleanup (the default store path is written twice).

---

## Code Review

**Correctness bugs (2):**
- [medium/high] `scripts/colab/dev-up.sh:338`: the hint ignores the `--check` exit code → print `--apply` only on exit 1. **Reproduced by QA → T364-QA-7**.
- [low/medium] `tests/test-colab-workstation.test.js:447`: platform variance, `realpath -m`. **Reproduced by QA → T364-QA-8** (origin: code review, reproduced by QA; the reviewer's confidence is recorded unchanged).

**Cleanups (1):**
- [low] `scripts/colab/colab-lib.sh:157`: the default store path also appears in run.sh `STORE` → take `STORE` from `colab_store_path` (advisory).

Boundary: `boundary: true`; `probes_executed: 62`, `escaped: 0`.

Mutation proofs (qa-fix cycle 2, each reverted):
- mutation-proven: default substitution dropped → `ssh-config: one session store spelled several ways is one socket` → covered
- mutation-proven: bare `--apply` hint → `dev-up: the printed ssh-config command, run as printed, configures this run's session` → covered
- mutation-proven: `realpath` removed → the spelling test (6 sockets for 7 spellings) → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Colab suites (`CI=true`, `colab` off `PATH`) | 100/100 |
| `ci:fast` on the LAN server at `07c3502f6` | 9877 tests, 9873 pass, 1 fail (the new hint test needed a real `colab`; fixed in `4ea9fa30a` and calibrated against the old version) |

---

## Test Artifacts

### Test Commands Executed
```bash
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.364
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1066
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:scripts/colab/colab-lib.sh#<fn>' --cases-file <cases> --record <task-dir>/task.364.qa.3.<name>.run.json --json
HOME=<tmp> bash scripts/colab/ssh-config.sh --check|--apply --host colab-dev --session agent-skills --identity <key>   # T364-QA-7
PATH=<stub realpath>:$PATH bash -c 'source scripts/colab/colab-lib.sh; colab_workstation_socket s <path>'        # T364-QA-8
```

---

## Recommendations

### Immediate Actions (Blocking)
1. T364-QA-7: print the `--apply` hint only on `--check` exit 1.
2. T364-QA-8: make the spelling test record which `realpath` it ran against.

### Short-term Actions (Non-Blocking)
1. Take run.sh `STORE` from `colab_store_path`.
2. File the follow-up task for the live push and Drive checks.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one medium finding and one low, no high; reliability is CONCERNS.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T364-QA-7 and T364-QA-8 fixed.
