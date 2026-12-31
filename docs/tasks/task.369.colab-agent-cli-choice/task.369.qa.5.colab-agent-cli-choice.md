# QA Report: Task 369 - Let colab-workstation install a choice of agent CLIs

**Task**: [Link to task document](./task.369.colab-agent-cli-choice.md)
**Gate File**: [task.369.gate.5.colab-agent-cli-choice.yml](./task.369.gate.5.colab-agent-cli-choice.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: CONCERNS

---

## Re-Review Context

| Previous finding | Source | Status |
| --- | --- | --- |
| PC-1: two colab-runner tests assume the checkout is named `agent-skills` | pr-review 1 | ✅ FIXED (aa7fcba; mutation-proven below) |
| PC-2: task frontmatter has no `pr_number` | pr-review 1 | ✅ FIXED (`pr_number: 1075`) |
| PC-3: criteria 9 and 12 unticked though their evidence exists | pr-review 1 | ⚠️ PARTIAL: ticked, but the evidence note was written into the criterion text (T369-QA5-DRIFT-9, -12) |
| T369-QA4-CR-1, T369-QA4-CR-2 (low, malformed YAML) | gate 4 | carried in `recommendations.future`, unchanged |
| Pre-existing checkout-name test failures | gate 4 `recommendations.future` | ✅ FIXED by the PC-1 fix |

## Executive Summary

Cycle 4 fixed all three PR review findings, and `test:remote` is green at this head. But the cycle ticked criteria 9 and 12 by writing its evidence inside the criterion sentences. criteria-drift reads both as reworded after review, with no approver, and finalise fails that.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Review Methodology

Direct tools: a re-review at cycle 5 of 5 with a one-file code change. Diff review: code review, one read-only Explore subagent, dispatched 17:52:39Z, returned in 55958 ms (`duration_ms`).

Re-review scope: files changed since gate 4 (head b8fb92400d0b; 7 files) — default. Six of the seven are QA and review artifacts plus the task document. The diff reviewer was given the one code file, `tests/test-colab-runner.test.js`; the task document's criterion edits were checked by `criteria-drift.js`.

`SAFETY_REPROBE=false` (clause 1 false; gate 4 passed security; no safety finding open).

CI on aa7fcba67442: head mismatch (PR head d238e3402804). Expected: aa7fcba is a local commit the push policy deferred, and this cycle's push carries it.

Step 4b: not applicable — no runnable prose in the change set.

---

## New Findings This Cycle

- **[medium]** `docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md`, criterion 9: reworded after review without an approver. The evidence note sits inside the criterion sentence, so criteria-drift (base `reviewed-blob`) reports `reworded`, not `appended`. → Restore the reviewed wording and put the evidence on an indented continuation line, or get owner approval. (T369-QA5-DRIFT-9)
- **[medium]** Same document, criterion 12: the same defect. (T369-QA5-DRIFT-12)
- **[low, cleanup]** `tests/test-colab-runner.test.js:45`: the test derives the slug as the basename of the real repository root and borrows only the sanitiser, while the runner takes it from the git toplevel. → Read `COLAB_PROJECT_SLUG` from `resolve-colab-config.sh --print`. Advisory. (T369-QA5-CR-1)

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phases 1–5 | PASS | No shipped file changed since gate 4. The only code change is the test file. |

---

## Success Criteria Verification

All 18 criteria are ticked. No shipped script changed since gate 4, so the behaviour evidence of QA reports 2–4 still holds. Two need a note:

| # | Criterion | Evidence at this head | Status |
| --- | --- | --- | --- |
| 9 | `npm run test:remote` passes (CI parity), and `CI=true` for the colab test file | `CI=true npm run test:remote` on the LAN server at aa7fcba: exit 0, 9931 tests, 0 failed, 3 skipped. `tests/test-colab-runner.test.js` 62/62 under `CI=true` in checkouts named `agent-skills` and `work` | met; **text drifted** (T369-QA5-DRIFT-9) |
| 12 | `npm run bundle:check` passes; every mutation in § 8 turned a test red, recorded in the QA report | Record below | met; **text drifted** (T369-QA5-DRIFT-12) |

### Record: criterion 12 (`record_criteria` entry, location `qa-report`)

- `npm run -s bundle:check` at aa7fcba: exit 0, `✅ bundle freshness: 130 skill(s) checked, 0 problems`.
- The § 8 mutations are recorded in QA report 2 (criterion 12): 12 of 12 `covered`. No file under `skills/` changed since then; `git diff --name-only b8fb924..HEAD` lists only the test file and documents in the task directory. So the mutations still hold for this head.

### criteria-drift

`criteria-drift.js --base-from-review develop`: `reason: drift`, base `reviewed-blob`. #9 and #12 `reworded`, `approved: false`. The engine reads `appended` only when the criterion line is unchanged and the new text sits on a continuation line. Both MEDIUM findings above come from this.

### CHANGELOG

`changelog-cites.sh task.369`: cites (task 369).

### Standards-named validation

- `npm run validate -- skills/colab-workstation/`: exit 0 (`✓ colab-workstation`).
- `prettier --check tests/test-colab-runner.test.js`: clean. The check reads `.js`; this is not an ignored file type.

---

## Breaking Changes Validation

Unchanged since gate 4: `installAgy` still works, and `--install-agy` is documented as replaced. PASS.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: criteria 9 and 12 reworded without approval** (T369-QA5-DRIFT-9, T369-QA5-DRIFT-12)

- **Severity**: MEDIUM
- **Category**: Quality (process)
- **Observation**: the evidence note was appended inside each criterion sentence.
- **Impact**: finalise's acceptance-criteria agent fails an unapproved criterion edit.
- **Recommendation**: restore each line to its reviewed wording and move the evidence to an indented continuation line under it.

No bug report file: the defect is two lines of the task document, and the gate carries both entries.

### LOW Severity Issues (1)

T369-QA5-CR-1, the advisory cleanup above.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS

No shipped code changed.

### Reliability — PASS

The two colab-runner tests now pass in a checkout of any name.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 84
- The `bootstrap.sh --agent` probe was re-run at this head with the shell-argv form. Verdict `engages`, 84 of 84 passed, `escaped: 0`. Record: `task.369.qa.5.security.run.json`.

### Maintainability — PASS

One low cleanup, advisory.

---

## Code Review

**Correctness bugs (0).**

**Cleanups (1):**

- `tests/test-colab-runner.test.js:45` — the test copies the root-to-slug step (basename of the real repository root) and borrows only the sanitiser; the runner takes the slug from the git toplevel of its cwd, and sourcing the resolver also runs a config resolve whose output is discarded. → Read `COLAB_PROJECT_SLUG` from the resolver's `--print` output.

Anchors: 1 checked against aa7fcba (finding-anchors `ok`).

**Boundary:** true, carried from gate 4: `bootstrap.sh --agent` is the boundary, and it was re-probed at this head (`probes_executed: 84`, `escaped: 0`). The new code is a test-only slug IIFE and a regex escaper; neither accepts or rejects input for the product. `boundary_signals: []`.

**Mutation proof** (in a scratch worktree whose directory is named `work`; the snapshot restored and `cmp` clean afterwards):

- mutation-proven: the lock-dir test's `colab-workstation-${PROJECT_SLUG}` → the literal `colab-workstation-agent-skills` → `a session name has one lock per store file, however the file is given, and one for each file` went red → covered
- mutation-proven: the suite-script test's slug regex → the literal `/\/content\/agent-skills-test-[a-z0-9-]+/g` → `the suite script runs npm in the synced tree as colabrunner, bounds its workers, and returns npm's status` went red → covered

Baseline before the mutation: both tests green in the same worktree.

---

## Regression Testing

`CI=true npm run test:remote` at aa7fcba: 9931 tests, 9928 passed, 0 failed, 3 skipped. PASS.

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true npm run test:remote                       # at aa7fcba, LAN server: exit 0
CI=true node --test --test-name-pattern='a session name has one lock per store file|the suite script runs npm in the synced tree' tests/test-colab-runner.test.js   # worktree named work: baseline 2/2, mutated 0/2
npm run -s bundle:check                           # exit 0, 130 skills, 0 problems
npm run -s validate -- skills/colab-workstation/  # exit 0
node .agents/skills/qa-task/references/security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --cases-file .claude/state/agent-cases-2.json --fake-gh .claude/state/fakegh --record docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.5.security.run.json --json
node .agents/skills/qa-task/references/criteria-drift.js --doc docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md --base-from-review develop --json
```

---

## Recommendations

### Immediate Actions (Blocking)

1. Restore criteria 9 and 12 to their reviewed wording and move the evidence to continuation lines, or get owner approval for the new text.

### Short-term Actions (Non-Blocking)

1. T369-QA5-CR-1: read the slug from the resolver's `--print` output.
2. T369-QA4-CR-1 and T369-QA4-CR-2 (carried).
3. Run the live-VM check once the owner agrees to spend the compute units.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: the code is clean and the suite is green at this head. Two MEDIUM findings remain, both on the wording of two criteria in the task document.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: criteria 9 and 12 back to their reviewed wording, or approved.

---

**QA Report**: co-located at `task.369.qa.5.colab-agent-cli-choice.md`
**Gate File**: co-located at `task.369.gate.5.colab-agent-cli-choice.yml`
**Next Steps**: this is cycle 5 of 5, so the pipeline escalates. Recommended: grant one more cycle to fix the two criterion lines.
