# Implementation Report: Probe closed name allow-lists with their own cases

**Task**: `task.370.probe-closed-name-allow-lists.md`
**Run Number**: 1
**Started**: 2026-12-14 20:18 (UTC)
**Status**: In Progress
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
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.370.qa.{N}.*.md`; `task.370.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.370.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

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

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.370.probe-closed-name-allow-lists
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
