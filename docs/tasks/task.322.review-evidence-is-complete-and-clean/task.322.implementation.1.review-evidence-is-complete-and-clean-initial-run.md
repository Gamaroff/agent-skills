# Implementation Report: QA lists every new test, and reviewers end only their own processes

**Task**: `task.322.review-evidence-is-complete-and-clean.md`
**Run Number**: 1
**Started**: 2026-11-28 21:21
**Status**: Completed
**Report format**: 2

---

## Summary

First pipeline run: add `red-first.js` and its procedure, cite it from both QA skills, and add the process-ending rule to both reviewer prompts that allow execution.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | low                                                                        |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Tracker Issue       | #942 (GitHub)                                                              |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.322.*` exists in git                             | Branch created at `b00e26242`; pushed with tracking | —                    | 2026-11-28T21:23Z |
| 2. review-task             | ✅ Done    | `task.322.review.{N}.{name}.md` exists (or skip logged)               | `task.322.review.1.review-evidence-is-complete-and-clean.md` — READY TO IMPLEMENT 8/10; Planned → Ready for Development | —                    | 2026-11-28T21:25Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (plan names every hunk); 13/13 plan items; fast gate green on run 3 (9107 tests, 0 fail); develop-complete comment posted | —                    | 2026-11-28T22:14Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #976: https://github.com/Gamaroff/agent-skills/pull/976 | —                    | 2026-11-28T22:16Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.322.qa.{N}.*.md`; `task.322.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 9 gates (4 cycles granted in all). Gate 9 CONCERNS 80; T322-QA-22 accepted as a residual by the owner (gate WAIVED) and moved to task 338. 5c `/review-pr`: CONCERNS, no open coverage finding (`task.322.pr-review.1.review-evidence-is-complete-and-clean.md`) | —                    | 2026-11-29T07:30Z |
| 7. finalise                | ✅ Done    | `task.322.dod.{N}.*.md`; task `status: accepted`                      | `task.322.dod.1.review-evidence-is-complete-and-clean.md` — ACCEPTED; acceptance commit `c3dafbdbc`; issue #942 closed; board done (already) | —                    | 2026-11-29T07:33Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-11-29T07:37Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-11-28

- Dispatched by `/develop-next` (item T322, source task-registry) with `--defaults`; AUTONOMOUS RUN directive applied.
- Phase 0 run inline: no subagents dispatched (resolver not needed — path given; tracker poller and lite-mode detector derived inline from the document).
- Pipeline mode: standard — source: detector (risk_level low, phase_count 4, single_module n/a; 4 ≥ 3 fails lite).
- Feature branch base: develop — source: recommended (`--defaults`; on `develop`)
- PR target branch: develop — source: recommended (`--defaults`)
- Skips: none. Refused flags: none. Questions asked: 0 (`--defaults`, no conflict).
- qa-planning gate: skipped (auto — no prompt)
- Task status at start: `planned` — Step 2 `/review-task` validates and promotes it.
- Implementation report stashed before branch creation, restored after.
- Branch: feature/task.322.review-evidence-is-complete-and-clean (from develop at `b00e26242`).
- Tracker: work-started comment → posted; GitHub board: work-started → In Progress (already on re-read). Priority-default block not run (issue already carries Priority Medium in frontmatter).
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

### Step 2 — review-task

