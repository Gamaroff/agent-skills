# QA Report: Task 369 - Let colab-workstation install a choice of agent CLIs

**Task**: [Link to task document](./task.369.colab-agent-cli-choice.md)
**Gate File**: [task.369.gate.4.colab-agent-cli-choice.yml](./task.369.gate.4.colab-agent-cli-choice.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: PASS

---

## Re-Review Context

| Previous finding | Severity | Status | Evidence |
| ---------------- | -------- | ------ | -------- |
| T369-QA3-CR-1: a list-valued `colab.installAgy` read as absent | medium | ✅ FIXED | Flow, block, both and map forms now give "colab.installAgy must be true or false, not a YAML list or map" on python and awk. Case 8 holds it: the mutation below turns it red |
| T369-QA3-DRIFT-1: criterion 4 edited without an approver | medium | ✅ FIXED | `criteria-drift.js` reports `clean` against the reviewed blob |

## Executive Summary

This scoped re-review covered cycle 3's fix: the resolver, its tests and SKILL.md. Both gate-3 findings are fixed and held by committed tests. The reviewer found two low findings and QA reproduced both. They concern error text and duplicate keys in malformed YAML, and no wrong agent is installed from well-formed config.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

- Direct tools (re-review), with one Explore subagent for the diff code review.
- Re-review scope: files changed since gate 3 (head 16f273d884ce; 8 files) — default. `SAFETY_REPROBE=false`: gate 3's security status was PASS, and no finding was on a safety axis.
- Diff review: code review (the change set holds shell and JavaScript). The reviewer was dispatched at about 17:00Z and returned in 86512 ms (`duration_ms`).
- CI on b8fb92400d0b: green.
- Step 4b: not applicable. The SKILL.md change is one table cell, with no fenced bash block.

---

## New Findings This Cycle

- **[low]** `skills/colab-workstation/scripts/resolve-colab-config.sh:150`: a flow map is refused on both tiers, but the error text differs (T369-QA4-CR-1). Fix: map `{*` to `__LIST__` too, and add flow-map rows to REFUSED_AGENT_SHAPES.
- **[low]** `skills/colab-workstation/scripts/resolve-colab-config.sh:152`: a duplicated `agents:` key with its dashes at the key indent is read on the awk tier, while python exits 2 (T369-QA4-CR-2). Fix: `_colab_child_state` returns `unscannable` for a repeated key.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phases 1–5 | PASS | Verified | No phase changed this cycle beyond the resolver fix |

---

## Success Criteria Verification

- Criteria drift: `clean`, base `reviewed-blob`.
- Boundary signals: `[]`.
- CHANGELOG: `cites (task 369)`.
- Criterion 4 (both keys set is refused): reproduced with `agents: claude` plus a block-list `installAgy`, which gives `invalid` on both tiers. Case 8 holds it.

---

## Code Review

**Correctness bugs (2):**

- [low/high] `skills/colab-workstation/scripts/resolve-colab-config.sh:150`: `_colab_agent_key` treats only a leading `[` as a list on the awk tier, so a flow map gets a different error on each tier. Fix: match `{*` as well. Promoted to `T369-QA4-CR-1` (low).
- [low/low] `skills/colab-workstation/scripts/resolve-colab-config.sh:152`: a duplicated `colab.agents` key is read as one occurrence on awk. Fix: `_colab_child_state` refuses a repeated key. Reproduced by QA and entered as `T369-QA4-CR-2` (low), origin: code-review, reproduced by QA.

**Cleanups (0).**

**Reproduction** (both reader tiers, `--print`, a scratch config):

```text
agents-flowmap         python  invalid: colab.agents must be a comma-separated string ..., not a YAML list
agents-flowmap         awk     invalid: colab.agents takes none or agent names separated by commas ..., got: {a: b}
installAgy-flowmap     python  invalid: colab.installAgy must be true or false, not a YAML list or map
installAgy-flowmap     awk     invalid: colab.installAgy must be true or false, got '{}'
ctl-agents-flowlist    both    invalid: ... not a YAML list                       (control: tiers agree)
ctl-installAgy-flowlist both   invalid: ... not a YAML list or map                (control: tiers agree)
dup-flat-list-then-scalar python rc=2 ; awk SOURCE=unset
dup-scalar-then-flat-list python rc=2 ; awk AGENTS=claude SOURCE=config
dup-list-then-scalar (indented dashes)  awk invalid                               (control)
ctl-agents-scalar      both    AGENTS=claude SOURCE=config                        (control)
```

**Provenance:** neither finding exists on origin/develop, where there is no `colab.agents` key and `installAgy` is read leniently. Both are in this task's scope: the task requires both tiers to agree on agent settings.

**Boundary:** true. The `bootstrap.sh --agent` probe was re-run at this head with the shell-argv form, under bash and zsh. Verdict `engages`, 84 of 84 passed. Record: `task.369.qa.4.security.run.json`. `probes_executed: 84`, `escaped: 0`.

```bash
command node .agents/skills/qa-task/references/security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --cases-file .claude/state/agent-cases-2.json --fake-gh .claude/state/fakegh --repo-root "$(git rev-parse --show-toplevel)" --record docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.4.security.run.json --json
```

**Mutation proof:**

mutation-proven: `_colab_agent_key`'s empty-value branch stops asking `_colab_child_state` (block lists read as absent again) → case 8 ("colab.agents string forms, the legacy key, and the refused shapes") went red, 32/33 → covered

The prediction was cases 8 and 11, and only case 8 went red. Case 11's shapes are not block lists at the key indent, so this mutation does not reach them. The file was restored from a `cp` snapshot, and `cmp` reports it identical.

---

## NFR Assessment

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 84

### Performance — PASS

There is no change to network calls or installers.

### Reliability — PASS

Every list or map agent setting is refused on both tiers. CR-1 and CR-2 are low.

### Maintainability — PASS

One reader serves both agent keys, and shellcheck `-x` is clean.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test skills/colab-workstation/tests/*.test.js tests/test-colab-runner.test.js   # 95/95
npm run -s validate -- skills/colab-workstation/                                                      # ✓
shellcheck -x skills/colab-workstation/scripts/resolve-colab-config.sh                               # clean
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1075                          # green
```

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Both gate-3 findings are fixed and held by a committed test. The two new findings are low and concern malformed YAML only.
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED

**Next Steps**: Step 5c `/review-pr`. Fix the two low findings in a follow-up, or in this branch if 5c sends the loop back.
