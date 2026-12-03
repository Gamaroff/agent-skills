# Implementation Report: CI skip guard: task 324 residuals and is_docs under zsh

**Task**: `task.339.ci-skip-guard-residuals-and-zsh.md`
**Run Number**: 1
**Started**: 2026-12-03 12:28
**Status**: Completed
**Report format**: 2

---

## Summary

Close task 324's three accepted QA residuals (QA-27..29) in the CI skip guard and make `is_docs` agree with bash under zsh in both classifier templates.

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
| Board status        | N/A (no issue linked)                                                      |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done | Branch `feature/task.{id}.*` exists in git                             | Branch created at `0da60eb1f` | —                    | 2026-12-03T12:29Z |
| 2. review-task             | ✅ Done | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | READY TO IMPLEMENT 8/10; 3 Important + 1 Optional fixed; Planned → Ready for Development (`0b5b01738`) | —                    | 2026-12-03T12:31Z |
| 3. develop                 | ✅ Done | Task status == `Ready for Review`                                      | Inline, 1 iteration; fast gate 9473 tests / 0 fail (2nd run, after Prettier); `da218106d` | —                    | 2026-12-03T12:52Z |
| 4. create-pr               | ✅ Done | PR URL; issue comment posted                                           | PR #1009 → develop; no tracker issue, no comment | —                    | 2026-12-03T12:52Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 1 cycle: gate 1 PASS 100/100 (0 findings); 5c APPROVE (2 low doc-only findings fixed in the carry) | —                    | 2026-12-03T13:01Z |
| 7. finalise                | ✅ Done | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      | DoD 1 ACCEPTED (9/9; security 81 probes, 0 reproduced); acceptance `52eca0f0d`; CI reading 2 SUCCESS | —                    | 2026-12-03T13:17Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Report commit + push | —                    | 2026-12-03T13:17Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-03

- Invoked by develop-next (autonomous, `--defaults`); roadmap item T339.
- Phase 0 run inline (no 0a-parallel subagents): document path given explicitly; no tracker issue (`github_issue` absent).
- Lite-mode inputs derived inline: risk_level=low, phase_count=3, single_module=true → PIPELINE_MODE=standard (phase_count not < 3).
- Feature branch base: develop — source: recommended (`--defaults`)
- PR target branch: develop — source: recommended (`--defaults`)
- Mode: standard — source: detector; skips: none; refused: none; questions asked: 0
- qa-planning gate: skipped (auto — no prompt)
- Status at start: Planned — Step 2 `/review-task` will validate and promote.
- Branch: `feature/task.339.ci-skip-guard-residuals-and-zsh` cut from `develop` at `0da60eb1f` and pushed; created inline with `git checkout -b` + `git push -u` (the `/create-branch` naming rule for a task off `develop`) rather than by loading the skill. Report stashed before and restored after.
- No tracker issue linked — 0c-reg work-started signal skipped.
- review-task output: Comprehensive report — required for pipeline audit trail. Step 8.5 auto-answered "Yes, apply all critical + important fixes"; Step 9 auto-answered "Yes, fixes complete". Planned promoted to Ready for Development by review-task.
- Review report: docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.review.1.ci-skip-guard-residuals-and-zsh.md (pre-pass agents B/C not dispatched; passes run inline — independence loss recorded in the report).
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md

### Step 3 — Develop

