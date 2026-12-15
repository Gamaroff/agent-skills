# Implementation Report: Close three edges of the variable-command spawn guard

**Task**: `task.362.variable-spawn-guard-edges.md`
**Run Number**: 1
**Started**: 2026-12-15 17:32
**Status**: In Progress
**Report format**: 2

---

## Summary

Widen the variable-command spawn guard to template-literal commands, read one options argument, and make its stdio calibration discriminate (task 358 gate 5 follow-ups).

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | not set                                                                    |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Tracker Issue       | #1055 (GitHub)                                                             |
| Board status        | work-started → transitioned ✅                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.362.*` exists in git                              | Branch created at `ed587fd7a` | —                    | 2026-12-15T17:33Z |
| 2. review-task             | ✅ Done    | `task.362.review.{N}.{name}.md` exists (or skip logged)                | review.1 — READY TO IMPLEMENT 8/10; Planned → Ready for Development | —                    | 2026-12-15T17:35Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | 1 iteration (inline); fast gate 9961/0 | —                    | 2026-12-15T17:59Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1084: https://github.com/Gamaroff/agent-skills/pull/1084 | —                    | 2026-12-15T18:00Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.362.qa.{N}.*.md`; `task.362.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 3 cycles: CONCERNS 80 → PASS 100; 5c APPROVE (pr-review.1); re-entry after DoD gaps → PASS 100; 5c APPROVE (pr-review.2) | —                    | 2026-12-15T18:39Z |
| 7. finalise                | ✅ Done    | `task.362.dod.{N}.*.md`; task `status: accepted`                       | dod.1 — 2 gaps (#4, #8), fixed in QA cycle 3; dod.2 — ACCEPTED; CI reading 2 SUCCESS @ b757e2ff4472 | —                    | 2026-12-15T20:30Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-15T20:30Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-15

- Dispatched by `/develop-next` (item T362, source task-registry) with `--defaults`.
- Feature branch base: develop — source: recommended (auto-answered by `--defaults`)
- PR target branch: develop — source: recommended (auto-answered by `--defaults`)
- Mode: standard — source: detector (Phase 0 run inline, no Agent 3: risk_level absent → risk_ok true; phase_count 3 → not < 3; single_module true → standard)
- Skips: none. Refused flags: none. Questions asked: 0 (`--defaults`, no conflict).
- qa-planning gate: skipped (auto — no prompt)
- Status at start: Planned — Step 2 `/review-task` validates and promotes.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Wireframe: none (`ui.wireframeMap` unset).
- Branch: `feature/task.362.variable-spawn-guard-edges` from `develop` (pushed with tracking). Report stashed before branch creation, restored after.
- Lock written at current_step 2; resolved answers persisted.
- Tracker: work-started comment posted on #1055; GitHub board: work-started → transitioned. Priority-default block not run (task carries priority Low from create-task).

### Step 2 — review-task — 2026-12-15

- review-task invoked; output: Comprehensive report (pipeline default). Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete".
- Review report: docs/tasks/task.362.variable-spawn-guard-edges/task.362.review.1.variable-spawn-guard-edges.md — READY TO IMPLEMENT, 8/10, 0 Critical / 3 Important / 2 Optional, all applied.
- Planned promoted to Ready for Development by review-task.
- Assumed (not confirmed): a template starting with `` `git `` stays the direct-call scan's.
- Pre-pass agents B/C not dispatched; passes performed inline — independent pre-pass review did not run.
- Tracker key unchanged (#1055) — no work-started re-fire. Review outcome comment skipped — review-task reported posted (stage review-task-1).
- Reviewed document committed: committed (`770881352`).

### Step 3 — develop — 2026-12-15

- Pre-develop surface map: 2 files identified in shared/resources/tests — `git-output-bounded.test.mjs` (the guard: VARIABLE_SPAWN 438, stripComments 484, numericNames 626, hasLiteralBound 651, lastOptionValues 669, ignoresStdio 695, unboundedVariableSpawns 702, calibration 732–955, live scan 975) and `jira-sync-card-summary.test.mjs` (template execSync at 943, 977). Mapped inline from the Step 2 reads, no Explore dispatch: the surface is two named files (independent mapping did not run).
- Plan file found: docs/tasks/task.362.variable-spawn-guard-edges/task.362.plan.variable-spawn-guard-edges.md — included as implementation context for /develop. Its Phase 1 calibration uses `` `git log ${x}` `` templates; superseded by the reviewed task: a `` `git `` template stays the direct-call scan's, so the calibration uses a non-git command and adds a git-template ownership case.
- Step 3 inline — /develop not invoked: plan file plus surface map cover every hunk of a two-file, test-only change.
- Fast gate precondition: `ci:fast` is defined.
- Each phase calibration-first: Phase 1 test red before the matcher change ("a template with an interpolation and no bound"); Phase 2 test red before the reader change ("the bound sits in an argument Node ignores").
- Widened matcher found exactly the two expected tracked calls (`jira-sync-card-summary.test.mjs:943`, `:977`); both bounded with `maxBuffer: 64 * 1024 * 1024`. No tracked call has two object-literal arguments (live scans green).
- Mutation proofs (each reverted with the file-edit tool and the suite re-run green after): M1 `ignoresStdio` → old text match: all 5 stdio refusal cases red (probe, one line per case), and the control `{ 'stdio': 'ignore', cwd }` red too; M2 old backtick-skipping matcher → "a template with an interpolation and no bound"; M3 drop the one-options rule → "the bound sits in an argument Node ignores", and probed alone the stdio and direct-git second-argument cases each read 0 (want 1); M4 drop the `git` exclusion → "a git template is left to the direct-call scan"; M5 every template variable → "a template with no interpolation is a literal command"; M6 drop escape handling → "an escaped \${ is not an interpolation".
- `prettier --write` applied to the guard file; `prettier --check` on both .mjs files clean.
- Fast gate (`npm run test:remote` → ci:fast on the LAN server): TEST_EXIT=0, 9961 pass, 0 fail.
- Loop audit performed inline (no Explore dispatch — independent audit did not run): status ready-for-review, 12/12 implementation-plan items ticked, 3/3 phases → exit loop after iteration 1.
- CHANGELOG placement: bullets below the first release heading 1026 → 1026; the new entry sits under `## [Unreleased]` → ### Fixed.
- Development completion comment posted to github issue 1055 (develop-complete: posted).
- Step 4 SCOPE_PATHS: docs/tasks/task.362.variable-spawn-guard-edges, CHANGELOG.md, shared/resources/tests. No untracked out-of-scope files held. Report doc-links ok (0 relative links).
- Step 4 commits made inline (git commit, not /commit-changes): 3512b09ca fix(task.362) — code, CHANGELOG and the report; 59593b8c4 docs(task.362) — task doc. Pushed. PR body written by hand (no Explore summariser dispatch — independent body generation did not run).
- PR created: https://github.com/Gamaroff/agent-skills/pull/1084. Post-PR state check inline: OPEN, errors 0.
- GitHub board: in-review → stage-disabled. in-review comment posted to #1055.
- QA cycle 1 (5a): board re-assert in-review → stage-disabled; gate CONCERNS 80/100, 2 medium findings kept (both reproduced, both inside the task's own defect classes). Entering 5b: changes-requested → stage-disabled.
- qa-fix cycle 1: fix_cycle not supplied — derived from the gate (1). Findings read inline from gate.1 (no findings-ingester dispatch — independent ingest did not run); pre-fix Explore mapping skipped (one file, read directly).
- qa-fix cycle 1: Node option positions verified on node v26.14.0 by execution — a 4th spawnSync/execFileSync argument and a 3rd execSync argument are ignored; an object `arg[1]` to spawnSync is read as options (ENOBUFS).
- qa-fix cycle 1: CR-1 move = narrow the contract (options read only at Node's position); residual named, not patched — `spawnSync(cmd, opts, { maxBuffer })` with `opts` a variable holding options reads as bounded, undecidable from the text. CR-2: git-template exclusion applied to execSync only.
- qa-fix cycle 1 mutations, each Edit-applied and Edit-reverted: M7 (read every object literal) red; M7b (read a later literal after a variable options position) red on "bound after variable options"; M7c (no exec/execSync position) red on "exemption after variable options"; M8 (git exclusion for all callees) red on the spawnSync git template; M8b (no exclusion) red on "a git template is left to the direct-call scan"; M1 re-run (stdio text match) red on 2 cases. Restored: 14/14, prettier clean.
- qa-fix cycle 1: low finding (§ 9 Success Criteria checkboxes) left for /finalise — Success Criteria are outside qa-fix's authorised sections. Task doc §Technical Background still states the cycle-0 rules (lines 74–75); outside qa-fix's sections, noted for /finalise.
- QA cycle 2 (refute pass, full branch diff): one Explore reviewer, 111 s (completion notice). 3 bugs + 1 cleanup returned; QA reproduced all three on head and base with a scratch harness (V/G counts, 7 cases incl. controls). Chained `rev-parse` exemption identical on base → pre-existing, routed to `recommendations.future`. CR-3/CR-4 low → gate PASS.
- QA cycle 2: QA's own mutation proofs of both cycle-1 fixes ran in a scratch worktree (`git worktree add --detach`), not the live tree: Q1 (read a later literal) red on "bound after variable options"; Q2 (git exclusion for every callee) red on the spawnSync git-template case; `cmp` identical after restore; worktree removed.
- QA cycle 2: CI read once — pending on e52f115977a6; not waited on (gate rule).
- 5c carry: PC-1 classified `record` (its ref names a frontmatter field, not one tracked file) — not fixed at 5c; nothing carried but the review report. ready-for-merge → stage-disabled.
- Step 7 /finalise run 1: 4 DoD agents (AC PARTIAL, security PASS, compliance N/A, docs PASS). The security agent recorded `boundary: true`; probe plan extracted (sha256 4b31954554de…) and run: 6 executed, 3 reproduced, 0 escapes. The reproductions are the engine's array scoring (any returned array reads "accepted"). A direct call gave 1 offender for each hostile case and 0 for each legitimate case. Owner asked (AskUserQuestion) and chose "Record override, accept", following task.358. Recorded in dod.1 Step 3 as by-hand evidence, not as a closure.
- Step 7: CI reading 1 SUCCESS @ 85d1cc9f0e16 over 6 checks. Decision: GAPS (AC #4 medium, #8 low). Step 8a not applicable (two failing criteria; #4 is medium). Lock held at 7 by the helper.
- Resume (develop-next, 2026-12-15): Phase 0b auto-answer "Re-enter QA at 5a" (Recommended), owner-approved in session. Gap fix committed in 2816987a5: each template and options calibration case is its own `test()`, the unfalsifiable nested-template case is removed, and the header names the backtick `git` argv shape (T362-CR-3).
- The live step-7 lock was turned into a snapshot (`--halt --reason dod-gaps-code-fix --step 7`), as the script's `lock-present` refusal directs. QA re-entry after finalise DoD gaps: "reenter-qa: re-entered QA at step 5 / qa_phase 5a — qa_max_cycles=5 (base 2), gate_head=e52f115977a6a0343d4d79e64b4a40341cc629e2".
- Owner decision (AskUserQuestion): finalise run 2 applies the same security-probe override if the direct call again shows hostile cases flagged and legitimate cases clean.
- QA cycle 3: traceability mapper skipped (no Success Criteria table); record_criteria lists #4 (qa-report).
- QA cycle 3 (scoped re-review, 1 file since gate 2's head): one Explore reviewer returned `findings: []` in 75 s (completion notice). Mutation proofs ran in a scratch worktree: 12 mutations (M1–M8, O1, O2, O5, O6) turned every one of the 27 calibration cases red, each recorded in qa.3 with its test name; O5a was equivalent on the suite (mutation-void, recorded). The worktree was restored (`cmp` identical) and removed. Fast gate (LAN server, CI=true): 9986 pass, 0 fail, 3 skipped. Gate 3 PASS 100. Committed b1e329418 and pushed with 2816987a5 (site qa-pre-5c). PR and tracker comments posted (qa-gate-3: posted).
- 5c (cycle 3): `/review-pr --effort medium --comment --no-code` → APPROVE (pr-review.2, conformance reviewer 33 s per completion notice; anchors verified against b1e329418). Both low findings classified doc-only and fixed in the task doc; doc-links and criteria-drift (clean) passed; staged for 6a. Summary PR comment updated in place. ready-for-merge signalled.
- Finalise run 2 (dod.2): ACCEPTED. The re-run scope covered 5 re-judged and 3 carried. #4 and #8 pass, and AC_OVERALL is PASS. Security PASS under the owner-approved override, as in dod.1: the probe engine scores the array return as accepted (6 executed, 3 "reproduced"), and the direct call flagged all 3 hostile cases and passed all 3 legitimate ones. Compliance is N/A and docs PASS. The stale Risk Assessment line (nested case) was fixed during the run. CI reading 1: SUCCESS @ b1e329418639 (6 checks); CI reading 2: SUCCESS @ b757e2ff4472 (6 checks, 210 s). 6d: cites (task 362). Acceptance commit b757e2ff4 carried the 5c review and its doc fixes. Registry row ticked (planned → accepted). PR canonical comment posted (issuecomment-7748847024). Tracker `done` comment posted, issue #1055 CLOSED, board `done`: already.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Finalise DoD gaps (2026-12-15, dod.1):**
  1. #4 (medium): many new or replaced calibration cases in `git-output-bounded.test.mjs` have no per-case mutation record. Each QA mutation line names only the first assertion that went red. Unmapped lines are 1021, 1028, 1034, 1040, 1046, 1071, 1077, 1090, 1103, 1117, 1127, 1131, 1141, 1147, 1153–1170 and 1180. The nested-template case (1034) cannot fail. The 4th-argument cases (1103, 1117) were proven only against the replaced `objects.length > 1` rule.
  2. #8 (low): the header's NOT-covered note omits the backtick `` `git` `` argv shape (T362-CR-3).
  Both gaps need a change to `shared/resources/tests/git-output-bounded.test.mjs` (a code path), so the resume re-enters QA at 5a through `reenter-qa-after-finalise.sh`. Escalated: pipeline HALT at Step 7.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-15
**Gate Result**: CONCERNS
**Issues Found**: 2 medium — T362-CR-1 (variable options argument followed by an ignored literal still read), T362-CR-2 (git template under spawnSync/execFileSync read by neither scan); 1 low (§ 9 checkboxes)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)
- T362-CR-1 fixed: `lastOptionValues(call, key, callee)` reads only the argument Node takes as options (exec/execSync `arg[1]`; execFile(Sync)/spawn(Sync) `arg[1]` if an object, else `arg[2]`), and only when it is an object literal. Replaces the two-object count rule.
- T362-CR-2 fixed: the `` `git `` template exclusion moved from `VARIABLE_SPAWN` into `variableSpawnMatches`, for `execSync` only.
- Tests: 5 must-flag cases + 2 controls added; CHANGELOG bullet restated for both rules.
- Probe: population command over executed docs for "options argument" / "variable-command spawn" / "git-output-bounded" → 0 executed docs restate the rule (it lives in the .mjs, CHANGELOG and task doc); CHANGELOG updated; task doc lines 74–75 unaffected-by-authority (outside qa-fix's sections).

### QA Cycle 2 — 2026-12-15
**Gate Result**: PASS (100/100)
**Issues Found**: 2 low — T362-CR-3 (NOT-covered note omits the backtick `git` argv shape), T362-CR-4 (nested template in an interpolation gives a false red); 1 pre-existing (chained `git rev-parse …; …` exempt by the direct-call scan) routed to future
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — [task.362.pr-review.1.variable-spawn-guard-edges.md](./task.362.pr-review.1.variable-spawn-guard-edges.md) (conformance lens only, `--no-code`; 1 low: PC-1 `pr_number` absent from frontmatter)
**Loop exit**: gate PASS → 5c APPROVE → Step 7
**Action**: Proceeding to 5c
**Carried to 6a**: docs/tasks/task.362.variable-spawn-guard-edges/task.362.pr-review.1.variable-spawn-guard-edges.md
**Not fixed at 5c**: PC-1 — record (its ref is a frontmatter field, not one tracked file); left for /finalise

### QA Cycle 3 — 2026-12-15
**Gate Result**: PASS (100/100)
**Issues Found**: none — re-entry after finalise DoD gaps; #4 and #8 verified closed
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — [task.362.pr-review.2.variable-spawn-guard-edges.md](./task.362.pr-review.2.variable-spawn-guard-edges.md) (conformance lens only, `--no-code`; 2 low: PC-1 `pr_number` absent, PC-2 Phase 2 step describes the replaced rule)
**Loop exit**: gate PASS → 5c APPROVE → Step 7
**Action**: Proceeding to 5c (PR conformance review)
**Carried to 6a**: docs/tasks/task.362.variable-spawn-guard-edges/task.362.pr-review.2.variable-spawn-guard-edges.md docs/tasks/task.362.variable-spawn-guard-edges/task.362.variable-spawn-guard-edges.md (PC-1 and PC-2 fixed: `pr_number: 1084` added; superseded note under the Phase 2 step)

---

## Completion

**Finished**: 2026-12-15T20:30Z
**Final Status**: Completed
**Branch**: feature/task.362.variable-spawn-guard-edges
**PR**: https://github.com/Gamaroff/agent-skills/pull/1084
**QA Iterations**: 3 (CONCERNS 80 → PASS 100 → PASS 100 after the finalise DoD-gaps re-entry)
**DoD Summary**: [task.362.dod.2.variable-spawn-guard-edges.md](./task.362.dod.2.variable-spawn-guard-edges.md) — ACCEPTED (dod.1 recorded the closed gaps)
**Tracker debt**: none
