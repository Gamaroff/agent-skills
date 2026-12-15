# Implementation Report: review-bug stale pre-pass diffs the files a bug names

**Task**: `task.372.review-bug-stale-pre-pass-diffs-named-files.md`
**Run Number**: 1
**Started**: 2026-12-15 13:33
**Status**: In Progress
**Report format**: 2

---

## Summary

Add `bug-moved-since.js`, an engine that lists the commits that changed a bug's named files since the bug was filed, and feed its output to review-bug's Agent B stale pre-pass.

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
| Tracker Issue       | #1082 (GitHub)                                                             |
| Board status        | In Progress ✅ (Todo → In Progress, verified)                              |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.{id}.*` exists in git                             | Existing branch reused (resume); at `3f33c6f8b`; pushed to origin | —                    | 2026-12-15T11:34Z |
| 2. review-task             | ✅ Done    | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | Skipped — Ready for Development + review 1 is `fresh` (blob-match) | —                    | 2026-12-15T11:34Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (plan names every hunk); 1 iter; fast gate red→fixed→green (9952 pass); commits `206e434`, `cdef98b`; audit 12/12 | `.summaries/step-3-test-triage-1.json` | 2026-12-15T12:19Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-15

- Feature branch base: develop — source: asked (Recommended; the branch already sat at develop's tip `3f33c6f8b`)
- PR target branch: develop — source: asked (Recommended)
- Mode: standard — source: detector (computed inline: risk_level absent → risk_ok true; phase_count 3 → not < 3; so standard)
- Skips: none — source: none
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 ran inline (no 0a-parallel subagents): the bare number `372` resolved through `resolve-bare-task.sh` (`found`), the tracker issue (#1082) and lite-mode inputs were read from the task document directly.
- Prior run: the branch `feature/task.372.review-bug-stale-pre-pass-diffs-named-files` and review report 1 (with its fixes applied, uncommitted) existed from an earlier session, with no lock and no implementation report. Operator chose **Resume**: Step 1 reuses the existing branch instead of invoking `/create-branch`.
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Questions asked (3): prior run → Resume; Q1 base → develop; Q2 target → develop.
- Step 1: `/create-branch` not invoked — the branch existed at develop's tip. Pushed it to origin. Lock written at step 2 with the resolved answers.
- Tracker comment (work-started): `posted`. GitHub board: work-started → transitioned (Todo → In Progress, verified). Priority P2 default block not run: the issue was created by `sync-github-task`, which sets Priority from the task's `priority: Medium`.
- Step 2 skipped: status `Ready for Development` and `task.372.review.1.…md` exists; freshness engine reports `fresh` (`blob-match`, `reviewed_blob` fadb03e592e6). Review 1's fixes to the task and plan documents (uncommitted from the earlier session) ride the Step 3 commit.

### Step 3 — Develop

- Pre-develop surface map: 8 files identified in shared/resources (engine + bug-doc.js + criteria-drift.js idiom) and skills/review-bug (SKILL.md Phase 1.5, review-bug-prepass-prompts.md, tests/review-bug.test.js). Mapped inline by the orchestrator, not by an Explore subagent: independent review did not run (autonomous-defaults §Subagents).
- Plan file found: `task.372.plan.review-bug-stale-pre-pass-diffs-named-files.md` — included as implementation context for /develop.
- Step 3 inline — /develop not invoked: the plan names every hunk (engine steps, prompt text, SKILL.md paragraph, test cases, mutations).
- Fast-gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, script defined. The gate runs on the LAN server (`npm run test:remote`).
- Mutation proofs (Edit tool, each reverted): (1) `<baseline>..<head>` → `<head>`: 3 tests red incl. "before the baseline"; (2) path filter dropped: "unmoved" red; (3) `T00:00:00` dropped (run at 13:38 local): "same day" red; (4) own-file/own-directory exclusion removed: initially stayed green — the test was vacuous (it rewrote the bug file in the last commit, and the engine reads the file on disk); test rewritten, then red.
- Bundling: a `shared/resources/tests/…` literal in a review-bug test comment made the bundler copy the test into `skills/review-bug/references/tests/`; comment reworded, the stray copy deleted, re-bundled. `bundle:check` clean (closure +2: `bug-doc.js`, `bug-moved-since.js`).
- Fast gate iter 1: red — 1 real failure (`git-output-bounded` guard: 3 git calls in the new test with no `maxBuffer`). Triage: `.summaries/step-3-test-triage-1.json`. Fixed (bounded `maxBuffer` on each), re-run.
- Fast gate re-run: green — 9955 tests, 9952 pass, 0 fail, 3 skipped (LAN server, `CI=true`). CHANGELOG placement check: ok (1026 → 1026 bullets below the first release heading).
- Loop audit iter 1: status `ready-for-review`, 12/12, last commit `cdef98b75`. Exit loop.
- Development completion comment posted to github issue 1082 (`posted`).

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
**Branch**: feature/task.372.review-bug-stale-pre-pass-diffs-named-files
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
