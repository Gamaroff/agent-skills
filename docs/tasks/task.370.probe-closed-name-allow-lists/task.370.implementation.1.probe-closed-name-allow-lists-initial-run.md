# Implementation Report: Probe closed name allow-lists with their own cases

**Task**: `task.370.probe-closed-name-allow-lists.md`
**Run Number**: 1
**Started**: 2026-12-14 20:18 (UTC)
**Status**: Completed
**Report format**: 2

---

## Summary

Route closed name allow-lists to their own probe cases, keep QA's cases file beside its run record, and record each control's case source in the run record.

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
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.370.*` exists in git                              | Branch created at `28123a944`, pushed | —                    | 2026-12-14T20:20Z |
| 2. review-task             | ✅ Done    | `task.370.review.{N}.{name}.md` exists (or skip logged)                | `task.370.review.1.probe-closed-name-allow-lists.md` — READY TO IMPLEMENT 8/10; Planned → Ready for Development; committed `4684112f9` | —                    | 2026-12-14T20:24Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline, 1 iteration; 13/13 plan boxes; commits `03a7ede10`, `4b594256a`; fast gate green (LAN, CI=true) after 2 reds | `.summaries/step-3-test-triage-1.json` | 2026-12-14T21:13Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1077: https://github.com/Gamaroff/agent-skills/pull/1077 | —                    | 2026-12-14T21:14Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.370.qa.{N}.*.md`; `task.370.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 3 cycles; gate.3 PASS 100 (cosmetic-residue exit, T370-CR-4/5 carried); 5c PR review APPROVE (`task.370.pr-review.1.*.md`) | —                    | 2026-12-14T22:14Z |
| 7. finalise                | ✅ Done    | `task.370.dod.{N}.*.md`; task `status: accepted`                       | `task.370.dod.1.probe-closed-name-allow-lists.md` ACCEPTED 9/9; acceptance commit `36df8467e` pushed; CI reading 2 SUCCESS | —                    | 2026-12-14T22:40Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-14T22:41Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-14

- Feature branch base: develop — source: asked (Recommended option chosen)
- PR target branch: develop — source: asked (Recommended option chosen)
- Mode: standard — source: detector. Phase 0 ran inline (no 0a-parallel subagents): risk_level absent (risk_ok), phase_count 3 (not < 3), single_module false (prompts, QA skills and the probe engine) → standard.
- Skips: none; refused flags: none; resolver errors: none.
- qa-planning gate: skipped (auto — no prompt)
- Task status at start: `planned` — Step 2 (`/review-task`) validates and promotes it.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Tracker: github, issue #1076.
- Branch: `feature/task.370.probe-closed-name-allow-lists` from `develop` at `28123a944`. Implementation report stashed before branch creation, restored after.
- review-task output: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered: apply all critical + important fixes. Step 9 auto-answered: Yes, fixes complete.
- Review report: `docs/tasks/task.370.probe-closed-name-allow-lists/task.370.review.1.probe-closed-name-allow-lists.md` — READY TO IMPLEMENT, 8/10, 0 critical / 5 important / 3 optional, all applied. Planned promoted to Ready for Development by review-task.
- Review design decisions (autonomous, recommended option): D1 `cases_source` not part of `controlKey`; D2 the reason detail is set outside `computeVerdict` and recorded as `reason_detail`; D3 `cases_source.path` is repo-relative inside `repoRoot`, else as given.
- Pre-pass B: aligned (axes from `prepass-axes.js`, source `architecture`); pre-pass C: not-implemented. Both ran as background Explore agents.
- Review ran the plan's two probe commands once: stock corpus → `unverifiable`/`rejects-every-input` (62 executed, 8 over-blocked); QA's `agent-cases-2.json` → `engages` (84 executed).
- Reviewed document committed: committed (`4684112f9`). The plan file edit from the review rides with the Step 3 commit.
- Review outcome comment skipped by the orchestrator — review-task posted it itself (`review-task-1`: posted).
- Tracker comment (work-started): posted. GitHub board: work-started → transitioned (re-read: In Progress). Priority already `P2 Medium`; left unchanged.

### Step 3 — Develop

- Plan file found: `task.370.plan.probe-closed-name-allow-lists.md` — included as implementation context.
- Pre-develop surface map: Explore agent ran; it found no shared tmp helper in `security-probe.test.mjs` (tests use `mkdtempSync` + `finally rmSync`), so the plan's `t.after` wording was not followed.
- Step 3 inline — `/develop` not invoked: the plan names every hunk. The orchestrator wrote the one develop Change Log row.
- Design: `computeVerdict` cannot see the case source, so `casesSourceFor` + `withCasesSource` attach `casesSource`/`reasonDetail` CLI-side before the record write; `runProbeSpec` unchanged (a key-set test pins its return).
- Rule placed as `### 3.3` (after 3.2, before `## 4`), not at the old line 117, so the numbering stays in order; fragment `#33-a-closed-allow-list-needs-its-own-cases`; task doc and plan reconciled to it.
- Fixture `tests/fixtures/probe/agent-names.cases.json`: 46 cases (3 legitimate, 12 look-alikes, 27 corpus hostile, 4 corpus legitimate relabelled hostile). Probe: own cases → `engages` (92 executed); stock corpus → `unverifiable`/`rejects-every-input` with `reason_detail`.
- Mutation proofs (edit tool, reverted): drop `cases_source` in `toRecordEntry` → 2 tests red (record entry, closed allow-list integration); drop the `kind === "corpus"` term → 1 red (reason detail). Restored, 5/5 green.
- Fast gate iter 1: red on Prettier (2 files) — formatted, re-bundled. Re-run: 1 real failure — doc-links corpus anchor test reads tracked targets from the index, and the new heading was unstaged (triage `.summaries/step-3-test-triage-1.json`). Fixed by committing. Iter 2: `CI=true npm run test:remote` → TEST_EXIT=0.
- bundle:check ok; quick_validate qa-task/qa-story ok; generate-catalog no change; closures +0.
- Development completion comment posted to github issue 1076 (`develop-complete`: posted, count 13).

