# QA Report: Task 372 - review-bug stale pre-pass diffs the files a bug names

**Task**: [task.372.review-bug-stale-pre-pass-diffs-named-files.md](./task.372.review-bug-stale-pre-pass-diffs-named-files.md)
**Gate File**: [task.372.gate.2.review-bug-stale-pre-pass-diffs-named-files.yml](./task.372.gate.2.review-bug-stale-pre-pass-diffs-named-files.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 2 re-reviewed the whole branch at `ed7341109` as a refute pass. Cycle 1's three fixes hold:
each one was mutation-proven again in a scratch worktree, and the re-run security probe now rejects
all three reflog selectors. The refute pass found two MEDIUM defects in `bug-moved-since.js`, and QA
reproduced both with controls. Named files reach git as pathspecs, so a glob-character path matches
other files. The `--follow` add lookup can also take another document's add commit, and its template-rename
case comes from the T372-QA-2 fix.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T372-QA-1: diff-tree without `-z` dropped a non-ASCII named file | low | ✅ FIXED | `-z` + NUL split; test "a named file with a non-ASCII name…"; dropping `-z` turns it red |
| T372-QA-2: a renamed bug took the rename as its baseline | low | ⚠️ FIXED, fix introduced T372-QA-5 (b) | `--follow`; test "a bug moved after filing…"; dropping `--follow` turns it red. The same `--follow` follows a template-filed bug back to a deleted similar bug |
| T372-QA-3: `--head @{-1}` accepted | low | ✅ FIXED | `@{` refused as usage; test "--head refuses a reflog selector…"; probe rejects `@{-1}`, `HEAD@{1}`, `develop@{yesterday}` |

---

## New Findings This Cycle

- **[medium]** `shared/resources/bug-moved-since.js:216`: named files reach `git log` and `git diff-tree` as pathspecs, so `app/[id]/page.tsx` also matches `app/i/page.tsx`. A commit touching only the unrelated file reads as `moved` with `files: []` → `--literal-pathspecs`, and drop commits whose filtered list is empty (T372-QA-4).
- **[medium]** `shared/resources/bug-moved-since.js:184`: the last line of `log --follow --diff-filter=A` can be the add of a different document, at a reused path or through a template-rename, so earlier commits read as `moved` → follow a rename only when it keeps this bug's identity, and take the newest add at a re-added path (T372-QA-5).
- **[low, advisory]** `shared/resources/bug-moved-since.js:96`: `--head` still accepts other clone-local selectors (`:/text`, `FETCH_HEAD`, `ORIG_HEAD`). Not reproduced (CR-3).

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1083)

### Testing Approach

- [x] Automated Testing (unit, wiring)
- [x] Regression Testing
- [x] Security Review (security-probe.mjs, cli form)
- [x] Code Review (refute pass)

### Review Methodology

Direct tools, with one read-only Explore subagent for the diff review.

- Diff review: code review, **cycle 2 refute pass** over the whole branch diff `origin/develop...HEAD` (17 files) with the REFUTE PASS directive. Dispatched 2026-12-15T13:15:40Z; the completion notice reports `duration_ms` 64880.
- Re-review scope: unscoped (cycle 2 refute pass; prior gate PASS, safety clause 1 false).
- Anchors: `finding-anchors.js` → `ok`, all three findings `anchor_check: ok`.
- Step 4b: run (see Test Artifacts).
- CI_SUMMARY=CI on ed73411093a7: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Engine `bug-moved-since.js` | CONCERNS | 19/19 | T372-QA-4/5 in the baseline and named-file paths |
| Engine tests | PASS | 19/19 | 3 tests added in cycle 1 |
| review-bug Phase 1.5 wiring | PASS | 12/12 | unchanged since cycle 1 |
| Agent B prompt `{MOVED_SINCE}` | PASS | wiring test | unchanged |
| Bundling | PASS | bundle:check clean | copy regenerated in the fix commit |
| CHANGELOG | PASS | changelog-cites.sh | `(task 372)`; entry names `--follow` and the `@{` refusal |

**Overall Phase Completion**: 5/6 phase groups pass, and 1 has CONCERNS (12/12 plan boxes).

---

## Success Criteria Verification

