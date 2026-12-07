# Implementation Report: qa-fix Step 4 guard reports a failed NUL listing

**Task**: `task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md`
**Run Number**: 1
**Started**: 2026-12-07 08:06
**Status**: Completed
**Report format**: 2

---

## Summary

Make `look_gitlinks` in the qa-fix Step 4 guard refuse as could-not-look when the parsed NUL-delimited listing fails, instead of gating on a separate newline listing.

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
| Board status        | N/A (no issue linked)                                                      |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.355.*` exists in git                              | Branch created at `3b66025e8` | —                    | 2026-12-07T08:07Z |
| 2. review-task             | ✅ Done    | `task.355.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT 8/10; 2 Important fixed; committed `b0195d05f` | —                    | 2026-12-07T08:08Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline, 1 iteration; fast gate (`ci:fast` on .249) 9595 pass / 0 fail; loop audit inline (3/3 phases) | —                    | 2026-12-07T08:31Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1037: https://github.com/Gamaroff/agent-skills/pull/1037 (no issue — comment skipped) | —                    | 2026-12-07T08:32Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.355.qa.{N}.*.md`; `task.355.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 2 cycles, gate 2 PASS 100; route 2b (T355-QA-2 carried); 5c APPROVE (pr-review.1) | —                    | 2026-12-07T08:43Z |
| 7. finalise                | ✅ Done    | `task.355.dod.{N}.*.md`; task `status: accepted`                       | DoD 7/7 ACCEPTED; acceptance commit `5263edd50`; CI reading 2 SUCCESS | —                    | 2026-12-07T08:56Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-07T08:57Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-07

