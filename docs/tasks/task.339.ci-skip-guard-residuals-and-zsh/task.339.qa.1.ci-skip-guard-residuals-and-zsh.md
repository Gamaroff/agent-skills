# QA Report: Task 339 - CI skip guard: task 324 residuals and is_docs under zsh

**Task**: [task.339.ci-skip-guard-residuals-and-zsh.md](./task.339.ci-skip-guard-residuals-and-zsh.md)
**Gate File**: [task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml](./task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-03
**Testing Completed**: 2026-12-03
**Gate Status**: PASS

---

## Executive Summary

First review of PR #1009 at `fcf2a2c2a`. All three phases are in place. The three suites pass (174 tests, zsh present). Each of the five changes has a committed test that went red when the change was reverted. Task 324's probe plan, re-run on all three entries, reproduces nothing and no longer overblocks under zsh. The diff review found no defects.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete (status `ready-for-review`)
- [x] All implementation phases completed (3/3 ticked)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1009 → develop)

### Testing Approach

- [x] Automated Testing (unit)
- [x] Regression Testing
- [x] Security Review (probe engine)
- [x] Code Review

### Review Methodology

Direct tools. Small task: 3 phases, low risk, one area. Traceability mapper not dispatched; criteria mapped internally.

Diff review: code route. A read-only Explore subagent got the `origin/develop...HEAD` diff without `docs/tasks/`: 7 files, 390 lines. Dispatched 12:53:18Z; the completion notice gave `duration_ms` 55027. It returned no findings.

Step 4b: not applicable. There is no runnable prose in the change set: no `SKILL.md` or `shared/resources/*.md` changed.

CI on fcf2a2c2aba0: pending

Mutations ran in a scratch worktree (`git worktree add --detach`), after the reviewer returned. The worktree was removed afterwards. The live tree was not mutated.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: Guard messages and scope (QA-28, QA-29) | PASS | Verified | `walk(n, parentKey)`: any case only when `parentKey === "env"`. `NOT_THE_NAME` is used for a named key that is not exact and not matched in any case. |
| Phase 2: The runner assumption (QA-27) | PASS | Verified | `LIMITS` entry at `check-ci-skip.mjs:60`; runbook sentence under "What the guard promises". |
| Phase 3: is_docs under zsh | PASS | Verified | `[ -z "${ZSH_VERSION:-}" ] \|\| emulate -L sh` is the first line of `is_docs` in both templates (`github-actions/classify-changes.sh:77`, `bitbucket-pipelines/classify-changes.sh:47`). |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| F1 | `DOCS_PATTERNS-x` is refused with a message that does not say "write it in upper case" | `check-ci-skip.test.js` "exit 2: DOCS_PATTERNS-x as an env: key is not the exact name, and is not told to use upper case", passing | PASS |
| F2 | A `with:` input `docs_patterns` passes; `MY_DOCS_PATTERNS` and `docs_patterns_x` pass | "a lower-case pattern name as a with: input of a sibling step passes" and the `MY_DOCS_PATTERNS` / `docs_patterns_x` test, passing | PASS |
| F3 | `LIMITS` and the runbook state the Linux/macOS runner assumption | "the limits printed with every result state the Linux or macOS runner assumption", passing; `docs/runbooks/ci-docs-only-skip.md` sentence read in the diff | PASS |
| F4 | Under zsh, `is_docs` gives bash's answer for every classifier row and the 8 deferred cases, in both templates | "sourced into zsh, is_docs gives bash's answers and leaves the caller's options alone", in both `classify-changes.test.js`. It covers 12 paths × 4 pattern settings and compares the result with bash. It ran here: zsh is at `/usr/bin/zsh`. On CI, `.github/workflows/test.yml` installs zsh. | PASS |
| F5 | The two `is_docs` bodies are still identical | Parity test in `bitbucket-pipelines/classify-changes.test.js`, passing | PASS |
| Q1 | Every mutation in § 8 recorded with the test it turned red | See the Mutation record below: 5 of 5 `covered` | PASS |
| Q2 | Probe re-run reports 0 overblocked and 0 reproduced on both `is_docs` entries | See the Probe record below | PASS |
| Q3 | The PR head's `Test` and `ShellCheck` CI jobs pass | CI on fcf2a2c2aba0 is pending; `/finalise` grades this criterion on the final commit. Locally, `npm run lint:shell` exits 0. | Pending (finalise) |
| M1 | `CHANGELOG.md` `[Unreleased]` cites (task 339) | `changelog-cites.sh task.339` → `cites (task 339)`, rc 0 | PASS |

### Mutation record (criterion Q1)

Each mutation was made with the file tool in a scratch worktree at `fcf2a2c2a`. Each was run with `node --test --test-reporter=tap <suite>` and then restored. The baseline was green again before the next mutation: guard 82/82, classifiers 92/92.

```
mutation-proven: drop `isEnvMap &&` from the any-case test (check-ci-skip.mjs:739) → "a lower-case pattern name as a with: input of a sibling step passes" → covered
mutation-proven: give MISSPELT to every non-exact named key (check-ci-skip.mjs:746) → "exit 2: DOCS_PATTERNS-x as an env: key is not the exact name, and is not told to use upper case" → covered
mutation-proven: isEnvMap = false (check-ci-skip.mjs:737) → "exit 2: a lower-case pattern name in a sibling step's or a container's env: is still refused" and the existing "exit 2: a pattern name spelt in any case but upper, as a key at any env: level" → covered
mutation-proven: delete the runner LIMITS entry (check-ci-skip.mjs:60) → "the limits printed with every result state the Linux or macOS runner assumption" → covered
mutation-proven: replace the zsh guard line with `:` in both templates (parity kept) → "sourced into zsh, is_docs gives bash's answers and leaves the caller's options alone" in both classify-changes.test.js → covered
```

