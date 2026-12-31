# QA Report: Task 369 - Let colab-workstation install a choice of agent CLIs

**Task**: [task.369.colab-agent-cli-choice.md](./task.369.colab-agent-cli-choice.md)
**Gate File**: [task.369.gate.1.colab-agent-cli-choice.yml](./task.369.gate.1.colab-agent-cli-choice.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: CONCERNS

---

## Executive Summary

The agent table, the `--agent` flag and the `colab.agents` key work as specified: 73 tests pass, the checks are clean, and the VM-side name gate rejected every hostile input in 78 probe executions. The diff review found three defects, and QA reproduced each one by running the code. The resolver's config-shape refusals also stop `dev-down.sh` (CR-1). The awk reader misses a same-indent YAML list (CR-2). `dev-up.sh` lets one `--agent` value that contains a space past its name check (CR-3).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (CR-1 and CR-2 fixed)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (5/5 ticked)
- [x] Tests passing
- [x] Breaking changes documented (none to the CLI contract; `installAgy` kept as an alias)
- [x] Code on feature branch with open PR (#1075)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit)
- [x] Regression Testing
- [x] Security Review (boundary probe)
- [x] Code Review

### Review Methodology

Direct tools. This is a first review of a medium-risk task touching one skill, so no parallel agents were used. The Step 3b code review was one read-only Explore subagent (dispatched 2026-12-14T13:44:18Z, returned 87105 ms later per its completion notice). Diff review: code review.

Traceability: matrix from the pipeline's mapper (`.summaries/qa-traceability-matrix.md`), 14 criteria mapped.

Step 4b: `skills/colab-workstation/SKILL.md` changed. 5 bash blocks, all refused as mutating (`dev-up.sh`, `dev-down.sh` and `run.sh` reach `ssh`/`colab` and `rm -rf`, and `as-colabrunner.sh` writes). The one changed block was not executed (`changed-blocks-not-executed`). It calls `dev-up.sh`, whose argument handling is covered by cases 6, 7, 9 and 11.

CI on 7b20dc46659f: pending.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: agent table in bootstrap.sh | PASS | Verified | cases 1-5, 6 (VM side), 7 |
| Phase 2: colab.agents in resolve-colab-config.sh | CONCERNS | Partial | CR-1, CR-2 |
| Phase 3: dev-up.sh precedence and validation | CONCERNS | Partial | CR-3 |
| Phase 4: SKILL.md question | PASS | Verified | case 12 |
| Phase 5: docs and this repo's config | PASS | Verified | read against the source |

**Overall Phase Completion**: 3/5 phases passed without findings.

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| 1-2 | Each agent installs its CLI, profile, hook and stamp; claude has no alias, codex has `codexd`, agy unchanged | cases 1-3 | PASS |
| 3 | A stamped VM is not reinstalled | case 4 | PASS |
| 4 | Unknown names, lists, `none` with a name, both keys: exit 2 before ssh | cases 6, 8, 9; CR-2 (same-indent list read as unset on awk), CR-3 (spaced value passes dev-up) | CONCERNS |
| 5 | An unknown name does not stop dev-down or `--print` | case 11 holds for an unknown name; CR-1 shows a shape error does stop them | CONCERNS |
| 6 | SKILL.md asks only when unset, options from `--list-agents` | case 12; `SKILL.md` Start / Attach step read | PASS |
| 7 | No new network call when nothing is configured | case 9 (unset form) | PASS |
| 8 | A warm VM runs no installer | cases 4-5 (live VM deferred) | PASS |
| 9 | `npm run test:remote` passes, and `CI=true` for the colab file | colab files 73/73 under `CI=true`. `test:remote` red on 2 tests in `tests/test-colab-runner.test.js` that fail identically on `origin/develop` from a directory named `work` | CONCERNS (pre-existing) |
| 10 | shellcheck clean | `shellcheck -S warning` on the 3 scripts, rc 0 | PASS |
| 11 | quick_validate passes | `quick_validate.py skills/colab-workstation` ✓; `npm run validate -- skills/colab-workstation/` ✓ | PASS |
| 12 | `bundle:check` passes; every § 8 mutation turned a test red, recorded in the QA report | `bundle:check` ✅ 130 skills, 0 problems. Mutation record: not yet recorded here; see below | unverified |
| 13-14 | CHANGELOG and configuration/runbook docs | `changelog-cites.sh task.369` → cites (task 369); docs read | PASS |

**Criterion 12, mutation record.** The § 8 mutations were run during development (task Implementation Summary). This report does not credit them, because a development-time mutation is `dev-only`. CR-1 and CR-2 change the resolver the mutations target, so the full mutation record will be taken in cycle 2 against the fixed code and written into that cycle's QA report.

Criteria drift: `criteria-drift.js` → clean (base: reviewed-blob). Boundary signals in the criteria: none.

---

## Breaking Changes Validation

### Breaking Change: this repo's `colab:up` no longer installs agy by default

Documented: Yes (CHANGELOG, `skills-config.yaml` comment)
Migration Path Provided: Yes (`--agent agy`, or `colab.agents: agy`; `installAgy` still read)
Migration Tested: Yes (case 9 legacy form; the existing `--install-agy` test)
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: config-shape refusal blocks dev-down (T369-CR-1)**

- **Severity**: MEDIUM
- **Category**: Reliability
- **Observation**: with `agents: claude` and `installAgy: true` both set, `resolve-colab-config.sh --print` exits 2 on both tiers. `dev-down.sh` sources it with `|| exit $?`, so it exits before `colab stop`.
- **Impact**: a likely migration mistake leaves the VM running and spending compute units.
- **Recommendation**: record shape errors in the resolver. Only dev-up turns them into exit 2.

**Issue: awk tier misses a same-indent YAML list (T369-CR-2)**

- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: `colab:` / `agents:` / `- claude`, with the dash at the key's indent, is refused on python but reads as `COLAB_AGENTS_SOURCE=unset` (rc 0) on awk.
- **Impact**: on the awk tier the configured agents are silently ignored.
- **Recommendation**: detect a dash line after an empty `agents:` on the awk tier, and add the shape to case 8.

### LOW Severity Issues (1)

**T369-CR-3**: `dev-up.sh --agent "claude codex"` passes the substring name check and reaches the colab preflight. The VM's `bootstrap.sh` refuses it, but only after the VM is started.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS

No installer runs on a warm VM, and nothing is fetched when no agent is configured (cases 4, 5, 9).

### Reliability — CONCERNS

CR-1: a config-shape error stops `colab:down`.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 78
- **Boundary**: true. `bootstrap.sh --agent` is the VM-side allow-list for names that reach the install command line. It was probed with the shell-exec corpus plus agent-name cases (`shell-argv` form, `--argv ["--agent","{input}","--list-agents"]`, bash and zsh). Every hostile case was rejected, `agy`, `claude` and `codex` were accepted, and `totals.escaped` was 0. Record: `task.369.qa.1.security.run.json`. The first run, with the corpus alone, reported `rejects-every-input`, because the corpus has no valid agent name. The legitimate controls were added for that reason.

### Maintainability — PASS

One table is the single source of agent names, and `dev-up.sh` reads it through `--list-agents`.

---

## Code Review

**Correctness bugs (3):**

- [medium/high] `skills/colab-workstation/scripts/resolve-colab-config.sh:186`: shape refusals exit 2 in the resolver, which dev-down sources, so both-keys-set or a list blocks colab stop → record the error; only dev-up refuses. Promoted: T369-CR-1.
- [medium/high] `skills/colab-workstation/scripts/resolve-colab-config.sh:153`: a same-indent block list reads as unset on the awk tier → detect it. Promoted: T369-CR-2.
- [low/medium] `skills/colab-workstation/scripts/dev-up.sh:202`: substring name check lets a value containing a space pass → exact match. Promoted as a QA-reproduced finding: T369-CR-3 (origin: code-review, reproduced by QA; reviewer confidence medium, unchanged).

**Cleanups (0)**

**Reproductions (QA, by execution against the committed tree):**

```text
SKILLS_CONFIG_FILE=both.yaml      (agents: claude + installAgy: true)  python rc=2  awk rc=2   → CR-1
SKILLS_CONFIG_FILE=samelist.yaml  (agents:\n  - claude)                python rc=2  awk rc=0 COLAB_AGENTS_SOURCE=unset → CR-2
SKILLS_CONFIG_FILE=indlist.yaml   (agents:\n    - claude)              python rc=2  awk rc=2   (control)
SKILLS_CONFIG_FILE=ok.yaml        (agents: claude)                     python rc=0  awk rc=0   (control)
dev-up.sh --agent "claude codex"  → passed the name check; stopped at the colab sign-in preflight (stub colab) → CR-3
dev-up.sh --agent nosuch          → rc=2 "unknown agent 'nosuch' in --agent", no colab call (control)
```

Provenance: `origin/develop`'s resolver has no `agents` key (0 matches), so all three are new to this branch. All three anchors were checked: `finding-anchors.js` → ok.

Mutation proofs: none this cycle. No fix was made in cycle 1, and the criterion 12 record moves to cycle 2 (see above).

---

## Regression Testing

| Area | Result |
| --- | --- |
| `tests/test-colab-workstation.test.js` (existing colab-workstation tests) | PASS (with the skill suite, 73/73) |
| legacy `--install-agy` / `installAgy` path | PASS (`--install-agy` test now expects `--agent agy`) |
| `npm run test:remote` full `ci:fast` | 2 failures in `tests/test-colab-runner.test.js`, pre-existing (checkout-name assumption, reproduced on `origin/develop`) |

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test skills/colab-workstation/tests/colab-workstation.test.js tests/test-colab-workstation.test.js   # 73/73
shellcheck -S warning skills/colab-workstation/scripts/{bootstrap,dev-up,resolve-colab-config}.sh                           # rc 0
python3 skills/create-skill/scripts/quick_validate.py skills/colab-workstation                                             # ✓
npm run validate -- skills/colab-workstation/                                                                               # ✓
npm run bundle:check                                                                                                        # 130 skills, 0 problems
command node .agents/skills/qa-task/references/security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --cases-file .claude/state/agent-cases.json --fake-gh .claude/state/fakegh --record docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.1.security.run.json --json   # 78 executed, 0 escaped
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T369-CR-1 (resolver must not stop dev-down on a shape error).
2. Fix T369-CR-2 (awk tier: same-indent list).

### Short-term Actions (Non-Blocking)

1. Fix T369-CR-3 (exact name match in dev-up).
2. File a bug for the two `tests/test-colab-runner.test.js` failures under a non-`agent-skills` checkout name.
3. Run the live-VM check once the owner agrees to the compute cost.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings (rule 2) and a reliability CONCERNS.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T369-CR-1 and T369-CR-2 fixed.

---

**QA Report**: co-located at `task.369.qa.1.colab-agent-cli-choice.md`
**Gate File**: co-located at `task.369.gate.1.colab-agent-cli-choice.yml`
**Next Steps**: `/qa-fix` for the three findings, then QA cycle 2 with the full mutation record.
