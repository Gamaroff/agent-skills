# QA Report: Task 369 - Let colab-workstation install a choice of agent CLIs

**Task**: [task.369.colab-agent-cli-choice.md](./task.369.colab-agent-cli-choice.md)
**Gate File**: [task.369.gate.3.colab-agent-cli-choice.yml](./task.369.gate.3.colab-agent-cli-choice.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: CONCERNS

---

## Executive Summary

This is QA cycle 3, a re-review of QA fix cycle 2 (commit 16f273d). All three gate-2 findings are fixed. Two new medium findings remain:

- **CR-1:** a list-valued `colab.installAgy` reads as absent, so the both-keys-set refusal is skipped. Reproduced on both reader tiers.
- **DRIFT-1:** success criterion 4 was edited after review without an approver.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T369-QA2-CR-1: a bad `installAgy` made the resolver return 2 | medium | ✅ FIXED | `installAgy: maybe` now gives rc 0, `SOURCE=invalid` and the "must be true or false" error on both tiers. `dev-up.sh` refuses it (case 11). |
| T369-QA2-CR-2: any YAML anchor made the awk tier refuse | medium | ✅ FIXED | `_colab_child_state` limits the refusal to files where an agent key can be read. Case 8b holds 7 shapes per tier. |
| T369-QA2-DOC-1: §3 and criterion 4 described the old design | low | ✅ FIXED | §3 now says "makes `dev-up.sh` exit 2". The case-11 citation was added to the criterion line itself, which produced DRIFT-1 below. |

Re-review scope: files changed since gate 2 (head 748659109ae7; 10 files) — default

---

## New Findings This Cycle

- **[medium]** `skills/colab-workstation/scripts/resolve-colab-config.sh:194`: a list-valued `colab.installAgy` reads as absent. With `agents:` also set, the both-keys-set refusal is skipped. → Read it with the strict reader and record list and map shapes as an agents error (T369-QA3-CR-1).
- **[medium]** `docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md`: criterion 4 was reworded after review without an approver. → Restore the criterion and move the case-11 evidence out of it (T369-QA3-DRIFT-1).

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete (status `ready-for-review`)
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1075)

### Testing Approach

- [x] Automated Testing (unit, integration)
- [x] Regression Testing
- [x] Security Review (probe engine)
- [x] Code Review (diff reviewer, scoped)

### Review Methodology

Direct tools for the re-review, plus one read-only Explore subagent for the scoped diff review.

- **Diff review:** code review. The change set includes `resolve-colab-config.sh` and the test file.
- **Reviewer time:** 58557 ms, from the completion notice's `duration_ms`.
- **Re-review scope:** files changed since gate 2 (head 748659109ae7; 10 files), the default. `SAFETY_REPROBE=false`: clause 1 is false (gate 2 security PASS, measured). Clauses 2 and 3 do not hold, because gate 2's findings were on the reliability axis.
- **CI:** CI on 16f273d884ce: pending.
- **Step 4b:** `skills/colab-workstation/SKILL.md` has 5 bash blocks, all refused as mutating. Its one changed block was not executed (`changed-blocks-not-executed`), as in cycle 2. That block calls `dev-up.sh`, whose argument handling cases 6, 9 and 11 cover.
- **Standards-named validation:** `npm run validate -- skills/colab-workstation/` passes.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: agent table in bootstrap.sh | PASS | Verified | Unchanged this cycle |
| Phase 2: resolver reads colab.agents | CONCERNS | Partial | CR-1: list-valued installAgy reads as absent |
| Phase 3: dev-up.sh flags and prompt | PASS | Verified | Unchanged; refuses on `COLAB_AGENTS_ERROR` |
| Phase 4: docs | PASS | Verified | SKILL.md, configuration.md and CHANGELOG are updated for the allow-list |
| Phase 5: tests | PASS | Verified | 95/95 |

**Overall Phase Completion**: 4/5 phases passed

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| 4: unknown names, lists, `none` with a name and both keys set each exit 2 before ssh | CONCERNS | Held by cases 6, 8, 9 and 11, except that `agents:` with a list-valued `installAgy` is not refused (CR-1). The criterion text drifted (DRIFT-1). |
| Others | PASS | Unchanged since gate 2. Re-verified by the 95-test run at this head. |

- **CHANGELOG citation:** `cites (task 369)`.
- **Criteria drift:** `drift`, base `reviewed-blob`. Criterion #4 was reworded without an approval (`approved: false`), so it is a MEDIUM finding (DRIFT-1).

---

## Breaking Changes Validation

### Breaking Change: `--install-agy` / `colab.installAgy` superseded by `--agent` / `colab.agents`

- **Documented:** Yes
- **Migration path provided:** Yes. `installAgy: true` still reads as `agy` (legacy source).
- **Migration tested:** Yes. Control run: `installAgy: true` gives `legacy`/`agy` on both tiers.
- **Consumer code updated:** Yes

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: a list-valued colab.installAgy reads as absent (T369-QA3-CR-1)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Observation**: See Code Review below.
- **Impact**: A config with `agents: claude` and a list `installAgy` starts a workstation that ignores the list, when it should refuse both keys. The two reader tiers disagree on the flow form.
- **Recommendation**: Use the strict reader, and record list and map shapes as an agents error.
- **Priority**: P2

**Issue: criterion 4 edited after review (T369-QA3-DRIFT-1)**
- **Severity**: MEDIUM
- **Category**: Quality
- **Observation**: The criterion's evidence list gained "11" in QA fix cycle 2, with no approver.
- **Recommendation**: Restore the reviewed text, and record the case-11 evidence elsewhere.
- **Priority**: P2

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 0

---

## NFR Assessment

