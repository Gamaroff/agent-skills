# Implementation Report: Bounded spawn helper for wrapper-routed child processes

**Task**: `task.358.bounded-spawn-helper.md`
**Run Number**: 1
**Started**: 2026-12-08 19:27
**Status**: In Progress
**Report format**: 2

---

## Summary

Add one bounded synchronous spawn helper, move the variable-command wrappers onto it, and widen the git-output-bounded guard to cover non-literal sync spawns (develop-next autonomous run, roadmap T358).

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
| Tracker Issue       | #1048 (GitHub)                                                             |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.358.*` exists in git                             | Branch created at `44aae5ecd` | —                    | 2026-12-08T19:28Z |
| 2. review-task             | ✅ Done    | `task.358.review.{N}.{name}.md` exists (or skip logged)               | READY TO IMPLEMENT 8/10; 0C/4I/3O, all I fixed; Planned → Ready for Development | —                    | 2026-12-08T19:31Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline; 4/4 phases; fast gate green on iter 3 (9,742 tests); `fb31b1e3d`, `dbd0150c7` | —                    | 2026-12-08T21:26Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1052: https://github.com/Gamaroff/agent-skills/pull/1052 | —                    | 2026-12-08T21:28Z |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.358.qa.{N}.*.md`; `task.358.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.358.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-08

- Feature branch base: develop — source: recommended (`--defaults`; develop-next autonomous run)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector (Phase 0 run inline, Agent 3 not dispatched: risk_level absent → risk_ok true; phase_count 4 → not < 3; single_module false — touches shared/resources, skills/, evals/, tests/)
- Skips: none — source: none
- Questions asked: 0 (`--defaults`, nothing in conflict); refused: none; errors: none
- qa-planning gate: skipped (auto — no prompt)
- Phase 0b: no previous run (no branch, no PR, no report, no halt snapshot) — fresh start
- Phase 0c: status `Planned` — proceed; Step 2 `/review-task` validates and promotes
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Tracker: github, issue #1048
- Branch: `feature/task.358.bounded-spawn-helper` from `develop` at `44aae5ecd`, pushed; report stashed before branch creation and restored after
- Pipeline-start comment: posted. GitHub board: work-started → transitioned (In Progress). Priority default block not run (issue already carries Priority from create-task)

### Step 2 — review-task

