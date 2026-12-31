# QA Report: Task 371 - Task 370 probe follow-ups

**Task**: [Link to task document](./task.371.task-370-probe-follow-ups.md)
**Gate File**: [task.371.gate.1.task-370-probe-follow-ups.yml](./task.371.gate.1.task-370-probe-follow-ups.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: CONCERNS

---

## Executive Summary

The fix works. `casesSourceFor` now decides containment on real paths, and the new test goes red when the old `resolve`-only comparison is put back. Two findings stay open. Success criterion #4 was reworded at develop and has no approver. The new fallback also records a missing cases file under a symlinked root as an absolute path, where the base recorded it relative.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1079)

### Review Methodology

Direct tools. This is a small task: 3 phases, one module, low risk.

Diff review: code review. The diff covered 4 source files. The 6 bundled `references/` copies were left out because `npm run bundle:check` already shows them identical to their sources (0 problems). Reviewer dispatched at 05:31Z; it returned in 23014 ms (`duration_ms`).

CI on ed6ee8f90964: pending.

Step 4b ran `qa-execute-snippets.mjs` over `shared/resources/probe-boundary-rule.md` with `--diff-base` at the merge base. Result: 0 changed blocks, so the §3.3 edit is prose only. The file holds one block, classified `mutating`, and nothing was reported.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: real-path containment | CONCERNS | Verified | T371-QA-2: the fallback used for a missing path |
| Phase 2: §3.3 wording | PASS | Verified | The criterion was reworded at develop (T371-QA-1) |
| Phase 3: tests and comments | PASS | Verified | New test is mutation-proven; two stale comments reworded |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | In-repo file relative under a symlinked root | PASS | The new test asserts four spellings → `t/x.json` |
| 2 | In-repo symlink to an outside file recorded absolute | PASS | The same test asserts the via-link `y.json` path is absolute. "Recorded" means the probe record's `cases_source.path`, which `casesSourceFor` returns. This is a behaviour criterion held by a per-PR test |
| 3 | Existing `casesSourceFor` assertions unchanged | PASS | `security-probe.test.mjs`: 25/25 pass for `cases` |
| 4 | §3.3 run-count wording | PASS on content; unapproved rewording | §3.3 reads as the reworded criterion says (`probe-boundary-rule.md` §3.3). The rewording has no approver: T371-QA-1 |
| 5 | Stale test comments corrected | PASS | Comments now say "recorded resolved and absolute" |
| 6 | Mutation proof recorded in the QA report | PASS | See Mutation proof below |

### Mutation proof (criterion #6)

Snapshot taken with `cp shared/resources/security-probe.mjs <scratch>/sp.snapshot.mjs`. Inside `casesSourceFor`, `const root = real(repoRoot); const target = real(file);` was changed to `const root = resolve(repoRoot); const target = file;` with the Edit tool.

```text
$ command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs
ℹ pass 24
ℹ fail 1
✖ cases source: containment is decided on real paths, so a symlinked root keeps its files relative and an in-repo link to an outside file is absolute (T370-CR-4)
```

After the edit was reverted, `cmp <snapshot> shared/resources/security-probe.mjs` printed nothing and the same run gave 25 pass, 0 fail.

mutation-proven: `resolve`-only containment restored → cases source: containment is decided on real paths… (T370-CR-4) → covered

### Criteria drift

`criteria-drift.js --base-from-review develop` reports `drift` against the reviewed blob: criterion #4 is `reworded` and `approved: false`. Criterion #2 was briefly reworded at Step 5a to suit the record preflight. That rewording was reverted before review, and #2 no longer drifts.

### CHANGELOG

`changelog-cites.sh task.371` → `cites (task 371)`.

---

## Breaking Changes Validation

### Breaking Change: an in-repo symlink to an outside cases file is now recorded absolute
Documented: Yes (task Breaking Changes section, CHANGELOG)
Migration Path Provided: Yes (none needed: 0 of 704 tracked `*cases*.json` files are symlinks)
Migration Tested: N/A
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### MEDIUM Severity Issues (1)

**Issue: criterion #4 reworded without an approver (T371-QA-1)**
- **Severity**: MEDIUM
- **Category**: Quality (process)
- **Observation**: develop corrected criterion #4's wording to match the record's real fields. The correction is accurate, but it is a post-review edit with no `approved by <name>`.
- **Impact**: `/finalise` fails an unapproved criterion edit.
- **Recommendation**: the owner approves the wording or restores it. QA and `/qa-fix` cannot.

### LOW Severity Issues (1)

**Issue: a missing cases file under a symlinked root is recorded absolute (T371-QA-2)**. This comes from code-review CR-1 and was reproduced by QA.

```text
HEAD  existing: t/x.json     missing: <tmp>/link/t/missing.json
BASE  existing: t/x.json     missing: t/missing.json
```

The reproduction script, `<scratch>/repro-cr1.mjs`, calls the exported `casesSourceFor` with `repoRoot` set to a symlink. The base was run from a scratch worktree at `origin/develop`, which was removed afterwards. The control input is an existing file, and it is relative on both HEAD and the base. The CLI records only a cases file it has read, so the CLI cannot reach this case. Severity is LOW.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance: PASS
One extra `realpathSync` pair per recorded cases file.

### Reliability: PASS
A failed `realpath` falls back to `resolve`. T371-QA-2 is the one input where that fallback is wrong.

### Security: PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. The candidates were `casesSourceFor` and `isWithin`. `casesSourceFor` chooses how a path is recorded, and its answer prevents no action. `isWithin` is unchanged by this diff. `boundary_signals: []`.

### Maintainability: PASS
The JSDoc, the rule text and the CHANGELOG are updated.

---

## Code Review

**Correctness bugs (0).** CR-1 was raised as a cleanup, but QA reproduced it and now records it as T371-QA-2.

**Cleanups (1):**
- [low/high] `shared/resources/security-probe.mjs:5121`: the inline `real()` helper duplicates `realpathSafe` (`:1500`) and is weaker for a missing path. Suggested action: use `realpathSafe` for both paths. Promoted as T371-QA-2 (origin: code-review, reproduced by QA; confidence recorded unchanged as high).

boundary: false. Candidates: `casesSourceFor` (it changes the recorded path representation and gates nothing) and `isWithin` (not changed). `probes_executed: 0`.

**Platform variance.** The new test builds its fixtures under `os.tmpdir()`. It was run with `TMPDIR` pointing at a symlinked scratch directory, `TMPDIR=<scratch>/linktmp command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs`: exit 0, 25/25. The same run with the default `/tmp` also exited 0 with 25/25.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `casesSourceFor` cases tests (25) | PASS |
| Full fast gate at develop (`CI=true npm run test:remote`, bf42f8fc6; HEAD adds only the report) | PASS, 9934/0 |
| `npm run validate` for finalise, qa-story, qa-task, review-security | PASS (all rc 0) |

---

## Test Artifacts

### Test Commands Executed
```bash
command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs
TMPDIR=<scratch>/linktmp command node --test --test-name-pattern 'cases' shared/resources/tests/security-probe.test.mjs
npm run -s validate -- skills/<finalise|qa-story|qa-task|review-security>/
bash .agents/skills/qa-task/references/changelog-cites.sh task.371
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
```

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one unapproved criterion edit (MEDIUM) and one reproduced edge-case regression (LOW).
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: criterion #4 approved or restored.

---

**QA Report**: co-located at `task.371.qa.1.task-370-probe-follow-ups.md`
**Gate File**: co-located at `task.371.gate.1.task-370-probe-follow-ups.yml`
**Next Steps**: `/qa-fix` for T371-QA-2; the owner decides T371-QA-1.
