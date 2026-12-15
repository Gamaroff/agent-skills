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
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1083: https://github.com/Gamaroff/agent-skills/pull/1083 | —                    | 2026-12-15T12:20Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | Cycle 1: PASS, 3 open LOW → qa-fix; cycle 2: CONCERNS, 2 MEDIUM → qa-fix; cycle 3: PASS 100 → 5c APPROVE | `.summaries/step-5-traceability-mapper.json` | 2026-12-15T14:01Z |
| 7. finalise                | ✅ Done | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      | DoD 1 ACCEPTED: AC 13/13, security PASS (probe 27/0), compliance N/A, docs PASS; acceptance commit `866fa0e1a`; issue #1082 closed | —                    | 2026-12-15T14:14Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Implementation report committed and pushed | —                    | 2026-12-15T14:31Z |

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

### Step 4 — Create PR

- SCOPE_PATHS: docs/tasks/task.372…, CHANGELOG.md, shared/resources, shared/resources/tests, skills/review-bug/references, skills/review-bug, skills/review-bug/tests. No untracked out-of-scope files to hold. Report links: 0 relative links, ok.
- Step 4 commit `701fadad4` carried only the implementation report (leak check OK). Branch pushed.
- PR body written by the orchestrator from the diff it had just made, not by the pr-body summariser subagent.
- PR #1083 opened against develop (`Closes #1082`). Issue comment (in-review): `posted`. GitHub board: in-review → `stage-disabled` (no in-review move configured for this board). Post-PR state check (inline `gh pr view`): PR #1083 state = OPEN, errors = 0.

### Step 7 — Finalise

- `/finalise` run 1: preconditions `ok`; record preflight `ok` (#9, #11 confirmed in committed QA reports); re-run at head `not-configured`; re-run scope `full (no-prior-record)`, 13 re-judged.
- DoD agents (4, parallel): AC 13/13 PASS (advisory: § 8 mutation proofs last recorded at `ed7341109`, low risk); security PASS, `boundary: true`, probe plan extracted from the transcript, 1 control (`head-rev`), 27 executed, 0 reproduced, 0 escaped; compliance NOT_APPLICABLE; docs PASS.
- CI reading 1: SUCCESS @ `220c94469c73` (6 checks; Test lane waited on in the background). `resolve-ci`: `none-deferred`.
- Acceptance commit `866fa0e1a` (registry ticked; 5c review carried), pushed. CI reading 2: SUCCESS @ `866fa0e1a3e3` (6 checks, 270s). `changelog-cites.sh`: cites (task 372).
- The `change-log.js` writer folded the `<!-- change-log-start -->` marker onto the line above `## Change Log`, after the new DoD section. That is the same layout as accepted task 371, and the drift and lint checks pass, so it was left as is.
- PR canonical comment: posted. Tracker done comment: `posted`. Issue #1082: CLOSED. Board done: `already`.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-15
**Gate Result**: PASS
**Issues Found**: 3 open LOW — T372-QA-1 (non-ASCII named file listed with `files: []`, reproduced), T372-QA-2 (renamed bug takes the rename as its baseline, reproduced), T372-QA-3 (`--head @{-1}` accepted by the security probe)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: mapped
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

- Code review: Explore subagent, dispatched 2026-12-15T12:22:35Z, `duration_ms` 64306; 3 bugs, 1 cleanup. Security probe: 25 executed, 0 escaped (cases file committed beside the run record). LAN fast gate during QA: 9955 tests, 0 failed. Route classifier: `continue (high-counts-missing)`. QA PR comment and tracker comment (`qa-gate-1`): posted.
- qa-fix cycle 1: findings read from the gate the orchestrator had just written, inline (no ingester subagent: independence loss recorded). No bug reports. Fixes: T372-QA-1 `diff-tree -z` split on NUL; T372-QA-2 add commit found with `--follow` (verified in a scratch repo: original add returned after a move, an edit and a second rename); T372-QA-3 `--head` refuses `@{` (reflog selectors depend on the local checkout), a ref name holding a bare `@` still resolves. 3 tests added (19/19).
- Mutation proofs (snapshot + file-tool edit + restore, `cmp` clean): `-z` dropped → "non-ASCII name" red; `--follow` dropped → "moved after filing" red; `@{` refusal disabled → "reflog selector" red. All `covered`.
- Probe (Step 3.5): the SKILL.md baseline sentence ("the commit that added the bug file, else its `created` date") stays true; CHANGELOG entry extended with the `--follow` and `@{` behaviour. CR-3 and CR-4 left as advisory (gate `recommendations.future`).
- qa-fix cycle 1 commit `ed7341109`, pushed (push-policy `qa-cycle`: push — code changed). LAN fast gate before commit: 9958 tests, 0 failed. PR comment and tracker comment (`qa-fix-1`): posted.

### QA Cycle 2 — 2026-12-15
**Gate Result**: CONCERNS
**Issues Found**: 2 open MEDIUM — T372-QA-4 (named files reach git as pathspecs; a glob-character path matches unrelated files, reproduced), T372-QA-5 (the `--follow` add lookup can take another document's add: reused path, or a template-filed bug followed as a deleted bug's rename, reproduced; the rename case came from the T372-QA-2 fix)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: mapped
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

- Code review: cycle 2 refute pass over the whole branch diff, Explore subagent, dispatched 2026-12-15T13:15:40Z, `duration_ms` 64880; 3 bugs (2 promoted under `code_review_blocking=true`, both reproduced by QA with controls; CR-3 advisory). Security probe: 27 executed, 0 reproduced, 0 escaped, `engages` (cases file `task.372.qa.2.security.cases.json`). Cycle 1 fixes re-mutation-proven 3/3; § 8 mutations re-run at `ed7341109` 3/3 covered. Route classifier: `continue (not-a-pass-gate)`. QA PR comment and tracker comment (`qa-gate-2`): posted.
- qa-fix cycle 2: findings read from gate 2 inline (no ingester subagent: independence loss recorded). Step 2.6 trigger (b) fired (`repeat-subject.mjs`: `shared/resources/bug-moved-since.js`). Move for T372-QA-5: narrow the contract. `--follow` is replaced by an explicit walk: the newest add of the path, then back through a rename only when the source names the same bug id (`resolveBugMode`, no new id regex). Any doubt stops at the later commit, which narrows the range. T372-QA-4: `GIT_LITERAL_PATHSPECS=1` set once in the engine's `git()` helper. 4 tests added (23/23); the identity tests cover both directions (same-id rename for a general bug and a task bug; another bug's file; a reused path). Mutation proofs 7–10 each turned their named test red and were reverted. doc-id chokepoint 14/14, bundle:check 0, validate ✓.
- qa-fix cycle 2 commit `b370edc6c`, pushed (push-policy `qa-cycle`: push — code changed). LAN gate before commit: 9962 tests, 0 failed. PR comment and tracker comment (`qa-fix-2`): posted.