- review-task output: Comprehensive report — required for pipeline audit trail
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously
- review-task Step 9 auto-answered: Yes, fixes complete — pipeline proceeds autonomously
- Review report: docs/tasks/task.358.bounded-spawn-helper/task.358.review.1.bounded-spawn-helper.md (READY TO IMPLEMENT, 8/10)
- Planned promoted to Ready for Development by review-task
- Pre-pass B aligned (source architecture); pre-pass C not-implemented
- Key fix: helper bound is `opts.maxBuffer ?? MAX_BUFFER` (a spread copied `maxBuffer: undefined` over the bound — verified with `node -e`)
- Tracker key unchanged (#1048) — no work-started re-fire
- Reviewed document committed: committed (`1bd7054ef`)
- Review outcome comment skipped — review-task reported posted (stage review-task-1)
- Plan file edits (helper source, test case) left uncommitted; they ride the Step 3 commits

### Step 3 — develop

- Surface map run inline (a scratch scan over the tracked tree: 522 files, 333 variable-command sync spawns before migration, 311 after), not by an Explore subagent: the plan file and § 3 already named the sites. Independent mapping did not run.
- Implemented inline by the orchestrator (plan file present, surface map present).
- Migrated to the helper: `makeExec` in `tick-in-pr.js` and `gh-stage.js`; the four test helpers; `finalise-rerun-at-head.js`, `handover-verify.js`, `security-probe.mjs`, `tracker-reconcile.js` (via its bundled `references/bounded-spawn.js`, which handover-verify's closure brings in), `bundled-parity.mjs`; test sites in `ci-tree-equivalence`, `finding-anchors`, `security-probe` tests.
- `run-loop.mjs:1054` migrated to the helper via `../references/bounded-spawn.js`; the bundler added the copy to loop-supervisor (closure +1), as Phase 2 expected. Loop-supervisor unit evals 288/288. `run-loop.mjs:633` and four `ci-tree-equivalence` spawns pass as `stdio: "ignore"` — a rule in the guard with calibration (the string form only; an stdio array still pipes).
- Allow-listed with reasons: `install-hooks-behavior.test.mjs`, `lint-secrets.test.mjs`, `lint-shell-absent-binary.test.mjs`.
- **Correction to the review**: Node reads `maxBuffer: undefined` as *no limit*, not 1 MiB (measured on Node 26: 1.1 MB returned). The `??` still matters (it keeps the bound), but the `undefined` case can't be told apart by a spawn, so the test asserts `withBound`'s options; task § and helper header corrected.
- **Criterion re-scoped**: the task named `npm run lint`, which does not exist; replaced by `lint:shell` + `lint:secrets` (both clean).
- Mutation proofs (each reverted): helper without the bound → 2 helper tests red; `tick-in-pr` makeExec back to bare `spawnSync` → guard red naming it; `lint-secrets` allow-list entry removed → guard red naming it; `??` replaced by `{maxBuffer, ...o}` spread → the `undefined` test red.
- Affected suites 681/681 locally; `bundle:check` clean; prettier applied.
- Fast gate iter 1 (.249): exit 124, the 30-minute limit, with .249 at load ~22 (tinker-city tests running); 1,639 tests had run with 0 `not ok`. That is not a verdict. Iter 2 re-runs on the final tree (after the `run-loop.mjs` migration) with `--timeout-min 60`.
- Fast gate iter 2: 9,744 tests, 5 failures. Three were real and came from this change: `gh-stage.test.mjs` pins gh-stage's sibling requires (added `./bounded-spawn.js`), `bundle-comment-origin` flagged a `shared/resources/` literal in a guard comment (changed to the bare filename), and `test-harness-concurrency` flagged a `timeout:` literal in a calibration string (replaced with `cwd`). Two were load-sensitive budget overruns (`bundle-missing-source`, `test-clean-checkout`). All five pass locally (132/132). Iter 3 (.249, `ci:fast`): TEST_EXIT=0, 9,742 tests, 0 fail, helper and guard tests present in the log.
- Committed `fb31b1e3d` (code, bundles, CHANGELOG) and `dbd0150c7` (task, plan). The report is kept out until Step 8.
- Change Log row written by the orchestrator (inline path), Version blank.
- Development completion comment posted to github issue 1048.
- CHANGELOG placement: release-region bullet count 1026 at the merge base and 1026 now. The new entry sits in [Unreleased].

### Step 4 — create-pr

- Base: develop (pre-supplied by Q2). The report's first commit is `90fe4abff`; the leak check shows only the report in that commit.
- PR #1052: https://github.com/Gamaroff/agent-skills/pull/1052. The body was written by the orchestrator from the diff, with no Explore summariser dispatched.
- Issue #1048 in-review comment: posted. GitHub board: in-review → stage-disabled (the workflow does not map this moment to a column).
- Post-PR state check (inline `gh pr view`, not the poller subagent): PR #1052 is OPEN, with 0 errors.
- Lock `pr_url` set.
- Correction: the Step 4 `Completed (UTC)` cell was typed, not measured. `date -u` read 2026-12-08T21:28Z when 5a began, so Step 4 finished at or before that. The cell now reads 21:28Z.

### Steps 5–6 — QA loop

- Cycle 1 (5a): qa-task ran with `code_review_blocking=true` and record criteria from `finalise-record-preflight.js`; one listed criterion names the QA report (#8, the mutations), and its record is in `task.358.qa.1`.
- Diff reviewer: one Explore subagent, dispatched 21:28Z, returned in 39,724 ms (completion notice `duration_ms`), with 2 findings, both anchors ok.
- Criteria drift: #5 and #6 had been reworded at develop with no approver. Asked the user, who approved both; each criterion now carries "approved by Lorien (2026-12-09)".
- The § 8 mutations ran in a scratch worktree (removed afterwards); all three covered.
- PR comment posted; issue #1048 qa-gate-1 comment posted.
- Cycle 1 (5b, qa-fix): fix_cycle not supplied, so it was derived from the gate (1). The findings-ingester and pre-fix mapping subagents were not dispatched. The one finding, its file and its reproduction were already in this session's context from 5a. So there was no independent ingest.
- T358-CR-1 fixed with an allow-list, `LITERAL_BOUND`: a `maxBuffer` counts only as numbers and UPPER_SNAKE constants joined by `*` or `<<`. The same key-presence check sat in the older git-command scan (line 270), the same population, and it was fixed there too. The 15 `maxBuffer` value forms in the tree all still pass; the live scans flag nothing new.
- Mutation proofs: with each scan's check reverted to `/\bmaxBuffer\b/`, the variable-spawn calibration and "guard calibration" went red (flagged 0, expected 1); restored → 12/12 green.
- CR-2 (the `stdio: "ignore"` spread) is still deferred to `recommendations.future`; it is not in this cycle's queue.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3: the fast gate hit the server's 30-minute limit under shared load (exit 124, no failures). Re-run with a 60-minute ceiling.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-09
**Gate Result**: PASS (100/100)
**Issues Found**: 1 low — T358-CR-1: the variable-command scan accepts `{ maxBuffer: undefined }` and a forwarded `maxBuffer` (code-review, reproduced by QA). One cleanup, CR-2, routed to future.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken (Loop route: continue (high-counts-missing))
**Action**: Running qa-fix (cycle 1 of 5)
**Fixes Applied**: both scans accept only a literal `maxBuffer` bound (T358-CR-1); calibration added for both; mutation-proved. Fast gate 9739 pass, 0 fail.
**Commit**: `4301a7ac3`

### QA Cycle 2 — 2026-12-09
**Gate Result**: CONCERNS (90/100)
**Issues Found**: 1 medium — T358-CR-3: `LITERAL_BOUND` matches the literal anywhere in the call, so a later spread of an undefined `maxBuffer`, a nested call and an undefined constant name pass the guard (code-review, reproduced by QA with controls). Advisory: CR-4 (the allow-list rejects `1e9`, `1024 ** 3` and other correct spellings).
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (not re-run — cycle 2)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken (Loop route: continue (not-a-pass-gate))
**Action**: Ran qa-fix (cycle 2 of 5)
**Fixes Applied**: T358-CR-3 — `hasLiteralBound` replaces the `LITERAL_BOUND` regex in both scans. It reads the call's options object: the last `maxBuffer` must be a numeric expression, with no spread after it, no nested-call wrapper and no name nothing defines. One real site (`security-probe.mjs`, `maxBuffer` before a spread) was flagged by the stricter scan and reordered; the four bundled copies were rebuilt.
**Narrowing residue**: git-output-bounded.test.mjs (repeat subject). **Move**: narrow the contract.
**Mutation proof**: dropping the spread-after check, dropping the undefined-name check, and restoring the key-presence test in the git scan each turned a calibration test red; every mutation was reverted and the file compared byte-for-byte with its snapshot.
**Gate**: fast gate on .249 with CI=true, 9739 pass, 0 fail, exit 0.
**Commit**: 1c721c232

### QA Cycle 3 — 2026-12-09
**Gate Result**: PASS (100/100)
**Issues Found**: 3 low — T358-CR-5 (an expression that evaluates to Infinity is accepted as a bound), T358-CR-6 (a later computed `maxBuffer` key is not read as an override), T358-CR-7 (`MAX_BUFFER` is trusted by name). Each reproduced by QA with a control; none is reached by a call in the tracked tree.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: not reached — the gate carried open entries
**Loop exit**: n/a — this exit not taken (open `top_issues` entries route to qa-fix)
**Action**: Ran qa-fix (cycle 3 of 5)
**Fixes Applied**: `evalBound` evaluates the bound with a small precedence parser (finite and positive, or no bound); only a plain key or shorthand may follow the last `maxBuffer`; `MAX_BUFFER` is trusted only when the file defines it as a number, and a name ever defined as anything else is not trusted. Importers audited: the two scan functions are used by their own test only. The live tree still scans clean.
**Narrowing residue**: git-output-bounded.test.mjs (repeat subject). **Move**: narrow the contract.
**Mutation proof**: removing the finite-and-positive check, the plain-key allow-list and the poison set each turned a calibration test red. The poison set's first proof read `no-red-untested` (my test covered number-then-undefined only); an undefined-then-number case was added and re-proved `covered`.
**Gate**: fast gate on .249 with CI=true, 9739 pass, 0 fail, exit 0.
**Commit**: ae1777f12

---

### QA Cycle 4 — 2026-12-09
**Gate Result**: CONCERNS (90/100)
**Issues Found**: 1 medium — T358-CR-8 (the `stdio: "ignore"` exemption is a regex over the raw call, so a later spread, a duplicate `stdio` key or a comment passes a call Node runs with stdout piped). Reproduced by QA with controls; provenance: new in this change; no tracked call has the shape. T358-CR-5/6/7 closed.
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (not re-run — cycle 4)
**PR Review**: not reached — the gate carries an open entry
**Loop exit**: n/a — this exit not taken (an open `top_issues` entry routes to qa-fix)
**Mutation proof**: removing the finite check in `evalBound` turned two committed calibration tests red (`covered`); restored from a snapshot, `cmp` clean.
**Action**: gate written, PR and tracker comments posted; next is qa-fix cycle 4
**Commit**: 85f0fe62b
**Fix (cycle 4, qa-fix)**: T358-CR-8 fixed by consolidating, not patching. `hasLiteralBound` and the new `ignoresStdio` both read the options object through one function, `lastOptionValues` (comments stripped, last key wins, only plain properties may follow). Five calibration shapes are flagged (a later spread, a later duplicate `stdio`, a comment, a later computed key, the shorthand `{ stdio }`) and four controls stay exempt. Step 2.6 move: consolidate; the repeat-subject rule found no repeated subject, and the gate itself names the older text search as the cause.
**Mutation proof**: with the old `/\bstdio\s*:\s*["']ignore["']/` match put back, the calibration test went red on "a spread after stdio can set it again" (11 pass, 1 fail); restored, the file is byte-identical to the snapshot and passes 12 of 12.
**Verification**: remote fast gate on the LAN server read 9739 pass, 0 fail, 3 skipped. A first run failed `format:check` on one over-long line in the new code; fixed with `prettier --write` on that file only.
**Independence**: findings were read inline; the ingester and pre-fix mapping subagents were not dispatched, so there was no independent ingest of the one finding.

---

### QA Cycle 5 — 2026-12-10
**Gate Result**: PASS (100/100), head `2e54379d3`
**Issues Found**: 2 low, both open: T358-CR-9 (a template-literal command is read by neither scan; two tracked calls in `jira-sync-card-summary.test.mjs` capture output with no bound, both far below 1 MiB) and T358-CR-10 (an options object in a later argument position counts as the options, although Node ignores it; no tracked call has the shape). Both reproduced by QA. T358-CR-8 closed.
**HIGH findings**: 0
**MEDIUM findings**: 0
**Loop exit**: budget spent (fifth gate). The owner decided to defer both lows to task 362 / issue #1055, together with two non-discriminating calibration cases and the strip-once cache cleanup.
**Action**: Proceeding to 5c
**Commit**: 52affc48e

---

### Finalise — 2026-12-10

**DoD**: `task.358.dod.1.bounded-spawn-helper.md` — ACCEPTED; all 10 success criteria met.
**CI reading 1**: SUCCESS @ `aa956d70a295` over 6 checks (acceptance decision).
**CI reading 2**: SUCCESS (tree-equivalent to `aa956d70a295`) @ `8e562ff0dd3b`, the acceptance commit; its own CI had not finished, and the docs-only rule satisfied the reading.
**Deviations**: the four DoD agents were pointed at their prompt files rather than sent the pasted template; the security probe engine's two reproductions (a scoring-shape mismatch: it reads a returned array as "accepted") were overridden by the owner on a direct call of the real function, which flagged both hostile inputs.
**Outward steps**: canonical PR comment posted on #1052; tracker comment posted and issue #1048 closed; board card already at Done.

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.358.bounded-spawn-helper
**PR**: https://github.com/Gamaroff/agent-skills/pull/1052
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
