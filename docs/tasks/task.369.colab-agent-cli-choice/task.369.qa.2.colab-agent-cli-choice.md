# QA Report: Task 369 - Let colab-workstation install a choice of agent CLIs

**Task**: [task.369.colab-agent-cli-choice.md](./task.369.colab-agent-cli-choice.md)
**Gate File**: [task.369.gate.2.colab-agent-cli-choice.yml](./task.369.gate.2.colab-agent-cli-choice.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: CONCERNS

---

## Re-Review Context

Previous gate: [gate 1](./task.369.gate.1.colab-agent-cli-choice.yml), CONCERNS 80, three findings. Fix commit `748659109`.

| Gate 1 finding | Status | Evidence |
| --- | --- | --- |
| T369-CR-1: a shape refusal in the resolver also stops `dev-down.sh` | ⚠️ PARTIAL | Lists, space-separated names and both keys are now recorded as `COLAB_AGENTS_SOURCE=invalid`, and case 11 holds that dev-down still reaches `colab stop`. A non-boolean `installAgy` still returns 2 and stops dev-down (T369-QA2-CR-1). |
| T369-CR-2: the awk tier reads a same-indent list as unset | ✅ FIXED | `samelist` on awk gives SOURCE invalid. Case 8 holds this; mutation m12 reverted it and case 8 went red. |
| T369-CR-3: substring name check in `dev-up.sh` | ✅ FIXED | `--agent "claude codex"` now gives rc 2 "unknown agent". Case 6 holds this; mutation m11 reverted it and case 6 went red. |

## New Findings This Cycle

- **[medium]** `skills/colab-workstation/scripts/resolve-colab-config.sh:208`: a non-boolean `colab.installAgy` still returns 2 from the resolver, so dev-down stops. Record it as an agent error instead (T369-QA2-CR-1).
- **[medium]** `skills/colab-workstation/scripts/resolve-colab-config.sh:181`: on awk, a YAML anchor anywhere in the file makes `dev-up.sh` refuse even with no `colab.agents`. Treat `__UNSUPPORTED__` as an agent error only when `colab:` has an `agents:` line (T369-QA2-CR-2).
- **[low]** `docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md`: § 3 and the lists/both-keys criterion still describe the design before cycle 1. Rewrite § 3 and cite case 11 (T369-QA2-DOC-1).

---

## Executive Summary

Cycle 1 fixed two of gate 1's three findings outright: the same-indent list and the exact name check. The third is fixed for every agent setting except a non-boolean `installAgy`. All twelve mutations, the eight in § 8, the bootstrap check and the three cycle-1 fixes, each turned a committed test red, so criterion 12 is now met. The cycle-2 refute pass found two medium defects in the resolver, and QA reproduced both by running the code with controls. One of them (CR-2) is new in this branch.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (T369-QA2-CR-1 and T369-QA2-CR-2 fixed)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (5/5 ticked)
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1075)

### Testing Approach

- [x] Automated Testing (unit)
- [x] Regression Testing
- [x] Security Review (boundary probe)
- [x] Code Review (cycle-2 refute pass)

### Review Methodology

Direct tools, plus one read-only Explore subagent for the diff review. Cycle 2 always gets a full refute pass, so the scope was unscoped: the whole `origin/develop...HEAD` diff, 20 files, reviewed with the REFUTE directive. The reviewer was dispatched at 14:20Z and returned after 101208 ms, per its completion notice. Diff review: code review. `SAFETY_REPROBE=false` (gate 1 security was PASS, measured).

Re-review scope: unscoped (cycle 2 refute pass)

Mutations ran in twelve scratch worktrees at `HEAD` (`git worktree add --detach`), so the working tree was never mutated. All twelve worktrees were removed afterwards, and `git status --porcelain` is unchanged.

Step 4b: `skills/colab-workstation/SKILL.md` changed. It has 5 bash blocks, all refused as mutating. The one changed block was not executed (`changed-blocks-not-executed`). It calls `dev-up.sh`, whose argument handling is covered by cases 6, 9 and 11.