### Performance — PASS
No new network calls or installer runs. The resolver adds one awk scan per agent key.

### Reliability — CONCERNS
CR-1: a list-valued `installAgy` reads as absent on both tiers, and the flow form reads differently on each tier.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 84 (escaped: 0)
- **Probe:** re-ran the gate-2 probe at this head with the shell-argv form, under bash and zsh. Verdict `engages`, 84 of 84 passed. Record: `task.369.qa.3.security.run.json`.
- **Boundary:** true. The criteria carry no boundary signals (`boundary_signals: []`).
- **Resolver input:** `resolve-colab-config.sh` takes its input from a YAML file and never exits non-zero for an agent setting, so no engine form can score it. Committed cases 8, 8b and 11 hold its shapes. CR-1 was reproduced by hand, and that run does not count toward the probe total.

Probe command:

```bash
command node .agents/skills/qa-task/references/security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --cases-file .claude/state/agent-cases-2.json --fake-gh .claude/state/fakegh --repo-root "$(git rev-parse --show-toplevel)" --record docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.3.security.run.json --json
```

### Maintainability — PASS
The allow-list replaced the deny branches, and one scanner (`_colab_child_state`) serves both keys. shellcheck, `bundle:check` and `validate` are clean.

---

## Code Review

- **Correctness bugs:** 1
- **Cleanups:** 0
- **Boundary:** true. `probes_executed: 84`, `escaped: 0`.

**Bug finding:**

- [medium/high] `skills/colab-workstation/scripts/resolve-colab-config.sh:194` (anchor `ok`). `colab.installAgy` is read with the lenient reader, which returns an empty string for a list or a map. A non-boolean list `installAgy` therefore reads as absent, and the both-keys-set refusal is skipped. → Read it with the strict reader and record list and map shapes as an agents error. **Promoted to the gate as T369-QA3-CR-1** (`code_review_blocking=true`, high confidence; also reproduced by QA, origin: code-review, reproduced by QA).

**Reproduction (QA, 5d).** Command, run per case and per tier from the repository root:

```bash
AGENT_SKILLS_CONFIG_TIER=<tier> bash skills/colab-workstation/scripts/resolve-colab-config.sh --repo-root <fixture> --print
```

Every run exited 0. Results:

| Config (`colab:` block) | python | awk |
| --- | --- | --- |
| `installAgy: [true]` | SOURCE=unset, no error | SOURCE=invalid, "must be true or false" |
| `installAgy:` then `- true` | SOURCE=unset, no error | SOURCE=unset, no error |
| `agents: claude` plus a list `installAgy` | SOURCE=config, AGENTS=claude, no error | same as python |
| control: `installAgy: maybe` | invalid | invalid |
| control: `installAgy: true` | legacy/agy | legacy/agy |

**Provenance (5b).** The same inputs on `origin/develop`, run in a detached worktree:

- A list `installAgy` gives `INSTALL_AGY=false` on python, and on the awk tier for the block form.
- The flow form exits 2 on awk.

So ignoring a list `installAgy` predates this branch. The skipped both-keys refusal does not: `colab.agents` and that refusal are new here, and the cycle-2 allow-list states the class is in scope. The finding stays in `top_issues[]` (obs #267).

**Mutation proofs.** Nothing was fixed this cycle, so there are no new proofs. The cycle-2 proofs are recorded in the implementation report (M1–M4, m4 and m12, all `covered`).

---

## Regression Testing

| Area | Result |
| --- | --- |
| `skills/colab-workstation/tests/colab-workstation.test.js` + `tests/test-colab-runner.test.js` (`CI=true`) | PASS 95/95 |
| `npm run validate -- skills/colab-workstation/` | PASS |
| Full suite (`npm run test:remote`, same head 16f273d, run at QA fix cycle 2) | 9926/9931. The 2 failures are pre-existing (`test-colab-runner.test.js:1295`, `:1660`, which depend on the checkout name) and also fail on develop. |

---

## Test Artifacts

### Files Reviewed
- `skills/colab-workstation/scripts/resolve-colab-config.sh`
- `skills/colab-workstation/tests/colab-workstation.test.js`
- `skills/colab-workstation/SKILL.md`
- `docs/reference/configuration.md`
- `CHANGELOG.md`
- the task document

### Test Commands Executed
```bash
CI=true command node --test --test-reporter=tap skills/colab-workstation/tests/colab-workstation.test.js tests/test-colab-runner.test.js
npm run -s validate -- skills/colab-workstation/
command node .agents/skills/qa-task/references/criteria-drift.js --doc docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.369
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/colab-workstation/SKILL.md --diff-base "$(git merge-base origin/develop HEAD)" --copy-as skills:.agents/skills --json
```

### Coverage Report
No coverage tool is configured for shell scripts. Coverage is measured by cases and mutations.

---

## Recommendations

### Immediate Actions (Blocking)
1. T369-QA3-CR-1: read `installAgy` strictly, and add the list shapes to `REFUSED_AGENT_SHAPES`.
2. T369-QA3-DRIFT-1: restore criterion 4's reviewed text.

### Short-term Actions (Non-Blocking)
1. File a bug for the checkout-name assumption in `tests/test-colab-runner.test.js` (pre-existing).
2. Run the live-VM check once the owner agrees to spend the compute units.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Two medium findings and no high ones. Security PASS (measured).
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T369-QA3-CR-1 and T369-QA3-DRIFT-1 fixed

---

**QA Report**: co-located at `task.369.qa.3.colab-agent-cli-choice.md`
**Gate File**: co-located at `task.369.gate.3.colab-agent-cli-choice.yml`
**Next Steps**: QA fix cycle 3, then QA cycle 4.
