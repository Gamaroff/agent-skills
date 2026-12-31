---
type: qa-report
task: task.369
cycle: 6
gate: PASS
updated: 2026-12-14
---

# QA Report 6: task.369 — Let colab-workstation install a choice of agent CLIs

**Gate:** PASS (95/100)
**Head:** `f6496f94ca30c95a1f036233d63858dab02b1ee0`
**Date:** 2026-12-14
**Cycle:** 6 of 6. The owner granted this extra cycle after the cycle-5 loop-limit escalation.

## Re-Review Context

| Gate 5 finding | Status | Evidence |
| --- | --- | --- |
| T369-QA5-DRIFT-9 (medium): criterion 9 reworded without approval | FIXED | The criterion line is back to its reviewed wording. The evidence is on an indented continuation line. `criteria-drift.js --base-from-review develop` reads `#9 appended` |
| T369-QA5-DRIFT-12 (medium): criterion 12 reworded without approval | FIXED | Fixed the same way. criteria-drift reads `#12 appended` |

## New Findings This Cycle

None.

## Review Methodology

- **Scope:** files changed since gate 5's head (`aa7fcba`). Six files changed, all under the task directory. Five are QA artifacts this pipeline wrote; the sixth is the task document. No shipped code moved: `git diff --stat aa7fcba..HEAD -- ':!docs/tasks'` is empty.
- **Diff review:** docs-only claim check, since every changed path matches `ci.docsOnly.patterns`. One Explore subagent read the task document's diff since `aa7fcba` (63 lines), which is narrower than the skill's `BASE...HEAD` scoped diff. The document's earlier content was reviewed in cycles 1–5. The subagent took 20 s and returned 0 findings. It checked the restored criteria against their reviewed wording, the evidence figures against QA reports 2 and 5, the gate 5 values, and both relative links.
- **Adaptive strategy:** re-review, direct tools.

## Criteria Drift

`criteria-drift.js --base-from-review develop`: reason `drift`, base `reviewed-blob`.

| Criterion | Kind | Approved | Relaxes | Why |
| --- | --- | --- | --- | --- |
| #9 | appended | false | false | The added line is an evidence note. The criterion line is byte-identical to the reviewed text |
| #12 | appended | false | false | The added line is an evidence note. The criterion line is byte-identical to the reviewed text |

## Security

- **Boundary:** true (`bootstrap.sh --agent`, unchanged since gate 4).
- **Probe re-run at this head:** run as follows.

  ```
  node .agents/skills/qa-task/references/security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --cases-file .claude/state/agent-cases-2.json --fake-gh .claude/state/fakegh --record docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.6.security.run.json --json
  ```

  Result: verdict `engages` (`hostile-rejected-legitimate-accepted`). `totals.executed` 84, `totals.escaped` 0.
- **boundary_signals:** `[]` (from `probe-boundary-signals.mjs`).

## Other Checks

| Check | Result |
| --- | --- |
| `npm run bundle:check` | 130 skills, 0 problems |
| doc-links on the task document | 5 relative links resolve |
| Change Log vs `updated:` | coherent (2026-12-14) |
| Test suite | Not re-run: no code changed since the cycle 4 `CI=true npm run test:remote` run (9931 tests, 0 failed, 3 skipped) |

## Success Criteria Records

The record criterion listed by the preflight (criterion 12) is unchanged. Its evidence is still QA report 2 (12 of 12 mutations covered) and QA report 5 (bundle:check). This cycle re-ran bundle:check with the same result.

## Future Recommendations (carried)

- T369-QA5-CR-1: read the slug from `resolve-colab-config.sh --print` in the colab-runner test.
- T369-QA4-CR-1 and T369-QA4-CR-2: two resolver edge cases (flow-map error text, and a duplicated key on the awk tier).
- The live-VM check, once the owner agrees to spend the compute units.

## Gate Decision

**PASS (95/100).** No open findings. Both gate 5 findings are fixed, and the criteria now read as appended evidence that relaxes nothing.
