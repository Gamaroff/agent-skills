# Bug Report: Task 387 - The docs-read detector misses ordinary spellings

**Task**: [Link](./task.387.docs-only-ci-check-time-limit.md)
**Bug ID**: TASK-387-BUG-1
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-28

## Description

`readsDocsInSource` in `tests/lib/docs-reads.js` answers `false` for some ordinary ways a test reads
this repository's `docs/` or `CHANGELOG.md`. The guard `tests/docs-check-coverage.test.js` then does
not ask for that test to be in `npm run test:docs`.

## Steps to Reproduce

Call `readsDocsInSource` with each source text:

| Source text | Answer |
| --- | --- |
| `join(HERE, "..", "..", "..", "docs", "a.md")` | `false` |
| `readFileSync("CHANGELOG.md", "utf8")` | `false` |
| `readFileSync(new URL("../../../CHANGELOG.md", import.meta.url))` | `false` |
| `const repo = resolve(HERE, "../..");` then `join(repo, "docs", "a.md")` | `false` |

Recorded by the probe in `task.387.qa.2.security.run.json`. Control: `join(REPO, "docs", "x.md")`
answers `true`, and an empty source answers `false`.

## Expected Behavior

Each of the four answers `true`: the guard states that it sees a new test that builds a path to the
repository's `docs/` or `CHANGELOG.md`.

## Actual Behavior

Each answers `false`.

## Impact

A new test written in one of these ways can be left out of the docs-only check with nothing failing.
A docs-only commit that breaks it then clears locally; CI on `develop` still runs it. No current test
was found to be missed.

## Recommendation

Recognise a root bound under any variable name when the bound path is only `..` segments after the
test's own location, accept `HERE` beside `__dirname`, and accept the `readFileSync` and `new URL`
spellings. Add each as a sample in the detector test. The same narrowing fixes the low finding CR-3
(a fixture directory bound under `__dirname` is counted as the repository).

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-28

The detector listed accepted names (`REPO`, `ROOT`, `__dirname`) instead of saying what makes a path
the repository's: it is built from the test's own location by steps up only.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-28

- `tests/lib/docs-reads.js`: a root bound under any name to the test's own directory and `..` steps
  only now counts; `HERE`, `here`, `import.meta.dirname` and the inline `dirname(fileURLToPath(…))`
  count beside `__dirname`; `readFileSync`, `readdirSync` and `new URL(…, import.meta.url)` spellings
  count.
- `tests/docs-check-coverage.test.js`: each spelling added as a sample, with the fixture-directory
  cases as negatives. `jira-sync-card-summary.test.mjs` left the hand list: the detector now sees it.

**Decision**: one rule for the root rather than more accepted names.

**Testing**: saved probe cases re-run, 35 executed, 0 reproduced, 0 overblocked. Nine mutants of the
detector, each red against the samples. Over 380 tracked tests the old and new detectors differ by
one gained file and none lost.

**Verification Steps for QA**:

1. `command node --test tests/docs-check-coverage.test.js`
2. Re-run the probe with `task.387.qa.2.security.cases.json`.

## Status History

| Date       | Status       | Changed By | Notes                          |
| ---------- | ------------ | ---------- | ------------------------------ |
| 2026-12-28 | New          | qa-task    | Found in QA cycle 2            |
| 2026-12-28 | In Progress  | qa-fix     | Investigation started          |
| 2026-12-28 | Ready for QA | qa-fix     | Fix implemented, awaiting gate |
| 2026-12-28 | Closed | qa-task | Verified by task.387.qa.3.docs-only-ci-check-time-limit.md |
