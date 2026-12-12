# QA Report: Task 364 - Remote IDE and agent workstation over colab ssh (cycle 2)

**Task**: [task.364.colab-remote-ssh-ide-workstation.md](./task.364.colab-remote-ssh-ide-workstation.md)
**Gate File**: [task.364.gate.2.colab-remote-ssh-ide-workstation.yml](./task.364.gate.2.colab-remote-ssh-ide-workstation.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-12
**Testing Completed**: 2026-12-12
**Gate Status**: CONCERNS

---

## Executive Summary

QA re-reviewed PR #1066 at `e1c2eaef5` after qa-fix cycle 1. All three cycle 1 findings are closed: two by code fixes, one by the owner's decision. The cycle 2 refute pass re-read the whole branch and found three new defects. Two are reproduced by execution: the CLI default store still gets a second socket when it is named explicitly, and the spelling test cannot see three of its five cases. The third is confirmed by reading: the `colab:up` connect hint drops the run's options.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T364-QA-1 one config, several sockets | ✅ FIXED | `realpath -m` in `colab_workstation_socket`; the symlink spelling turns the new test red under mutation. A neighbouring gap (the default store) is new finding T364-QA-4 |
| T364-QA-2 cache criterion covered jq only | ✅ FIXED | Four-archive test; the node, shellcheck and gh checksum mutations each turn it red |
| T364-QA-3 live push and Drive checks unrun | ✅ CLOSED (owner decision) | Moved to a follow-up task, approved by Lorien Gamaroff, 2026-12-12 |

## New Findings This Cycle

- **[medium]** `scripts/colab/colab-lib.sh:161`: with no `--colab-config` the store hashes as empty, while the explicit default store path hashes as itself, so one store gets two sockets → substitute the default path before hashing (T364-QA-4)
- **[medium]** `scripts/colab/dev-up.sh:339`: the connect hint omits `--session`, `--host`, `--colab-config` and `--identity` → build it from the `--check` call's options (T364-QA-5)
- **[low]** `tests/test-colab-workstation.test.js:438`: `path.join` normalises the `.`, `..` and `//` spellings before the script sees them → build them by concatenation and add a relative spelling (T364-QA-6)

---

## Testing Scope

### Review Methodology

Re-review, cycle 2. One read-only Explore reviewer ran a full-branch refute pass (`origin/develop...HEAD`, 3712 lines). It was dispatched at 2026-12-12T04:29:04Z and its completion notice gave `duration_ms` 56919. Diff review: code review. Anchors were checked with `finding-anchors.js --rev HEAD`, and all three were `ok`.

Re-review scope: unscoped (cycle 2 refute pass, whole branch diff)

CI on e1c2eaef5ef4: pending

Step 4b: not applicable — no runnable prose in the change set.

Standards-named validation: `npm run validate` applies to changed skills, and none changed. `shellcheck -S warning` and `format:check` were clean at the qa-fix step.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0 | PASS | Verified live (cycle 1) | |
| Phase 1: ssh-config | PASS | Verified | |
| Phase 2: workstation and Drive | PASS | Verified | Four-archive cache test |
| Phase 3: provisioner | CONCERNS | Verified | T364-QA-4, T364-QA-5 |
| Phase 4: teardown guard | PASS | Verified live + mutations | |
| Phase 5: scripts and docs | PASS | Verified | |

**Overall Phase Completion**: 5/6 passed, 1 with concerns

---

## Success Criteria Verification

The cycle 1 table stands, with these changes:

| Criterion | Evidence | Status |
| --- | --- | --- |
| Warm install from cache: zero curl for node, jq, shellcheck and gh | `bootstrap: cached node, jq, shellcheck and gh archives install with no download`; each of the node, shellcheck and gh mutations turned it red | PASS |
| Opt-in, secret-free credential wiring | Offline tests; the live push was moved to a follow-up by owner decision | PASS (offline) |
| Optional Drive cache and graceful degradation | Offline Drive tests and the live not-mounted notice; the live Drive run was moved to a follow-up | PASS (offline + live degradation) |
| Multiplexed provisioning (one master per session) | T364-QA-4: the default store, named two ways, gives two masters | CONCERNS |

Criteria drift: `clean` (base: reviewed-blob). CHANGELOG: `cites (task 364)`. Boundary signals: `never`, `Fail-closed`.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**T364-QA-4: default store, two sockets**: reproduced with a throwaway `HOME` and key:

```text
none:      cm-agent-skills-27e40673
explicit:  cm-agent-skills-728c41ad   (--colab-config $HOME/.config/colab-cli/sessions.json)
explicit2: cm-agent-skills-728c41ad   (control: same spelling, same socket)
other:     cm-agent-skills-e7ce2fbb
```

**T364-QA-5: connect hint drops the run options**: `dev-up.sh:335-339` passes `--host`, `--session`, `--identity` and `--colab-config` to `--check` but prints a bare `npm run colab:ssh-config -- --apply`.

### LOW Severity Issues (1)

**T364-QA-6: weak spelling test**: `node -e` prints `/d/cfg/s.json` for all three of `cfg/./s.json`, `cfg/../cfg/s.json` and `./cfg//s.json` joined to `/d`.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
No change since cycle 1.

### Reliability — CONCERNS
T364-QA-4 and T364-QA-5.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 62 (36 `colab_valid_name`, 26 `colab_config_safe`, bash and zsh), 0 reproduced, 0 escaped. Records: `task.364.qa.2.security.run.json`, `task.364.qa.2.security-config-safe.run.json`.

### Maintainability — PASS
T364-QA-6 (low).

---

## Code Review

**Correctness bugs (3):**
- [medium/medium] `scripts/colab/colab-lib.sh:161`: the default store gets two sockets → substitute the default path before `realpath -m`. **Reproduced by QA → T364-QA-4** (origin: code-review, reproduced by QA; confidence recorded unchanged).
- [medium/high] `scripts/colab/dev-up.sh:339`: the connect hint omits the run options → build the hint from the `--check` call's options. **→ T364-QA-5** (code_review_blocking).
- [low/high] `tests/test-colab-workstation.test.js:438`: `path.join` hides three of the five spellings → build them by concatenation. **Reproduced by QA → T364-QA-6**.

**Cleanups (0)**

Boundary: `boundary: true`; `probes_executed: 62`, `escaped: 0`.

Mutation proofs (made in qa-fix cycle 1, reverted each time; `git diff` then showed `bootstrap.sh` and `colab-lib.sh` unchanged except for the fix):
- mutation-proven: `realpath -m` line disabled → `ssh-config: one session store spelled several ways is one socket` → covered (through the symlink case only; see T364-QA-6)
- mutation-proven: node checksum argument corrupted → `bootstrap: cached node, jq, shellcheck and gh archives install with no download` → covered
- mutation-proven: shellcheck checksum argument corrupted → same test → covered
- mutation-proven: gh checksum argument corrupted → same test → covered

---

## Regression Testing

| Area | Result |
| --- | --- |
| Workstation + runner suites (`CI=true`, local) | 99/99 |
| `ci:fast` on the LAN server at `e1c2eaef5` | 9876 tests, 9873 pass, 0 fail, tmp-leak ratchet ok |

---

## Test Artifacts

### Test Commands Executed
```bash
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.364
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1066
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:scripts/colab/colab-lib.sh#<fn>' --cases-file <cases> --record <task-dir>/task.364.qa.2.<name>.run.json --json
HOME=<tmp> bash scripts/colab/ssh-config.sh --print [--colab-config <default store>]   # T364-QA-4
command node -e '<path.join of the three spellings>'                                     # T364-QA-6
```

---

## Recommendations

### Immediate Actions (Blocking)
1. T364-QA-4: one socket for the default store.
2. T364-QA-5: a connect hint that carries the run's options.
3. T364-QA-6: spelling cases that reach the script un-normalised.

### Short-term Actions (Non-Blocking)
1. Share one liveness probe; keep one `absolute_path` (cycle 1 advisories).
2. File the follow-up task for the live push and Drive checks.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium and one low finding, no high; reliability CONCERNS.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T364-QA-4, T364-QA-5 and T364-QA-6 fixed.