CI on 748659109ae7: 1 failed (0 pre-existing), first read. The red job is `test`, which died in `apt-get update`: "Failed to fetch https://packages.microsoft.com/ubuntu/26.04/prod/dists/resolute/InRelease 403 Forbidden", exit 100. That is before any repository code ran. A rerun of the failed job was requested. Second read, just before the gate: `CI on 748659109ae7: pending`. Nothing goes in the gate; `/finalise` gates CI on the final commit.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: agent table in bootstrap.sh | PASS | Verified | cases 1-6; mutations m1, m2, m3, m9 |
| Phase 2: colab.agents in resolve-colab-config.sh | CONCERNS | Partial | T369-QA2-CR-1, T369-QA2-CR-2 |
| Phase 3: dev-up.sh precedence and validation | PASS | Verified | cases 6, 9, 11; mutations m5, m6, m10, m11 |
| Phase 4: SKILL.md question | PASS | Verified | case 12; mutation m8 |
| Phase 5: docs and this repo's config | PASS | Verified | T369-QA2-DOC-1 is in the task doc, not the shipped docs |

**Overall Phase Completion**: 4/5 phases passed without findings.

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| 1-2 | Each agent installs its CLI, profile, hook and stamp; claude has no alias, codex has `codexd`, agy unchanged | cases 1-3; m1, m2, m3 | PASS |
| 3 | A stamped VM is not reinstalled | case 4; m3 | PASS |
| 4 | Unknown names, lists, `none` with a name, both keys: exit 2 before ssh | cases 6, 9, 11 (lists and both keys now in case 11, run against dev-up with no ssh); m4, m5, m7, m11, m12 | PASS (evidence re-mapped: T369-QA2-DOC-1) |
| 5 | An unknown name does not stop dev-down or `--print` | case 11 for `agents: nosuch` and seven refused shapes; m10 | PASS. The criterion names an unknown name. The adjacent `installAgy` hole is T369-QA2-CR-1 |
| 6 | SKILL.md asks only when unset, options from `--list-agents` | case 12; m8 | PASS |
| 7 | No new network call when nothing is configured | case 9 (unset form) | PASS |
| 8 | A warm VM runs no installer | cases 4-5 (live VM deferred) | PASS |
| 9 | `npm run test:remote` passes, and `CI=true` for the colab file | `CI=true` both colab files: 73/73 at this head. `test:remote` was run at this tree in qa-fix cycle 1: 9925/9930, and the 2 failures (`tests/test-colab-runner.test.js:1286, :1646`) also fail on `origin/develop` from a directory named `work` | CONCERNS (pre-existing) |
| 10 | shellcheck clean | `shellcheck -S warning skills/colab-workstation/scripts/*.sh`, rc 0 | PASS |
| 11 | quick_validate passes | `quick_validate.py` ✓; `npm run validate -- skills/colab-workstation/` ✓ | PASS |
| 12 | `bundle:check` passes; every § 8 mutation turned a test red, recorded in the QA report | `bundle:check` ✅ 130 skills, 0 problems. Mutation record below: 12 of 12 `covered` | PASS |
| 13-14 | CHANGELOG and configuration/runbook docs | `changelog-cites.sh task.369` → `(task 369)`; docs read | PASS |

**Criterion 12, mutation record.** QA ran each mutation in its own scratch worktree at `748659109`, with one edit applied by the file tool. The command was `CI=true command node --test --test-reporter=tap skills/colab-workstation/tests/colab-workstation.test.js`; the baseline at this head was 32/32. Every mutation went red in a committed test:

```text
mutation-proven: m1 drop codex's alias (bootstrap.sh:63 AGENT_ALIAS='')              → case 2: --agent codex writes the codexd alias → covered
mutation-proven: m2 give claude an alias (bootstrap.sh:56)                           → case 1: --agent claude installs from the table with no auto-approve alias → covered
mutation-proven: m3 rename agy's stamp (bootstrap.sh:347 bootstrap-agent-$name)      → cases 3, 4 (and 1, 2, the legacy agy test) → covered
mutation-proven: m4 skip the strict reader (resolver :177 list arm never matches)    → case 8: colab.agents string forms, the legacy key, and the refused shapes → covered
mutation-proven: m5 accept none with a name (dev-up.sh:183)                          → case 9: dev-up.sh precedence → covered
mutation-proven: m6 drop --no-install-agy removal (dev-up.sh:192)                    → case 9: dev-up.sh precedence → covered
mutation-proven: m7 validate names in the resolver (return 2 on an unknown name)     → case 11: a bad agent setting stops dev-up.sh only (and case 6 local side) → covered
mutation-proven: m8 type agent names into SKILL.md step 3                            → case 12: SKILL.md's Start / Attach step reads the names from --list-agents → covered
mutation-proven: m9 remove bootstrap.sh's own unknown-agent check                    → case 6 (VM side): bootstrap.sh refuses an unknown agent → covered
mutation-proven: m10 dev-up ignores COLAB_AGENTS_ERROR (dev-up.sh:173)               → case 11 → covered
mutation-proven: m11 substring name check restored (dev-up.sh:207)                   → case 6 (local side): dev-up.sh refuses an unknown agent → covered
mutation-proven: m12 same-indent list check disabled (resolver :100 return 1)        → case 8 → covered
```

