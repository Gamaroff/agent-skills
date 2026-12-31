# QA Report: Task 362 - Variable spawn guard: template commands and one options argument

**Task**: [task.362.variable-spawn-guard-edges.md](./task.362.variable-spawn-guard-edges.md)
**Gate File**: [task.362.gate.1.variable-spawn-guard-edges.yml](./task.362.gate.1.variable-spawn-guard-edges.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: CONCERNS

---

## Executive Summary

All three phases are implemented, every check is green, and each new or replaced calibration case
was proven by mutation. The independent diff review found two gaps in the same defect classes the
task closes. QA reproduced both by execution. Each is identical on the base branch, but each sits
inside a defect class the task names in scope, so both stay open for a fix cycle.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — on T362-CR-1 and T362-CR-2

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete (status `ready-for-review`)
- [x] All implementation phases completed (12/12 plan items ticked)
- [x] Tests passing
- [x] Breaking changes: none (§ 5)
- [x] Code on feature branch with open PR #1084

Success-criteria checkboxes in § 9 are not ticked; each was verified from evidence below.

### Review Methodology

Direct tools (3 phases, one test file, Low risk), plus one Explore diff reviewer (code route). The
reviewer was dispatched at 18:01Z and took 59 s (`duration_ms` 59439).
Traceability mapper skipped: no Success Criteria table.
Step 4b: not applicable — no runnable prose in the change set.
CI on 59593b8c4bc7: pending.

---

## Population (§ 3 command, re-run)

`git grep` for a template-literal first argument to `execFileSync|spawnSync|execSync` in tracked
`.js`/`.mjs`/`.cjs`, excluding the guard itself:

- `shared/resources/jira-sync.js:428` (and its bundled copies) — a `git` template, owned by the direct-call scan.
- `shared/resources/tests/jira-sync-card-summary.test.mjs:943` (`ls`) — now bounded.
- `shared/resources/tests/jira-sync-card-summary.test.mjs:978` (`find`) — now bounded.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Template-literal commands | CONCERNS | Verified | T362-CR-2: the `git` exclusion is wider than the scan that owns git templates |
| Phase 2: One options argument | CONCERNS | Verified | T362-CR-1: a variable options argument followed by a literal is still read |
| Phase 3: Calibration that discriminates | PASS | Verified | All 5 stdio cases red under the old text match |

**Overall Phase Completion**: 3/3 implemented, 1/3 without findings.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| Template with interpolation flagged, bounded form not | PASS | test "variable-spawn calibration: a template literal with an interpolation is a variable command" |
| Second top-level object argument reads unbounded and not exempt | PASS | test "options calibration: an option in a second object-literal argument is not read" |
| The two card-summary calls bounded; live scan flags nothing | PASS | `jira-sync-card-summary.test.mjs:943`, `:978` carry `maxBuffer: 64 * 1024 * 1024`; live-tree scans green (74/74 across both files) |
| Each new or replaced case red when reverted, recorded | PASS | Mutation record below |
| Every stdio case fails under the old text match, case by case | PASS | Mutation record below, M1 probe |
| `bundle:check` clean; prettier clean on the two `.mjs` files | PASS | `npm run -s bundle:check` rc 0; `prettier --check` "All matched files use Prettier code style!" — prettier reads `.mjs` (not in `.prettierignore`) |
| CHANGELOG `[Unreleased]` cites (task 362) | PASS | `changelog-cites.sh task.362` → `cites (task 362)` |
| Guard header states coverage and exclusions | PASS | header lines 20–30; but see T362-CR-2, which makes part of it inaccurate |

### Mutation record (success criterion 4 and 5)

Run in a scratch worktree at HEAD `59593b8c4bc7`, each mutation made with the file-edit tool and
reverted the same way; `cmp` against the snapshot was clean afterwards. Command:
`CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs`.

```
mutation-proven: ignoresStdio → old text match → "variable-spawn calibration: the scanner flags the pre-bug-26 makeExec and passes its bounded forms" + "options calibration…" red; per-case probe: all 5 must-flag stdio cases RED (want 1, got 0) → covered
mutation-proven: VARIABLE_SPAWN → old (?!["'`]) → "variable-spawn calibration: a template literal with an interpolation is a variable command" ("a template with an interpolation and no bound") → covered
mutation-proven: drop the `git exclusion → same test ("a git template is left to the direct-call scan") → covered
mutation-proven: templateHasInterpolation closing backtick → true → same test ("a template with no interpolation is a literal command") → covered
mutation-proven: drop escape handling → same test ("an escaped \${ is not an interpolation") → covered
mutation-proven: objects.length > 1 rule disabled → "options calibration: an option in a second object-literal argument is not read" ("the bound sits in an argument Node ignores"); per-case probe: bound, stdio and direct-git second-argument cases each 0 (want 1) → covered
```