- Invoked by develop-next (roadmap item T355) with `--defaults`; autonomous run.
- Feature branch base: develop — source: recommended (on `develop`)
- PR target branch: develop — source: recommended
- Mode: standard — source: detector
- Skips: none
- Questions asked: 0 (`--defaults`, `questions[]` empty)
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no 0a-parallel agents dispatched); lite-mode inputs derived from the document: risk_level absent, phase_count 3, single_module true → standard (phase_count not < 3).
- Status at start: Planned — Step 2 `/review-task` validates and promotes.
- Tracker: github, no `github_issue` linked — tracker signals skipped.
- Branch: `feature/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing` from `develop` (pushed); report stashed before branch creation, restored after.
- Tracker signal (work-started): skipped — no `github_issue` linked.
- review-task output: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete". Planned promoted to Ready for Development by review-task.
- Review report: docs/tasks/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing/task.355.review.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md (0 critical, 2 important fixed, 1 optional). Pre-pass agents not dispatched — performed inline (independence loss).
- Tracker sync offer (review-task check 5): not taken — autonomous run makes no unrequested remote changes; task stays unlinked (roadmap T355). Review outcome comment: skipped (no issue).
- Reviewed document committed: committed (`b0195d05f`). The plan file edit rides the next commit.
- Pre-develop surface map: 3 files identified in qa-fix + its guard test — `skills/qa-fix/SKILL.md` (Step 4 block, `look_gitlinks` lines 930–947, prose line 900), `tests/qa-fix-step4-guard.test.js` (`runDirect` 442, `SHELLS` 412, mutants ~1046–1130, `BOUNDARY_REFUSAL`), `CHANGELOG.md` (`[Unreleased]`). Inline fallback — Explore not dispatched (scope is one helper; independence loss recorded).
- Plan file found: docs/tasks/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing/task.355.plan.qa-fix-step4-guard-reports-a-failed-nul-listing.md — included as implementation context for /develop
- Step 3 inline — /develop not invoked: the plan names every hunk and the change is one helper, its prose and its test file.
- Fast-gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, defined — ok.
- Phase 1 measurement: defect reproduced (shim → exit 0, real → exit 1, bash and zsh). All three candidates refused the shim failure and admitted the clean real case in both shells; candidate 3 (in-stream `could-not-look` record) chosen — no mktemp/cleanup, no fd threading through the recursion. Table recorded in the task's Technical Background. Advisor consulted before the live edit.
- `2>/dev/null` kept on the parsed listing (deliberate): an early `break` closes the pipe and git's EPIPE message would otherwise reach the output.
- Tests: +3 scenarios (`failed-nul-listing`, `failed-nul-listing-nested`, `working-nul-listing-with-shim`), +4 mutants (proxy-only gate ×2 depths, producer clause, reader clause), 2 existing NUL-read mutants re-pointed. `runDirect` gained an optional `pathOf` (shim at `<tmpdir>-shim`, removed in its `finally`). Local run: 77/77 (was 70).
- Mutation proof: whole hunk reverted to the proxy shape → `failed-nul-listing` and `failed-nul-listing-nested` red on behaviour (6 mutants red as "line not present"); clean twin green; restored, `cmp` identical.
- Step 4 scope: work-item dir, CHANGELOG.md, skills/qa-fix, tests; nothing held; leak check clean (6 files, all in scope). Commit `014a71169`.
- PR created: https://github.com/Gamaroff/agent-skills/pull/1037 (base develop). Body written inline from the diff (summariser subagent not dispatched — 4-file change). Post-PR state check: OPEN, errors 0 (inline `gh pr view`, poller subagent not dispatched). Board/issue signals skipped — no issue.
- Step 5c: /review-pr (conformance lens only, --no-code) → APPROVE, 0 findings; report task.355.pr-review.1 staged for the acceptance commit; carry had nothing to fix. ready-for-merge signal skipped (no issue).
- Step 7 /finalise: DoD 7/7 → ACCEPTED (dod.1). Four DoD agents dispatched; AC YAML extracted (verified). #6 was DEFERRED-CI and was graded PASS from CI reading 1. Security probe plan extracted and run by finalise: 36 executed, 0 reproduced, 0 escaped. Compliance NOT_APPLICABLE; docs PASS; 6d cites (task 355). Registry ticked and staged.
- CI reading 1: SUCCESS @ 9994d059f462 (6 checks); CI reading 2: SUCCESS (tree-equivalent to 2443960c5bb5) @ 5263edd50703.
- Acceptance commit `5263edd50` (DoD, sprint review, security record, AC record, registry, 5c review carried), pushed; canonical PR comment posted. Tracker close/board skipped — no issue linked.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-07
**Gate Result**: PASS (100/100)
**Issues Found**: 1 — T355-QA-1 (LOW): a partial record written before a failure swallows the `could-not-look` record (CR-1, reproduced by QA under bash and zsh)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)
- T355-QA-1 fixed: the failure record is `\0could-not-look\0`. New scenario `failed-nul-listing-after-partial-record`, red before the fix and green after, and a mutant that drops the leading NUL. 79/79; related suites 181/181. Commit `2443960c5`, pushed (push-policy: qa-cycle → push). PR comment posted. Ingester and pre-fix mapping subagents not dispatched (one-finding gate; inline). changes-requested signal skipped (no issue).

### QA Cycle 2 — 2026-12-07
**Gate Result**: PASS (100/100)
**Issues Found**: 1 — T355-QA-2 (LOW): the parsed listing discards git's stderr, so a failure gives no diagnostic (CR-1, confidence high). Advisory cleanup CR-2 (shim quoting) recorded in recommendations.future.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 2)
**PR Review**: APPROVE (task.355.pr-review.1, conformance lens only, 0 findings; comment posted) — carry: nothing to fix, report staged for the acceptance commit
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 2 with HIGH 0 for cycles 1 and 2; all 1 open findings are LOW and are carried to the gate's recommendations.future by id (T355-QA-2). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-07 08:57
**Final Status**: Completed
**Branch**: feature/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing
**PR**: https://github.com/Gamaroff/agent-skills/pull/1037
**QA Iterations**: 2 (1 qa-fix cycle; exit by route 2b, then 5c APPROVE)
**DoD Summary**: task.355.dod.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md (ACCEPTED)
**Tracker debt**: none
