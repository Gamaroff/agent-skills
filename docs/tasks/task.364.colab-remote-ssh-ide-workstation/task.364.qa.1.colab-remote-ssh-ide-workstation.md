# QA Report: Task 364 - Remote IDE and agent workstation over colab ssh

**Task**: [task.364.colab-remote-ssh-ide-workstation.md](./task.364.colab-remote-ssh-ide-workstation.md)
**Gate File**: [task.364.gate.1.colab-remote-ssh-ide-workstation.yml](./task.364.gate.1.colab-remote-ssh-ide-workstation.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-12
**Testing Completed**: 2026-12-12
**Gate Status**: CONCERNS

---

## Executive Summary

QA reviewed PR #1066 at `26104cd8e` against the task's success criteria. The evidence: offline tests (35 workstation and 62 runner tests), the full `ci:fast` and `eval:all` suites, PR CI, a probe of every caller-supplied input, and three live Colab runs. The workstation works end to end on a real VM. QA reproduced one defect: different spellings of one `--colab-config` path give different ControlPath sockets. Separately, one criterion over four archives is tested for one, and two live checks need the owner.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (Progress Tracking 6/6 phases ticked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1066, OPEN, MERGEABLE)

### Testing Approach

- [x] Manual Testing (live Colab acceptance runs)
- [x] Automated Testing (unit, integration with real `ssh` and `git`)
- [x] Performance Testing (live timings)
- [x] Regression Testing (`ci:fast`, `eval:all`, `test:colab` suite)
- [x] Security Review (probe engine, 62 executed)
- [x] Code Review (diff reviewer, Step 3b)

### Review Methodology

Direct tools plus one read-only diff reviewer (Explore), first review, whole branch diff (`origin/develop...HEAD`, 3039 lines). Dispatched 2026-12-12T03:40:55Z, returned 1266579 ms later (completion notice `duration_ms`). Diff review: code review. Anchors checked with `finding-anchors.js --rev HEAD`: all three `ok`.

CI on 26104cd8ee84: green

Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed; the new guide is a contributor doc).

Standards-named validation: `npm run validate` applies to changed skills, and none changed. `lint:shell`, `lint:secrets` and `format:check` ran clean in Step 3 (implementation report).

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 0: prerequisite and live channel probe | PASS | Verified live | 6 channels over one master, 0 lines mentioning 429, VM stopped |
| Phase 1: ssh-config classifier and writer | PASS | Verified | Six-state classifier, atomic 0600 writes, round trip; `ssh -G` effective values |
| Phase 2: workstation extensions and Drive | CONCERNS | Partial | Cache-hit test covers jq only (T364-QA-2); Drive not run live (T364-QA-3) |
| Phase 3: provisioner | CONCERNS | Verified live | Socket hash spelling defect (T364-QA-1) |
| Phase 4: teardown guard and tests | PASS | Verified live + 6 mutations | Refusal rc 3 live; every mutation turned its own test red |
| Phase 5: package scripts and docs | PASS | Verified | Scripts, guide, links, CHANGELOG |

**Overall Phase Completion**: 4/6 phases passed; 2 with concerns

