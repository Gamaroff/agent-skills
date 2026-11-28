# Implementation Report: One engine writes the roadmap tick

**Task**: `task.337.roadmap-tick-engine.md`
**Run Number**: 1
**Started**: 2026-11-28 15:27
**Status**: In Progress
**Report format**: 2

---

## Summary

Extract the roadmap tick into one idempotent `roadmap-tick.js` engine and move the develop-next Step 4 and develop-batch Step 3.5 roadmap arms onto it.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | medium                                                                     |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Tracker Issue       | #972 (GitHub)                                                              |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.337.*` exists in git                             | Branch `feature/task.337.roadmap-tick-engine` created at `57c075645`, pushed | —                    | 2026-11-28T15:28Z |
| 2. review-task             | ✅ Done    | `task.337.review.{N}.{name}.md` exists (or skip logged)               | `task.337.review.1.roadmap-tick-engine.md` — READY TO IMPLEMENT 8/10; 1 Critical + 5 Important fixed; Planned → Ready for Development | —                    | 2026-11-28T15:33Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline; `roadmap-tick.js` + 19 tests; 4 mutations proved; fast gate 9071/0 (run 2, after a Prettier fix) | —                    | 2026-11-28T15:57Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #973: https://github.com/Gamaroff/agent-skills/pull/973 | —                    | 2026-11-28T15:59Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.337.qa.{N}.*.md`; `task.337.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 5 cycles; gate 5 PASS 100/100; 5c `/review-pr` APPROVE (`task.337.pr-review.1.roadmap-tick-engine.md`) | —                    | 2026-11-28T19:23Z |
| 7. finalise                | ✅ Done    | `task.337.dod.{N}.*.md`; task `status: accepted`                      | `task.337.dod.1.roadmap-tick-engine.md` ACCEPTED; acceptance commit `05ac45639`; issue #972 closed | —                    | 2026-11-28T19:36Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-11-28T19:38Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-11-28

