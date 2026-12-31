# QA Report: Task 362 - Close three edges of the variable-command spawn guard

**Task**: [task.362.variable-spawn-guard-edges.md](./task.362.variable-spawn-guard-edges.md)
**Gate File**: [task.362.gate.3.variable-spawn-guard-edges.yml](./task.362.gate.3.variable-spawn-guard-edges.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: PASS

---

## Executive Summary

Cycle 3 re-enters QA after `/finalise` run 1 found two DoD gaps (dod.1: #4 medium, #8 low). The fix
(2816987a5) registers each template and options calibration case as its own `test()`, removes the
nested-template case that no mutation could turn red, and names the backtick `git` argv shape in the
guard header. Every one of the 27 calibration cases now goes red under a mutation aimed at it, each
recorded below with the test that went red. The diff review found nothing.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous finding | Source | Status |
| --- | --- | --- |
| DoD #4 — per-case mutation records missing; nested case (old line 1034) cannot fail; 4th-argument cases proven only against the replaced rule | dod.1 | ✅ FIXED — one test per case; nested case removed; every case mutation-proven here, the later-argument cases against the current position rule (O1) |
| DoD #8 / T362-CR-3 — the NOT-covered note omits the backtick `git` argv shape | dod.1, gate 2 | ✅ FIXED — header names `execFileSync(`` `git` ``, ["ls-files"])` and why neither scan reads it |
| T362-CR-4 (low) | gate 2 | Unchanged — not in this cycle's scope |

## New Findings This Cycle

None. Searched: the scoped diff since gate 2's head (`e52f115977a6`), 1 file
(`shared/resources/tests/git-output-bounded.test.mjs`, +267/-33). The reviewer read `callText`,
`splitTopLevel`, `stripComments`, `SHELL_CALL` / `ARGV_CALL` and `EXEMPT_COMMANDS`, and checked the
tracked template-literal spawns the matcher reaches.

---

## Testing Scope

### Review Methodology

Direct tools (re-review), with one read-only Explore subagent for the diff review.

- Re-review scope: files changed since gate 2 (head e52f115977a6; 1 file outside the task directory) — default
- Diff review: code review. Dispatched 2026-12-15; returned in 75 s (`duration_ms` 75101); `findings: []`.
- Mutation proofs ran in a scratch worktree (`git worktree add --detach`), so no reader saw a mutated tree.
- CI on 2816987a53c2: head mismatch (PR head 24cf5e5425f0) — the fix commit was not yet pushed; nothing in the gate.
- Step 4b: not applicable — no runnable prose in the change set.
- Traceability mapper skipped: no Success Criteria table.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: Template-literal commands | PASS | Unchanged in substance; its cases now run one per test |
| Phase 2: One options argument | PASS | Unchanged in substance; the later-argument cases re-proven against the current position rule |
| Phase 3: Calibration that discriminates | PASS | The stdio cases are unchanged since gate 2 and were proven case by case there |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Template with interpolation flagged; bound passes | PASS | `template calibration: a template with an interpolation and no bound`, `…: the same call with a literal bound` |
| 2 | Second object argument unbounded and not exempt | PASS | `options calibration: the bound sits in an argument Node ignores`, `…: the exemption sits in an argument Node ignores` |
| 3 | jira-sync calls carry a literal `maxBuffer`; live scan flags nothing | PASS | Live-tree tests green (39/39); reviewer confirmed the two calls |
| 4 | Each new or replaced case turns red when reverted, recorded with the test that went red | PASS | Mutation record below: 27 of 27 cases `covered` |
| 5 | Every stdio case fails under the old text match, case by case | PASS | Proven in qa.2; those cases are unchanged since gate 2 |
| 6 | `bundle:check` clean; `prettier --check` clean on the changed `.mjs` | PASS | `bundle freshness: 130 skill(s) checked, 0 problems`; `All matched files use Prettier code style!` |
| 7 | CHANGELOG `[Unreleased]` cites (task 362) | PASS | `changelog-cites.sh task.362` → `cites (task 362)` |
| 8 | The guard header states what it covers and leaves out | PASS | Header NOT-covered note now names the backtick `git` argv shape |

### Record for criterion 4 — one mutation per claim, the test that went red

Each mutation was applied with the file tool in the scratch worktree, the suite run
(`node --test --test-reporter=tap shared/resources/tests/git-output-bounded.test.mjs`), and the
mutation reverted. After the last one, `cmp` against the snapshot printed nothing and the suite was
39/39 green. Outcome for every case below: `covered`.

| Mutation | What it reverts | Calibration tests that went red |
| --- | --- | --- |
| M1 | `templateHasInterpolation` answers false at a `${` | `template calibration: a template with an interpolation and no bound`; `…: the count sees the template too`; `…: an interpolation at the very start`; `…: exactly one scan flags a git template under spawnSync`; `…: exactly one scan flags a git template under execFileSync` |
| M2 | an unclosed template reads as literal | `template calibration: a template the text does not close reads as variable` |
| M3 | the `\` escape skip removed | `template calibration: an escaped \${ is not an interpolation` |
| M4 | the closing backtick no longer ends the read | `template calibration: a template with no interpolation is a literal command` (and the escaped case) |
| M5 | the execSync `git` template skip removed | `template calibration: a git template under execSync is left to the direct-call scan` |
| M6 | `SHELL_CALL` no longer reads a backtick | `template calibration: and the direct-call scan flags it`; `options calibration: the direct-call scan: execSync reads its second argument only` |
| M8 | `SHELL_CALL` also reads `spawnSync` / `execFileSync` | `template calibration: exactly one scan flags a git template under spawnSync`; `…: under execFileSync` |
| M7 | `hasLiteralBound` never finds a bound | `template calibration: the same call with a literal bound`; `…: a bounded git template under spawnSync passes`; `options calibration: one options object, bounded`; `…: args left out`; `…: an object inside a nested call`; `…: a callback after the options is not read`; `…: the direct-call control` |
| O1 | the position rule reverted: the last object literal anywhere is read | `options calibration: the bound sits in an argument Node ignores`; `…: the exemption sits in an argument Node ignores`; `…: the direct-call scan reads the bound through the same reader`; `…: bound after variable options`; `…: exemption after variable options`; `…: exemption in a fourth argument`; `…: the direct-call scan: bound after variable options`; `…: the direct-call scan: execSync reads its second argument only` |
| O2 | the options position fixed at argument 2 | `options calibration: args left out`; `…: execSync reads its second argument`; `…: exemption after variable options` |
| O5a | an argument holding `{` and ending `}` counts as the options object | none — `mutation-void`: no case has an argument that ends `}` without starting `{`, so this mutant is equivalent on the suite. O5 below makes the same rule observable |
| O5 | any argument holding `{` counts as the options object | `options calibration: an object inside the args array`; `…: an object inside a nested call` |
| O6 | options read from the last argument | `options calibration: a callback after the options is not read` (and the later-argument cases) |

The removed nested-template case: `templateHasInterpolation` returns at the first `${`, which always
comes before a nested template's backtick, so no change to nested handling could change its verdict.
It was removed rather than kept as a case that cannot fail.

---

## Breaking Changes Validation

N/A — a test file only.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 (new this cycle)

---

## NFR Assessment

### Performance — PASS
The guard suite runs in under 2 s.

### Reliability — PASS
Fast gate on 2816987a5 (`CI=true npm run test:remote`, LAN server): 9989 tests, 9986 pass, 0 fail, 3 skipped; exit 0.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`, unchanged from gates 1–2: no scanner function changed this cycle, and no
  criterion carries a boundary signal (`boundary_signals: []`). `/finalise` run 1 probed the scanner
  itself (dod.1 Step 3), under the owner's recorded override.

### Maintainability — PASS
One test per case makes a mutation run name every case it breaks. Prettier is clean.

---

## Code Review

**Correctness bugs (0):** none.

**Cleanups (0):** none.

mutation-proven: M1–M8, O1, O2, O5, O6 (table above) → the named calibration tests → covered

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs   # 39 pass, 0 fail
./node_modules/.bin/prettier --check shared/resources/tests/git-output-bounded.test.mjs
npm run -s bundle:check
CI=true npm run -s test:remote
```

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Both DoD gaps are closed in code, every calibration case is mutation-proven with the test that went red, and the diff review found nothing.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

**Next Steps**: Step 5c `/review-pr`, then `/finalise` run 2.
