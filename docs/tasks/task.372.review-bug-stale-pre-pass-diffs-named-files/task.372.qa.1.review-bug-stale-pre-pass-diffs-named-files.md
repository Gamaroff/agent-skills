# QA Report: Task 372 - review-bug stale pre-pass diffs the files a bug names

**Task**: [Link to task document](./task.372.review-bug-stale-pre-pass-diffs-named-files.md)
**Gate File**: [task.372.gate.1.review-bug-stale-pre-pass-diffs-named-files.yml](./task.372.gate.1.review-bug-stale-pre-pass-diffs-named-files.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: PASS

---

## Executive Summary

QA cycle 1 (first review) of the new `bug-moved-since.js` engine and its review-bug Phase 1.5 / Agent B wiring. Every success criterion is met. The diff review raised three correctness findings and one cleanup. QA reproduced two of them by execution, each with a control, and the security probe accepted one hostile corpus input (`@{-1}`). All three are LOW. They enter `top_issues[]` as open LOW entries, so the loop sends them to `/qa-fix`.

**Overall Assessment**: PASS (3 open LOW entries)
**Deployment Recommendation**: CONDITIONAL — fix or decide the three LOW entries in the fix cycle

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (12/12 Implementation Plan boxes ticked)
- [x] Tests passing
- [x] Breaking changes documented (None)
- [x] Code on feature branch with open PR (#1083, OPEN)

### Testing Approach

- [ ] Manual Testing
- [x] Automated Testing (unit, wiring, full fast gate on the LAN server)
- [ ] Performance Testing (not applicable: no bound set)
- [x] Regression Testing
- [x] Security Review (security-probe.mjs, cli form)
- [x] Code Review

### Review Methodology

Direct tools: a small, single-module, low-risk change, with one read-only Explore subagent for the diff review. The traceability matrix was pre-built by the pipeline (13 criteria).

- Diff review: code review (`code-review-prompt.md`, whole branch diff `origin/develop...HEAD`, 2184 lines). Dispatched 2026-12-15T12:22:35Z; the completion notice reports `duration_ms` 64306.
- Step 4b: run (see Test Artifacts).
- CI_SUMMARY=CI on 701fadad48a0: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Engine `bug-moved-since.js` | PASS | 16/16 | CLI, exit codes, baseline, named-file rule |
| Engine tests | PASS | 16/16 | fixture repos isolated from user git config |
| review-bug Phase 1.5 wiring | PASS | 12/12 (review-bug.test.js) | command names the bundled copy; runs before Agent A |
| Agent B prompt `{MOVED_SINCE}` | PASS | wiring test | block before "Trace the reported" |
| Bundling | PASS | bundle:check clean | 2 generated copies committed |
| CHANGELOG | PASS | changelog-cites.sh | `(task 372)` |

**Overall Phase Completion**: 6/6 phase groups passed (12/12 plan boxes).

---

## Success Criteria Verification

| # | Criterion | Kind | Evidence | Status |
| --- | --- | --- | --- | --- |
| 1 | `moved` with exactly the changing commit, `unmoved` for an unnamed file, never a pre-baseline commit | behaviour | `bug-moved-since.test.mjs` "moved…", "unmoved…", "a commit to a named file before the bug was filed is not listed"; per-PR (`npm test`) | PASS |
| 2 | Uncommitted bug uses `created` from local midnight; output names the baseline source | behaviour | "created-date fallback…", "…a 00:30 commit that day is listed", "header-only bug…" | PASS |
| 3 | Only exact tracked files count; `file:N` counts as `file` | behaviour | "directories, globs and . are not named files", "a line-anchored token counts as its file", "the bug file and its own directory are not named files" | PASS |
| 4 | Shallow clone answers `shallow`, exit 1 | behaviour | "shallow: a depth-1 clone answers shallow, exit 1" | PASS |
| 5 | Phase 1.5 runs the engine before dispatch; Agent B takes `{MOVED_SINCE}` and reads the diffs first | documentation | `skills/review-bug/SKILL.md:60-69`, `review-bug-prepass-prompts.md:57-63`; pinned by the two wiring tests in `review-bug.test.js` | PASS |
| 6 | Engine failure leaves the pre-pass running | documentation | `SKILL.md` Phase 1.5: a non-zero exit sets `unavailable: {reason}` and the pre-pass runs either way; prompt line 62 "None listed, or unavailable → continue the static read"; wiring test asserts `unavailable: {reason}`; engine failure exits tested (no-baseline, git-failed, usage, shallow) | PASS |
| 7 | Consumption rules unchanged | documentation | `git diff origin/develop...HEAD` on the prompts file has hunks only at L14-21 and L53-67; `## Consumption` untouched | PASS |
| 8 | Performance: not applicable | — | no bound set | N/A |
| 9 | All three § 8 mutations turn a test red, recorded here | process | see "Mutation proofs" below: 3/3 `covered` | PASS |
| 10 | `bundle:check`, `validate`, `prettier --check` clean | re-run | `✅ bundle freshness: 130 skill(s) checked, 0 problems`; `✓ review-bug`; `All matched files use Prettier code style!`; prettier reads the files (probe below) | PASS |
| 11 | `CI=true npm run test:remote` green on the LAN server, counts here | re-run | see "LAN fast gate" below | PASS |
| 12 | CHANGELOG `[Unreleased]` entry | documentation | `changelog-cites.sh 372` → `(task 372)` | PASS |
| 13 | No consumer action needed | documentation | Breaking Changes: None; a missing `{MOVED_SINCE}` degrades to the static read | PASS |

Criteria drift: `criteria-drift.js --base-from-review develop` → `clean` (base `reviewed-blob`), no changed criterion.

### Mutation proofs (SC9)

Run in a scratch worktree (`git worktree add --detach`, removed after), never in the tree the LAN gate synced. Snapshot with `cp`, edit with the file tool, restore, `cmp` clean, baseline 16/16 green between mutations.

- mutation-proven: range `${baseline.ref}..${head}` → `head` → predicted "a commit to a named file before the bug was filed is not listed"; red: that test plus "moved…" and "unmoved…" (3 failed) → covered
- mutation-proven: drop the `-- ...files` path filter from the `git log` → predicted "unmoved: a later commit to a file the bug does not name is not listed"; red: that test only (1 failed) → covered
- mutation-proven: `--since=${baseline.ref}T00:00:00` → `--since=${baseline.ref}`, run at 14:26 local (after 00:30) → predicted "created-date fallback counts from local midnight: a 00:30 commit that day is listed"; red: that test only (1 failed) → covered

### LAN fast gate (SC11)

`CI=true npm run test:remote` on `ci@192.168.1.249`, run during this QA cycle against the working tree at HEAD `701fadad48a0` (code identical to HEAD; only the task directory differs): `TEST_EXIT=0`, `# tests 9955`, `# pass 9952`, `# fail 0`, `# cancelled 0`, `# skipped 3`.

### Prettier reads the files (SC10 probe)

```
shared/resources/bug-moved-since.js {"ignored":false,"inferredParser":"babel"}
shared/resources/tests/bug-moved-since.test.mjs {"ignored":false,"inferredParser":"babel"}
skills/review-bug/tests/review-bug.test.js {"ignored":false,"inferredParser":"babel"}
```

---

## Breaking Changes Validation

None declared, none found. `{MOVED_SINCE}` is a new prompt variable; when the engine fails, the prompt falls back to the static read it ran before this change.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (3)

- **T372-QA-1 (CR-1, reproduced by QA)**: `diff-tree --name-only` runs without `-z`, so a named file with a non-ASCII name is C-quoted, misses the raw `ls-files -z` set, and its commit is listed with `files: []`.
- **T372-QA-2 (CR-2, reproduced by QA)**: the baseline is the earliest add of the bug's *current* path. A bug file renamed after filing takes the rename commit as its baseline, so a fix made between filing and the rename is not listed (`unmoved`).
- **T372-QA-3 (security probe)**: `--head @{-1}` is accepted (hostile corpus case `git-ref-name.reflog-previous`), the one hostile case the control did not refuse.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 3

---

## NFR Assessment

### Performance — PASS
No bound is set. CR-4 notes one `git diff-tree` process per listed commit (advisory cleanup).

### Reliability — PASS
Every failure path exits non-zero with a named `reason` (usage, shallow, no-baseline, git-failed), and the skill degrades to `unavailable: {reason}`. The two LOW defects return a weaker hint, never a wrong verdict: Agent B still runs its static read.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 25 (run record `totals.executed`); **escaped**: 0
- Boundary: true. `--head` is an input gate (verified with `^{commit}`, dash-leading refused as usage), and `namedFiles` is an accept/reject classifier. `namedFiles` is held by its unit tests (directories, globs, `.`, own file and directory, line anchors). `--head` was probed with the cli form: `security-probe.mjs --sink git-ref-name --entry 'cli:shared/resources/bug-moved-since.js' --argv '["--file","<bug.28>","--head","{input}","--json"]' --name head-rev --cases-file task.372.qa.1.security.cases.json`. The stock corpus scored `present-but-inert` because its legitimate cases are branch names that do not exist here, so the cases file holds every hostile corpus input plus revision-shaped legitimate cases (HEAD, develop, origin/develop, a short sha, HEAD~1) and extra hostile cases (a real range `develop..HEAD`, `$(touch PWNED)`, empty). All legitimate cases were accepted, every hostile case but one was refused, and no PWNED file was created. The accepted case is `@{-1}` → T372-QA-3.
- boundary_signals: ["never"] (from "never lists a commit from before the baseline", held by mutation 1)

### Maintainability — PASS
Single engine with one definition of the named-file rule; prettier-clean; bundled copies generated.

---

## Code Review

**Correctness bugs (3):**
- [low/medium] `shared/resources/bug-moved-since.js:221` ⚠️ unverified anchor (text-mismatch) — `diff-tree --name-only` runs without `-z`, so under the default `core.quotePath` a named file with non-ASCII or special characters comes back C-quoted, misses the raw `ls-files -z` set, and the listed commit reports `files: []` → pass `-z` to diff-tree and split on NUL. (The `--name-only` line is 222 at HEAD.) **Promoted: T372-QA-1** (origin: code-review, reproduced by QA, 5d).
- [low/low] `shared/resources/bug-moved-since.js:175` — the baseline is the earliest `A` commit of the bug's current path without `--follow`, so a renamed bug takes the rename as its baseline → find the add with `--follow`, or fall back to `created` when the earliest add is a rename. **Promoted: T372-QA-2** (origin: code-review, reproduced by QA, 5d).
- [low/low] `shared/resources/bug-moved-since.js:207` — the engine's git inherits user config; `log.showSignature=true` can add signature lines that the tab-split parser would read as commits → add `--no-show-signature`. Not reproduced (needs signed commits in the searched range). Advisory.

**Cleanups (1):**
- `shared/resources/bug-moved-since.js:216` — one `git diff-tree` per listed commit (N+1); a single `git log --name-only -z` gives the same grouping.

### Reproductions (5d)

Provenance (5b): `bug-moved-since.js` is new on this branch, so neither finding can exist on the base.

**CR-1.** Scratch repo: a file `ské.sh` (real UTF-8 name) and `plain.sh`, a bug naming both, then one commit changing only `ské.sh` and one changing only `plain.sh` (the control). Command: `bash repro-372-cr1.sh shared/resources/bug-moved-since.js`. Output:

```
{"reason":"moved","files":["ské.sh","plain.sh"],"commits":[{"subject":"fix plain (control)","files":["plain.sh"]},{"subject":"fix non-ascii","files":[]}]}
```

The non-ASCII commit is listed with `files: []`; the control lists `plain.sh` correctly. Plausibility: 0 tracked paths with non-ASCII bytes in this repository (`git -c core.quotePath=false ls-files | LC_ALL=C grep -c '[^ -~]'`). Severity and confidence kept as returned.

**CR-2.** Scratch repo: `x.sh`; bug filed at `docs/bugs/old/b.md`; `x.sh` fixed; then `git mv` of the bug to `docs/bugs/new/b.md`. Output: `{"reason":"unmoved","baseline":{"source":"add-commit",…},"commits":[]}`. Control, same history without the rename: `{"reason":"moved","commits":["fix x"]}`. Measured: 0 renamed bug documents in this repository's history (`git log --diff-filter=R -M --name-status`), though work-item directories have been renamed before (the `docs/development/tasks` → `docs/tasks` migration). Severity and confidence kept as returned.

### Boundary

`boundary: true`, `probes_executed: 25`, `escaped: 0` — see Security.

### Step 4b — executed documented commands

`qa-execute-snippets.mjs --file skills/review-bug/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --copy-as docs:docs --slot BUG_FILE=… --slot BUG_DIR=… --slot BUG_PREFIX=…`:

- Changed blocks: 1 total, 0 executed, 1 `mutating`: line 62 refused as `unrecognised-command: node (fail-closed)`. Finding `changed-blocks-not-executed` (confidence medium): advisory, not reproduced as a defect.
- File: 4 blocks; 1 runnable, 0 placeholder, 3 mutating (lines 62, 177, 211: `unrecognised-command: node`). Without the `BUG_DIR` / `BUG_PREFIX` slots the first run also reported `zero-blocks-executed`; filling them cleared it.
- `review-bug-prepass-prompts.md`: 0 bash blocks.
- Supporting evidence only (not an executed block): the changed block run by hand from the repository root against bug.28 under bash and zsh, both `{"reason":"moved",…,"commits":2}`, exit 0.

---

## Regression Testing

The full fast gate (LAN, `CI=true`) covers every suite. `review-bug.test.js` 12/12 and `bug-moved-since.test.mjs` 16/16 locally; also 16/16 under `TMPDIR=/tmp`.

---

## Test Artifacts

### Files Reviewed
`shared/resources/bug-moved-since.js`, `shared/resources/tests/bug-moved-since.test.mjs`, `skills/review-bug/SKILL.md`, `skills/review-bug/references/review-bug-prepass-prompts.md`, `skills/review-bug/tests/review-bug.test.js`, `CHANGELOG.md`, the two bundled copies.

### Test Commands Executed
```bash
command node --test shared/resources/tests/bug-moved-since.test.mjs skills/review-bug/tests/review-bug.test.js   # 28/28
TMPDIR=/tmp command node --test shared/resources/tests/bug-moved-since.test.mjs                                    # 16/16
npm run -s validate -- skills/review-bug/        # ✓ review-bug
npm run -s bundle:check                          # 0 problems
./node_modules/.bin/prettier --check <3 files>   # clean
CI=true npm run test:remote                      # see LAN fast gate
command node .agents/skills/qa-task/references/security-probe.mjs …   # 25 executed, 0 escaped
```

### Coverage Report
Not collected (node:test without a coverage lane).

---

## Recommendations

### Immediate Actions (Blocking)
None blocking. The loop routes the three LOW entries to `/qa-fix`.

### Short-term Actions (Non-Blocking)
1. CR-3: `--no-show-signature` on the engine's `git log` calls.
2. CR-4: replace the per-commit `diff-tree` with one `git log --name-only -z`.
3. Step 4b's engine refuses `command node` as an unrecognised command, so no changed block here can execute under it.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion is met and no finding is above LOW. Gate rule 5 lets the three LOW entries ride on a PASS, and the loop sends them to `/qa-fix`.
**Quality Score**: 100/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T372-QA-1..3 fixed or decided in the fix cycle.

---

**QA Report**: co-located at `task.372.qa.1.review-bug-stale-pre-pass-diffs-named-files.md`
**Gate File**: co-located at `task.372.gate.1.review-bug-stale-pre-pass-diffs-named-files.yml`
**Next Steps**: `/qa-fix` for T372-QA-1..3, then QA cycle 2.