m3 also turned cases 1 and 2 red, and the legacy `--install-agy` test, because every agent's stamp name comes from the same line. This is an expected wider red, not `wrong-test-red`: case 3 and case 4, the predicted tests, are among them.

Criteria drift: `criteria-drift.js` → clean (base: reviewed-blob). Boundary signals in the criteria: none. CHANGELOG: `changelog-cites.sh task.369` → `(task 369)`.

---

## Breaking Changes Validation

### Breaking Change: this repo's `colab:up` no longer installs agy by default

Documented: Yes (CHANGELOG, `skills-config.yaml` comment)
Migration Path Provided: Yes (`--agent agy`, or `colab.agents: agy`; `installAgy` still read)
Migration Tested: Yes (case 9 legacy form; the `--install-agy` test)
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: a non-boolean `installAgy` still stops `dev-down.sh` (T369-QA2-CR-1)**
- **Severity**: MEDIUM
- **Category**: Reliability
- **Observation**: `installAgy: maybe` → resolver rc 2 on both tiers, and `dev-down.sh` exits 2 before `colab stop`.
- **Impact**: A typo in the legacy agent key keeps a VM running and spending compute units. That is the outcome case 11 was written to prevent.
- **Recommendation**: Record it as `COLAB_AGENTS_ERROR` (SOURCE invalid) and add it to `REFUSED_AGENT_SHAPES`.
- **Priority**: P1

**Issue: an anchored config makes `dev-up.sh` refuse on the awk tier only (T369-QA2-CR-2)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: A file with an anchor and no `colab.agents` key gives SOURCE invalid on awk and unset on python. `dev-up.sh --agent claude` then exits 2 on awk.
- **Impact**: Whether the workstation starts depends on which reader tier the host has.
- **Recommendation**: Count `__UNSUPPORTED__` as an agent error only when `colab:` has an `agents:` line.
- **Priority**: P1

### LOW Severity Issues (1)

T369-QA2-DOC-1: the task document's § 3 and the lists/both-keys criterion evidence describe the design before cycle 1.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS

No installer runs on a warm VM, and nothing is fetched when no agent is configured (cases 4, 5, 9).

### Reliability — CONCERNS

T369-QA2-CR-1 (dev-down stops on a non-boolean `installAgy`) and T369-QA2-CR-2 (the result depends on the reader tier).

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 84
- **Escaped**: 0
- **Boundary**: true. `bootstrap.sh --agent` was probed again at this head with the shell-exec corpus, the cycle-1 agent-name cases, and three new cases: `claude codex`, a tab-joined pair, and ` claude` with a leading space. Every hostile case was rejected and agy, claude and codex were accepted. Record: `task.369.qa.2.security.run.json`. The probe reaches `bootstrap.sh`'s check, not `dev-up.sh`'s exact-equality loop; that loop is held by case 6 and mutation m11.

### Maintainability — PASS

One table is the single source of agent names, `dev-up.sh` reads it through `--list-agents`, and shellcheck and `bundle:check` are clean.

---

## Code Review

**Correctness bugs (2):**

- [medium/high] `skills/colab-workstation/scripts/resolve-colab-config.sh:208`: a bad `colab.installAgy` still returns 2, so dev-down, run, ssh-config and as-colabrunner stop. Record it as an agent error. Promoted: T369-QA2-CR-1.
- [medium/medium] `skills/colab-workstation/scripts/resolve-colab-config.sh:181`: on awk, `__UNSUPPORTED__` is file-wide, so an anchor anywhere makes dev-up refuse with no `colab.agents` set. Error only when `colab:` has `agents:`. Promoted as a QA-reproduced finding: T369-QA2-CR-2 (origin: code-review, reproduced by QA; reviewer confidence medium, unchanged).

**Cleanups (0)**

