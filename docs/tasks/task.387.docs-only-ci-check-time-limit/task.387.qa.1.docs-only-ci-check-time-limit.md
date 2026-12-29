# QA Report: Task 387 - The docs-only CI check fits its time limit and stops at it

**Task**: [Link to task document](./task.387.docs-only-ci-check-time-limit.md)
**Gate File**: [task.387.gate.1.docs-only-ci-check-time-limit.yml](./task.387.gate.1.docs-only-ci-check-time-limit.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-28
**Testing Completed**: 2026-12-28
**Gate Status**: PASS

---

## Executive Summary

The stop sequence, the reason line and the narrowed check do what the success criteria say, at head `ee523958e`. The check ran in a median 238 s against a 285 s budget. One low-severity cleanup is open and advisory.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed (the one open item, the classification record, is in this report)
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#1105)

### Review Methodology

First review, direct tools plus one read-only Explore reviewer for the diff (no parallel agents beyond it; no traceability mapper, the Success Criteria are a list). Head reviewed: `ee523958e78e0eeed8522f07bf2155a48205d601`.

- Diff review: code review. The patch was `git diff origin/develop...HEAD` without `skills/*/references/**`, which are generated copies held by `bundle:check`.
- CI on ee523958e78e: green
- Reviewer: 382 s (`duration_ms` of its completion notice).
- Step 4b: `skills/finalise/SKILL.md` 55 blocks, none runnable (3 placeholder, 52 mutating); `develop-next` 26 and `develop-batch` 19, all mutating. The one changed block (finalise, line 2677) was not executed by the engine: its helper is on the deny list. It is run by the committed test `evals/shared/tests/finalise-6c-head-read.test.mjs`. The engine's `zero-blocks-executed` record for finalise concerns placeholder blocks this change does not touch; advisory.
- Standards-named validation: `npm run validate` for `skills/develop-next/`, `skills/develop-batch/`, `skills/finalise/`, each exit 0.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| 1: Stop the whole check | PASS | Verified | `stopProcessGroup` and the signal handlers in `shared/resources/ci-tree-equivalence.js` |
| 2: Say why | PASS | Verified | `sayWhy`; the poll's `check-failed` arm; the reading block's grep. The poll log is truncated at each launch, so no stale line can be shown |
| 3: A check that fits | PASS | Verified | `test:docs`, the guard, `skills-config.yaml` |

**Overall Phase Completion**: 3/3

---

## Success Criteria Verification

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | Nothing left running after a timeout | PASS | `ci-tree-equivalence.js:1286`; test at `ci-tree-equivalence.test.mjs:3799` and `:3821` |
| 2 | The same after external `SIGTERM` / `SIGINT` | PASS | `ci-tree-equivalence.js:1366`; test at `:3863` |
| 3 | Reason on stderr, shown by the poll | PASS | `ci-tree-equivalence.js:1445`; tests at `:1541` and `:2711` |
| 4 | `test:docs` holds every test the guard classifies | PASS | `package.json:28`; `tests/docs-check-coverage.test.js:134` |
| 5 | At most 285 s | PASS | median 238 s, see Record 1 |
| 6 | `npm run ci` passes | PASS | see Record 3 |
| 7 | `npm run bundle:check` passes | PASS | see Record 3 |
| 8 | Three skills validate | PASS | see Record 3 |
| 9 | Each mutation turns a test red | PASS | see Record 2 |
| 10 | CHANGELOG updated | PASS | `CHANGELOG.md:9` |
| 11 | configuration.md states what the kill reaches | PASS | `docs/reference/configuration.md:487` |

Amendment check: `criteria-drift.js` answers `clean` against the reviewed blob. CHANGELOG citation: `changelog-cites.sh task.387` answers `cites (task 387)`.

### Record 1 — timings of the new check

Command, five times on the maintainer's laptop at head `ee523958e`: `CI=true sh -c 'npm run format:check && npm run test:docs && npm run eval:all'`. `uptime` load read before each run. The only uncommitted change in the tree was the implementation report.

| Run | Load (1, 5, 15 min) | Wall | Exit |
| --- | ------------------- | ---- | ---- |
| 1 | 2.83, 2.01, 2.04 | 238 s | 0 |
| 2 | 2.43, 2.55, 2.28 | 237 s | 0 |
| 3 | 1.43, 2.23, 2.23 | 244 s | 0 |
| 4 | 2.47, 2.40, 2.30 | 238 s | 0 |
| 5 | 2.35, 2.86, 2.54 | 239 s | 0 |

Median 238 s, budget 285 s. Run 3 (244 s) is the one outlier, 6 s above the median and inside the budget.

An earlier series, on the uncommitted tree during development, read 235, 237, 237, 237, 237 s; it does not count for this head. A series before that was discarded: two tests failed, so `eval:all` never ran.

### Record 2 — mutations

Each applied in a detached worktree at head `ee523958e`, run, then restored. M1-M4 and M6-M8 ran `node --test --test-name-pattern="task.387" shared/resources/tests/ci-tree-equivalence.test.mjs`; M5 ran `node --test tests/docs-check-coverage.test.js`. M1-M5 are the five in the Testing Strategy.

| # | Mutation | Tests that went red | Outcome |
| - | -------- | ------------------- | ------- |
| M1 | Single `SIGKILL` restored | `task.387:` external `SIGINT`; external `SIGTERM`; second signal; timed-out check in the TMPDIR wrapper's group | covered |
| M2 | `SIGKILL` step removed | `a timed-out check whose shell dies first is resolved only after SIGKILL ended the member ignoring SIGTERM` | covered |
| M3 | Reason line removed | `every answer but tree-equivalent says its reason and detail on stderr, in one line` | covered |
| M4 | Poll's print removed | `the 6c poll shows why a local check did not pass, once, and its result line is unchanged` | covered |
| M5 | `task-registry-drift.test.mjs` dropped from `test:docs` | `every test that reads docs/ or CHANGELOG.md is in test:docs` | covered |
| M6 | Answer not held for the stop sequence | external `SIGINT`; external `SIGTERM`; timed-out check in the wrapper's group | covered |
| M7 | Second-signal shortcut removed | `a second signal during the grace period goes straight to SIGKILL` | covered |
| M8 | Grace cut to 1 s | external `SIGINT`; external `SIGTERM`; timed-out check in the wrapper's group | covered |

### Record 3 — commands

- `npm run test:remote -- --run ci` (LAN server, head `ee523958e`): exit 0; 10159 tests, 10156 pass, 0 fail, 3 skipped. The gitleaks lane is skipped there (not installed); CI runs it, and CI is green on this head.
- `npm run bundle:check`: exit 0, "130 skill(s) checked, 0 problems".
- `npm run validate -- skills/develop-next/`: exit 0.
- `npm run validate -- skills/develop-batch/`: exit 0.
- `npm run validate -- skills/finalise/`: exit 0.
- `prettier --check .`: exit 0.

### Record 4 — classification of the candidate tests

Done during development: 197 candidates (the wider grep plus every test listing tracked files), read by a read-only agent; three readers were found outside the list. The guard now holds the `READS` set: `tests/docs-check-coverage.test.js` fails when a test its detectors or hand list name is missing from `test:docs`, and when a listed test is neither.

**Reads the repository's `docs/` or `CHANGELOG.md`** (path:line of the read):

`docs/examples/ci/bitbucket-pipelines/classify-changes.test.js:21`, `docs/examples/ci/github-actions/changes-job.test.js:21`, `…/check-ci-skip.test.js:22`, `…/classify-changes.test.js:30`, `…/docs-set-parity.test.js:26`, `evals/develop-batch/protocol/skill-shape.test.mjs:222`, `evals/develop-next/protocol/skill-shape.test.mjs:221`, `evals/develop-next/unit/select-next.test.mjs:3291`, `evals/shared/tests/bug-registry-drift.test.mjs:152`, `…/change-log-foreign-section-corpus.test.mjs:46`, `…/changelog-entry-drift.test.mjs:290`, `…/ci-gate-parity.test.mjs:702`, `…/doc-numbering-corpus.test.mjs:69`, `…/document-status-lifecycle-corpus.test.mjs:73`, `…/finalise-publish-boundary.test.mjs:1227`, `…/lint-shell-absent-binary.test.mjs:79`, `…/pr-review-loop-parity.test.mjs:392`, `…/qa-escalation-template.test.mjs:386`, `…/qa-loop-ends-on-a-gate.test.mjs:198`, `…/qa-loop-lock-fields-parity.test.mjs:108`, `…/qa-re-review-scope-parity.test.mjs:988`, `…/repeat-subject.test.mjs:121`, `…/task-registry-drift.test.mjs:219`, `…/wireframe-mapping-hooks.test.mjs:552`, `shared/resources/tracker-access.test.sh:1433`, `shared/resources/tests/bug-moved-since.test.mjs:453`, `…/card-preflight-corpus.test.mjs:52`, `…/card-preflight.test.mjs:457`, `…/ci-tree-equivalence.test.mjs:3028`, `…/criteria-section.test.mjs:36`, `…/doc-id.test.mjs:443`, `…/doc-links.test.mjs:354`, `…/gate-head-freshness.test.mjs:154`, `…/git-output-bounded.test.mjs:385`, `…/jira-interception.test.mjs:1004`, `…/jira-stage.test.mjs:1393`, `…/jira-sync-card-summary.test.mjs:943`, `…/open-coverage.test.mjs:561`, `…/pipeline-answers-generic.test.mjs:71`, `…/prepass-axes.test.mjs:37`, `…/probe-boundary-signals.test.mjs:425`, `…/roadmap-tick.test.mjs:895`, `…/security-probe-plan-cases-file.test.mjs:438`, `…/security-probe.test.mjs:9146`, `…/setup-consumer-agent-links.test.mjs:132`, `…/stdout-drain-on-exit.test.mjs:243`, `…/tracker-comment.test.mjs:1560`, `…/tracker-workflow.test.mjs:1410`, `skills/observe-work/tests/observe-work.test.js:854`, `tests/bundled-links.test.js:78`, `tests/ci-tool-skips.test.js:33`, `tests/create-bug-report-bug-reports-heading.test.js:88`, `tests/doc-id-chokepoint.test.js:703`, `tests/effort-rubric-template-signal.test.js:118`, `tests/executable-instructions.test.js:192`, `tests/generate-catalog-badge.test.js:196`, `tests/load-sensitive-marker.test.js:134`, `tests/qa-results-corpus.test.js:54`, `tests/reference-doc-skill-pinning.test.js:189`, `tests/restricted-access-docs.test.js:74`, `tests/shell-suite-guard.test.js:31`, `tests/skill-doc-coverage.test.js:165`, `tests/skill-frontmatter.test.js:356`, `tests/skill-protocol.test.js:496`, `tests/test-runner-reach.test.js:48`, `tests/untrusted-content-rule.test.js:351`, `tests/work-item-artifact-naming.test.js:261`, `tests/worktree-root-coverage.test.js:69`; plus `tests/docs-check-coverage.test.js` (new).

**Lists the tree only, left out:** `tests/test-colab-runner.test.js:956`, `tests/test-remote-runner.test.js:101`. The colab runner file alone took 436 s.

**Does not read them**, by reason:

- Real-tree reads limited to `skills/`, `shared/`, `scripts/` or `tests/`: `gating-rule-restatements`, `mutation-proving-pointers-parity`, `probes-executed-population`, `qa-measured-figure-parity`, `acceptance-commit-carries-5c`, `access-config-parity`, `comment-slot-coverage`, `finalise-fix-and-recheck`, `jira-sync-no-transition`, `merge-delete-branch-guard`, `mktemp-template-portable`, `payload-heredoc-ratchet`, `push-policy`, `qa-finalise-rules-wiring`, `security-probe-eslint`, `setup-consumer-skill-profiles`, `zsh-flag-expansion-guard`, `review-code`, `bundle-comment-origin`, `change-log-engine-reachability`, `create-task-authoring-evidence`, `epic-numbering-retirement`, `fence-balance`, `fenced-bash-positional-params`, `fence-reader-ratchet`, `key-lookup-single-statement`, `no-consumer-names`, `orchestration-instrument-reads`, `qa-evidence-integrity`, `qa-fix-contract`, `unbound-default-reads`.
- Git history only: `call-sites`, `snippet-classifier-fail-open-replay`.
- A `docs` path only as a string or parser input: `finalise-bug-mode`, `yaml-subset`, `setup-consumer-config`, `bundle-link-rewrite`, `create-story`, `create-task`, `review-pr`, `continuation`, `handoff-verify`, the `relative-doc-links` and `sync-jira-*` tests of the four `sync-jira-*` skills.
- Temp directory, fixture repository or in-memory data: the rest (the shell suites for the pipeline lock, grant, re-entry, resume and push state; `halt-evidence`, `adapters`, `run-loop`, `uat-status`, and the `finalise-*`, `qa-*`, `tick-*` and end-to-end tests that build their own tree).

Cross-check, in a scratch clone on the LAN server with `docs/` and `CHANGELOG.md` removed: with the removal not committed, every file that failed or skipped more is in `test:docs` (of five files that failed only with `docs/` present, three passed when run again one at a time and two were 600 s timeouts that passed in the other sweep). With the removal committed, every failing file is in `test:docs`.

---

## Breaking Changes Validation

None declared beyond timing: a check that ignores `SIGTERM` takes up to 5 s longer to be stopped. `docs/reference/configuration.md:487` says so.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

No HIGH or MEDIUM issues. One LOW cleanup, in Code Review below.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1 (advisory)

---

## NFR Assessment

### Performance — PASS

Median 238 s against 285 s (Record 1). The stop adds at most 5 s after `checkTimeoutSeconds` (570 here, under the 600 s tool limit).

### Reliability — PASS

Every answer now says why. The stop holds its answer until the group is ended. Two residuals are documented: an engine killed with `SIGKILL`, and a process outside the group that ignores `SIGTERM`. `finalise-rerun-at-head`'s output-overflow kill is still an immediate `SIGKILL` (observation #268).

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. The diff adds no function whose purpose is to accept or reject input: `stopProcessGroup` signals a process group it started; `sayWhy` formats a line; the poll's `check-failed` arm keeps its decision and adds a print; the guard's detectors classify this repository's own test sources. The criteria classifier matched no phrase.

### Maintainability — PASS

Tests cover each new behaviour (Record 2). One misplaced doc comment (CR-1). The guard reads test source, so a new test that reaches a document some other way has to be listed by hand.

---

## Code Review

Advisory unless blocking resolves to true (`code_review_blocking=true` in this run; only `bug` + `high` confidence is promoted).

**Correctness bugs (0):** none.

**Cleanups (1):**

- `shared/resources/ci-tree-equivalence.js:1445` — CR-1 (low/high): `sayWhy` and its comment sit between `run()`'s doc comment and `run()`, so that comment no longer documents `run()` → move `sayWhy` above it.

Nothing promoted to `top_issues`.

---

## Regression Testing

- Full `ci` on the LAN server and CI on the PR head: PASS.
- `spawnCheck`'s second user, `finalise-rerun-at-head`: its tests are in the full run: PASS.
- The existing timeout and signal tests (`SEC-1`, `SEC-1b`, `CR2-7`): PASS.

---

## Test Artifacts

### Files Reviewed

`shared/resources/ci-tree-equivalence.js`, `shared/resources/finalise-ci-poll.sh`, their test file, `tests/docs-check-coverage.test.js`, `package.json`, `skills-config.yaml`, `docs/reference/configuration.md`, `CHANGELOG.md`, the three `SKILL.md` files, `evals/shared/tests/finalise-6c-head-read.test.mjs`.

### Test Commands Executed

See Records 1-3.

### Coverage Report

No coverage tool is configured in this repository.

---

## Recommendations

### Immediate Actions (Blocking)

None.

### Short-term Actions (Non-Blocking)

1. Move `sayWhy` above `run()`'s doc comment (CR-1).

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: All eleven success criteria have evidence at this head; no correctness bug found.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**Next Steps**: PR conformance review (5c).