| # | Criterion | Kind | Evidence | Status |
| --- | --- | --- | --- | --- |
| 1 | `moved` with exactly the changing commit, `unmoved` for an unnamed file, never a pre-baseline commit | behaviour | tests "moved…", "unmoved…", "a commit to a named file before the bug was filed is not listed" pass, but T372-QA-5 lists pre-baseline commits when the baseline is another document's add, and T372-QA-4 lists a commit to an unnamed file | CONCERNS (T372-QA-4, T372-QA-5) |
| 2 | Uncommitted bug uses `created` from local midnight; output names the baseline source | behaviour | "created-date fallback…", "…a 00:30 commit that day is listed", "header-only bug…" | PASS |
| 3 | Only exact tracked files count; `file:N` counts as `file` | behaviour | `namedFiles` set membership holds (tests); the later git calls widen it to a pathspec match (T372-QA-4) | CONCERNS (T372-QA-4) |
| 4 | Shallow clone answers `shallow`, exit 1 | behaviour | "shallow: a depth-1 clone…" | PASS |
| 5 | Phase 1.5 runs the engine before dispatch; Agent B takes `{MOVED_SINCE}` and reads the diffs first | documentation | `skills/review-bug/SKILL.md` Phase 1.5, prompts file; wiring tests | PASS |
| 6 | Engine failure leaves the pre-pass running | documentation | `unavailable: {reason}` path; wiring test | PASS |
| 7 | Consumption rules unchanged | documentation | prompts file `## Consumption` untouched | PASS |
| 8 | Performance: not applicable | — | no bound set | N/A |
| 9 | All three § 8 mutations turn a test red, recorded here | process | see "Mutation proofs" below: 3/3 `covered` at `ed7341109` | PASS |
| 10 | `bundle:check`, `validate`, `prettier --check` clean | re-run | `✅ bundle freshness: 130 skill(s) checked, 0 problems`; `✓ review-bug`; prettier clean on the fix files (qa-fix cycle 1) | PASS |
| 11 | `CI=true npm run test:remote` green on the LAN server, counts here | re-run | see "LAN fast gate" below | PASS |
| 12 | CHANGELOG `[Unreleased]` entry | documentation | `changelog-cites.sh task.372` → `(task 372)` | PASS |
| 13 | No consumer action needed | documentation | Breaking Changes: None | PASS |

Criteria drift: `criteria-drift.js --base-from-review develop` → `clean` (base `reviewed-blob`), no changed criterion.

### Mutation proofs (SC9)

Run at `ed7341109` in a scratch worktree (`git worktree add --detach`, removed after). Each mutation snapshotted the file with `cp`, made the edit with the file tool, restored it, and `cmp` came back clean. The baseline was 19/19 green between mutations.

- mutation-proven: range `${baseline.ref}..${head}` → `head` → predicted "a commit to a named file before the bug was filed is not listed"; red: that test plus "moved…", "unmoved…", "a bug moved after filing…", "a named file with a non-ASCII name…" (5 failed) → covered
- mutation-proven: drop the `-- ...files` path filter from the `git log` → predicted "unmoved: a later commit to a file the bug does not name is not listed"; red: that test plus "a bug moved after filing…" (2 failed) → covered
- mutation-proven: `--since=${baseline.ref}T00:00:00` → `--since=${baseline.ref}`, run at 15:19 local (after 00:30) → predicted "created-date fallback counts from local midnight: a 00:30 commit that day is listed"; red: that test only (1 failed) → covered

Cycle 1 fixes (Step 3c spot check, same worktree method):

- mutation-proven: drop `-z` from `diff-tree` → predicted "a named file with a non-ASCII name…"; red: that test plus "moved…" (the NUL split then reads one record) → covered
- mutation-proven: drop `--follow` from the add lookup → predicted "a bug moved after filing keeps its filing commit as the baseline"; red: that test only → covered
- mutation-proven: disable the `@{` refusal → predicted "--head refuses a reflog selector and still accepts a ref name with @"; red: that test only → covered

### LAN fast gate (SC11)

`CI=true npm run test:remote` on `ci@192.168.1.249`, run in qa-fix cycle 1 against the working tree that became `ed7341109`. Its code is identical to HEAD; only the task directory and the uncommitted implementation report differ. Result: `TEST_EXIT=0`, `# tests 9958`, `# pass 9955`, `# fail 0`, `# skipped 3`.

---

## Breaking Changes Validation

None declared, none found.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (2)