Both anchors were checked with `finding-anchors.js --rev HEAD` → ok.

**Reproductions (QA, by execution against the committed tree, with controls):**

```text
installAgy: maybe        --print  python rc=2  awk rc=2  "✗ colab.installAgy must be true or false, got 'maybe'"   → CR-1
installAgy: maybe        dev-down.sh (stub colab)  rc=2, same message, no colab call                             → CR-1
installAgy: true         --print  rc=0 COLAB_AGENTS_SOURCE=legacy on both tiers                                  (control)
anchor + merge key, no agents:   --print  python SOURCE=unset   awk SOURCE=invalid                               → CR-2
anchor + merge key, no agents:   dev-up.sh --agent claude (awk)  rc=2 "uses YAML this reader cannot parse safely" → CR-2
plain colab: session only:       dev-up.sh --agent claude (awk)  reached the colab sign-in preflight (stub)      (control)
```

**Provenance (5b).** On `origin/develop`, checked out in a scratch worktree:
- `installAgy: maybe` → rc 2, the same as now. The task makes `installAgy` the legacy spelling of `colab.agents`. Its shipped text (SKILL.md line 39, the CHANGELOG entry and the Implementation Summary) says only `dev-up.sh` refuses a bad agent setting. So the defect class is in scope, and CR-1 marks the task unfinished rather than pre-existing.
- The anchored file → rc 0, `COLAB_INSTALL_AGY=false`. CR-2 is new in this branch.

**Population (CR-1).** Every non-zero return in the resolver (`grep -n -E 'return [1-9]|exit [1-9]'`) was classified. Only lines 208-209 (`installAgy`) concern an agent setting. The other refusals cover bootstrapHook, the repository root and slug, the reader, a malformed file, session, host, remoteDir, installCommand, defaultRunScript and argument parsing. All of them predate this task and are not agent settings.

Mutation proofs: 12 of 12 `covered`. See the criterion 12 record above. Three of them (m10, m11, m12) guard cycle 1's fixes.

**Boundary.** `boundary: true`; `probes_executed: 84`, `escaped: 0` (copied from `task.369.qa.2.security.run.json` `totals`).

---

## Regression Testing

| Area | Result |
| --- | --- |
| `skills/colab-workstation/tests/colab-workstation.test.js` + `tests/test-colab-workstation.test.js` | PASS, 73/73 under `CI=true` at `748659109` |
| legacy `--install-agy` / `installAgy: true` path | PASS (control above, and the `--install-agy` test) |
| `npm run test:remote` full `ci:fast` (qa-fix cycle 1, same tree) | 2 failures in `tests/test-colab-runner.test.js`, pre-existing (checkout-name assumption) |

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test --test-reporter=tap skills/colab-workstation/tests/colab-workstation.test.js tests/test-colab-workstation.test.js   # 73/73
shellcheck -S warning skills/colab-workstation/scripts/*.sh                                                       # rc 0
python3 skills/create-skill/scripts/quick_validate.py skills/colab-workstation                                    # ✓
npm run validate -- skills/colab-workstation/                                                                     # ✓
npm run bundle:check                                                                                              # 130 skills, 0 problems
command node .agents/skills/qa-task/references/security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --cases-file .claude/state/agent-cases-2.json --fake-gh .claude/state/fakegh --repo-root "$(git rev-parse --show-toplevel)" --record docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.2.security.run.json --json   # 84 executed, 0 escaped
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1075                                       # 1st: 1 failed (apt 403); 2nd: pending
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T369-QA2-CR-1: record a non-boolean `installAgy` as an agent error.
2. Fix T369-QA2-CR-2: `__UNSUPPORTED__` counts only when `colab.agents` is present.

### Short-term Actions (Non-Blocking)

1. Fix T369-QA2-DOC-1 in the same cycle.
2. File a bug for the two `tests/test-colab-runner.test.js` failures under a checkout directory not named `agent-skills`.
3. Run the live-VM check once the owner agrees to the compute cost.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings (rule 2) and a reliability CONCERNS.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T369-QA2-CR-1 and T369-QA2-CR-2 fixed.

---

**QA Report**: co-located at `task.369.qa.2.colab-agent-cli-choice.md`
**Gate File**: co-located at `task.369.gate.2.colab-agent-cli-choice.yml`
**Next Steps**: `/qa-fix` for the three findings, then QA cycle 3.
