# Implementation Report: The docs-only CI check fits its time limit and stops at it

**Task**: `task.387.docs-only-ci-check-time-limit.md`
**Run Number**: 1
**Started**: 2026-12-28 15:23
**Status**: Completed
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
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.387.qa.{N}.*.md`; `task.387.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 7 cycles (5 budgeted, 2 granted); gate 7 PASS 100/100; PR review APPROVE | — | 2026-12-29T05:54Z |
| 7. finalise                | ✅ Done | `task.387.dod.{N}.*.md`; task `status: accepted`               | dod.3 ACCEPTED; halted twice before (dod.1, dod.2), both fixed | —                    | 2026-12-29T06:08Z |
| 8. commit-changes          | ✅ Done | All artifacts committed and pushed                                     | Implementation report only | —                    | 2026-12-29T06:09Z |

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

### Step 7 — Finalise, third run (2026-12-29)

- DoD summary: `task.387.dod.3.docs-only-ci-check-time-limit.md` — ACCEPTED (11/11; security probe 92 cases, 0 reproduced; re-run scope 6 re-judged, 5 carried)
- CI reading 1: SUCCESS @ da4763b57cf7; CI reading 2: SUCCESS (tree-equivalent to 78e6f019a79a) @ fdc9adc2b999
- Acceptance commit fdc9adc2b, carrying the 5c review report; registry ticked; 6d: CHANGELOG cites (task 387)
- DoD body posted to PR: canonical summary issuecomment-8176302648, DoD body issuecomment-8176303081
- issue close: #1104 comment posted (done), closed as completed, state read back CLOSED; the issue's document links already pointed at develop
- board transition: done → already (the card was already on Done)
- Task completed. The PR is not merged
- DoD advisory, not a gap: the stop reaches the check's process group only; a child that starts its own session with nothing forwarding the signal would survive (read from code; `configuration.md` states the limit)
- The AC record's carried citation for criterion 5 names QA report 1's timing; QA report 7's (median 241 s at 78e6f019a) is the one that holds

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
- **Resolved by option (1), chosen by the user ("Fix it"), 2026-12-28:** the detector moved to `tests/lib/docs-reads.js` (commit `80b792675`); probe under own cases: `engages`, 30 executed, 0 reproduced, 0 overblocked. Correction to the lowercase `root` note above: `root` was not added to `ROOTISH`, because these tests use that name for fixture trees; it counts only where the file binds it to the repository. No current test matches the new rule
- QA re-entry after finalise DoD gaps: reenter-qa: re-entered QA at step 5 / qa_phase 5a — qa_max_cycles=5 (base 1), gate_head=ee523958e78e0eeed8522f07bf2155a48205d601

### Step 7, run 2 — Finalise found one Definition of Done gap (2026-12-28)

- **Gap:** security. `readsDocsInSource` (`tests/lib/docs-reads.js`) answers `false` for 8 spellings of a docs read: 4 medium (`repoRoot` and `REPO` template strings, `REPO_ROOT +`, `git grep … CHANGELOG.md`), 4 low. Probe: 27 cases, 8 reproduced (`task.387.dod.2.security.run.json`)
- **Reach today:** no test in the repository uses any of the 8 outside `test:docs` (scan of 380 tests, calibrated on the 8 inputs)
- **Not fixed in the run:** Step 8a refused, `severity-low` (four are medium)
- **Decision needed:** (1) recommended: widen the detector, which re-enters QA at 5a. (2) Narrow what the detector claims to answer (changes the specification; owner approval)
- **Second round of missed spellings on this detector** (bug.1 was the first). QA cycle 3 probed it with 45 cases and found none
- Everything else passed: 11/11 criteria, PR review APPROVE, gate PASS 100/100, CI SUCCESS on `81e08234346f`, compliance not applicable, docs PASS. Gap report: PR #1105 comment and the task document
- CI reading 1: SUCCESS @ `81e08234346fddcdeb688e19a57ce3c07a564e81`; no reading 2 (nothing accepted)
- Observations written: #272 (QA probe cases follow the last fix, not the contract), #273 (a scratch script written by heredoc, against the standing rule), #274 (the probe run record reads clean while the runner reports 8 reproduced)
- **Resolved by option (1), chosen by the user ("go ahead with option 1"), 2026-12-28:** commit `e8b2b9d97` widens the detector for all 8, with the 27 probe cases as samples. LAN `format:check` + `test:docs` + `eval:all` 2420/0; 14 mutants each red; 27 cases, 0 wrong. One test (`key-lookup-single-statement`) is newly detected and listed `NOT_A_READ`
- QA re-entry after finalise DoD gaps: reenter-qa: re-entered QA at step 5 / qa_phase 5a — qa_max_cycles=5 (base 3), gate_head=d58531aed0b9b0bf7b9ed1a832ef7a23583e1f2c