**Issue: T372-QA-4, glob-character named files match as pathspecs**
- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: none filed. The finding is carried in the gate's `top_issues[]` for `/qa-fix`, and the next cycle verifies it there.
- **Observation**: a bug naming `app/[id]/page.tsx` answers `moved` from a commit that only touched `app/i/page.tsx`, with `files: []`.
- **Impact**: Agent B is shown a commit the bug never named and is pushed towards a stale verdict on no evidence.
- **Recommendation**: `--literal-pathspecs` on the `log` and `diff-tree` calls; drop commits with an empty filtered list.
- **Priority**: P2

**Issue: T372-QA-5, the baseline can be another document's add**
- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: none filed. The finding is carried in the gate's `top_issues[]`.
- **Observation**: (a) at a path where an earlier document was deleted and a new bug added, the baseline is the old document's add. This case has existed since the original commit, because the plain `log` gives the same line. (b) A bug filed from a template in the commit that deletes a similar bug is followed as that bug's rename, so a fix made before the new bug existed reads as `moved`. Case (b) comes from the T372-QA-2 `--follow` fix.
- **Impact**: as above, commits that predate the bug are presented as moving its code.
- **Recommendation**: follow a rename only when it keeps this bug's identity, and take the newest add at a re-added path; test both beside the renamed-bug test.
- **Priority**: P2

### LOW Severity Issues (0 in the gate; 1 advisory)

- CR-3, advisory and not reproduced: `--head` accepts other clone-local selectors (`:/text`, `FETCH_HEAD`, `ORIG_HEAD`).

**Total Issues**: HIGH: 0, MEDIUM: 2, LOW: 0

---

## NFR Assessment

### Performance — PASS
No bound set; one `git diff-tree` per listed commit (advisory, unchanged).

### Reliability — PASS
Every failure path exits non-zero with a named `reason`. T372-QA-4/5 weaken the hint Agent B reads. The verdict stays Agent B's, and its static read still runs.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 27 (run record `totals.executed`); **escaped**: 0; reproduced 0; verdict `engages`
- Boundary: true. `--head` was probed with the cli form: `security-probe.mjs --sink git-ref-name --entry 'cli:shared/resources/bug-moved-since.js' --argv '["--file","<bug.28>","--head","{input}","--json"]' --name head-rev --cases-file task.372.qa.2.security.cases.json --record task.372.qa.2.security.run.json`. The cases file carries cycle 1's cases with the `@{-1}` case now expected refused, plus `HEAD@{1}` and `develop@{yesterday}`. All 5 legitimate cases were accepted, all 22 hostile cases were rejected, and no PWNED file was created.
- boundary_signals: ["never"]

### Maintainability — PASS
Single engine; prettier-clean; bundled copy fresh.

---

## Code Review

Advisory, except where QA reproduced a finding (5d) or blocking resolved true. This pipeline passes `code_review_blocking=true`, so CR-1 and CR-2 are gate entries.

**Correctness bugs (3):**
- [medium/high] `shared/resources/bug-moved-since.js:216`: named files reach `git log`/`diff-tree` as pathspecs; glob characters match unrelated files → `--literal-pathspecs`, drop empty-files commits. Promoted: T372-QA-4.
- [medium/high] `shared/resources/bug-moved-since.js:184`: the last line of `log --follow --diff-filter=A` can be another document's add (reused path; template-rename via `--follow`) → follow only identity-preserving renames, take the newest add at a re-added path. Promoted: T372-QA-5.
- [low/medium] `shared/resources/bug-moved-since.js:96`: the `@{` guard leaves `:/text`, `FETCH_HEAD`, `ORIG_HEAD` accepted → refuse them, or narrow the comment. Advisory (`recommendations.future`).

**Cleanups (0)** this cycle. Gate 1's CR-3 (`--no-show-signature`) and CR-4 (N+1 diff-tree) stay in `recommendations.future`.

### Reproductions (5d)

Script: a throwaway repository per case, with git isolated from the user's config.