- Plan file found: docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.plan.ci-skip-guard-residuals-and-zsh.md — included as implementation context.
- Pre-develop surface map: done inline during Step 2 (anchors at `check-ci-skip.mjs:56,618-622,730-757`, `classify-changes.sh:74`/`:44`, test helpers `wf`/`withSibling`/`withStepEnv`, zsh probe pattern `command -v`).
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map was taken at review; the Task Completion Checklist items are met below.
- Phase 1: `walk(n, parentKey)`; any-case only when `parentKey === "env"`; `NOT_THE_NAME` message for a named non-exact key outside the any-case match.
- Phase 2: `LIMITS` entry + runbook sentence under "What the guard promises".
- Phase 3: `[ -z "${ZSH_VERSION:-}" ] || emulate -L sh` as the first line of `is_docs`, both templates (bodies identical — `diff` of the two function bodies is empty). Chosen over a file-level `emulate sh` because `-L` keeps it out of a caller that sources the file; a test pins that the caller's `shwordsplit`/`noglob`/`globsubst` are unchanged.
- Mutations (all on scratch copies via `CHECK_CI_SKIP_GUARD`, or edit-and-restore on the templates): drop `isEnvMap &&` → "a lower-case pattern name as a with: input of a sibling step passes" red; `MISSPELT` for every non-exact key → "DOCS_PATTERNS-x … not told to use upper case" red; `isEnvMap = false` → "still refused" + existing "spelt in any case" red; drop the `LIMITS` entry → "limits … Linux or macOS" red; remove the zsh guard → the zsh test red in both suites.
- Probe re-run (task 324 plan entries 0–1, scratch record): `totals {executed 48, reproduced 0, escaped 0}`; each `is_docs` entry `overblocked 0` (task 324's record: 4 each).
- CHANGELOG placement check: bullets below the first release heading 1015 at merge base and now — placement ok.
- ShellCheck (`npm run lint:shell`): clean.

### Step 4 — Create PR

- Code was committed and pushed at Step 3 (`da218106d`), so the staging-scope/hold machinery had nothing to stage; the implementation report's first commit (`fcf2a2c2a`) went in here. PR opened with `gh pr create` directly (`--base develop`): https://github.com/Gamaroff/agent-skills/pull/1009. Lock `pr_url` written. No tracker issue: no `--issue`, no in-review signal.
- Post-PR state check: PR #1009 state = OPEN.

### Step 7 — Finalise

- DoD `task.339.dod.1.ci-skip-guard-residuals-and-zsh.md`: ACCEPTED. AC 9/9 (#8 graded from CI reading 1), docs PASS, compliance N/A, security PASS. The probe plan was extracted from the agent's transcript: 3 controls, 81 executed, 0 reproduced, 0 escaped.
- CI reading 1: SUCCESS @ `d06228cb46f2` over 5 checks; CI reading 2: SUCCESS (tree-equivalent to fcf2a2c2aba0) @ `52eca0f0de0e` over 5 checks.
- The acceptance commit `52eca0f0d` carried the 5c set (the PR review report, plus the task doc's PC-1/PC-2 fixes). The registry row was ticked by `registry-tick.js --stage`.
- Canonical PR comment posted (issuecomment-7379596447). No tracker issue, so no close or board move.
- Four DoD agents dispatched as Explore subagents, read-only; rerun-at-head not configured.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3, fast gate run 1 (`npm run test:remote`): exit 1 on `prettier --check` — 3 test files unformatted. Fixed with `prettier --write`; run 2: 9473 tests, 9470 pass, 0 fail, 3 skipped, exit 0.
- Commits in Steps 2–3 made with `git commit` directly rather than via `/commit-changes` (conventional messages, explicit paths staged).

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-03
**Gate Result**: PASS (100/100)
**Issues Found**: none in `top_issues[]`; one LOW, report-only (the Change Log `develop` row says 9 new tests; there are 7)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (mapper not dispatched — inline run; criteria mapped internally by qa-task)
**PR Review**: APPROVE — `task.339.pr-review.1.ci-skip-guard-residuals-and-zsh.md` (conformance lens only, `--no-code`; 2 low consistency findings, both doc-only and fixed in the carry)
**Carried to 6a**: docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.pr-review.1.ci-skip-guard-residuals-and-zsh.md docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.ci-skip-guard-residuals-and-zsh.md (PC-1: `pr_number: 1009` added; PC-2: correcting Change Log row appended)
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)

- Gate `task.339.gate.1…yml`, report `task.339.qa.1…md`, probe record `task.339.qa.1.security.run.json` committed in `d06228cb4` and pushed (`qa-pre-5c`).
- Diff review: Explore subagent, code route, 0 findings (`duration_ms` 55027). Mutations 5/5 `covered` (scratch worktree). Probe re-run (all three task 324 entries): 75 executed, 0 reproduced, 0 overblocked, 0 escaped.
- CI on `fcf2a2c2a` was pending at the gate; `/finalise` grades criterion Q3.

---

## Completion

**Finished**: 2026-12-03T13:17Z
**Final Status**: Completed
**Branch**: feature/task.339.ci-skip-guard-residuals-and-zsh
**PR**: https://github.com/Gamaroff/agent-skills/pull/1009
**QA Iterations**: 1
**DoD Summary**: ACCEPTED — `task.339.dod.1.ci-skip-guard-residuals-and-zsh.md` (AC 9/9, security PASS, docs PASS, compliance N/A)
**Tracker debt**: none

**Completion Summary**: Implemented the four items task 324 left open. They are an env:-only any-case key rule and an accurate `NOT_THE_NAME` message in `check-ci-skip.mjs`, the Linux/macOS runner assumption in `LIMITS` and the runbook, and a function-local `emulate -L sh` that makes `is_docs` agree with bash under zsh in both templates. The work took 7 new tests, 1 QA cycle (gate PASS 100/100, 5/5 mutations covered) and a 5c APPROVE whose two doc-only findings were fixed in the carry. The DoD accepted 9/9 criteria; its probe plan ran 81 cases with 0 reproduced.
