# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.6.docs-only-ci-check-time-limit.yml](./task.387.gate.6.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 6 is the one extra gate the owner granted, and the last. It reviews the narrowing fix
(`6b3b69331`), which changed the detector's description and no pattern. The three findings of cycle 5
are closed. Every criterion is met, and the check's median time at this head is 237 s against 285 s.
The narrowed description still promises more than the patterns deliver: five spellings, two of them
medium, each reproduced. No tracked test is left out of `test:docs` today.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] No breaking changes
- [x] Code on the feature branch with open PR #1105

### Review Methodology

Direct tools, one read-only diff reviewer and one read-only probe planner. The planner saw only the
detector's new header text, never the implementation, the guard's samples or earlier probe records.

Diff review: code review. Step 4b: not applicable — no runnable prose changed since gate 5.

CI on 6b3b69331ead: green

Re-review scope: files changed since gate 5 (head 0411efe78f56; 16 files) — default

---

## Re-Review Context

| Previous finding | Status | Evidence |
| ---------------- | ------ | -------- |
| Gate 5 CR-1: git pathspec magic and `]` (bug 3) | FIXED by narrowing | the header names both as not looked for |
| Gate 5 CR-2: quote in an `exec` command (bug 4) | FIXED by narrowing | the header names it as not looked for |
| Gate 5 CR-3: two shell own-directory forms (bug 5) | FIXED by narrowing | the header names both as not looked for |
| Gate 5 CR-4: a duplicate negative sample | FIXED | removed |
| Earlier probe sets | still hold | 232 recorded cases replayed: 1 differs, and it passes a file path, which the guard now judges itself (`tests/docs-check-coverage.test.js:31`) |

---

## New Findings This Cycle

- **[medium]** `tests/lib/docs-reads.js:37` — CR-1: git glob and quote forms the header promises answer false.
- **[medium]** `tests/lib/docs-reads.js:33` — CR-2: a command in a template literal over two lines answers false.
- **[low]** `tests/lib/docs-reads.js:31` — CR-3: `fs.watch`, `fs.statfsSync`, `fs.openAsBlob` and a `path.posix.join` argument answer false.
- **[low]** `tests/lib/docs-reads.js:35` — CR-4: a `./../docs/…` path in `require` answers false.
- **[low]** `tests/lib/docs-reads.js:28` — CR-5: a root variable with a modifier, or quoted apart from its path, answers false.
- **[low, cleanup]** `tests/docs-check-coverage.test.js:164` — CR-6: the samples do not test the limits of the header's wording.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: stop the check at its limit | PASS | Verified | Files unchanged since gate 3 |
| Phase 2: say why it did not pass | PASS | Verified | Files unchanged since gate 3 |
| Phase 3: the narrower check | CONCERNS | Verified | Description gaps CR-1 to CR-5 |

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1-3 | Stop and reason criteria | PASS | code and tests unchanged since gate 3; CI green |
| 4 | Every test the guard classifies as a reader is in `test:docs` | PASS | `tests/docs-check-coverage.test.js:220` |
| 5 | Median of five runs at most 285 s | PASS | Record 1: 237 s |
| 6 | `npm run ci` passes | PASS | Record 3: CI green on `6b3b69331` |
| 7 | `npm run bundle:check` passes | PASS | Record 3 |
| 8 | Skill validators pass | PASS | Record 3 |
| 9 | Each mutation turns a test red | PASS | Record 2 |
| 10, 11 | CHANGELOG and configuration reference | PASS | `CHANGELOG.md:9`, `docs/reference/configuration.md:488` |

Criteria drift: clean. CHANGELOG: cites (task 387).

---

## Records

### Record 1 — timing

`npm run format:check && npm run test:docs && npm run eval:all` (the `checkCommand`), five times in a
row on the maintainer's laptop at `6b3b69331`, 2026-12-28, 22:36 to 22:55. `uptime` read
`up 12 days, 1 user` throughout. The head was `6b3b69331` before and after the runs.