```
== CR-1: bug names app/[id]/page.tsx; a later commit touches only app/i/page.tsx
repro:
{"reason":"moved","baseline":"c69f2a6","commits":[{"s":"touch unrelated app/i","f":[]}]}
control (a real change to the named file is listed with its file):
{"reason":"moved","baseline":"c69f2a6","commits":[{"s":"fix named","f":["app/[id]/page.tsx"]},{"s":"touch unrelated app/i","f":[]}]}
== CR-2a: reused path, old doc at the path deleted, new bug re-added later
repro (expect unmoved: nothing changed x.sh after the new bug):
{"reason":"moved","baseline":"308d061","commits":[{"s":"change x before new bug","f":["x.sh"]}]}
baseline without --follow (control for the --follow attribution):
308d061 old doc
== CR-2b: new bug filed from a template in the same commit that deletes a similar bug
repro (expect unmoved):
{"reason":"moved","baseline":"a4aac02","commits":[{"s":"fix x (before new bug)","f":["x.sh"]}]}
control: a new bug at a fresh path with no similar deletion:
{"reason":"unmoved","baseline":"e209ece","commits":[]}
```

Provenance (5b): the engine is new on this branch, so neither finding exists on the base. Case 2a goes back to this branch's original commit, and case 2b to the cycle 1 fix.

Severity: both are kept at the reviewer's `medium`, and neither confidence was edited. No plausibility measurement was taken, so no re-rating was applied.

### Boundary

Boundary: true (`--head` input gate; `namedFiles` classifier). Probe as under Security.

### Step 4b — executed documented commands

`qa-execute-snippets.mjs --file skills/review-bug/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --copy-as docs:docs --slot BUG_DIR=… --slot BUG_PREFIX=bug.28`:

- Changed blocks: 1. It was classified `mutating` and 0 were executed. The finding is `changed-blocks-not-executed` (medium): the engine refuses `command node` (fail-closed). This is carried from gate 1 and recorded in `recommendations.future`.
- File-level: 1 block `runnable`, 3 `mutating`, 0 `placeholder`. The first run without `--copy-as docs:docs` failed the unchanged block at line 133 with "not a directory". That was a seeding gap in the harness, and seeding cleared it.

---

## Regression Testing

| Area | Result |
| --- | --- |
| `bug-moved-since.test.mjs` + `review-bug.test.js` (`TMPDIR=/tmp`) | 31/31 PASS |
| LAN fast gate (full suite) | 9958 tests, 0 failed |
| `validate -- skills/review-bug/` | ✓ |
| `bundle:check` | 0 problems |

---

## Test Artifacts

### Files Reviewed
`shared/resources/bug-moved-since.js`, `shared/resources/tests/bug-moved-since.test.mjs`, `skills/review-bug/SKILL.md`, `skills/review-bug/references/review-bug-prepass-prompts.md`, `skills/review-bug/tests/review-bug.test.js`, `CHANGELOG.md`.

### Test Commands Executed
```bash
TMPDIR=/tmp command node --test shared/resources/tests/bug-moved-since.test.mjs skills/review-bug/tests/review-bug.test.js   # 31/31
npm run -s validate -- skills/review-bug/      # ✓ review-bug
npm run -s bundle:check                        # 0 problems
command node .agents/skills/qa-task/references/security-probe.mjs …   # 27 executed, 0 escaped, engages
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop   # clean
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task>   # ["never"]
bash .agents/skills/qa-task/references/changelog-cites.sh task.372   # (task 372)
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1083   # pending
```

### Coverage Report
Not measured (no coverage tooling for shared engines); every criterion maps to a named test or file.

---

## Recommendations

### Immediate Actions (Blocking)
1. T372-QA-4: `--literal-pathspecs` on the engine's `log` and `diff-tree` calls (P2).
2. T372-QA-5: make the baseline this bug's own add (P2).

### Short-term Actions (Non-Blocking)
1. CR-3: refuse other clone-local selectors, or narrow the comment.
2. Gate 1 carry-overs: `--no-show-signature`; one `log --name-only -z` instead of N `diff-tree`; Step 4b `command node` refusal.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: Two reproduced MEDIUM defects in the engine's baseline and named-file paths. The criteria that hold them (SC1, SC3) pass their tests but are not true for every input.
**Quality Score**: 80/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T372-QA-4 and T372-QA-5 fixed in qa-fix cycle 2.

---

**QA Report**: co-located at `task.372.qa.2.review-bug-stale-pre-pass-diffs-named-files.md`
**Gate File**: co-located at `task.372.gate.2.review-bug-stale-pre-pass-diffs-named-files.yml`
**Next Steps**: `/qa-fix` cycle 2, then QA cycle 3.
