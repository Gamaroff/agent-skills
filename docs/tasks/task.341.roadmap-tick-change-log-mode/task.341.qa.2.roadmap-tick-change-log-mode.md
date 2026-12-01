# QA Report: Task 341 - The roadmap tick works without a Change Log in the roadmap (cycle 2)

**Task**: [Link to task document](./task.341.roadmap-tick-change-log-mode.md)
**Gate File**: [task.341.gate.2.roadmap-tick-change-log-mode.yml](./task.341.gate.2.roadmap-tick-change-log-mode.yml)
**Previous**: [task.341.qa.1.roadmap-tick-change-log-mode.md](./task.341.qa.1.roadmap-tick-change-log-mode.md)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: CONCERNS

---

## Executive Summary

QA cycle 2 over PR #986 at head `3983a7b0d4d3`. This was a refute pass over the whole branch diff, starting from the cycle-1 fixes. All four cycle-1 findings are closed as written, but three of the fixes brought new medium findings. The heading-rule fix changed unset mode (T341-QA-5). The containment test passes vacuously when the temp directory sits inside a git repository (T341-QA-6). The `partial-write` recovery the docs give cannot be followed, because a resumed run halts on the uncommitted log file first (T341-QA-7). Q1 is 5/5.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing (fast gate at `3983a7b0d`: 9374 tests, 9371 pass, 0 fail)
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#986, OPEN)

### Review Methodology

- Re-review: gate 1 was CONCERNS with 4 issues.
- Step 3b: one read-only Explore reviewer over the full branch diff (`origin/develop...HEAD`, 4491 lines), with the refute-pass directive (four transitions, identity pairs, resource bounds). Six findings were returned; QA reproduced or confirmed each one it gates on.
- Mutation testing (Q1): re-ran the two § 8 mutations whose file changed since cycle 1, and carried the three whose files did not change (`git diff --stat a86ea2a3d HEAD` over `tick-in-pr.js`, its tests and the call-site test: empty; no `CL_ARGS` line changed in `SKILL.md`).
- Read-only checks: validate (develop-next, develop-batch) ✓, `bundle:check` 0 problems, `criteria-drift` clean, CHANGELOG cites task 341, CI on `3983a7b0d` pending at review time.
- Independence: this session wrote the cycle-1 fixes it is now reviewing. The reviewer was a separate agent; finding verification was done in this session.

---

## Cycle-1 Findings

| ID | Status | Evidence |
| --- | --- | --- |
| T341-QA-1 | Closed | `partial-write` answered with the log written and the roadmap untouched; the re-run ticks with one log row (crash-state test). |
| T341-QA-2 | Closed, test weak | Absolute, `../` and symlink-out paths refused as `usage`; the test does not pin the repository root (T341-QA-6). |
| T341-QA-3 | Closed | The § 8 write-order mutation reds the named crash-state test (record below). |
| T341-QA-4 | Closed, regression | The path-mode fixture ticks; the same rule changed unset mode (T341-QA-5). |

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Notes |
| --- | --- | --- | --- | --- |
| Q1 each § 8 mutation reds its named test | 5/5 | 5/5 | PASS | Record below. |

### Q1 record — mutations this cycle

Each mutation was applied with the file tool to a `cp` snapshot of HEAD, the named test file was run (`command node --test --test-reporter=tap <file>`), and the file was restored from the snapshot (`cmp` silent).