---

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| Self-rewriting SSH config idempotence | `ssh-config` tests (round trip across fixtures); live: second `--apply` → `already-configured` | PASS |
| Multiplexed workstation provisioning | Live acceptance-364 step 1: session made, bootstrap, gh + tmux, full clone, `.agents/skills` link, `npm install`, rc 0 | PASS |
| 6-channel multiplexing without HTTP 429 | Live probe and acceptance-364 step 2: six answers each, 0 lines mentioning 429 | PASS |
| Managed values take effect | Test runs the real `ssh -G` on a config whose `Host *` sets `ForwardAgent yes` | PASS |
| Connecting never creates a VM | Test with the real `ssh` and a stub `colab` (status asked, no `--proxy-mode`); live step 8: `ssh` rc 255, no acc-364 session | PASS |
| Fail-closed teardown guard | Six mutations red; live step 6: rc 3 with the file listed, `colab status` rc 0 | PASS |
| Tests run as non-root on the VM | Live step 4: `ci:fast` 9874 tests, 0 fail, rc 0; acceptance-364b: `uid=1001 user=colabrunner`, uncommitted marker present in the copy, checkout owner still root | PASS |
| Opt-in, secret-free credential wiring | `dev-up: --gh-auth sends the token on stdin only…` and `…a set GH_TOKEN is not sent…` (offline) | PASS (offline); live push unrun — T364-QA-3 |
| Optional Drive cache and graceful degradation | Offline Drive tests (`with Drive mounted…`, `archives downloaded before Drive was mounted…`, `without Drive…`); live: the not-mounted notice printed and the run succeeded | PASS (offline + live degradation); live Drive unrun — T364-QA-3 |
| Warm re-run in one fetch pass | Live step 3: both stamps valid, `git fetch --all --tags` only, 8 s | PASS |
| Warm install from cache: zero curl for node, jq, shellcheck and gh | `bootstrap: a cached archive with the right checksum installs with no download` seeds jq only | **UNVERIFIED for node, shellcheck, gh** — T364-QA-2 |
| lint:shell at warning | Step 3: 162 scripts clean | PASS |
| lint:secrets, format:check, npm test, eval:all exit 0 | Step 3 on the LAN server; PR CI green at `26104cd8e` | PASS |
| Six fault-injection mutations | Implementation report, one test red per mutation | PASS |
| Zero leaked temporary files | `tmp-leak: ratchet ok` (LAN and VM runs) | PASS |
| task.363 suite stays green | `test-colab-runner.test.js` 62/62; in `ci:fast` | PASS |

Criteria drift: `clean` (base: reviewed-blob). CHANGELOG: `cites (task 364)`. Boundary signals in the criteria: `never`, `Fail-closed`.

---

## Breaking Changes Validation

None. `npm run test:colab` (`run.sh`) is unchanged. **Overall**: PASS (N/A).

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (3)