### QA Loop Limit Reached — 2026-12-28

The pipeline ran 5 qa-task gates, the qa-fix cycles between them and two Definition of Done fixes without a final clean result; the last gate's findings are unfixed.

**Final gate status**: CONCERNS (80/100), `task.387.gate.5.docs-only-ci-check-time-limit.yml`
**HIGH findings per cycle**: 0, 0, 0, 0, 0 — flat from cycle 1
**Remaining issues** (from the final gate):

- CR-1 (medium) `tests/lib/docs-reads.js` — the git detector misses a `:(glob)docs/` pathspec, and an argument list with `]` before the path (bug 3)
- CR-2 (medium) `tests/lib/docs-reads.js` — the `exec` detector misses a command with a quote before or around the path (bug 4)
- CR-3 (medium) `tests/lib/docs-reads.js` — two inline shell own-directory forms are missed (bug 5)

**What was attempted per cycle**:

- Cycle 1: gate PASS, PR review APPROVE; `/finalise` then found the detector unprobeable, and it moved to `tests/lib/docs-reads.js`
- Cycle 2: four missed spellings, a 5 s signal window and a fixture root fixed
- Cycle 3: gate PASS, PR review APPROVE; `/finalise` then found 8 missed spellings, and the detector was widened for all 8
- Cycle 4: five findings fixed (four detector and guard gaps, the missing timing)
- Cycle 5: three further spellings found; no fix, the budget is spent

**Likely root cause**: the detector reads source text with regular expressions and its header promises whole families of spellings (`exec` commands, `git ls-files`/`grep`, `dirname "$0"`). Each pass over it has found members of those families the patterns miss. Nothing else is open: all 11 criteria pass, CI is green on `0411efe78` and no tracked test is left out of the docs-only check today.

**Third-strike files**: none (no HIGH finding in any gate)

**Recommended next steps**:

1. Recommended: grant 1 cycle with the move "narrow the contract" (it changes what the task's guard claims, so it needs the owner's approval): the header lists only the forms the detector sees, every other reader goes in the guard's `HAND` map, and the task's "What the guard answers" line says the same.
2. Accept the residual. It waives gate 5 and resumes at 5c, then `/finalise`. Its security step plans fresh cases from the header and does not read gate waivers, so the same gaps are likely to halt the run again at Step 7.
3. Grant more cycles to widen the patterns. Expect further spellings to be found.

### QA Loop Limit Reached — 2026-12-28

The owner granted one extra cycle after the entry above. The pipeline then ran the cycle 5 fix and gate 6, which is not clean; its findings are unfixed.

**Final gate status**: CONCERNS (80/100), `task.387.gate.6.docs-only-ci-check-time-limit.yml`
**HIGH findings per cycle**: 0, 0, 0, 0, 0, 0 — flat from cycle 1
**Remaining issues** (from the final gate):

- CR-1 (medium) `tests/lib/docs-reads.js` — git glob and quote forms the header promises answer false (bug 6)
- CR-2 (medium) `tests/lib/docs-reads.js` — a command in a template literal over two lines answers false (bug 7)
- CR-3 (low) `tests/lib/docs-reads.js` — some `fs` calls and `path.posix.join` answer false
- CR-4 (low) `tests/lib/docs-reads.js` — a `./../docs` path in `require` answers false
- CR-5 (low) `tests/lib/docs-reads.js` — a modified or split-quoted root variable answers false

**What was attempted per cycle**:

- Cycles 1 to 5: as listed above
- Cycle 5 fix: the header was narrowed to a list of forms (`6b3b69331`); no pattern changed
- Cycle 6: gate only; cycle 5's three findings closed, five new gaps between the header and the patterns

**Likely root cause**: the narrowed header is still prose. "An `fs` call" or "a `*.md` glob" covers more than a regular expression does, and nothing in the suite holds the two together. All 11 criteria pass, CI is green on `6b3b69331`, the check's median is 237 s against 285 s, and no tracked test is left out of the docs-only check today.

**Third-strike files**: none (no HIGH finding in any gate)

**Recommended next steps**:

1. Recommended: grant 1 cycle that makes the promise a set the suite enumerates. The header promises true only for the positive samples of the guard test, with no family wording; the task's "What the guard answers" line, the CHANGELOG, the configuration reference and the config comment point at the same place. No pattern changes; the timing is measured again at the new head.
2. Accept the residual. It waives gate 6 and resumes at 5c, then `/finalise`. Its security step plans fresh cases from the header and does not read gate waivers, so one of these gaps can halt the run again at Step 7.
3. Grant more cycles to widen the patterns. Expect further spellings to be found.

**Resolved by option (1), chosen by the user ("One more cycle"), 2026-12-29:** the guard now promises only the sources its own test asserts; no pattern changed. QA loop re-entry: 1 extra cycle granted (`qa_max_cycles` 7, re-entered at 5b); 0 cycle(s) run outside the loop back-filled from disk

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

### QA Cycle 2 — 2026-12-28
**Gate Result**: CONCERNS
**Issues Found**: TASK387-QA2-001 (medium, detector misses four spellings), -002 (low, 5 s signal window), -003 (low, fixture root counted)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)
- Head reviewed 80b792675; refute pass by one reviewer (785 s); five timed runs median 242 s; two mutations re-proven
- LAN suite run inconclusive: status 124 at its 30-minute limit, 9493 passed, 0 failed, server load 16-18 from another project's runs. CI on the head is green
- QA comment posted to PR #1105 and issue #1104 (qa-gate-2)

#### qa-fix (5b)
- Fix commit d58531aed, pushed (push-policy: code changed). QA2-001, -002, -003 and the `sayWhy` cleanup fixed; TASK-387-BUG-1 Ready for QA
- Detector: one rule for the root; over 380 tracked tests one file gained, none lost; probe cases 35 run, 0 reproduced, 0 overblocked; eight mutants each red
- `test:docs` + `eval:all` 2420/0, engine and guard suites 155/0, format and `bundle:check` clean; full suite left to CI
- fix_cycle: not supplied, derived from the gate. Step 2.6: not triggered (gate 1 has no findings)
- Fix summary posted to PR #1105 and issue #1104 (qa-fix-2)

### QA Cycle 3 — 2026-12-28
**Gate Result**: PASS
**Issues Found**: none open; one advisory review finding outside the task (output-size stop in `/finalise`'s re-run, observation #268)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — `task.387.pr-review.2.docs-only-ci-check-time-limit.md`, no findings; `ready-for-merge`: stage-disabled
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)
- Head reviewed d58531aed; review scoped to the files changed since gate 2; five timed runs median 241 s; CI on the head green
- Probe 45 cases, 0 reproduced; eight detector mutants red against the committed test; TASK-387-BUG-1 closed
- QA comment posted to PR #1105 and issue #1104 (qa-gate-3)

### QA Cycle 4 — 2026-12-28
**Gate Result**: CONCERNS
**Issues Found**: T387-QA4-1 (medium, criterion 5 not timed at this head, bug 2); CR-1 to CR-4 (low, detector and guard gaps, all reproduced)
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop

#### qa-fix (5b)

**Fixes Applied**: all five findings. The test's own directory needs a step up; only "." or up-steps may precede the document in a root join; shell spellings detected; a `bash` call lists one script. Docs check timed five times at the fixed head: median 237 s (limit 285 s). Bug 2 → Ready for QA.
**Commit**: `0411efe78` (pushed)
**Fast gate**: run on the LAN server before the commit: 10157 passed, 0 failed, 3 skipped
**PR state after push**: OPEN (read with `gh pr view`; no poller subagent for a single field)
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5)
- Head reviewed e8b2b9d97; review scoped to the files changed since gate 3; the DoD run 2 cases replay with 0 wrong
- Probe 45 cases planned without sight of the guard's samples, 1 reproduced; route classifier: continue (not-a-pass-gate)
- QA comment posted to PR #1105 and issue #1104 (qa-gate-4)

### QA Cycle 5 — 2026-12-28
**Gate Result**: CONCERNS
**Issues Found**: CR-1 to CR-3 (medium, three spellings the docs-read detector misses, bugs 3 to 5); CR-4 advisory cleanup
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached
- Head reviewed 0411efe78; review scoped to the files changed since gate 4; 117 earlier cases replay with 0 wrong
- Probe 48 cases planned from the detector's header alone, 0 reproduced; the three findings came from the code review and were reproduced by QA with controls
- Route classifier: continue (not-a-pass-gate; route 2 declined: product-defect-signal, security and reliability read CONCERNS)
- Timing recorded in the QA report: median 237 s; CI on the head green; bug 2 closed
- QA comment posted to PR #1105 and issue #1104 (qa-gate-5)
- QA loop re-entry: 1 extra cycles granted; 0 cycle(s) run outside the loop back-filled from disk. The owner chose "Narrow what the check promises" (2026-12-28); re-entered at 5b