Per-case stdio probe under M1 (`probe-stdio.mjs`): `{ stdio: "ignore", ...opts }`,
`{ stdio: "ignore", stdio: "pipe" }`, `{ /* stdio: "ignore" */ cwd }`,
`{ stdio: "ignore", ["stdio"]: "pipe" }`, `{ stdio, /* stdio: "ignore" */ cwd }` all RED. Controls
`{ stdio: "ignore" }`, `{ ...opts, stdio: "ignore" }`, `{ stdio: "pipe", stdio: "ignore" }` stayed
ok; `{ 'stdio': 'ignore', cwd }` also changed (got 1), a fact recorded, not part of the claim.

---

## Breaking Changes Validation

None declared, none found. The guard is a test.

---

## Issues Found

### MEDIUM Severity Issues (2)

**T362-CR-1: an ignored literal after a variable options argument is still read**
- **Category**: Functional
- **Observation**: `spawnSync(cmd, args, opts, { maxBuffer: 1 << 28 })`, `execSync(cmd, opts, { stdio: "ignore" })` and `execFileSync("git", ["ls-files"], opts, { maxBuffer: 1 << 28 })` each give 0 findings (want 1). Control `spawnSync(cmd, args, { maxBuffer: 1 << 28 })` gives 0, correctly.
- **Provenance**: identical on base (0, 0, 0). In scope: T358-CR-10, "the bound sits in an argument Node ignores", is the task's own defect class.
- **Recommendation**: read options from the argument Node reads, not from whichever object literals exist; add the three shapes to the options calibration.

**T362-CR-2: a git template under spawnSync or execFileSync is read by neither scan**
- **Category**: Functional
- **Observation**: ``spawnSync(`git log ${x}`, { shell: true })`` and ``execFileSync(`git ls-files ${x}`)`` count 0 in both scans (want 1). Control ``execSync(`git log ${x}`)`` counts 1.
- **Provenance**: identical on base. In scope: the `git` exclusion and the header claim that the direct-call scan owns a git template are this task's.
- **Recommendation**: apply the lookahead to `execSync` only, with a calibration case per call name.

### LOW Severity Issues (1)

- § 9 success-criteria checkboxes are not ticked. Every criterion is verified above.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 1

---

## NFR Assessment

### Performance — PASS
No bound claimed; the suite runs in under 2 s.

### Reliability — PASS
Live-tree scans green; the two bounded calls pass (`jira-sync-card-summary`, 60/60).

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. Candidates read: `templateHasInterpolation`, `variableSpawnMatches`, `lastOptionValues`, `ignoresStdio`. Each classifies tracked source for a CI guard; none gates untrusted input, and the criteria carry no boundary signal (`probe-boundary-signals.mjs` → `[]`). Their behaviour is held by calibration tests, each mutation-proven above.

### Maintainability — PASS
Header documents coverage; prettier and bundle clean.

---

## Code Review

Diff review: code review (3 files).

**Correctness bugs (2):**
- [medium/high] `shared/resources/tests/git-output-bounded.test.mjs:718` — T362-CR-1 above. Promoted to gate `top_issues` (code_review_blocking; reproduced by QA).
- [medium/high] `shared/resources/tests/git-output-bounded.test.mjs:448` — T362-CR-2 above. Promoted to gate `top_issues` (code_review_blocking; reproduced by QA).

**Cleanups (0).**

---

## Regression Testing

| Area | Status |
| --- | --- |
| `git-output-bounded.test.mjs` (14 tests, live scans included) | PASS |
| `jira-sync-card-summary.test.mjs` (60 tests) | PASS |
| Fast gate at Step 3 (`ci:fast`, 9961 tests) | PASS |

---

## Test Artifacts

### Test Commands Executed

```bash
CI=true command node --test shared/resources/tests/git-output-bounded.test.mjs shared/resources/tests/jira-sync-card-summary.test.mjs
npm run -s bundle:check
./node_modules/.bin/prettier --check shared/resources/tests/git-output-bounded.test.mjs shared/resources/tests/jira-sync-card-summary.test.mjs
bash .agents/skills/qa-task/references/changelog-cites.sh task.362
```

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: two medium findings, both reproduced, both inside the task's scope.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T362-CR-1 and T362-CR-2 fixed.

**Next Steps**: `/qa-fix` for both findings, then QA cycle 2.
