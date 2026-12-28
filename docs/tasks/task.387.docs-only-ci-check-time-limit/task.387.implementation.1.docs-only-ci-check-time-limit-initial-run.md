# Implementation Report: The docs-only CI check fits its time limit and stops at it

**Task**: `task.387.docs-only-ci-check-time-limit.md`
**Run Number**: 1
**Started**: 2026-12-28 15:23
**Status**: In Progress
**Report format**: 2

---

## Summary

Stop the whole docs-only CI check at its time limit, say why a check did not pass, and narrow this repository's `checkCommand` so it finishes within the limit.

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
| Tracker Issue       | #1104 (GitHub)                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.387.*` exists in git                              | Branch created at `c7bbadd88` | —     | 2026-12-28T13:23Z |
| 2. review-task             | ✅ Done    | `task.387.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT 9/10; 5 important fixed | — | 2026-12-28T13:26Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline; 11/12 phase items (classification goes into the QA report) | — | 2026-12-28T15:58Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1105: https://github.com/Gamaroff/agent-skills/pull/1105 | — | 2026-12-28T15:59Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.387.qa.{N}.*.md`; `task.387.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 1 cycle; gate PASS 100/100; PR review APPROVE | — | 2026-12-28T16:32Z |
| 7. finalise                | ⏳ Pending | `task.387.dod.{N}.*.md`; task `status: accepted`                       | Halted: DoD gap (dod.1), see Issues Log | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-28

- Feature branch base: develop — source: asked
- PR target branch: develop — source: asked
- Mode: standard — source: detector. Inputs derived by the orchestrator (inline Phase 0, no subagents): risk_level absent, phase_count 3, single_module false
- Skips: none. No flags given
- qa-planning gate: skipped (auto — no prompt)
- Phase 0b: no previous run (no branch, PR, report or lock)
- Always-load files resolved: 3 files — coding-standards.md, tech-stack.md, source-tree.md
- Task status at start: Planned; Step 2 validates it
- Tracker: GitHub #1104
- Step 1: branch `feature/task.387.docs-only-ci-check-time-limit` cut from develop at c7bbadd88; report stashed and restored. Work-started comment posted; GitHub board: work-started → In Progress. Priority already P2 Medium
- review-task output: Comprehensive report — required for pipeline audit trail
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously
- Pre-pass: architecture aligned (axes source: architecture); codebase not-implemented
- Planned promoted to Ready for Development by review-task
- Review report: docs/tasks/task.387.docs-only-ci-check-time-limit/task.387.review.1.docs-only-ci-check-time-limit.md
- Reviewed document committed: committed (2902009a8)
- Review outcome comment skipped — review-task reported posted (review-task-1)

### Step 3 — Develop

- Plan file found: docs/tasks/task.387.docs-only-ci-check-time-limit/task.387.plan.docs-only-ci-check-time-limit.md — included as implementation context for /develop
- Pre-develop surface map: 13 files identified in shared/resources (engine, poll, finalise re-run, their tests), package.json, skills-config.yaml, tests/, docs/reference, three SKILL.md files. Built by the orchestrator from the Step 2 reads and pre-pass; no separate Explore dispatch
- Step 3 inline — /develop not invoked: the plan names each hunk and the surface was already mapped
- `test:docs` leaves out `tests/test-colab-runner.test.js` (436 s alone) and `tests/test-remote-runner.test.js`: they use git only to list ignored paths, so a documentation edit cannot change their result. With them the set took 524 s against a 285 s budget
- Guard: detectors plus a hand list, not detectors alone; the detectors see 46 of the readers
- `tests/docs-check-coverage.test.js` is itself in `test:docs`: it reads the tests under `docs/`
- Fast gate run on the LAN server (`npm run test:remote`): iteration 1 failed (relationship-assertion lint, rule D, on the new guard; fixed by moving the floor test last, no suppression); iteration 2 ran the whole `ci` chain, TEST_EXIT=0, 10155 passed, 0 failed, 3 skipped
- After the gate (from an advisor review): the `/finalise` result-reading block now prints the poll's reason line (the poll wrote it to a log nothing read), with a test seen red first; the wrapper-timeout test's limit raised to 6 s and its assertion marked load-sensitive. Checked: the three engine call sites redirect stderr away from what they parse. Re-run locally: the finalise block tests, the engine suite, `prettier --check .`, `bundle:check`, all passing; CI on the PR runs the whole chain again
- Observations written: #268 (finalise re-run's overflow kill), #269 (lint rule D pairs across tests)

### Step 4 — Create PR

- Commit ee523958e, pushed; PR #1105 into develop. Scope: the work item and the directories of the changed tracked files; no untracked file held; leak check clean
- PR body written by the orchestrator from the diff it authored; no summariser subagent
- Post-PR state check (inline `gh pr view`, no poller subagent): OPEN, mergeable
- GitHub board: in-review → stage-disabled

---

## Step 3 record — for the QA report

### Timings (maintainer's laptop, `CI=true sh -c '<checkCommand>'`, five runs, all exit 0)

| Run | `uptime` load before (1, 5, 15 min) | Wall |
| --- | ----------------------------------- | ---- |
| 1   | 1.07, 1.38, 1.83                    | 235 s |
| 2   | 1.31, 1.46, 1.77                    | 237 s |
| 3   | 1.92, 1.80, 1.84                    | 237 s |
| 4   | 1.52, 1.86, 1.87                    | 237 s |
| 5   | 1.40, 1.73, 1.82                    | 237 s |

Median 237 s, no outliers. A first series of five (236–240 s) is discarded: two tests failed, so `eval:all` never ran.

### Mutations (each applied in a scratch clone, then reverted)

| Mutation | Tests that went red |
| -------- | ------------------- |
| Single `SIGKILL` restored | 4 of the `task.387:` tests (TMPDIR wrapper timeout, external `SIGTERM`, `SIGINT`, second signal) |
| `SIGKILL` step removed | `a timed-out check whose shell dies first is resolved only after SIGKILL ended the member ignoring SIGTERM` |
| Reason line removed | `every answer but tree-equivalent says its reason and detail on stderr, in one line` |
| Poll's print removed | `the 6c poll shows why a local check did not pass, once, and its result line is unchanged` |
| `task-registry-drift` dropped from `test:docs` | `every test that reads docs/ or CHANGELOG.md is in test:docs` |
| Answer not held for the stop sequence | 3 (TMPDIR wrapper timeout, external `SIGTERM`, `SIGINT`) |
| Second-signal shortcut removed | `a second signal during the grace period goes straight to SIGKILL` |
| Grace cut to 1 s | 3 (the wrapper tests), so the grace must outlast the wrapper's own 2 s reap |

### Cross-check in a scratch clone (LAN server)

- Removal not committed: every file that failed or skipped more is in `test:docs`. Five files failed only with `docs/` present; run again one at a time, three passed (load), and the other two were 600 s timeouts that passed in the other sweep.
- Removal committed: every failing file is in `test:docs` (`qa-execute-snippets` and the two runner tests left out of that sweep; all three passed in the first).

### Classification

197 candidates (the wider grep plus every test listing tracked files), read by a read-only agent; three readers were found outside the list.

**Reads the repository's `docs/` or `CHANGELOG.md`** (path:line of the read):

`docs/examples/ci/bitbucket-pipelines/classify-changes.test.js:21`, `docs/examples/ci/github-actions/changes-job.test.js:21`, `…/check-ci-skip.test.js:22`, `…/classify-changes.test.js:30`, `…/docs-set-parity.test.js:26`, `evals/develop-batch/protocol/skill-shape.test.mjs:222`, `evals/develop-next/protocol/skill-shape.test.mjs:221`, `evals/develop-next/unit/select-next.test.mjs:3291`, `evals/shared/tests/bug-registry-drift.test.mjs:152`, `…/change-log-foreign-section-corpus.test.mjs:46`, `…/changelog-entry-drift.test.mjs:290`, `…/ci-gate-parity.test.mjs:702`, `…/doc-numbering-corpus.test.mjs:69`, `…/document-status-lifecycle-corpus.test.mjs:73`, `…/finalise-publish-boundary.test.mjs:1227`, `…/lint-shell-absent-binary.test.mjs:79`, `…/pr-review-loop-parity.test.mjs:392`, `…/qa-escalation-template.test.mjs:386`, `…/qa-loop-ends-on-a-gate.test.mjs:198`, `…/qa-loop-lock-fields-parity.test.mjs:108`, `…/qa-re-review-scope-parity.test.mjs:988`, `…/repeat-subject.test.mjs:121`, `…/task-registry-drift.test.mjs:219`, `…/wireframe-mapping-hooks.test.mjs:552`, `shared/resources/tracker-access.test.sh:1433`, `shared/resources/tests/bug-moved-since.test.mjs:453`, `…/card-preflight-corpus.test.mjs:52`, `…/card-preflight.test.mjs:457`, `…/ci-tree-equivalence.test.mjs:3028`, `…/criteria-section.test.mjs:36`, `…/doc-id.test.mjs:443`, `…/doc-links.test.mjs:354`, `…/gate-head-freshness.test.mjs:154`, `…/git-output-bounded.test.mjs:385`, `…/jira-interception.test.mjs:1004`, `…/jira-stage.test.mjs:1393`, `…/jira-sync-card-summary.test.mjs:943`, `…/open-coverage.test.mjs:561`, `…/pipeline-answers-generic.test.mjs:71`, `…/prepass-axes.test.mjs:37`, `…/probe-boundary-signals.test.mjs:425`, `…/roadmap-tick.test.mjs:895`, `…/security-probe-plan-cases-file.test.mjs:438`, `…/security-probe.test.mjs:9146`, `…/setup-consumer-agent-links.test.mjs:132`, `…/stdout-drain-on-exit.test.mjs:243`, `…/tracker-comment.test.mjs:1560`, `…/tracker-workflow.test.mjs:1410`, `skills/observe-work/tests/observe-work.test.js:854`, `tests/bundled-links.test.js:78`, `tests/ci-tool-skips.test.js:33`, `tests/create-bug-report-bug-reports-heading.test.js:88`, `tests/doc-id-chokepoint.test.js:703`, `tests/effort-rubric-template-signal.test.js:118`, `tests/executable-instructions.test.js:192`, `tests/generate-catalog-badge.test.js:196`, `tests/load-sensitive-marker.test.js:134`, `tests/qa-results-corpus.test.js:54`, `tests/reference-doc-skill-pinning.test.js:189`, `tests/restricted-access-docs.test.js:74`, `tests/shell-suite-guard.test.js:31`, `tests/skill-doc-coverage.test.js:165`, `tests/skill-frontmatter.test.js:356`, `tests/skill-protocol.test.js:496`, `tests/test-runner-reach.test.js:48`, `tests/untrusted-content-rule.test.js:351`, `tests/work-item-artifact-naming.test.js:261`, `tests/worktree-root-coverage.test.js:69`; plus `tests/docs-check-coverage.test.js` (new).

**Lists the tree only, left out:** `tests/test-colab-runner.test.js:956`, `tests/test-remote-runner.test.js:101`.

**Does not read them**, by reason:

- Real-tree reads limited to `skills/`, `shared/`, `scripts/` or `tests/`: `gating-rule-restatements`, `mutation-proving-pointers-parity`, `probes-executed-population`, `qa-measured-figure-parity`, `acceptance-commit-carries-5c`, `access-config-parity`, `comment-slot-coverage`, `finalise-fix-and-recheck`, `jira-sync-no-transition`, `merge-delete-branch-guard`, `mktemp-template-portable`, `payload-heredoc-ratchet`, `push-policy`, `qa-finalise-rules-wiring`, `security-probe-eslint`, `setup-consumer-skill-profiles`, `zsh-flag-expansion-guard`, `review-code`, `bundle-comment-origin`, `change-log-engine-reachability`, `create-task-authoring-evidence`, `epic-numbering-retirement`, `fence-balance`, `fenced-bash-positional-params`, `fence-reader-ratchet`, `key-lookup-single-statement`, `no-consumer-names`, `orchestration-instrument-reads`, `qa-evidence-integrity`, `qa-fix-contract`, `unbound-default-reads`.
- Git history only: `call-sites`, `snippet-classifier-fail-open-replay`.
- A `docs` path only as a string or parser input: `finalise-bug-mode`, `yaml-subset`, `setup-consumer-config`, `bundle-link-rewrite`, `create-story`, `create-task`, `review-pr`, `continuation`, `handoff-verify`, the `relative-doc-links` and `sync-jira-*` tests of the four `sync-jira-*` skills.
- Temp directory, fixture repository or in-memory data: the rest (the shell suites for the pipeline lock, grant, re-entry, resume and push state; `halt-evidence`, `adapters`, `run-loop`, `uat-status`, and the `finalise-*`, `qa-*`, `tick-*` and end-to-end tests that build their own tree).

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

### Step 7 — Finalise found one Definition of Done gap (2026-12-28)

- **Gap:** security, `probe mode executed no candidates`. The security agent judged the guard's classifier (`reads` in `tests/docs-check-coverage.test.js`) a boundary; it is not exported, so the probe ran 0 cases. No defect was found. QA had recorded `boundary: false`
- **Not fixed in the run:** the check carries no severity, so Step 8a does not apply, and a code change needs a new QA gate
- **Decision needed:** (1) recommended: move the classifier into an importable module whose tested input is the test source, then probe; the resume re-enters QA at 5a. (2) The owner records an override
- **If (1):** also add lowercase `root` to `ROOTISH`; `join(root, "docs")` against the repository root is not detected today, and no current test was found that does this
- Everything else passed: 11/11 criteria, PR review APPROVE, gate PASS 100/100, CI SUCCESS on `f5cb7e4a5` (6 checks). Gap report: PR #1105 comment and the task document
- Observations written: #270 (QA and finalise classified the boundary differently), #271 (commit on a stale message file)

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-28
**Gate Result**: PASS
**Issues Found**: none in top_issues; one advisory low cleanup (CR-1, misplaced doc comment)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)
**Carried to 6a**: task.387.pr-review.1.docs-only-ci-check-time-limit.md, task.387.docs-only-ci-check-time-limit.md (PC-1: `pr_number: 1105` added)
- Head reviewed ee523958e; five timed runs median 238 s; eight mutations re-proven; CI green on the PR
- QA comment posted to PR #1105 and issue #1104 (qa-gate-1); GitHub board in-review → stage-disabled
- Gate + report commit f5cb7e4a5, pushed (qa-pre-5c). **Its message is wrong**: it repeats ee523958e's `fix(ci-tree-equivalence)` subject and body, because writing the new message file failed and the commit ran on the old one. It holds only the gate, the QA report and the task document. Not reworded: that needs a force-push

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: feature/task.387.docs-only-ci-check-time-limit
**PR**: https://github.com/Gamaroff/agent-skills/pull/1105
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