**T364-QA-1: one Colab config, several sockets**
- **Category**: Functional / reliability
- **Observation**: `ssh-config.sh --print --colab-config` given `/w/cfg/s.json`, `/w/cfg/./s.json` and `/w/cfg/../cfg/s.json` (one file) prints ControlPaths `cm-agent-skills-855f4347`, `-2755d40c` and `-ae1b154c`. Control: the first spelling again prints `855f4347`.
- **Impact**: an IDE and `colab:up` given different spellings use two masters (toward Colab's connection limit), and `colab:down` closes a socket the IDE is not on.
- **Recommendation**: canonicalise the path once in `colab-lib.sh` (also clears cleanup CR-3), plus a test.

**T364-QA-2: cache criterion tested for one of four archives**
- **Category**: Coverage
- **Observation**: the cache-hit test seeds `jq-1.7.1-linux-amd64` only; the criterion names node, jq, shellcheck and gh.
- **Recommendation**: seed all four in the test and assert no `curl` call.

**T364-QA-3: two live checks unrun**
- **Category**: Coverage (live)
- **Observation**: the `--gh-auth` push from the VM and the Drive observation-log run have not been done. The agent does not handle a GitHub token, and `colab drivemount` needs browser consent.
- **Recommendation**: owner runs them, or moves them to a follow-up with an approved edit.

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 3, LOW: 0

---

## NFR Assessment

### Performance — PASS
Cold `colab:up` 80 s, warm 8 s. `ci:fast` on the VM as `colabrunner` 1787 s.

### Reliability — CONCERNS
Teardown fails closed live and offline. T364-QA-1 can split one session across two masters.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 62 (36 `colab_valid_name`, 26 `colab_config_safe`; bash and zsh), 0 reproduced, 0 escaped
- Every `--session`, `--host` and `--colab-config` value passes through these two predicates before it reaches the ssh config or the ProxyCommand. Hostile cases include command and backtick substitution, quotes, `%` tokens, newlines and CR, a trailing newline, non-ASCII letters and leading `-`/`.`. All were refused, and the legitimate cases were accepted. Run records: `task.364.qa.1.security.run.json`, `task.364.qa.1.security-config-safe.run.json`.

### Maintainability — PASS
shellcheck clean; one duplicated helper (CR-3).

---

## Code Review

**Correctness bugs (2):**
- [medium/low] `scripts/colab/colab-lib.sh:159` — socket hash over the unnormalised config path → canonicalise first. **Reproduced by QA → T364-QA-1** (origin: code-review, reproduced by QA; confidence recorded unchanged).
- [low/low] `scripts/colab/dev-up.sh:242` — a master slower than 5 s is treated as dead and closed (dev-down allows 10 s) → share one probe. Not reproduced (needs a slow live tunnel); advisory, in `recommendations.future`.

**Cleanups (1):**
- `scripts/colab/dev-up.sh:62` — `absolute_path` copied into dev-up, dev-down, ssh-config and run.sh → one copy in `colab-lib.sh`.

Boundary: `boundary: true`. The criteria signal it, and `colab_valid_name` and `colab_config_safe` are predicates whose `false` refuses the run. Probed with the `shell-fn:` form: `probes_executed: 62`, `escaped: 0`.

Mutation proofs: no fix was made this cycle. The six audit mutations from Step 3 stand: each check removed in turn turned its own `dev-down` test red, then was reverted.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `npm run test:colab` (`tests/test-colab-runner.test.js`) | PASS 62/62 |
| Full `ci:fast` (LAN server, and on the VM) | PASS, 0 failures |
| `eval:all` | PASS |
| PR CI at `26104cd8e` | green |

---

## Test Artifacts

### Files Reviewed
`scripts/colab/{ssh-config,dev-up,dev-down,as-colabrunner,audit-unsaved,bootstrap,colab-lib}.sh`, `tests/test-colab-workstation.test.js`, `docs/contributing/colab-remote-dev.md`, `package.json`, `CHANGELOG.md`.

### Test Commands Executed
```bash
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.364
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:scripts/colab/colab-lib.sh#colab_valid_name' --cases-file <cases> --record <task-dir>/task.364.qa.1.security.run.json --json
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'shell-fn:scripts/colab/colab-lib.sh#colab_config_safe' --cases-file <cases> --record <task-dir>/task.364.qa.1.security-config-safe.run.json --json
bash scripts/colab/ssh-config.sh --print --colab-config <three spellings of one file>   # T364-QA-1 reproduction
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1066
```

### Live acceptance runs
Recorded in full in the implementation report, section "Step 5 — QA, live evidence": the Phase 0 probe, `acceptance-364` (steps 0–8, rc 0) and `acceptance-364b` (uncommitted edit in the colabrunner copy, rc 0). No session was left running.

### Coverage Report
Not instrumented (shell scripts); behaviour coverage per criterion is in the table above.

---

## Recommendations

### Immediate Actions (Blocking)
1. T364-QA-1 — canonicalise the config path before hashing.
2. T364-QA-2 — extend the cache-hit test to all four archives.
3. T364-QA-3 — owner: run the push and Drive checks, or descope them with approval.

### Short-term Actions (Non-Blocking)
1. CR-2 — one shared liveness probe.
2. CR-3 — one `absolute_path`.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: three medium findings, no high; every NFR passes except reliability (T364-QA-1).
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T364-QA-1 and T364-QA-2 fixed; T364-QA-3 run or descoped by the owner.

---

**QA Report**: co-located at `task.364.qa.1.colab-remote-ssh-ide-workstation.md`
**Gate File**: co-located at `task.364.gate.1.colab-remote-ssh-ide-workstation.yml`
**Next Steps**: `/qa-fix` for T364-QA-1 and T364-QA-2; owner decision on T364-QA-3.