**Fixes Applied**: bugs 3 to 5 resolved by narrowing the guard's promise to the forms it sees; detector patterns unchanged; duplicate sample removed. Repeat-subject trigger fired on `tests/lib/docs-reads.js`; move: narrow the contract. The gate's findings were read inline, not through the ingester subagent (they were written in this session)
**Commit**: `6b3b69331`

### QA Cycle 6 — 2026-12-28
**Gate Result**: CONCERNS
**Issues Found**: CR-1, CR-2 (medium, bugs 6 and 7), CR-3 to CR-5 (low): the narrowed header promises spellings the patterns miss; CR-6 advisory cleanup. Bugs 3 to 5 closed
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached
- Head reviewed 6b3b69331; review scoped to the files changed since gate 5; 232 earlier cases replayed, 1 differs and is a path case the guard now judges itself
- Probe 66 cases planned from the new header alone, 0 reproduced; the five findings came from the code review and were reproduced by QA with controls
- Mutations: the four new samples and the cycle 5 mutants each turn the detector test red
- Route classifier: not run; gate N is the budget's last, so no fix runs on any route
- Timing recorded in the QA report: median 237 s (runs 237, 237, 238, 238, 237); CI on the head green
- QA comment posted to PR #1105 and issue #1104 (qa-gate-6)
- fix_cycle: 6 (caller-supplied). The gate's findings were read inline, not through the ingester subagent (they were written in this session)

**Fixes Applied**: bugs 6 and 7 and the three low findings resolved by narrowing: the detector's header promises only the sources the guard test asserts, and describes no forms. No pattern, sample or code line changed (every changed line in the two `.js` files is a comment). Repeat-subject trigger on `tests/lib/docs-reads.js`; move: consolidate (the promise is now stated once, as the test). The same claim updated in the CHANGELOG, `configuration.md`, the `skills-config.yaml` comment and the task document
**Commit**: see the cycle 7 entry

### QA Cycle 7 — 2026-12-29
**Gate Result**: PASS
**Issues Found**: none open; one advisory cleanup (the guard test's floor test depends on being last). Bugs 6 and 7 closed
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: ✅ APPROVE, no findings (`task.387.pr-review.3.docs-only-ci-check-time-limit.md`, conformance lens only)
**Carried to 6a**: `task.387.pr-review.3.docs-only-ci-check-time-limit.md`
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c (PR conformance review)
- Head reviewed 78e6f019a (the cycle 6 fix commit); review scoped to the files changed since gate 6
- Reliability is PASS where gate 6 had CONCERNS: no shape inside the promise is missed. Shapes outside it stay a stated, owner-approved limit
- Probe 92 cases (the guard's own samples), 0 reproduced, 0 escaped; not an independent search
- Timing at this head: median 241 s (runs 241, 238, 238, 243, 242); CI on the head green (10158 passed, 0 failed, 2 skipped)
- LAN `npm run test:remote` on the fix gave no verdict (30-minute limit, server busy with another project's CI)
- Mutation M5 re-run at this head (red, restored); gate 6 wrongly said its test was unchanged since gate 3
- QA comment posted to PR #1105 and issue #1104 (qa-gate-7)

---

## Completion

**Finished**: 2026-12-29T06:09Z
**Final Status**: Completed
**Branch**: feature/task.387.docs-only-ci-check-time-limit
**PR**: https://github.com/Gamaroff/agent-skills/pull/1105
**QA Iterations**: 7 (5 budgeted, 2 granted by the owner)
**DoD Summary**: `task.387.dod.3.docs-only-ci-check-time-limit.md`
**Tracker debt**: none

### Completion Summary

The docs-only CI check now stops its whole process group at its time limit or on a signal (`SIGTERM`, up to 5 s, then
`SIGKILL`), says why it did not pass, and runs only the format check, the documentation-reading tests and the evals
(median 241 s against a 285 s bound). QA took seven cycles, most of them on the guard that keeps the documentation-test
list honest. The owner narrowed its promise to the sources its own test asserts. Finalise halted twice on real gaps and
accepted on the third run. The PR is open and not merged.