The task's § 8 names three mutations: the `env:`-only condition, the old `MISSPELT` branch and the zsh fix. All three are above, with the two extra ones.

### Probe record (criterion Q2)

The command was run from the repository root. The plan is task 324's `task.324.dod.1.security.plan.json` with each `cases_file` inlined, so it uses the same cases:

```
command node .agents/skills/finalise/references/security-probe-plan.mjs --plan <task 324 plan, cases inlined> \
  --record docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.qa.1.security.run.json \
  --cases-base docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.qa.1.security.cases \
  --repo-root "$PWD" --json
```

Output (rc 0), from `task.339.qa.1.security.run.json`:

| Entry | executed | reproduced | overblocked | escaped | task 324's record |
| --- | --- | --- | --- | --- | --- |
| `shell-fn:…/bitbucket-pipelines/classify-changes.sh#is_docs` | 24 | 0 | 0 | 0 | overblocked 4 |
| `shell-fn:…/github-actions/classify-changes.sh#is_docs` | 24 | 0 | 0 | 0 | overblocked 4 |
| `cli:…/github-actions/check-ci-skip.mjs` | 27 | 0 | 0 | 0 | overblocked 0 |

Totals: `{"executed":75,"reproduced":0,"escaped":0}`.

---

## Breaking Changes Validation

None declared. QA-29 changes one verdict, and it is intended: a `with:` input named like a pattern key now passes. The tests pin that every `env:` map still refuses a lower-case key. **Overall:** PASS.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

- The task's Change Log `develop` row says "9 tests (5 guard, 2 zsh × 2 templates)". The branch adds 7: 5 in `check-ci-skip.test.js` and 1 in each `classify-changes.test.js`. The PR body has the right count. This is report-only. The Change Log is append-only, so `/finalise`'s row can give the right figure.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
No bound is claimed. Under zsh each `is_docs` call saves and restores options once. Under bash the guard is one test.

### Reliability — PASS
`emulate -L sh` is local to the function. A test checks that the caller's `shwordsplit`/`noglob`/`globsubst` are unchanged after the call. A path that cannot be classified still reads as code, so the classifier still fails safe.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 75 (run record `task.339.qa.1.security.run.json`, `totals.executed`); escaped 0
- Boundary: true. `is_docs` is a classifier whose `false` runs CI. `check-ci-skip.mjs` refuses workflows. `boundary_signals`: `["refused","is refused"]`.

### Maintainability — PASS
The two `is_docs` bodies stay identical, and the parity test checks this. Each change has a committed test that its mutation turned red.

---

## Code Review

**Correctness bugs (0):** none.

**Cleanups (0):** none.

The reviewer read all 390 diff lines in 7 files. It checked `walk()` against `allowedEnvs` and the workflow-level env check, and ran the three suites in its own scratch directory, with zsh present. `finding-anchors.js`: `ok` (no anchors to check). Gate mapping: `code_review_blocking=true` (run-level); nothing to map.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `check-ci-skip.test.js` (82 tests) | PASS |
| `github-actions/classify-changes.test.js` and `bitbucket-pipelines/classify-changes.test.js` (92 tests) | PASS |
| Step 3 fast gate (`npm run test:remote`, `ci:fast`, same code at `da218106d`) | 9473 tests, 0 fail |
| `npm run lint:shell` | rc 0 |
| `prettier --check` on the changed `.js`/`.mjs` | clean |

---

## Test Artifacts

### Files Reviewed
- `docs/examples/ci/github-actions/check-ci-skip.mjs`, `check-ci-skip.test.js`
- `docs/examples/ci/github-actions/classify-changes.sh`, `classify-changes.test.js`
- `docs/examples/ci/bitbucket-pipelines/classify-changes.sh`, `classify-changes.test.js`
- `docs/runbooks/ci-docs-only-skip.md`, `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test --test-reporter=tap docs/examples/ci/github-actions/check-ci-skip.test.js docs/examples/ci/github-actions/classify-changes.test.js docs/examples/ci/bitbucket-pipelines/classify-changes.test.js   # 174 pass, 0 fail, 0 skipped
npm run lint:shell                                                    # rc 0
./node_modules/.bin/prettier --check docs/examples/ci/github-actions/*.js docs/examples/ci/github-actions/*.mjs docs/examples/ci/bitbucket-pipelines/*.js
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json   # ["refused","is refused"]
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
bash .agents/skills/qa-task/references/changelog-cites.sh task.339   # cites (task 339)
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1009   # pending
```

No standards-named validation command applies: `npm run validate` covers skills, and no skill changed.

### Coverage Report
Not measured. The repository has no coverage tooling for `docs/examples/ci`.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Give the right test count (7) in `/finalise`'s Change Log row.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion that can be graded before merge is met, with committed tests and measured evidence. Q3 (CI on the head) is graded by `/finalise`.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.339.qa.1.ci-skip-guard-residuals-and-zsh.md`
**Gate File**: co-located at `task.339.gate.1.ci-skip-guard-residuals-and-zsh.yml`
**Next Steps**: 5c PR conformance review, then `/finalise`.