- review-task invoked (no report existed; status `planned`). Output: Comprehensive report — required for pipeline audit trail.
- Pre-pass agents B/C not dispatched; passes done inline — the review is not independent of the orchestrator.
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously. 4 fixes applied, 0 skipped.
- review-task Step 9 auto-answered: Yes, fixes complete — Planned promoted to Ready for Development.
- Review report: docs/tasks/task.322.review-evidence-is-complete-and-clean/task.322.review.1.review-evidence-is-complete-and-clean.md (`reviewed_blob` stamped).
- Tracker key unchanged (#942) — no work-started re-fire.
- Review outcome comment skipped — review-task reported `posted` (stage `review-task-1`, matches report 1).

### Step 3 — develop

- Plan file found: `task.322.plan.review-evidence-is-complete-and-clean.md` — used as the implementation guide.
- Pre-develop surface map gathered inline (no Explore subagent): the plan names every hunk and file; the map is not independent of the orchestrator.
- Step 3 inline — `/develop` not invoked: the plan names every hunk.
- Design: `red-first.js` has three commands, not one. `tap` turns runner TAP into the names list and `table` writes the report rows, so the rows `check` reads come from one writer. `tap` exits 3 (`needs-own-tap`) on a load failure so the procedure block can branch without parsing text.
- Design: the procedure block takes `{red-first}` as a placeholder, not a `shared/resources/` literal, so the bundler adds `red-first.js` only to qa-task and qa-story (closure +1 each, all other skills +0, checked in the bundle output).
- Measured TAP escaping on node v26.13.0 before writing the unescape: backslash → two, newline → `\\n`, tab → `\\t`, `#` → `\#`. A literal backslash-n in a name reads back as a newline (known, documented in the engine).
- Trap met: a `node --test` run inside a test inherits `NODE_TEST_CONTEXT` (even empty) and runs no files. The block test runs its shell with the variable deleted. A QA run is not inside a runner, so the shipped block needs nothing.
- Red-first: the block test was red (empty list) until the trap above was fixed; the CLI cases were written with the engine but each is held by a mutation (below).
- Mutation-prove (each reverted, the named test went red, restored green):
  - drop the file from the key → `two tests of one name in two files, one row → missing` → red · covered
  - accept any proof token → `a green entry whose row names a proof token other than covered → unproven` → red · covered
  - drop the fence rule → `a row inside a fenced block is not a row → missing` → red · covered
  - return ok on an empty list → `an empty list → no-tests` and both shells' `no-tests` block tests → red · covered
  - process rule: the population test's own mutation case removes the sentence from a copy of each prompt and asserts the check goes red (committed).
- Guards run locally with `CI=true`: fence-balance, unbound-default-reads, fenced-bash-optional-file-globs, payload-heredoc-ratchet, zsh-flag-expansion-guard, bundled-links, test-tmpdir, gating-rule-restatements, qa-re-review-scope-parity — 123/123 pass. `bundle:check` 0 problems; `quick_validate` passes for qa-task and qa-story.
- Fast gate (`npm run test:remote`, LAN server): run 1 failed on Prettier (3 files, formatted); run 2 failed on `doc-links.test.mjs` (the anchor check reads the target from the git index, so the new heading was invisible until staged — staged) and `test-harness-concurrency.test.js` (a hard-coded spawn timeout — now `spawnBudget("RED_FIRST")`); run 3 green — 9107 tests, 9104 pass, 0 fail, tmp-leak ratchet ok.
- Task status → Ready for Review.
- Tracker: develop-complete comment → posted.

### Step 4 — create-pr

- Base pre-supplied: develop — no prompt.
- Two commits: `b9777128b` feat(qa) red-first, then `f69373a13` feat(review-prompts). The order is forced: the pre-commit hook refuses any commit while the untracked generated `red-first.js` copies exist, so the commit carrying them went first.
- Leak check: no file outside the scope (shared/, skills/, tests/, CHANGELOG.md, the task dir) in either commit.
- PR body written inline from the diff; the `pr-body-summariser` Explore subagent was not dispatched.
- PR created: https://github.com/Gamaroff/agent-skills/pull/976 — base develop.
- Tracker: in-review comment → posted. GitHub board: in-review → stage-disabled.
- Lock `pr_url` set; develop-next run state `prNumber: 976`.
- Post-PR state check (inline `gh pr view`, no poller subagent): PR #976 state = OPEN. errors = 0.

### Step 5–6 — QA loop

- Cycle 1, 5a: traceability mapper not dispatched — the task's Success Criteria are a checklist, not a table (HAS_SUCCESS_CRITERIA_TABLE=false).
- Record criteria: 1 listed — index 6, "Every new test was red before its change … (recorded in the QA report)", location qa-report, state location-absent (expected before QA writes the report).
- Cycle 1 diff review: one Explore subagent, dispatched 2026-11-28T22:17:40Z, returned after 76973 ms. 3 findings, all anchors `ok`, all three reproduced by QA with a control.
- Cycle 1 red-first record: the shipped listing block was run on this branch. It listed 18 new tests (15 load-failure, 2 red, 1 green), and QA mutations M1–M5 in a scratch worktree gave every non-red row a `covered` proof. `red-first.js check` → `ok`.
- Cycle 1 route: convergence check not tripped (1 reading), route classifier `continue` (below cycle floor), budget 1 < 5 → 5b.
- QA Cycle 1 — changes-requested: disabled (`stage-disabled`).
- Cycle 2 diff review: a full-branch refute pass by one Explore subagent, dispatched 2026-11-28T22:44:48Z and returned after 146684 ms. It made 4 findings. All anchors are `ok`, all 4 were reproduced by QA with a control, and none predates the branch.
- Cycle 2 red-first record: the shipped block listed 22 new tests at `7d284137d`. Mutations M1–M8, run in a scratch worktree, gave every non-red row a `covered` proof. `red-first.js check` → `ok`.
- Cycle 2 route: HIGH sequence 0, 0, so the convergence check does not trip (it needs 3 readings). The route classifier runs only from cycle 3, so it gives `continue`. Budget 2 < 5 → 5b.
- Cycle 3 diff review: scoped to the files changed since gate 2 (15 files). One Explore subagent, dispatched 2026-11-28T23:12:28Z, returned after 82396 ms with 3 findings. All anchors `ok`.
- Cycle 3 red-first record: 25 new tests at `9016f76bd`. M1–M10 were re-run at this head. `check` → `ok`.
- Cycle 3 route:
  - Convergence: HIGH sequence 0, 0, 0, so no trip (HIGH_N = 0).
  - `classifyLoopRoute` → `continue` (`not-a-pass-gate`; route 2 declined: `product-defect-signal`).
  - Budget 3 < 5 → 5b.
- Cycle 4 diff review: scoped to the files changed since gate 3 (15 files). One Explore subagent, dispatched 2026-11-28T23:37:51Z, returned after 91492 ms with 3 findings, all anchors `ok`.
- A second opinion was sought on the reproduced high:
  - Keep it high: through T322-QA-12, the own-tree path is the normal one for a suite that needs dependencies.
  - Close the class, not this instance. Three cycles have each found a new silent-empty path into `tap`.
  - Fix all three now, because cycle 5 is the last gate.
- Cycle 4 red-first record: 27 new tests at `8db18fda0`, M1–M12 re-run at this head, `check` → `ok`.
- Cycle 4 route: HIGH sequence 0, 0, 0, 1, so convergence does not trip (`HIGH_{N-2}` = 0, a first-time HIGH). FAIL → 5b. Budget: 4 gates written, so this is fix 4 of 4 and cycle 5 is the last gate.
- Cycle 5 diff review: scoped to the files changed since gate 4 (15 files). One Explore subagent, dispatched 2026-11-29T00:03:24Z, returned after 84371 ms with 1 finding (high), which QA reproduced with a control.
- Cycle 5 red-first: the listing at `e20c1184b` gives 29 new tests. M1–M3 were re-run at this head before the reproduction. The re-run then stopped: the gate fails at the loop limit, so a full table would serve no gate.
- Cycle 5 route:
  - HIGH sequence 0, 0, 0, 1, 1. Convergence does not trip (`HIGH_{N-2}` = 0).
  - FAIL would route to 5b, but N = QA_MAX_CYCLES = 5, so the budget test sends it to **Loop Escalation** (loop limit).
- Re-entry 2026-11-29: the user approved the grant and the one-rule fix ("Go ahead"). Grant of 2 cycles; re-entry at 5b because no code moved since gate 5.
- qa-fix cycle 5 first built the narrow rule (a failing suite not marked `subtestsFailed` hides tests). A second opinion pointed out that this was not the approved rule. A probe then showed the narrow rule still under-lists: a file that declares its tests from what the subject provides (`for (k of lib.cases ?? {})`) declares none over the base and fails nothing, so `tap` exited 0 and listed `c` only. The approved rule was then built: names always come from the own tree. The `failureType` reading stays, as the own-tree refusal.
- QA residual accepted at the loop-limit escalation (cycle 9): gate.9 recorded as WAIVED (T322-QA-22); approved by Lorien Gamaroff on 2026-11-29 — Budget spent at gate 9 (CONCERNS); T322-QA-22 (runtime t.skip after a subtest hides later subtests) moves to follow-up task 338. Recorded by accept-qa-residual; the run resumes at Step 5c.
- Step 5c `/review-pr --no-code`: CONCERNS (PC-2 medium, PC-1/3/4 low), OPEN_COVERAGE=0 → Step 7. PC-1 to PC-3 fixed in `bff5fcb5a`; PC-4 (registry row) was ticked by `/finalise`.
- Task completed. `/finalise` DoD 1 ACCEPTED: AC 10/10, security PASS (the probe plan ran 30 cases on the `tap` and `check` controls, 0 reproduced, 0 escapes), compliance N/A, docs PASS.
- CI reading 1: SUCCESS @ bff5fcb5a61669d17d343ad600f2571acdea8312; CI reading 2: SUCCESS (tree-equivalent to b53935450b25) @ c3dafbdbca1a8b78f7d0e6920d907d5d3313668d over 6 checks.
- DoD body posted to PR — comment URL: https://github.com/Gamaroff/agent-skills/pull/976#issuecomment-7252589830. Canonical summary: https://github.com/Gamaroff/agent-skills/pull/976#issuecomment-7252580754.
- GitHub Issue #942 — close: CLOSED ✅. Board: done → already.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

### QA Loop Limit Reached — 2026-11-29

The pipeline ran 5 qa-task gates and 4 qa-fix cycles without a clean PASS. The last gate's findings are unfixed.

**Final gate status**: FAIL
**HIGH findings per cycle**: 0, 0, 0, 1, 1. The count was flat at cycles 4 and 5, but each HIGH was new ground; neither is a repeat.

**Remaining issues** (from `task.322.gate.5.review-evidence-is-complete-and-clean.yml`):
- T322-QA-14 (high, `shared/resources/red-first.js`): a `describe` whose callback throws over the merge base is reported by node as one failing suite line with no child tests. `readTap` drops suite lines, so `tap` lists none of the suite's tests at exit 0. Reproduced on node 26, with a control.

**What was attempted per cycle**:
- Cycle 1: a negated proof token, a renamed test file, and the suite-path key (T322-QA-1 to -3).
- Cycle 2: the proof grammar, counted suite paths, and YAML blocks treated as data (T322-QA-4 to -7).
- Cycle 3: an unfinished TAP run is refused (`no-report`), suite summary lines are dropped, and `REASONS` was completed (T322-QA-8 to -10).
- Cycle 4: a closed set of stream shapes (`streamState`), `own-load-failure`, dependency links in both worktrees, and the note that a proof is read as written (T322-QA-11 to -13).
- Cycle 5: gate only. T322-QA-14 was found and reproduced, and no fix runs.

**Likely root cause**: `tap` infers "which tests exist" from a TAP stream whose shape node does not document. Each cycle found one more shape where node's report of a failure hides the names: an empty stream, an unfinished one, a file that fails to load in both trees, and now a suite that threw during collection.

Cycle 3's fix for T322-QA-9, which drops suite lines, is what opened this door. A failing suite with no children is the only report of the tests it hid.

**Third-strike files**:
- Gates 3, 4 and 5 compared: `shared/resources/red-first.js` is HIGH in gates 4 and 5 and not in gate 3, so nothing is struck.
- `red-first.js` is one strike from the rule. A resumed 5b may fix it once more. A third HIGH there would need its mechanism replaced, not patched.

**Recommended next steps**:
1. Grant one re-entry (`grant-qa-cycles.sh`, `extra_cycles_granted` = 1 or 2) and fix T322-QA-14 at 5b.
   - Rule: a failing `type: 'suite'` line with no child test lines means the suite's tests are hidden. Classify the stream as `load-failure`, so `--own-tap` names them from the head's own tree.
   - Add a real-node regression test for a throwing `describe` callback.
   - Mutation-prove it against the suite filter.
2. Before that fix, decide whether `tap` should stop inferring names from the merge-base run at all, and always take the names from the head's own tree, using the merge-base run only for results. That one rule would close every hidden-names door found in cycles 3–5, rather than this one.
3. Or accept the limitation: waive T322-QA-14 (Loop Escalation, option 2) and record a follow-up task. Every fix since cycle 1 holds and is mutation-proved.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-11-28
**Gate Result**: CONCERNS (70/100)
**Issues Found**: 3 medium, each reproduced by QA. T322-QA-1: a proof ending `not covered` counts as held. T322-QA-2: `--diff-filter=AM` drops a renamed test file. T322-QA-3: tests keyed by leaf TAP name only.
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)
- Findings ingested inline (3 entries, already in context from 5a). The findings-ingester subagent was not dispatched, so the ingest was not independent. No PR review report (`pr-review-current`: none). fix_cycle: not supplied, so it is derived from the gate.
- T322-QA-1: `hasProof` reads the outcome token after the last `→` or `·` and requires exactly `covered`. Test: negated tokens → `unproven`; recorded forms → `ok`.
- T322-QA-2: the listing passes `--no-renames`, so a moved file is `A` under its new path and all its tests are listed. This over-lists rather than under-lists, and keeps the shell block simple. Test: bash and zsh rename cases.
- T322-QA-3: `readTap` names each test by its suite path (`s2 > t`), built from the `# Subtest:` lines (4 spaces per level, measured on node 26). Test: `s2 > t` listed (should not merge), `s1 > t` and top-level `top` not listed (should merge).
- Mutation proofs: last-word `hasProof` → negated-token test red · covered. Leaf-only name → suite-path test red · covered. Without `--no-renames` → both rename tests red · covered.
- Probe: phrases `last word`, `diff-filter=AM`, ``ending `covered` `` over the executed-doc population. 1 hit (`mutation-proving.md`, updated). `red-first.js`, CHANGELOG (updated) and both SKILL.md files (unaffected: they cite and restate nothing) were checked by hand. Population: 1, move: patch, because the findings are three distinct defects.
- Narrowing residue: not applicable (cycle 1).
- Guards with `CI=true`: 108/108. `bundle:check` clean, Prettier clean, red-first.test.mjs 19/19.
- Fast gate: green (`npm run test:remote`: 9111 tests, 0 fail, tmp-leak ratchet ok). The CHANGELOG prose was edited after the sync; Prettier was checked locally.
- PR and tracker comments: `qa-fix-1` posted on both.
- Post-fix PR state (inline `gh pr view`, no poller subagent): OPEN, head `7d284137d`.

