# QA Report: Task 344 - tick-in-pr refuses a --base or --branch that is not a branch name

**Task**: [task.344.tick-in-pr-ref-name-guard.md](./task.344.tick-in-pr-ref-name-guard.md)
**Gate File**: [task.344.gate.1.tick-in-pr-ref-name-guard.yml](./task.344.gate.1.tick-in-pr-ref-name-guard.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-04
**Testing Completed**: 2026-12-04
**Gate Status**: PASS

---

## Executive Summary

First review of PR #1025: a parse-time `isRefName` check in `tick-in-pr.js` over `--base` and `--branch`. Both phases are delivered, all four affected suites pass, and each of the three mutations the task names turns the task.344 test red. One advisory code-review finding is a scope decision the task makes on purpose.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (2/2, plan items `[x]`)
- [x] Tests passing
- [x] Breaking change documented (§ 5, CHANGELOG)
- [x] Code on feature branch with open PR (#1025, OPEN, base develop)

### Testing Approach

- [x] Automated Testing (unit, CLI fixture)
- [x] Regression Testing
- [x] Security Review (probe engine)
- [x] Code Review (Step 3b)

### Review Methodology

Direct tools: small task (2 phases, low risk). Diff review: code review (one read-only Explore subagent, about 40 s, from the completion notice's `duration_ms` 40266). The patch was scoped to `shared/resources/tick-in-pr.js`, its test and `CHANGELOG.md`. The bundled copies are generated, and `bundle:check` holds them to source. The traceability matrix came from the pipeline's mapper (`.summaries/qa-traceability-matrix.md`).

`CI on 25f86e5aa6d1: pending`

Step 4b: not applicable. No runnable prose in the change set: no `SKILL.md` or `shared/resources/*.md` changed.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: refuse a non-branch-name value | PASS | Verified | `tick-in-pr.js:73` require; `:521–526` loop over `base`/`branch` before any exec |
| Phase 2: bundle and docs | PASS | Verified | develop-next/develop-batch `tick-in-pr.js` refreshed, `pipeline-answers.js` added; CHANGELOG `[Unreleased]` Changed entry |

**Overall Phase Completion**: 2/2 phases passed

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Evidence |
| --- | --- | --- | --- | --- |
| F1 hostile values refused as usage at three call sites | exit 2, `usage`, flag named | as target | PASS | `tick-in-pr.test.mjs` task.344 test (committed, per PR) |
| F2 no `refs/heads/main` written | absent | absent | PASS | same test, `rev-parse -q --verify` throws |
| F3 legitimate names accepted, suites pass | pass | 28/28, 37/37, 23/23, 59/59 | PASS | controls `epic/1.2.x`, `hotfix/v0.73.1`, `feature/task.1.x`; suites run this cycle |
| P1 no performance bound; pure string check | no git process | none | PASS | `tick-in-pr.js:521–526` |
| Q1 each § 8 mutation reds only the tests it names | red as named | as named | PASS | mutation lines below |
| Q2 `bundle:check` clean; `validate` both skills | 0 / 0 | 0 problems; rc 0, rc 0 | PASS | commands below |
| Q3 PR CI green; pre-push gate recorded | green | CI pending; `ci:fast` via `test:remote` 9516 pass / 0 fail in the implementation report | pending | graded at `/finalise` on the final commit |
| Q4 requires `./pipeline-answers.js`, calls `isRefName` for both | present | present | PASS | `tick-in-pr.js:73`, `:522–523` |
| M1 CHANGELOG entry citing (task 344), breaking, migration | present | present | PASS | `changelog-cites.sh task.344` → `cites (task 344)` |

Criteria drift: `clean` (base `reviewed-blob`). Boundary signals in the criteria: none (`[]`).

---

## Breaking Changes Validation

### Breaking Change: a non-branch-name `--base` / `--branch` is `usage`
Documented: Yes (§ 5, CHANGELOG `Breaking (narrow)`)
Migration Path Provided: Yes (pass the plain branch name)
Migration Tested: Yes (route/probe controls accept plain names)
Consumer Code Updated: N/A (both pipelines already pass plain names)

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 (one advisory code-review finding, below)

---

## NFR Assessment

### Performance — PASS
A pure string check. No git process added.

### Reliability — PASS
The refusal happens in `parseArgs`, before `makeExec`. The existing behaviour suites are unchanged.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 26 (`escaped: 0`). Run record: `task.344.qa.1.security.run.json`
- The guard is a boundary: a predicate whose `false` stops a `git fetch`. It was probed with `--sink git-name --entry 'shared/resources/pipeline-answers.js#isRefName'`, and the engine answered `a-hostile-case-passed-a-control-that-rejects-others` (`reproduced: 2`).
- **Reading of the mismatches:** the `git-name` corpus models repository file-path classifiers (the docs-only matcher), not ref names. Its two hostile accepts are `skills-config.yaml`-shaped names, which are valid branch names and harmless to `git fetch origin <name>`. Its eight legitimate rejects are paths such as `docs/c++.md` and `docs/archive..2026.md`, which the documented narrowing to `[A-Za-z0-9._/-]` refuses on purpose (task § 3, `pipeline-answers.js` doc comment). None is a defect in this change. No corpus sink models ref names, which is recorded as a future recommendation.
- Ref-name hostility is held by the committed task.344 test: refspecs, `-m`, `a..b`, `foo.lock`, `a b` and `@{-1}`, each at three call sites, plus a check that no ref is written.

### Maintainability — PASS
It reuses the repository's one branch-name rule. Bundles are fresh and both skills validate.

---

## Code Review

**Correctness bugs (1):**
- [low/low] `shared/resources/tick-in-pr.js:523`: `isRefName` is narrower than git, so `probe --branch` answers `usage` on a git-valid name such as `fix/a+b` or `feat/x@y`. develop-next and develop-batch then report that as a caller error. Suggested action: a refusal reason of its own, or a CHANGELOG line naming the character set.
  - Reproduced by QA. `tick-in-pr.js probe --branch 'fix/a+b' --source roadmap --file … --item T1 --pr 7 --json` gave `usage`, `--branch must be a branch name (got "fix/a+b")`, and the same for `feat/x@y`. `git check-ref-format --branch` accepts both. Control: `feature/task.1.x` passes the guard and reaches the fetch (`unknown`, no remote ref).
  - **Not entered in `top_issues[]`.** The behaviour is the task's stated design: § 3 says "git's ref-name rules narrowed to `[A-Za-z0-9._/-]`", and the `isRefName` doc comment says "Narrower than git, on purpose". The reproduction confirms specified behaviour, not a defect. Every branch the pipelines create (`feature/task.N.slug`, `bugfix/<stem>`, `epic/P.E.slug`) is inside the set. Routed to `recommendations.future`.

**Cleanups (0).**

**Boundary:** `boundary: true`. `probes_executed: 26`, `escaped: 0`, from the run record's `totals`.

**Mutation proofs** (each applied with the Edit tool against a `cp` snapshot, then restored; `cmp` against the snapshot printed nothing and the suite was back at 28/28):

- mutation-proven: loop over `["branch"]` only (base check dropped) → `ref names: … (task.344)` red at `needs-rebase --base "develop:refs/heads/main"` (actual 1, expected 2) → covered
- mutation-proven: loop over `["base"]` only (branch check dropped) → `ref names: … (task.344)` red at `probe --branch "develop:refs/heads/main"` → covered
- mutation-proven: `!isRefName(o[k])` → `/^-/.test(o[k])` → `ref names: … (task.344)` red at `needs-rebase --base "develop:refs/heads/main"` → covered

All 3 of 3 named mutations were proven.

---

## Regression Testing

| Area | Result |
| --- | --- |
| tick-in-pr (route, probe, needs-rebase, refusal) | PASS 28/28 |
| tick-in-pr-blocks (develop-next prose blocks) | PASS 37/37 |
| tick-in-pr-batch-blocks (develop-batch prose blocks) | PASS 23/23 |
| pipeline-answers (`isRefName` 11b) | PASS 59/59 |

---

## Test Artifacts

### Files Reviewed
- `shared/resources/tick-in-pr.js`
- `shared/resources/tests/tick-in-pr.test.mjs`
- `shared/resources/pipeline-answers.js`
- `CHANGELOG.md`
- `skills/develop-{next,batch}/references/` (bundled)

### Test Commands Executed
```bash
command node --test shared/resources/tests/tick-in-pr.test.mjs          # 28 pass, 0 fail
command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs   # 37 pass, 0 fail
command node --test shared/resources/tests/tick-in-pr-batch-blocks.test.mjs  # 23 pass, 0 fail
command node --test shared/resources/tests/pipeline-answers.test.mjs    # 59 pass, 0 fail
npm run -s bundle:check                     # 129 skill(s) checked, 0 problems
npm run -s validate -- skills/develop-next/ # rc 0
npm run -s validate -- skills/develop-batch/ # rc 0
command node .agents/skills/qa-task/references/security-probe.mjs --sink git-name \
  --entry 'shared/resources/pipeline-answers.js#isRefName' --repo-root . \
  --record docs/tasks/task.344.tick-in-pr-ref-name-guard/task.344.qa.1.security.run.json --json
```

### Coverage Report
Not measured. The repository runs `node --test` without coverage instrumentation.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. CR-1: give `probe --branch` on a git-valid name outside the set a clearer refusal, or document the set.
2. Add a ref-name sink to the security-input corpus.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: All criteria QA can grade pass. Three of three named mutations are covered. There are no open findings. Q3 (PR CI) is pending and is graded at `/finalise`.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.344.qa.1.tick-in-pr-ref-name-guard.md`
**Gate File**: co-located at `task.344.gate.1.tick-in-pr-ref-name-guard.yml`
**Next Steps**: 5c PR conformance review, then `/finalise`.