| Run | Wall clock | Load before | Load after | Exit |
| --- | ---------- | ----------- | ---------- | ---- |
| 1 | 237 s | 0.13, 0.30, 0.40 | 1.48, 1.09, 0.72 | 0 |
| 2 | 237 s | 1.48, 1.09, 0.72 | 1.92, 1.51, 0.98 | 0 |
| 3 | 238 s | 1.92, 1.51, 0.98 | 1.18, 1.49, 1.11 | 0 |
| 4 | 238 s | 1.18, 1.49, 1.11 | 1.33, 1.54, 1.22 | 0 |
| 5 | 237 s | 1.33, 1.54, 1.22 | 1.44, 1.63, 1.34 | 0 |

Median of the five runs: **237 s**, against a bound of 285 s. No outliers: the runs span 1 s.

### Record 2 — mutations

The five mutations of the Testing Strategy. Their code, their tests and `package.json` are unchanged
since gate 3 (`git diff` from that head names none of them).

mutation-proven: M1, single `SIGKILL` restored → the `task.387:` external `SIGINT`, external `SIGTERM`, second-signal and TMPDIR-wrapper-group tests → covered

mutation-proven: M2, `SIGKILL` step removed → `a timed-out check whose shell dies first is resolved only after SIGKILL ended the member ignoring SIGTERM` → covered

mutation-proven: M3, reason line removed → `every answer but tree-equivalent says its reason and detail on stderr, in one line` → covered

mutation-proven: M4, the poll's print removed → `the 6c poll shows why a local check did not pass, once, and its result line is unchanged` → covered

mutation-proven: M5, a test file dropped from `test:docs` → `every test that reads docs/ or CHANGELOG.md is in test:docs` → covered

This cycle's four new samples, at `6b3b69331`, each on a copy of `tests/lib/docs-reads.js` swapped in
by a preload. The unchanged copy stayed green.

mutation-proven: `here` dropped from the own-directory names → `the detectors see each spelling, and not a fixture's` → covered

mutation-proven: `import.meta.dirname` dropped → `the detectors see each spelling, and not a fixture's` → covered

mutation-proven: the `*.md` glob arm removed → `the detectors see each spelling, and not a fixture's` → covered

mutation-proven: `=` removed from the `exec` pattern → `the detectors see each spelling, and not a fixture's` → covered

The cycle 5 detector mutants were re-run at this head: the detector before `0411efe78`, each of the 14
detector lines removed, bound names unread and seven single-arm mutants all turn the same test red.

### Record 3 — commands

- CI on PR #1105 at `6b3b69331` (`qa-ci-read.sh`): `CI_STATE=SUCCESS`.
- LAN server, `npm run test:remote` (`ci:fast`): exit 0, 10157 passed, 0 failed, 3 skipped. It ran before one comment-only edit to the guard test; CI above ran on the committed head.
- `CI=true node --test tests/docs-check-coverage.test.js` at `6b3b69331`: 7 passed, 0 failed.
- `npm run bundle:check` at `6b3b69331`: exit 0.
- `npm run validate` for `develop-next`, `develop-batch`, `develop-bug`, `develop-story`, `develop-task`, `finalise`, `qa-story`, `qa-task` at `6b3b69331`: each exit 0.

---

## Breaking Changes Validation

None. The change since gate 5 is to comments, two test files and documentation.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (2)

**Issue: git glob forms the header promises are not seen (CR-1)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.387.bug.6.git-glob-forms-missed.md](./task.387.bug.6.git-glob-forms-missed.md)

**Issue: a multi-line template command is not seen (CR-2)**

- **Severity**: MEDIUM
- **Category**: Quality
- **Bug Report**: [task.387.bug.7.multiline-exec-missed.md](./task.387.bug.7.multiline-exec-missed.md)

### LOW Severity Issues (3)

CR-3 to CR-5, described under Code Review.

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 3

---

## NFR Assessment

### Performance — PASS

Median 237 s against 285 s (Record 1).

### Reliability — CONCERNS

A test written in one of the missed forms would be left out of the docs-only check while the guard
stays green. No tracked test is left out today.

### Security — CONCERNS