- Invoked by `/develop-next` (roadmap item T337, source: roadmap) with `--defaults` — autonomous run.
- Feature branch base: develop — source: recommended (on `develop`; `--defaults`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (risk_level: medium → not lite)
- Skips: none — source: none
- Upfront questions asked: 0 (`pipeline-answers.js` returned `questions: []`; `--defaults`, nothing in conflict)
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no 0a-parallel subagents): path supplied directly by the selector; lite-mode inputs derived from the document (risk_level medium, 3 phases, multi-module) → standard.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Task status `planned` at start — Step 2 (`/review-task`) validates and promotes.
- Wireframe: `ui.wireframeMap` unset — 0c-wire skipped.
- Branch: `feature/task.337.roadmap-tick-engine` (from `develop` at `57c075645`). Implementation report stashed before branch creation, restored after.
- review-task invoked (Planned, no report). Output format: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered: Yes, apply all critical + important fixes. Step 9 auto-answered: Yes, fixes complete. Pre-pass Explore agents not dispatched — checks run inline (independence loss).
- Review report: docs/tasks/task.337.roadmap-tick-engine/task.337.review.1.roadmap-tick-engine.md. Critical fixed: the `already` predicate "a Change Log row names PR #n" was falsified on the real roadmap (T238/PR #770 matches 2 rows) → engine-written lead. Planned promoted to Ready for Development by review-task.
- Tracker key unchanged at Step 2 (972). Review outcome comment posted by review-task (`review-task-1`: posted) — Step 2 orchestrator comment skipped (one event, one writer).
- Tracker: work-started comment `posted`; GitHub board: work-started → transitioned (now `In Progress`, re-read `already`). Priority-default block not run (issue already carries a priority on creation; non-blocking).

### Step 3 — Develop

- Plan file found: `task.337.plan.roadmap-tick-engine.md` — included as implementation context.
- Pre-develop surface map (inline, no Explore subagent): `shared/resources/registry-tick.js` (`locateSelector`, exports), `skills/develop-next/scripts/select-next.mjs` (`parseRoadmap`), `skills/develop-next/SKILL.md` Step 4 roadmap arm and Step 0.1 b, `skills/develop-batch/SKILL.md` Step 3.5, tasks 335/336, `CHANGELOG.md`.
- Step 3 inline — `/develop` not invoked: the plan names every hunk, and the session already held the surface.
- Engine: `shared/resources/roadmap-tick.js` (CommonJS, pure core `tickRoadmap(text, opts, parseRoadmap)` + thin CLI). Beyond the task's reason list it adds `would-complete` (`--check` in the crash state) and `self-check-failed` (the built text must read back as `already`, else nothing is written) — both exit as their families do.
- `{detail}` in the develop-next block is single-quoted, not double: a detail carrying a backticked merge SHA would otherwise run as a command substitution.
- Tests: `shared/resources/tests/roadmap-tick.test.mjs`, 19 tests, green; `registry-tick.test.mjs` 98/98 unchanged; develop-next/develop-batch protocol + step-isolation 72/72.
- Mutations (each reverted after): drop the `already` check → 11 red (incl. re-tick); fill columns by position → 9 red (incl. the column-order control); `upsertChangeLog` → 5 red (incl. two-column); detect by `PR #n` instead of the lead → 4 red (incl. the `:257`-shape test and re-tick).
- Fast gate (`CI=true npm run test:remote`, .249): run 2 green — 9071 pass, 0 fail. CHANGELOG placement block: ok (987 = 987 bullets below the first release heading).
- Change Log row "Implemented — …" written inline (one row); status → ready-for-review.
- Development completion comment posted to github issue 972 (`posted`).
- Integration test first asserted every old Change Log row had two cells; one existing row (`T92`) holds pipes inside a code span, so the assertion was narrowed to: header and appended row two cells, exactly one line added, only two lines differ.

### Step 4 — Create PR

- `/create-pr --base develop --issue 972` (base pre-supplied). Uncommitted work committed directly in two commits (`af06c3df9` feat, `1581e4349` docs incl. this report's first commit); pre-commit bundle in sync.
- PR #973: https://github.com/Gamaroff/agent-skills/pull/973 — body summarised inline (no Explore summariser; independence not needed for a body).
- Issue 972 in-review comment: `posted`. GitHub board: in-review → `stage-disabled` (the workflow defines no in-review move).
- Lock `pr_url` set; develop-next run state `prNumber: 973`.
- Post-PR state check (inline `gh pr view`, no poller subagent): PR #973 state = OPEN. errors = 0.

- **Step 7 — /finalise**: DoD 1 ACCEPTED. AC 9/9 PASS (full scope, no prior record; YAML extracted and hash-verified), security PASS (boundary probe 22 executed, 0 reproduced; one owner spec challenge on `--pr-url` recorded in the DoD), compliance NOT_APPLICABLE, docs PASS. Registry row ticked and staged. Task completed.
- CI reading 1: SUCCESS @ 1a56bf718936 (6 checks); CI reading 2: SUCCESS (tree-equivalent to 1a56bf718936) @ 05ac456393f3 over 6 checks after 30s.
- Canonical PR comment #issuecomment-7244742963; issue #972 `done` comment `posted`, closed (CLOSED confirmed); board `done` → `already`. GitHub Issue #972 — close: CLOSED ✅.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Fast gate run 1 failed on `prettier --check`** (3 files: `registry-tick.js`, `roadmap-tick.js`, `roadmap-tick.test.mjs`). The background task reported exit 0 because the command ended in an `echo`; the log's `✗ npm run ci:fast failed (exit 1)` line was the evidence. Fixed with `prettier --write`, re-bundled (`bundle:check` clean), re-ran the gate with the exit status propagated.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-11-28
**Gate Result**: CONCERNS
**Issues Found**: 3 — T337-QA-1 (medium: `findChangeLog` ignores fences); T337-QA-2 (low: `duplicate-row` refuses an id the selector selects); T337-QA-3 (low: Step 0.1 b's rationale, and the `already` route makes no commit)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (mapper failed) — not dispatched; the QA report's Success Criteria table maps each criterion inline
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- `set-qa-phase.sh 5a` was not run before cycle 1's `/qa-task`; run late (before this entry), then `5b`.
- QA Cycle 1 — changes-requested: `stage-disabled`.
- fix_cycle: not supplied — derived from the gate (1). Findings read inline from gate 1 (no ingester subagent; three findings, independence loss recorded). No PR review report (`none`).
- **T337-QA-1** — `fencedLines()` added; `findChangeLog` skips fenced headings and tables (``` and ~~~, ≤3-space indent, closed by the same char at ≥ length). Tests: fenced example above the real log (row lands in the real table, the 16 fence lines byte-identical, re-tick `already`); control with only a fenced log → `no-change-log`, unchanged.
- **T337-QA-2** — row choice follows the selector's duplicate rule: one outstanding instance wins; with none, the one ticked instance naming this PR; two of one kind → `duplicate-row`; all ticked, none naming the PR → `ticked-other`. The two-outstanding refusal test still passes. Tests: recap row (outstanding row ticked, recap untouched, re-tick byte-identical); control two ticked rows, neither naming PR #7 → `ticked-other`.
- **T337-QA-3** — develop-next Step 0.1 b sentence corrected (the engine reads the working tree; `already` ≠ committed). Step 4 `already`: `git diff --quiet HEAD -- <roadmapPath>`; differs → commit as for `ticked`, matches → push only. develop-batch Step 3.5 says the same. Read, not run (prose route).
- Mutations: fence map forced to all-false → 2 red (fenced example + control); `return dup(rows)` restored for any duplicate → 2 red (recap + ticked-other control). Both reverted (`grep -c MUTATION` = 0), 23/23 green.
- Fast gate (`CI=true npm run test:remote`): run 1 hit the 30-min limit (exit 124) at test ~4270 with 0 failures — .249 load average ~20 (tinker-city containers restarted 31 min earlier); run 2 `--timeout-min 60`: 9078 tests, 9075 pass, 0 fail, rc 0.
- Step 3.5 Probe:
  ```
  Probe: comm -23 <(git grep … -F -i -e '<phrase>' -- SKILL.md / references/*.md / shared/resources/*.md) <(generated copies)
    phrases: 'makes no commit and still pushes', 'make no commit, skip to the push', 'is invisible to it', 'roadmap-tick.js'
    skills/develop-next/SKILL.md — updated
    skills/develop-batch/SKILL.md — updated
  Population: 2
  Move: patch — two call sites of one route, each now cites the same check; develop-batch already cites develop-next Step 4 for the rest
  ```
  Outside the command: the task doc's §4 (`:117`) and Phase 2 (`:155`) still say `already` → no commit. Not edited — outside qa-fix's authorised sections; the shipped rule (develop-next Step 4) supersedes. CHANGELOG entry restates no `already` route — unaffected.
- Importer audit (the fix widens what `tickRoadmap` accepts: recap duplicates): `git grep -l tickRoadmap` → the engine, its two bundled copies and this task's docs; no other importer. The CLI is the one writer, and its self-check still requires the result to read back `already`.
- Advisory CR-4 not taken this cycle (recorded `future` in the gate).
- Fix commit `daad2801c` (code + gate 1 + QA report 1 + task doc + probe record); push-policy `qa-cycle` → push. PR comment posted (issuecomment-7242656428); tracker `qa-fix-1` → `posted`.

### QA Cycle 2 — 2026-11-28
**Gate Result**: CONCERNS
**Issues Found**: 5 — T337-QA-4 (medium: heading regex backtracks); T337-QA-5 (medium: any `PR #n` counts as the tick's PR, false Change Log row); T337-QA-6 (low: recap naming the PR → `self-check-failed`); T337-QA-7 (low: newest-first Version column → duplicate version); T337-QA-8 (low: the commit-on-`already` crash case is unreachable on a develop-next resume)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 2)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)

- QA Cycle 2 — changes-requested: `stage-disabled`.
- qa-fix run inline from its instructions already loaded in this session (not re-invoked); findings read from gate 2 directly (no ingester subagent — five findings; independence loss recorded). PR review report: none.
- fix_cycle: not supplied — derived from the gate (2).
- Reviewer (refute pass): Explore subagent, dispatched 16:59:02Z, returned 17:07:29Z (`duration_ms` 483424).
- Step 2.6 trigger (b): `repeat-subject.mjs` → subjects `shared/resources/roadmap-tick.js`, `skills/develop-next/SKILL.md`.
  ```
  Narrowing residue: shared/resources/roadmap-tick.js (trigger: repeat subject)
  Move: narrow the contract — the PR that ticked a row is read only from the engine's own marker, an outstanding row beside a marked one is refused, and a Version column that does not ascend is refused; no rule guesses
  Narrowing residue: skills/develop-next/SKILL.md (trigger: repeat subject)
  Move: scope the claim — the commit-on-`already` route is described as an in-session retry; the resume path's HALT is named, not routed around
  ```
- **T337-QA-4** — `HEADING_LINE_RE` replaced by `parseHeading()`: one linear regex (`^(#{1,6})\s+(.*)$`) and a hand strip of trailing blanks and a closing `#` run preceded by a blank. Test: a 20000-blank heading, CLI under a 10 s `spawnSync` kill (`signal` must be null); `parseHeading` on `## Change Log ##  `, `## C# notes`, `#hashtag`.
- **T337-QA-5** — `tickedPrs()` reads only `**accepted + merged** ([PR #n](`; used by the ticked-other check and the duplicate chooser. Test: note "Supersedes PR #4", `--pr 4` → `ticked-other`, unchanged; control `--pr 5` → `completed`, lead row for #5 only. Live roadmap: 6 of 6 PR-bearing ticked rows carry the marker; a row without it now answers `ticked-other` (refuse, the safe side).
- **T337-QA-6** — one outstanding row plus a row marked for this PR → `duplicate-row` naming both lines. Test plus control (a recap that only mentions `PR #7` is ticked past).
- **T337-QA-7** — `nextVersion` reads the whole column; a version lower than the one above it → `version-unparseable` ("do not ascend"). Test plus ascending control (→ 1.2).
- **T337-QA-8** — develop-next Step 0.1 b (`:96`) and Step 4 (`:735`) say the commit-on-`already` route is an in-session retry and that a resume halts at Step 0.1 b's `uncommitted` first. develop-batch unchanged (its text makes no crash claim; its resume can reach the route).
- Gate `future` (nested-fence test): added — a ```` fence whose lone ``` cannot close it.
- Mutations (snapshot + Edit, each reverted; final `diff` against the snapshot shows only the exports change): backtracking regex restored → "a heading with a 20000-blank run…" red (killed at 10 s; the first version of the test hung instead, so the CLI now runs under a `spawnSync` timeout) → covered; any `PR #n` counts → the note test and the marked-recap test red → covered; outstanding+marked refusal dropped → marked-recap test red → covered; ascend check dropped → newest-first test red → covered; closing-fence length rule dropped → nested-fence test red → covered (the first fixture closed by coincidence and reded nothing; reworked).
- Step 3.5 adversarial pass: the self-check reuses `tickedPrs`, so a row it wrote (marker present) still reads back `already`; the integration test on the real roadmap still passes. Importer audit (the fix narrows `ticked`-row recognition): `tickedPrs`/`parseHeading` are new exports; `git grep -l tickRoadmap` → the engine, its bundled copies and this task's docs.
- Probe:
  ```
  Probe: comm -23 <(git grep … -F -i -e '<phrase>' -- SKILL.md / references/*.md / shared/resources/*.md) <(generated copies)
    phrases: 'a crash after the write and before' (0 hits after the edit), 'Step 4 commits on `already`', 'uncommitted tick'
    skills/develop-next/SKILL.md — updated
    skills/develop-batch/SKILL.md — unaffected — names no crash case; its resume reaches the route
  Population: 2
  Move: scope the claim (above)
  ```
- Advisory not taken: CR-6 (dead CRLF handling), cycle 1's CR-4 (duplicate bundled-resolution sandbox).
- Fast gate run 1 (60-min limit): 9083 tests, 1 fail — `tests/test-harness-concurrency.test.js` "no test file hardcodes a spawn timeout": the new timing test used `timeout: 10000`. Fixed with `spawnBudget("ROADMAP_TICK").timeoutMs`; the backtracking mutant re-proved red under `ROADMAP_TICK_SPAWN_TIMEOUT_MS=10000` and reverted (`cmp` identical). Run 2: 9083 tests, 9080 pass, 0 fail, rc 0. (Run 2 was started with a bare `&` — no completion notice; a background waiter on its exit line stood in.)
- Fix commit `286031cdb` (code + gate 2 + QA report 2 + task doc + probe record); push-policy `qa-cycle` → push.
- PR comment posted (#issuecomment-7243422018) after the fix-SHA freshness check; tracker `qa-fix-2` → `posted`.

### QA Cycle 3 — 2026-11-28
**Gate Result**: CONCERNS
**Issues Found**: 3 — T337-QA-9 (medium: the version-order check refuses on a non-version cell anywhere in the log, a regression from the T337-QA-7 fix); T337-QA-10 (low: the heading parse still backtracks on a mid-line CR); T337-QA-11 (low: the timing test is bounded only by the spawn budget)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

- Scope: the 10 files changed since gate 2's head `daad2801c`; code review by one Explore subagent, dispatched 17:58:05Z, returned with 4 findings (CR-1…CR-4). CR-1 and CR-2 reproduced by QA by execution; CR-3 verified by reading; CR-4 measured (0 affected rows in the live roadmap) → future.
- Probe: 21 cases, verdict `engages`, 21 as required (record `task.337.qa.3.security.run.json`).
- Gate comment posted to PR #973 (#issuecomment-7243504956); tracker `qa-gate-3` → `posted`.

#### qa-fix (5b)

- QA Cycle 3 — changes-requested: `stage-disabled`.
- qa-fix run inline (instructions loaded earlier in this session); findings read from gate 3 directly (three findings; no ingester subagent — independence loss recorded). PR review report: none. fix_cycle: not supplied — derived from the gate (3).
- Step 2.6 trigger (b): repeat subject `shared/resources/roadmap-tick.js` (third cycle running).
  ```
  Narrowing residue: shared/resources/roadmap-tick.js (trigger: repeat subject)
  Move: narrow the contract — the version rule is the base rule (the bottom cell must be a version) plus one added refusal (parsing versions must ascend); the heading rule is the old regex's exact language, now read without a backtracking quantifier
  ```
- **T337-QA-9** — `nextVersion` skips an older cell that is not a version; only the bottom non-empty cell must be N or N.M (the gate-2 rule), and the versions that parse must ascend (T337-QA-7). Test: `1.0`, `draft`, `1.1` → `ticked` 1.2; control: `draft` at the bottom → `version-unparseable` naming it, file unchanged. The QA repro (`tickRoadmap` via `parseRoadmap`) now reads `ticked 1.2`.
- **T337-QA-10** — `parseHeading` matches only `^#{1,6}`, requires one whitespace character after it, slices the title by index, and returns null when the title holds a line terminator (CR, LF, U+2028, U+2029) other than one trailing CR, the language `.` gave the old regex. Differential check against the gate-1 regex over 23 edge cases (closing `#` runs, `C#`, `#hashtag`, 7 hashes, NBSP, form feed, trailing CR, mid-line CR/LS): 0 differences. 64000-character lines of each long shape: under 5 ms.
- **T337-QA-11** — a new test times `parseHeading` in-process on three 64k-character lines against a fixed 250 ms ceiling; the spawn-budget test stays only to prove the log after the long heading is found.
- Source note: the first attempt wrote ` ` into a regex class and the Edit tool stored the raw separator characters, which broke the file's syntax and could not be matched by a later Edit; the file was rewritten whole with Write, the class built from `String.fromCharCode` so the source stays ASCII.
- Mutations (snapshot + Edit, each reverted; final `cmp` identical): top-down refusal on a non-version cell restored → the T337-QA-9 test red → covered; cycle 2's `^(#{1,6})\s+(.*)$` restored → the ceiling test red (5.5 s) → covered; terminator check disabled → the ceiling test's CR assertion red → covered.
- Step 3.5 adversarial pass: the self-check reads its own output through the same `parseHeading`/`nextVersion`, so a tick it writes on a mixed-cell log reads back `already` (the T337-QA-9 test's `ticked` is only reachable after that self-check passes); the integration test on the real roadmap still passes. Importer audit (the fix widens what `nextVersion` accepts): `nextVersion` is not exported; `git grep -l roadmap-tick` → the engine, its two bundled copies, its test, develop-next/develop-batch SKILL.md (which treat `version-unparseable` as a HALT, unchanged), tasks 335/336 and this task's docs.
- Advisory not taken: CR-4 (pre-engine ticks read `ticked-other`; 0 such rows in the live roadmap), CR-6, cycle 1's CR-4.
- Fast gate run 1 (60-min limit): 9085 tests, 1 fail — `tests/load-sensitive-marker.test.js` "direction C": the new ceiling test reads `process.hrtime` without the `loadSensitive()` marker. Fixed: the assertion message is built with `loadSensitive()` and the file is listed in `docs/contributing/traps.md` § Load-sensitive tests; both guards pass locally (53/53 with the engine tests). Run 2: 9085 tests, 9082 pass, 0 fail, rc 0.
- Fix commit `8dbd94bc6` (code + gate 3 + QA report 3 + task doc + probe record + traps.md); push-policy `qa-cycle` → push. PR comment #issuecomment-7244125468; tracker `qa-fix-3` → `posted`.

### QA Cycle 4 — 2026-11-28
**Gate Result**: CONCERNS
**Issues Found**: 1 — T337-QA-12 (low, reproduced by execution: `parseHeading` reads only space and tab as whitespace where the original regex read `\s`; the comment and the cycle 3 fix summary claimed equivalence)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 4)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5)

- Scope: the 10 files changed since gate 3's head `286031cdb`; code review by one Explore subagent, dispatched 18:53:12Z, returned 2 findings (CR-1, CR-2), both reproduced by QA by an exhaustive fuzz: 117,495 of 1,948,716 strings differ from the original regex. One defect (the whitespace class), recorded as one issue.
- Probe: 21 cases, verdict `engages`, 21 as required (record `task.337.qa.4.security.run.json`).
- The cycle 3 fix summary's "0 differences over 23 edge cases" was true of the cases tried and false of the claim made from them: the cases held no whitespace other than space, tab and CR in the positions that differ.
- Gate comment posted to PR #973 (#issuecomment-7244184295); tracker `qa-gate-4` → `posted`.

#### qa-fix (5b)

- QA Cycle 4 — changes-requested: `stage-disabled`.
- qa-fix run inline; one finding read from gate 4 directly (no ingester — independence loss recorded). PR review report: none. fix_cycle: derived from the gate (4).
- Step 2.6 trigger (b): repeat subject `shared/resources/roadmap-tick.js` (fourth cycle running).
  ```
  Narrowing residue: shared/resources/roadmap-tick.js (trigger: repeat subject)
  Move: replace the claim with an oracle — parseHeading's contract is "what the original regex answered", and a test now computes that answer from the original regex itself over an exhaustive alphabet, so the equivalence is measured rather than asserted from hand-picked cases
  ```
- **T337-QA-12** — `parseHeading` reads the separator run, the trailing run and the run before a closing `#` run with `\s` (as the original regex did), strips the longest whitespace/`#`/whitespace suffix by index, and returns null only when a line terminator is left in the title. Exhaustive differential (11 characters, lengths 1 to 6, 1,948,716 strings) against `/^(#{1,6})\s+(.*?)\s*#*\s*$/`: 0 differences. Long shapes (64k characters): under 20 ms. The comment claiming parity with select-next's `HEADING_RE` was dropped (it was not checked).
- Test: "parseHeading answers exactly what the original heading regex answered…" — 10 characters, lengths 1 to 5 (111,110 strings; asserts the count), the original regex as oracle, plus the two review cases named.
- Mutations (snapshot + Edit, each reverted; `cmp` identical): whitespace narrowed to space/tab → differential test and ceiling test red → covered; one separator character instead of the run → differential test red → covered.
- Local guards before the gate (the two earlier gate failures were guards a file-local run cannot see): `tests/load-sensitive-marker.test.js`, `tests/test-harness-concurrency.test.js`, `tests/bundled-links.test.js` with the engine tests — 61 pass.
- Importer audit: `parseHeading` is called only by `findChangeLog` and the tests; behaviour widens back to the gate-1 language, which `findChangeLog`'s callers already accepted.
- Fast gate (60-min limit): 9086 tests, 9083 pass, 0 fail, rc 0 (first run green).
- Fix commit `6da21ec41`; push-policy `qa-cycle` → push. PR comment #issuecomment-7244425858; tracker `qa-fix-4` → `posted`.

### QA Cycle 5 — 2026-11-28
**Gate Result**: PASS
**Issues Found**: 0 — two advisory test cleanups (CR-1: the 6/7-hash bound is untested; CR-2: the differential alphabet omits LF and U+2029), carried to the gate's `future`
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 5)
**PR Review**: ✅ APPROVE — [task.337.pr-review.1.roadmap-tick-engine.md](./task.337.pr-review.1.roadmap-tick-engine.md)
**Loop exit**: route 1 — a gate with no open finding (`continue (no-open-residue)`)
**Action**: Proceeding to 5c

- Scope: the engine, its test and bundled copies changed since gate 4's head `8dbd94bc6`; code review by one Explore subagent, dispatched 19:16:54Z, returned 2 cleanups and 0 bugs (its random differential: 2,000,000 strings, 0 differences). QA checked both and ran an independent differential (13 characters including LF, U+2029, U+FEFF, U+0085, U+1680, a lone surrogate; 402,233 strings): 0 differences; `###### x` → depth 6 and `####### x` → null, as the original regex.
- Probe: 21 cases, 21 as required (record `task.337.qa.5.security.run.json`).
- Commit `docs(task.337): QA cycle 5` pushed; gate 5 and QA report 5 asserted on `origin/feature/task.337.roadmap-tick-engine`. Gate comment #issuecomment-7244471593; tracker `qa-gate-5` → `posted`.

#### Step 5c — PR conformance review

- `/review-pr --effort medium --comment --no-code`: conformance lens (one Explore subagent, dispatched 19:21:15Z, returned in 38 s); code lens skipped, it ran in every QA cycle. Diff excludes the 7 generated `skills/*/references/` copies.
- Verdict: ✅ APPROVE — one finding, PC-1 (consistency, low, confidence low): no `pr_number` in the frontmatter. Anchor verified (`ok`, against `1a56bf718` via head-branch). `OPEN_COVERAGE=0`.
- Carry: PC-1 classified doc-only on the task document, which was clean against `HEAD`; fixed (`pr_number: 973`), `doc-links.js` ok, `criteria-drift.js` clean; staged with the review report for the acceptance commit.
- Review report `task.337.pr-review.1.roadmap-tick-engine.md`; PR comment #issuecomment-7244501281.

---

## Completion

**Finished**: 2026-11-28T19:37Z
**Final Status**: Completed
**Branch**: feature/task.337.roadmap-tick-engine
**PR**: [#973](https://github.com/Gamaroff/agent-skills/pull/973)
**QA Iterations**: 5
**DoD Summary**: [task.337.dod.1.roadmap-tick-engine.md](./task.337.dod.1.roadmap-tick-engine.md)
**Tracker debt**: none