- mutation-proven (re-run at `3983a7b0d`): refuse `no-change-log` before the mode branch (`if (!findChangeLog(lines)) return {reason:"no-change-log",…}` above `if (mode === "none")`) → `roadmap-tick.test.mjs` 12 red, including "no Change Log in the roadmap: unset refuses, `none` ticks the row only, a path ticks and logs there" → **covered**
- mutation-proven (carried from cycle 1, file unchanged): `drop` without the two-file set → `tick-in-pr.test.mjs` "drop --log-file: a tick commit of the roadmap and the log → dropped…" → **covered**
- mutation-proven (carried from cycle 1, file unchanged): `needsRebase` reads only the roadmap → `tick-in-pr.test.mjs` "needs-rebase --log-file: a base that changed only the log file → stale…" → **covered**
- mutation-proven (re-run at `3983a7b0d`): write the roadmap before the log (swap the two `writes.push`) → red: "path mode crash state: the engine fails between its writes → partial-write, the log row written, the roadmap not; a re-run ticks the row, no second log row", plus "path mode writes the log before the roadmap…" and "a failed FIRST write is still `unreadable`…" → **covered**
- mutation-proven (carried from cycle 1, line unchanged): drop `"${CL_ARGS[@]}"` from the Step 4 push-arm engine call → `roadmap-tick-call-sites.test.mjs` "population: every roadmap-tick.js call passes the mode array… (floor 3)" → **covered**

5 of 5 proven against their named test.

---

## Issues Found

### HIGH Severity Issues (0)

None.

### MEDIUM Severity Issues (3)

**T341-QA-5: the heading-rule fix changed unset mode.** `findChangeLog` now takes the first Change Log heading that has a table, in every mode. Unset mode has no ambiguity count. A roadmap whose `## Change Log` is a prose note ("Moved to roadmap-history.md."), with a tabled `### Change Log` under a later `## Epic notes`, now gets the tick row appended to the epic's table; before, it refused `no-change-log`. Reproduced with a new test in `roadmap-tick.test.mjs`: expected `no-change-log`, actual `ticked`. The reviewer's own fixture nested the table under the first heading, which the old rule also read, so QA corrected the fixture before gating.

**T341-QA-6: the containment test passes vacuously.** The sandbox has no `.git`, so `repoRoot` falls back and the repository branch of the check is never exercised. Reproduced: `git init D; mkdir D/tmp; TMPDIR=D/tmp node --test --test-name-pattern='outside the repository' …` → `not ok`, `'ticked' !== 'usage'`.

**T341-QA-7: the `partial-write` recovery cannot be followed.** The log file is left written and uncommitted. On resume (`merged: true, ticked: false`), Step 0.1 b's tick check halts `uncommitted` ("commit or discard them, then resume", `skills/develop-next/SKILL.md:179`) before Step 4 runs. So "re-run this step" does not say what the operator must do. The Step 3 in-PR block (`:498`) can also get `partial-write` now, and prints only a generic refusal.

### LOW Severity Issues (1)

**T341-QA-8: "before anything is read" is false.** The roadmap, note and change files are read before the containment check. Nothing is written either way; the comment, the configuration reference and the test title should say "written".

### Advisory (not gated)

- CR-6: in the `completed` state, one of the two writes rewrites identical bytes, so a failure there can halt a tick that needed no write.

---

## NFR Assessment

- **Security — CONCERNS**: containment holds in a correctly rooted sandbox; its test does not pin the root (T341-QA-6).
- **Reliability — CONCERNS**: recovery after `partial-write` is unreachable as documented (T341-QA-7).
- **Performance — PASS**: unchanged; `realish` recursion stops at the filesystem root.
- **Maintainability — PASS**.

---

## Recommendations

### Immediate Actions (Blocking)

1. Fix T341-QA-5: path mode only for the first-heading-with-a-table rule; keep the new unset-mode test.
2. Fix T341-QA-6: give the sandbox a `.git` directory.
3. Fix T341-QA-7: state the recovery (`git checkout -- <roadmapChangeLog>`, then resume) at Step 4 and in the Step 3 in-PR block's HALT line.

### Short-term Actions (Non-Blocking)

- T341-QA-8 wording; CR-6 identical-bytes write.

---

## Final Assessment

**Gate**: CONCERNS (70/100). Three medium findings, all in cycle-1 fixes, each with a one-place remedy.