### QA Cycle 3 — 2026-12-15
**Gate Result**: PASS
**Issues Found**: none (1 advisory cleanup: N+1 diff-tree, already carried in recommendations.future)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: APPROVE
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)
**Carried to 6a**: docs/tasks/task.372.review-bug-stale-pre-pass-diffs-named-files/task.372.pr-review.1.review-bug-stale-pre-pass-diffs-named-files.md

- Step 5c: `/review-pr --effort medium --comment --no-code` → APPROVE, 0 conformance findings (Explore subagent, `duration_ms` 31075). Report: `task.372.pr-review.1.review-bug-stale-pre-pass-diffs-named-files.md`, staged for 6a; OPEN_COVERAGE=0. PR comment posted. `ready-for-merge` stage: `stage-disabled` (expected).
- Code review: scoped to 10 files changed since gate 2's head, Explore subagent, dispatched 2026-12-15T13:55:24Z, `duration_ms` 54022; 0 bugs, 1 cleanup. Mutation spot checks in a scratch worktree 4/4 covered. Security probe 27 executed, 0 escaped, `engages`. CI on b370edc6c: pending (read once). QA PR comment and tracker comment (`qa-gate-3`): posted.

---

## Completion

**Finished**: 2026-12-15T14:31Z
**Final Status**: Completed
**Branch**: feature/task.372.review-bug-stale-pre-pass-diffs-named-files
**PR**: https://github.com/Gamaroff/agent-skills/pull/1083
**QA Iterations**: 3 (2 qa-fix cycles)
**DoD Summary**: `task.372.dod.1.review-bug-stale-pre-pass-diffs-named-files.md` — ACCEPTED
**Tracker debt**: none

**Completion Summary**: Implemented `bug-moved-since.js`. It lists the commits that changed a bug's named files since the bug was filed: the baseline is the bug's add commit, or its `created` date from local midnight for an uncommitted bug. `review-bug` Phase 1.5 runs it before the pre-pass dispatch and hands Agent B `{MOVED_SINCE}`, so the already-fixed scan reads those diffs first. QA took 3 cycles. Cycle 1 fixed NUL-safe `diff-tree`, `--follow` for the add commit, and a `--head` refusal of `@{`. Cycle 2 replaced `--follow` with an explicit same-bug-id rename walk and made pathspecs literal. Cycle 3 passed at 100, and 5c approved. The DoD passed with CI green on both readings.