- **Status**: CONCERNS
- **Evidence**: measured
- **Probes executed**: 66
- The planned cases: 0 reproduced, 0 overblocked, 0 escaped. The five gaps came from the code review
  and were reproduced by hand, so they are not in that count. Cases and run record:
  `task.387.qa.6.security.cases.json`, `task.387.qa.6.security.run.json`.

### Maintainability — PASS

The header is a list of forms in prose. A phrase such as "an `fs` call" or "a `*.md` glob" covers more
than a pattern does, and nothing in the suite holds the two together (CR-6).

---

## Code Review

boundary: true — `readsDocsInSource`. Anchors checked with `finding-anchors.js`. Code review blocking:
on.

**Correctness bugs (5)**, each `origin: code-review, reproduced by QA`:

- [medium/high] `tests/lib/docs-reads.js:37` — CR-1. Reproduced: `"docs*"`, `"**/task.*.md"`, `"*/*/*.md"`, a backtick-quoted `ls-files` and a path 220 characters after `grep` answer false. Control: `["ls-files", "--", "docs"]` answers true.
- [medium/high] `tests/lib/docs-reads.js:33` — CR-2. Reproduced: ``execSync(`set -e\ncat docs/a.md`)`` over two lines answers false. Control: ``execSync(`cat docs/a.md`)`` answers true.
- [low/high] `tests/lib/docs-reads.js:31` — CR-3. Reproduced: `fs.statfsSync`, `fs.openAsBlob`, `fs.watch` and `readFileSync(path.posix.join("docs", "a.md"))` answer false. Control: `fs.readFileSync("docs/a.md")` answers true.
- [low/medium] `tests/lib/docs-reads.js:35` — CR-4. Reproduced: `require("./../docs/a.js")` answers false. Control: `require("../docs/a.js")` answers true.
- [low/low] `tests/lib/docs-reads.js:28` — CR-5. Reproduced: `cat "${REPO_ROOT:?}/docs/a.md"` and `cat "$ROOT"/"docs/a.md"` answer false. Control: `cat "$ROOT/docs/a.md"` answers true.

**Cleanups (1)**:

- `tests/docs-check-coverage.test.js:164` — CR-6: add a sample at each boundary the description states.

None is pre-existing: both files are new on this branch. None works by hiding a read, so the task's
stated threat does not move any of them out of the gate.

How far the missed shapes occur in the 382 tracked test files:

| Shape | Files | Not seen by the detector | Left out of `test:docs` while reading the documents |
| ----- | ----- | ------------------------ | --------------------------------------------------- |
| `docs*` glob | 0 | 0 | 0 |
| `*.md` glob with a folder pattern | 7 | 6 | 0: each holds it as config text |
| backtick `ls-files` / `grep` verb | 2 | 1 | 0: it is on the hand list |
| template command with the document on a later line | 0 | 0 | 0 |
| `fs.watch`, `statfsSync`, `openAsBlob` on a document | 0 | 0 | 0 |
| `path.posix.join` of a document | 0 | 0 | 0 |
| `./../` path to a document | 0 | 0 | 0 |
| modified or split-quoted root variable | 0 | 0 | 0 |

---

## Regression Testing

The detector's patterns are unchanged, so its verdicts over the tracked tests are unchanged; the guard
passes in CI. PASS.

---

## Recommendations

### Immediate Actions (Blocking)

1. Decide how to close CR-1 to CR-5. No fix runs without a new grant.

### Short-term Actions (Non-Blocking)

1. Make the promise a set the suite enumerates: the header promises true for the positive samples of
   the guard test and only describes them. A mismatch between description and pattern then cannot
   exist, and no pattern needs to change.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: every criterion is met; five reproduced gaps between the detector's description and its
patterns stay open.
**Quality Score**: 80/100
**Deployment Recommendation**: CONDITIONAL
**Conditions**: the findings fixed, or accepted as a residual.

---

**QA Report**: co-located at `task.387.qa.6.docs-only-ci-check-time-limit.md`
**Gate File**: co-located at `task.387.gate.6.docs-only-ci-check-time-limit.yml`
**Next Steps**: loop limit reached; the owner chooses.