### Step 4 — Create PR

- SCOPE_PATHS: `docs/tasks/task.370.probe-closed-name-allow-lists` only (all code was committed in Step 3); no out-of-scope untracked files held.
- Report links checked (doc-links ok); report first committed `85672525a`; branch pushed.
- PR body written by the orchestrator from the known diff (summariser agent not dispatched).
- PR #1077 opened against develop: https://github.com/Gamaroff/agent-skills/pull/1077 (state OPEN, head `85672525a`). Lock `pr_url` recorded.
- Issue comment (`in-review`): posted. GitHub board: in-review → stage-disabled (not configured; no move).

### Step 7 — Finalise

- `/finalise` invoked (skill, not inlined). Preconditions ok; re-run at head not configured; re-run scope full (no prior record).
- Four DoD agents: AC PARTIAL (#7 DEFERRED-CI) → PASS after CI grading; security PASS (`boundary: false`, recorded: only the word "never" in criterion #4 matched, not an input gate; no probe plan); compliance NOT_APPLICABLE; docs PASS.
- CI reading 1: SUCCESS @ `bb94fec827c3` (docs-only rule found no green ancestor; waited for the head's own CI). CI reading 2: SUCCESS @ `36df8467e168` over 6 checks.
- Acceptance commit `36df8467e` (DoD, AC record, sprint review, `status: accepted`, registry row ticked, 5c PR review carried), pushed; 6b assertions ok; 6d changelog cites task 370.
- PR canonical comment posted (issuecomment-7716313468). Issue #1076: `done` comment posted, closed (state CLOSED). Board `done`: already.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-14
**Gate Result**: PASS
**Issues Found**: 1 — T370-CR-1 (low): `casesSourceFor` keeps an absolute path for an in-repo `..name/` directory (code review, reproduced by QA)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: mapped
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)
**Fixes Applied**: T370-CR-1. `casesSourceFor` now decides containment with `isWithin`, so an in-tree `..name/` path is recorded as relative. A test covers both sides (`..cases/x.json` relative; `../x.json`, a sibling and the root are kept as given), and putting the old check back turns it red. Bundle re-generated.
**Fast gate**: `npm run ci:fast` (LAN, CI=true): TEST_EXIT=0, 9933 pass / 0 fail
**Commit**: `5a6412b17` (pushed; push-policy qa-cycle → push)
**changes-requested**: stage-disabled

### QA Cycle 2 — 2026-12-14
**Gate Result**: CONCERNS
**Issues Found**: 2. T370-CR-2 (medium, reproduced by QA): a relative cases path outside the repository is recorded as repo-relative. T370-CR-3 (low): §3.3 wording of `cases_source.count`. T370-CR-1 verified fixed (mutation `covered`).
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (cycle-1 matrix reused; the cycle-1 fix changed one path branch only)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — route continue (not-a-pass-gate)
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)
**Fixes Applied**: T370-CR-2: `casesSourceFor` derives the path from the resolved file (repo-relative inside the root, absolute outside), never from the caller's string. Mutation `covered`. T370-CR-3: the §3.3 `count` wording. Step 2.6: repeat subject `security-probe.mjs`; move: narrow the contract.
**Fast gate**: `npm run ci:fast` (LAN, CI=true): TEST_EXIT=0, 9933 pass / 0 fail
**Commit**: `47afdeaa6` (pushed; push-policy qa-cycle → push)
**changes-requested**: stage-disabled

### QA Cycle 3 — 2026-12-14
**Gate Result**: PASS
**Issues Found**: 2 (low). T370-CR-4: a symlinked repo root records an in-repo cases file as absolute (reproduced by QA). T370-CR-5: §3.3 does not say `executed` counts (case, shell) runs. T370-CR-2 and T370-CR-3 verified fixed (CR-2 mutation `covered`).
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (scoped re-review; cycle-1 matrix stands)
**PR Review**: APPROVE — `task.370.pr-review.1.probe-closed-name-allow-lists.md` (conformance lens, 0 findings; nothing to carry)
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 3 with HIGH 0 for cycles 2 and 3; all 2 open findings are LOW and are carried to the gate's recommendations.future by id (T370-CR-4, T370-CR-5). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-14 22:41 (UTC)
**Final Status**: Completed
**Branch**: feature/task.370.probe-closed-name-allow-lists
**PR**: https://github.com/Gamaroff/agent-skills/pull/1077
**QA Iterations**: 3
**DoD Summary**: `task.370.dod.1.probe-closed-name-allow-lists.md` — ACCEPTED
**Tracker debt**: none

**Completion Summary**: Implemented the closed-allow-list probe rule (`probe-boundary-rule.md` §3.3, cited from both security prompts and both QA skills), the `cases_source` and `reason_detail` run-record fields in `security-probe.mjs`, the `agent-names.cases.json` fixture, and the QA cases-file location beside the run record. QA took 3 cycles: two fixes to how `casesSourceFor` records the cases path (containment via `isWithin`, then always deriving it from the resolved file), then a PASS at 100 with two low findings carried (T370-CR-4 symlinked root, T370-CR-5 `executed` wording). 5c review APPROVE; DoD accepted with CI green on both readings.
