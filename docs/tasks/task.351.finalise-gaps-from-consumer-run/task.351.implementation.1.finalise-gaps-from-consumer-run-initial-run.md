# Implementation Report: Close four /finalise gaps found running it in a large consumer monorepo

**Task**: `task.351.finalise-gaps-from-consumer-run.md`
**Run Number**: 1
**Started**: 2026-12-07 11:25
**Status**: In Progress
**Report format**: 2

---

## Summary

Run the remaining open work of task 351 (Phase 3, the probe engine's returns-the-offending-key predicate; Phase 4, finalise on Bitbucket without `gh`) and close its unmet success criteria. Phases 1, 2 and 2b shipped earlier, outside the pipeline.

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
| Board status        | work-started: transitioned ✅                                              |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.351.*` exists in git                              | Branch created at `b9eed308e` | —                    | 2026-12-07T11:26Z |
| 2. review-task             | ✅ Done    | `task.351.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT 8/10; `task.351.review.1.finalise-gaps-from-consumer-run.md`; Planned → Ready for Development | —                    | 2026-12-07T11:29Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (deviation logged); loop audit 21/21 `ready-for-review`; remote gate 9625/0; commits `9e9c59a5d`..`17f84319c` | —                    | 2026-12-07T12:14Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1039 → develop; #1011 comment `posted` | —                    | 2026-12-07T12:15Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.351.qa.{N}.*.md`; `task.351.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 1 cycle; gate PASS 100/100; PR review APPROVE (0 findings) | —                    | 2026-12-07T12:22Z |
| 7. finalise                | ✅ Done    | `task.351.dod.{N}.*.md`; task `status: accepted`                       | dod.1 GAPS (#9); dod.2 ACCEPTED; acceptance `2edb1918f`; CI 1+2 SUCCESS; #1011 closed | —                    | 2026-12-07T13:45Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Report-only commit, pushed | —                    | 2026-12-07T13:45Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-07

- Invoked by `/develop-next` (autonomous, `--defaults`); item T351, source `task-registry`.
- Fresh start: no implementation report, no local `feature/task.351.*` branch; phases 1, 2 and 2b merged earlier through their own PRs (#1013, #1015, #1020).
- Phase 0 run inline (no 0a-parallel agents dispatched). Lite-mode inputs derived from the document: `risk_level: medium` (not low/absent), 5 implementation phases, more than one module → `PIPELINE_MODE=standard`.
- `pipeline-answers.js resolve`: 0 questions asked. Feature branch base: develop — source: recommended. PR target: develop — source: recommended. Mode: standard — source: detector. Skips: none. Refused: none.
- qa-planning gate: skipped (auto — no prompt)
- Always-load files resolved: 3 files — from `skills-config.yaml` `devLoadAlwaysFiles`.
- Status `Planned` at start: Step 2 (`/review-task`) validates and promotes it.
- Branch: `feature/task.351.finalise-gaps-from-consumer-run` from `develop`, pushed with tracking. Report stashed before branch creation, restored after.
- Tracker: work-started comment `posted` on #1011; GitHub board: work-started → transitioned.

### Step 2 — review-task

- review-task output: Comprehensive report — required for pipeline audit trail. Review report: `task.351.review.1.finalise-gaps-from-consumer-run.md`.
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously. Step 9 auto-answered: Yes, fixes complete. Planned promoted to Ready for Development by review-task.
- Three scope decisions taken without a user, each the plan's recommended option, recorded as assumptions in the review: Phase 3 = adapter flags + `payload-key` sink; Phase 4 = `pr-read.sh` + `VCS` branch; CI reading 2 on a merged PR and the resolver's merged-PR body rung deferred to a follow-up task (both fail closed today).
- Pre-pass Explore agents not dispatched; the architecture and codebase passes ran inline. Independent pre-pass review did not run.
- Reviewed document committed: `committed` (`935f56259`). Review outcome comment skipped here — review-task reported `posted` (stage `review-task-1`).

### Step 3 — develop

- Pre-develop surface map: performed inline (no Explore agent dispatched); independent mapping did not run. ~14 files in `shared/resources/` (security-probe, corpus, pr-read, finalise-diff, AC prompt) and `skills/finalise/SKILL.md`.
- ~~No plan file exists for task 351.~~ **Correction (Step 5c, 2026-12-07):** that was wrong. `task.351.plan.finalise-gaps-from-consumer-run.md` exists (committed `e0f7b0927`, 2026-12-03); I did not look in the task directory before writing the line. It predates review 1's rescoping of Phases 3 and 4, so it was not consulted.
- **Step 3 inline — /develop not invoked: deviation.** The inline route's precondition (a `Plan file found:` entry and a surface map) was **not met**: no `Plan file found:` entry was logged. The task document's rewritten Phase 3/4 checklists (review 1) served as the plan. `/develop`'s Task Completion Checklist was satisfied item by item instead.
- Planned/Draft gate: not reached (status was Ready for Development). High-risk gate: n/a (`risk_level: medium`).
- Fast-gate precondition: `ci:fast` is defined (run through `npm run test:remote`).
- Phase 1 residual: `criteria-drift.js` >1 MiB test added to `git-output-bounded.test.mjs`; mutation (drop `maxBuffer`) → red with `spawnSync git ENOBUFS`, restored → green.
- Phase 3: `--refusal` / `--input-shape` on the JS form (CLI + library validation, record fields `refusal` / `input_shape`, non-default pair joins an unnamed control's key); `payload-key` sink (3 hostile, 6 legitimate). Mutations, each red then restored green: truthiness refusal; assigned `__proto__`; adapter dropped from the key. `security-probe.test.mjs` 352/352.
- Phase 4: `pr-read.sh` → `PR_READ_STATE`, `PR_READ_MERGE_COMMIT` (new fields appended after the head branch; `-` placeholder keeps positions). Step 0b, Step 3a (new single PR read for the AC agent) and Step 6c read through `pr-read.sh`; AC prompt runs no `gh`. `finalise-diff.sh` merge-commit arm, restricted to a true two-parent merge of the PR head (a fast-forward's one-parent commit would read as its last commit only — decision taken here, recorded in the task). Mutations red then green: arm disabled; one-parent guard removed; Step 0b state read limited to GitHub; 6c head read back on `gh`; Step 3a `PR_BASE` dropped. Real `gh` checked against the new `--jq` expression on PR #1038.
- Follow-up filed: task 357 (draft, registry row added, counter → 358): CI reading 2 and the body rung on a merged PR, plus bug mode's `finalise-dod-fix-evidence-prompt.md` PR read (still `gh`).
- Performance 1: median per-pair ratio 0.955 (head/v0.74.0), 10 interleaved pairs; harness and result committed at `perf/` in the task directory.
- First remote gate failed on `prettier --check` only (7 files); formatted and re-run. Second failed 1/9623: `unbound-default-reads` flagged `${PR_READ_VCS:-}` in two finalise blocks (writer is the sourced `pr_read`); default dropped. Third: 9625 pass, 0 fail.
- Loop audit (Explore, iteration 1): `{"status":"ready-for-review","completed":21,"total":21}` → exit loop.
- Committed in four commits: `9e9c59a5d` (criteria-drift test), `48daba70d` (Phase 3), `4ad949d51` (Phase 4), `17f84319c` (docs, task 357, perf record).

### Step 4 — create-pr

- Base pre-supplied: develop. Report committed here (`8650ed0a0`), per create-pr's Step 4 rule; branch pushed.
- PR: https://github.com/Gamaroff/agent-skills/pull/1039 (Closes #1011). Body written by hand from the task's Implementation Summary; the summariser subagent was not dispatched.
- Issue #1011 `in-review` comment: `posted`.

---

### Steps 5–6 — 5c review-pr

- `/review-pr --no-code` (conformance lens only; the code lens ran at 5a): APPROVE, 0 findings, `task.351.pr-review.1.finalise-gaps-from-consumer-run.md`, staged for the acceptance commit. Summary comment posted on PR #1039. `ready-for-merge` → `stage-disabled`.

### Step 7 — finalise (dod.1)

- Preconditions `ok`. Record preflight: #5 `ok` (confirmed in the QA report), #1 and #12 `no-location`. Re-run at head `not-configured`. Scope `full (no-prior-record)`.
- Four DoD agents. AC: 9 PASS, #9 FAIL (medium), #7 and #8 DEFERRED-CI. Security PASS: the probe plan was extracted from the transcript and re-run, 9 executed, 0 reproduced, 0 escaped. Compliance NOT_APPLICABLE. Docs PASS.
- CI reading 1: PENDING @ `ad69619d7921` (`test` lane running). Action 2a: `ci-undecided`.
- Decision: **GAPS**. Step 8a does not apply, because #9 is severity medium. The gap report is in the task body and the DoD file, the gaps PR comment is posted, and the lock is held at 7.

### Step 7 — finalise (dod.2, resumed 2026-12-07)

- Resume: the live lock was at step 7 and the gaps fix was document-only (`a15c65cb3`, qa.1 § Mutation proofs; `git diff --quiet f78b28ae9 -- shared/ skills/ evals/` exit 0), so the run kept the lock and re-ran `/finalise`. It did not re-enter QA, per the resume contract's `lock-present` route for a document-only fix. Before the working-tree probe, the two untracked handoff files (`task.351.handoff.{1,2}.*.md`) were moved aside to the session scratchpad, so they are not committed. No handoff file is tracked anywhere in the repository.
- `push-held.sh --site finalise-entry` → `pushed` (`a15c65cb3`).
- Preconditions `ok`. Record preflight is unchanged from dod.1. Re-run at head `not-configured`. Scope `scoped (prior-record)`: 4 re-judged (#5, #7, #8, #9), 8 carried.
- AC: #5 and #9 re-judged PASS. #9 is held by all 21 members of the committed mutation-proof section. #7 and #8 were DEFERRED-CI, then graded PASS from CI reading 1, and AC_OVERALL re-folded to PASS. The AC YAML was extracted and verified (sha256 `83143de0155f…`). Security PASS: the dod.1 plan was `reusable`, 9 executed, 0 reproduced, 0 escapes. Compliance NOT_APPLICABLE. Docs PASS.
- Decision: **ACCEPTED**. Acceptance commit `2edb1918f` (`docs(task.351): accept — DoD, sprint review; registry ticked`), pushed. 6b assertions OK. 6d: CHANGELOG cites (task 351).
- CI reading 1: SUCCESS @ `a15c65cb3d52` (6 checks); CI reading 2: SUCCESS @ `2edb1918f650` (6 checks, after 60s)
- DoD summary: `docs/tasks/task.351.finalise-gaps-from-consumer-run/task.351.dod.2.finalise-gaps-from-consumer-run.md`
- Canonical PR summary posted: https://github.com/Gamaroff/agent-skills/pull/1039#issuecomment-7483930285
- DoD body posted to PR — comment URL: https://github.com/Gamaroff/agent-skills/pull/1039#issuecomment-7483948645
- Issue #1011: the Document link already pointed at `develop`. Tracker comment `posted`. Issue close confirmed `CLOSED`.
- Board transition: `gh-stage.js --stage done` → `already` (the card was already in Done)
- Registry: `registry-tick.js --stage` → `ticked` (`planned` → `accepted`), staged in the acceptance commit
- Accept gap: the journal is empty, so there is no tracker debt.
- Task completed

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Step 7 DoD gap: success criterion "Every new test is mutation-proved" (#9).** About 17 of the new tests have no committed mutation record naming the test that went red. The mutations run in Step 3 were recorded by the revert made ("assigned `__proto__`", "one-parent guard removed"), not by the test each one turned red. Several fail-closed controls have no recorded mutant at all: security-probe `:4794`, `:4809`, `:4826`; finalise-diff `:382`, `:430`; finalise-preconditions `:556`; the 6c GitHub and failed-read cases; `pr-read.test.sh` §8b. To close it, run one mutant per test and record the red test by name. If a test will not go red, that is a test defect, and the code fix re-enters QA at 5a.
  **Resolved 2026-12-07:** the per-test proofs were recorded in qa.1 § Mutation proofs (`a15c65cb3`), and dod.2 graded #9 PASS.
- **Skill-resolution check ran late on the resumed Step 7.** `skill-resolution.js check --name finalise` should run straight after the Skill load. It ran only after `/finalise` had finished, when `loaded` answered `not-recorded`. It answered `repo`, so the copy followed was this repository's. The record is now written.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-07
**Gate Result**: PASS
**Issues Found**: none blocking; 2 advisory (CR-1 low/low: no base fetch before the merge-commit lookup, fails closed, routed to task 357; CR-2 cleanup)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — `task.351.pr-review.1.finalise-gaps-from-consumer-run.md` (conformance lens only, `--no-code`; 0 findings; summary comment posted; `ready-for-merge` → `stage-disabled`)
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)

---

## Completion

**Finished**: 2026-12-07T13:45Z
**Final Status**: Completed
**Branch**: feature/task.351.finalise-gaps-from-consumer-run
**PR**: https://github.com/Gamaroff/agent-skills/pull/1039
**QA Iterations**: 1
**DoD Summary**: docs/tasks/task.351.finalise-gaps-from-consumer-run/task.351.dod.2.finalise-gaps-from-consumer-run.md
**Tracker debt**: none

**Completion Summary:** The task implemented all four `/finalise` fixes:
- bounded git reads (no `ENOBUFS` on large repositories), with a guard test;
- an owner-deferral route for compliance checks through `deferrals.json`;
- the probe engine's `--refusal non-null` / `--input-shape object-key` adapter, with a `payload-key` sink;
- forge-neutral PR reads through `pr-read.sh` for Steps 0b, 3a and 6c, plus `finalise-diff.sh`'s merge-commit arm.

One QA cycle passed (gate PASS 100/100), and the 5c review read APPROVE. The first `/finalise` run (dod.1) ended on one gap: per-test mutation records for criterion #9. The gap was closed with a document-only record of 21 named mutants, committed in qa.1. The second run (dod.2) accepted the task, and both CI readings were SUCCESS. Follow-up work for the merged-PR cases is filed as task 357.