**Fixes Applied**: T322-QA-1 (outcome token), T322-QA-2 (`--no-renames`), T322-QA-3 (suite-path key); 4 new tests
**Commit**: `7d284137d` (pushed — push-policy `qa-cycle`: push)

### QA Cycle 2 — 2026-11-28
**Gate Result**: CONCERNS (75/100)
**Issues Found**: T322-QA-1 to -3 are FIXED, each mutation-proved (M6, M7, M8). The refute pass found 4 new issues, each reproduced by QA with a control. T322-QA-4 (medium): a duplicated suite path collapses two tests into one entry. T322-QA-5 (medium): a bare `covered` cell counts as a held proof. T322-QA-6 (low): YAML diagnostic lines are read as tests. T322-QA-7 (low): the documented trailing `·` grades a held proof unproven.
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)
- Findings ingested inline (4 entries, already in context from 5a). The findings-ingester subagent was not dispatched, so the ingest was not independent. No PR review report. fix_cycle: not supplied, so it is derived from the gate.
- Narrowing residue: `shared/resources/red-first.js` (repeat subject: `repeat-subject.mjs` → `["shared/resources/red-first.js"]`).
- Move: narrow the contract. Three of the seven findings across two cycles were rules for one more proof shape. `hasProof` now parses one stated grammar, `<mutation> → <test> → <outcome>`, instead of adding a fourth rule. The TAP fixes (T322-QA-4, -6) are distinct defects and were patched.
- T322-QA-5 and T322-QA-7: `hasProof` requires 3 or more non-empty `→` steps. It strips trailing `·`, `→`, whitespace and `.`, and the outcome is the last `·` part of the last step. Test: `covered`, a two-step proof and an empty step → `unproven`; the recorded `… · covered ·` form → `ok`; `· not covered ·` → `unproven`.
- T322-QA-4: `newTests` counts suite-path occurrences on both sides and lists the head's extras. One path for several tests takes the result that needs a proof (green > load-failure > red). Test: a second `s > a` beside the base's is listed; red plus green `s > x` → one green entry; the same tests on both sides → none.
- T322-QA-6: `readTap` skips the lines from `---` to the `...` at the same indent. Test (CLI): an error quoting `ok 1 - fake` adds no tests, and the test after the block is read.
- Two existing proofs in the tests had only two steps (`drop the sort → covered.`, the block case's `drop it → covered`). The narrowed grammar refuses them, so they now name a test.
- Mutation proofs:
  - Drop the 3-step rule → the grammar test went red · covered.
  - Keep trailing separators → the grammar test went red · covered.
  - Set lookup instead of counts → the counting test went red · covered.
  - No rank upgrade → the counting test went red · covered.
  - YAML skip off → the YAML test went red · covered.
- Probe phrases: ``ending `covered` ``, ``last `→` or `·` ``, `proof ending`, `dedupe`.
  - `mutation-proving.md`: updated (the table prose, the list prose and the `green` row).
  - The `dedupe` hits in 8 SKILL.md and prompt files are a generic identity-rule checklist: unaffected.
  - Population 1; move: narrow the contract.
- red-first.test.mjs: 22/22. `bundle:check` clean, Prettier clean. Guards with `CI=true`: 123/123 (the cycle 1 set of 9 files; cycle 1 counted 108, cause not checked).
- Fast gate: green (`npm run test:remote`: 9114 tests, 9111 pass, 0 fail, 3 skipped, tmp-leak ratchet ok).
- PR and tracker comments: `qa-fix-2` posted on both.
- Post-fix PR state (inline `gh pr view`): OPEN, head `9016f76bd`.

**Fixes Applied**: T322-QA-4 (counted suite paths), T322-QA-5 and T322-QA-7 (proof grammar), T322-QA-6 (YAML blocks); 3 new tests
**Commit**: `9016f76bd` (pushed — push-policy `qa-cycle`: push)

### QA Cycle 3 — 2026-11-28
**Gate Result**: CONCERNS (80/100)
**Issues Found**: T322-QA-4 to -7 are FIXED and mutation-proved (M6, M9, M10). The cycle 3 review made 3 findings, each reproduced or checked by QA:
- T322-QA-8 (medium): an empty TAP stream reads as "no new tests".
- T322-QA-9 (low, down from medium because a proof exists): a describe suite's summary line is listed as a test.
- T322-QA-10 (low cleanup): `REASONS` leaves out `needs-own-tap`.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

#### qa-fix (5b)
- Findings ingested inline (3 entries, from 5a). The findings-ingester subagent was not dispatched, so the ingest was not independent. fix_cycle: derived from the gate.
- Narrowing residue: `shared/resources/red-first.js` (repeat subject, second time).
- Move: patch. The three findings are distinct defects in TAP reading and the reason list. None is another proof shape, so the grammar from cycle 2 holds. The TAP reader now keys on two facts node writes: the top-level plan and `type: 'suite'`. Both were measured on node 26.
- T322-QA-8: `tap` refuses a head or own stream with no top-level `1..N` with `no-report` (exit 2), and writes nothing. The block already halts on a non-zero `tap` exit. Test: an empty stream and one cut off before its plan → `no-report`; a load failure with an empty own stream → `no-report`; control: a finished run with nothing new → `ok`, `[]`.
- T322-QA-9: `readTap` drops a line whose own YAML block holds `type: 'suite'`. Test on real node 26 output: a new `describe("s")` lists `s > a` only; a parent `test("p")` is still listed with its child. The hand-written suite-path test keeps `s2`, because a parent test is not a suite.
- T322-QA-10: `REASONS` holds `needs-own-tap` and `no-report`; the header documents `tap`'s answers. It is a list constant, so no test holds it.
- Three hand-written fixtures lacked a top-level plan, which the new rule refuses. Each now has one.
- Mutation proofs:
  - Head plan check off → the no-report test went red · covered.
  - Own plan check off → the no-report test went red · covered.
  - Suite filter off → the real-node test went red · covered.
- Probe phrases: `no new test`, `lists nothing`, `type: .suite`, `needs-own-tap`.
  - `mutation-proving.md`: updated (the list prose).
  - The `lists nothing` hit in `qa-fix/SKILL.md` is about `git ls-files`: unaffected.
  - Population 1; move: patch.
- red-first.test.mjs 24/24. Guards with `CI=true` 123/123. `bundle:check` clean, Prettier clean.
- Fast gate: green (`npm run test:remote`: 9116 tests, 9113 pass, 0 fail, 3 skipped, tmp-leak ratchet ok).
- PR and tracker comments: `qa-fix-3` posted on both. Post-fix PR state: OPEN, head `8db18fda0`.

**Fixes Applied**: T322-QA-8 (`no-report` on an unplanned stream), T322-QA-9 (suite lines dropped), T322-QA-10 (`REASONS`); 2 new tests
**Commit**: `8db18fda0` (pushed — push-policy `qa-cycle`: push)

### QA Cycle 4 — 2026-11-28
**Gate Result**: FAIL (60/100). Status → in-progress (qa-task's FAIL rule).
**Issues Found**: T322-QA-8 to -10 are FIXED (M11 and M12 for the two behaviour fixes; T322-QA-10 is a constant). New this cycle:
- T322-QA-11 (high, reproduced by QA): an own-tree TAP stream that is itself a load failure lists nothing at exit 0.
- T322-QA-12 (medium): the dependency link covers only the base worktree.
- T322-QA-13 (low, advisory): `check` grades a proof's grammar, not its execution.
**HIGH findings**: 1
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5; the budget's last fix, so cycle 5 is the last gate)

#### qa-fix (5b) — cycle 4
**Move** (repeat-subject trigger on `shared/resources/red-first.js`): **consolidate into an allow-list**.
- One classifier, `streamState`, returns `finished`, `load-failure` or `unfinished`.
- `tap` accepts a closed set of shapes, documented as a table above `tapEntries`. The listing block is unchanged.

**Fixes Applied**:
- T322-QA-11: the new `own-load-failure` reason, exit 2.
- T322-QA-12: the procedure links dependencies into both worktrees.
- T322-QA-13: `check`'s `ok` message and the procedure say a proof is read as written, not rerun.

**New tests**: 2. Mutation-proved:
- M13: own-load-failure refusal off → red on `real node TAP: a file that fails to load in its own tree too → …`.
- M14: ok note removed → red on `check's ok message says a proof is read as written, not rerun`.

**Shapes walked**:
- A base stream that did not finish or did not load is accepted: it is only subtracted, so it can over-list but never under-list.
- A finished stream with no test lines lists nothing: node writes a plan for every finished run, so this is a file with no tests.
- `--own-tap` beside a finished head is not read.

**Commit**: `e20c1184b` (pushed — push-policy `qa-cycle`: push)

### QA Cycle 5 — 2026-11-29
**Gate Result**: FAIL (60/100)
**Issues Found**: T322-QA-11 to -13 are FIXED (M13 and M14, plus the prose). New: T322-QA-14 (high, reproduced by QA): a throwing `describe` hides its tests at exit 0.
**HIGH findings**: 1
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached. Resumed 2026-11-29 on the user's approval: `grant-qa-cycles.sh` granted 2 cycles (`qa_max_cycles` = 7, re-entry at 5b, `convergence_from_cycle` = 6).

#### qa-fix (5b) — cycle 5 (granted re-entry)
**Move** (one strike from the third-strike rule on `shared/resources/red-first.js`): **replace the mechanism**. Names always come from the head's own tree (`--own-tap` is required); the run over the merge base gives only results. This closes the class that T322-QA-8, -11 and -14 were instances of.
- A test the run over the base executed keeps its `red`/`green`. One it did not execute is `load-failure`: never declared there, hidden by a suite that threw, or cancelled by it (`cancelledByParent`).
- The own stream is refused when it is unfinished (`no-report`) or hides tests (`own-load-failure`). It hides tests when the file did not load, or when a suite failed for a reason other than `subtestsFailed`. Measured on node 26: a `describe` callback that throws gives `testCodeFailure` and a failing hook `hookFailed`. A throw *after* `test("a")` still shows `a` and hides `b`, so "a suite with no children" was not the rule. An unknown future reason is read as hiding.

**Fixes Applied**:
- T322-QA-14: a throwing `describe` is named from the own tree. An own tree that throws too → `own-load-failure`.
- The same class, found by probe: a file that declares tests from data the subject provides is named from the own tree.

**New tests**: 3 (real node TAP). Five parse-shape tests now pass their stream as `--own-tap` too. Mutation-proved, each red on the predicted test:
- M19: names taken from a finished head run → red on `… declares its tests from what the subject provides …`.
- M16: any failing suite hides (the `subtestsFailed` exception removed) → red on the control `… an own tree whose describe fails only because its own test failed …`.
- M17: head results dropped (all `load-failure`) → red on 9 tests, including the hides and data-driven tests and the block under bash and zsh.
- M18: cancelled tests keep the head result → red on `… a describe that throws over the merge base hides its tests …`.
- M15: own-stream `hides` ignored → red on the same test (the own-tree-throws refusal).
- M20: the listing block passes no `--own-tap` → red on the block's two cases, under bash and zsh.

**Procedure**: the listing block now adds `$SCRATCH/head` up front and runs every file in it. It no longer branches on exit 3.

**Commit**: `a25526723` (pushed — push-policy `qa-cycle`: push). Fast gate: 9121 tests, 0 failures.

### QA Cycle 6 — 2026-11-29
**Gate Result**: FAIL (50/100)
**Issues Found**: T322-QA-14 is FIXED (M15, M18, M19). New, each reproduced by QA with a control: T322-QA-15 (high): a `describe.skip` hides its tests at exit 0. T322-QA-16 (medium): a `process.exit` own run lists nothing. T322-QA-17 (medium): a hook failure over the base is labelled `red`.
**HIGH findings**: 1
**MEDIUM findings**: 2
**Red-first**: full table rebuilt at `a25526723`. 32 new tests, M1–M20 re-run at this head, `check` → `ok`.
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: third strike on `shared/resources/red-first.js`, which was HIGH in gates 4, 5 and 6. Struck mechanism: inferring which tests a file holds from the shapes node writes in TAP. The budget allows one more fix (cycle 6 of 7). Move: **replace** the deny-list of hiding shapes with an allow-list. Replace is on the pipeline's own menu and is covered by the approved grant; only a waive needs an approver.

#### qa-fix (5b) — cycle 6 (third strike)
**Struck mechanism**: the deny-list of TAP shapes that hide tests (`parseTap`'s `hides`, `streamState`, `isLoadFailure`, the `cancelled` special case). **Move**: replace it with an allow-list. Other findings in the file (CR-4) were fixed as usual.
- **Own run (names)**: accepted only when it passed in full (`ownProblem`). A `not ok` line other than `# TODO`, or any line under the file's own name, is refused as `own-load-failure`, and the refusal names the line. No `failureType` is read here, so a reason node adds later refuses rather than lists.
- **Entries**: the reported tests, plus a skipped or todo suite that reports no children, listed under its own path (`readTap`).
- **Head run (results)**: only from a body that ran (`resultOf`). `ok` or a directive is `green`, `testCodeFailure` is `red`, and anything else is `load-failure`.

**Fixes Applied**:
- T322-QA-15: a `describe.skip` is listed as one entry that needs a proof.
- T322-QA-16: a `process.exit` own run is refused.
- T322-QA-17: a hook failure over the base is `load-failure`, not `red`.
- CR-4: USAGE shows `--own-tap` as required, and the `NeedsOwnTap` comment says so.
- Fixture defect the allow-list exposed: the block's moved-file case tested a `dbl` its head never added, so its own tree failed. The head now adds it.

**New tests**: 2 (real node TAP). The counting and YAML cases now pass a separate own stream that passes; the YAML one carries the quoted `not ok` block in the own stream too. The old `subtestsFailed` control was replaced. Mutation-proved, each red on the predicted test:
- M21: `ownProblem` accepts a failing line → red on `… an own run that does not pass in full is refused …` (including the made-up `failureType` case) and the throwing-describe test.
- M22: only a failing file-name line is refused → red on the same refusal test (its `process.exit` case).
- M23: any failure is `red` → red on `… a skipped describe is listed as one entry, a test behind a failing hook is load-failure …`.
- M24: a skipped childless suite is dropped → red on the same test.
- M13, M17 and M19 were re-pointed at the new code and are still red.

**Residual, stated in the procedure**: a test the runner never declares cannot be named by any run, only refused.

### QA Cycle 7 — 2026-11-29
**Gate**: FAIL (50/100) at `c2649ecfe`. T322-QA-15 to -17 fixed. New: T322-QA-18 (high, a failing todo hides tests), T322-QA-19 (a skipped suite entry cancels against the base), T322-QA-20 (`NODE_OPTIONS=--test-only` drops tests). All reproduced by QA. Budget (7) spent, so the loop escalated.
**Traceability**: skipped (no Success Criteria table)

**Decision (user, 2026-11-29)**: option A. Grant 1 final bounded cycle (`grant-qa-cycles.sh`, budget 8) limited to T322-QA-18 to -20. Agreed in advance: any new shape gate 8 finds goes to a follow-up task under a recorded waive (`accept-qa-residual.sh`), never another cycle.

#### qa-fix (5b) — cycle 7 (granted, final)
**Fixes Applied**:
- T322-QA-18: `ownProblem` refuses every `not ok` line. The `# TODO` exemption is gone, so the allow-list has no carve-outs.
- T322-QA-19: `newTests` never subtracts a skipped or todo suite entry, so it is always listed and needs a proof. This over-lists, the safe direction.
- T322-QA-20: the listing block runs `unset NODE_OPTIONS NODE_TEST_CONTEXT` before its runs.

**Tests**:
- The refusal test gains a `describe.todo` case and an `it.todo` case that throw.
- The skipped-describe test now expects the base's `old` suite to be listed.
- New bash and zsh block tests run under `NODE_OPTIONS=--test-only`.

**Mutation-proved**, each red on the predicted test:
- M25 (TODO exempt again) → red on `… an own run that does not pass in full is refused …`.
- M26 (skip entry subtracted) → red on `… a skipped describe is listed as one entry …`.
- M27 (NODE_OPTIONS not cleared) → red on both `… NODE_OPTIONS=--test-only does not reach the block's runs …` tests.
- M9 and M21 were re-pointed at the changed lines.

### QA Cycle 8 — 2026-11-29
**Gate**: FAIL (70/100) at `0aba1b397`. T322-QA-18 and -20 fixed; T322-QA-19 fixed for `describe.skip` only. New: T322-QA-21 (high): a skipped `test()` with subtests still cancels against the base. Reproduced by QA. The pre-agreed waive could not be recorded (`accept-qa-residual.sh` refuses a FAIL gate; obs #209).
**Traceability**: skipped (no Success Criteria table)

**Decision (user, 2026-11-29)**: grant 1 more cycle (budget 9) to finish T322-QA-19. If gate 9 finds anything, the PR stays open behind a follow-up task; no further cycle.

#### qa-fix (5b) — cycle 8 (granted)
**Fix Applied**: T322-QA-21: `newTests` never subtracts any skipped or todo entry that reports no children, whether a suite or a test (`unseen = l.directive && l.childless`). It over-lists, the safe direction.
**Test**: the skipped-describe real-node test gains `test.skip("p")` with subtests `c` and `c2` over a base whose running `p` has `c`; it expects `p` listed green.
**Mutation-proved**:
- M28 (keep only skipped suites, as before) → red on `real node TAP: a skipped describe is listed as one entry …`.
- M26 (subtract every skipped entry) → red on the same test.

### QA Cycle 9 — 2026-11-29
**Gate Result**: CONCERNS (80/100)
**Issues Found**: T322-QA-21 is FIXED (M26 and M28). New: T322-QA-22 (medium, reproduced by QA): a subtest declared after a runtime `t.skip()` is not listed.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: CONCERNS — 1 medium (PC-2), 3 low; OPEN_COVERAGE=0. PC-1 to PC-3 fixed in the acceptance commit; PC-4 is the registry row, left to `/finalise` (`task.322.pr-review.1.review-evidence-is-complete-and-clean.md`)
**Loop exit**: residual accepted by Lorien Gamaroff on 2026-11-29 (accept-qa-residual)
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-11-29T07:37Z
**Final Status**: Completed
**Branch**: feature/task.322.review-evidence-is-complete-and-clean
**PR**: https://github.com/Gamaroff/agent-skills/pull/976
**QA Iterations**: 9
**DoD Summary**: `task.322.dod.1.review-evidence-is-complete-and-clean.md`
**Tracker debt**: none

**Completion Summary**: The run implemented `red-first.js` (`tap` lists the tests a branch adds from the head's own run; `check` checks the QA report's red-first table against that list), the procedure in `mutation-proving.md`, cited by both QA skills, and the reviewer rule to end only the processes they started, by pid. QA took 9 gates: the owner granted 4 cycles past the budget, and the gate-9 residual T322-QA-22 was accepted and moved to task 338. The PR review read CONCERNS with no coverage finding. `/finalise` accepted the task with both CI readings green.
