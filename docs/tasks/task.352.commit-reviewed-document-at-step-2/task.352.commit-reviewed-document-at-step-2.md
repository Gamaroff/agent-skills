---
id: task.352
title: "Commit the reviewed document with its review report at the end of Step 2"
type: task
description: "Make the review stamp portable: the develop pipelines commit the task or story document together with its review report at the end of Step 2, before Step 3 edits it, so the reviewed_blob stamp names a reachable blob in every clone, not only the one that ran the review."
tags: [develop-task, develop-story, review, criteria-drift, reviewed-blob, observation-193]
category: infrastructure
status: accepted
priority: Medium
risk_level: low
created: 2026-12-03
updated: 2026-12-05
assignee: Claude
estimated_effort_hours: 4
github_issue: 1018
completed_date: 2026-12-05
pr_number: 1030
---

# Technical Task: Commit the reviewed document with its review report at the end of Step 2

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.352.review.1.commit-reviewed-document-at-step-2.md` implemented 2026-12-05
**GitHub Issue**: [#1018](https://github.com/Gamaroff/agent-skills/issues/1018)

> Detailed implementation guide: [task.352.plan.commit-reviewed-document-at-step-2.md](task.352.plan.commit-reviewed-document-at-step-2.md)

---

## 1. Overview

The develop pipelines commit the task or story document together with its review report at the end of
Step 2, before Step 3 edits the document. The `**reviewed_blob:**` stamp then names a blob that a
commit reaches. A push carries it, and QA's criteria drift check reads the document exactly as
reviewed in every clone.

**Scope:** `develop-task` and `develop-story` Step 2, through the shared step document and one small
engine that makes and checks the commit.

**Key deliverables:**

- `shared/resources/commit-reviewed-doc.sh`. It commits exactly the document and the newest review
  report, only when the document still hashes to the report's stamp, and then checks that the
  commit's copy of the document is the stamped blob.
- A Step 2 section in `develop-pipeline-step-2-review.md` that runs the engine after a review and
  logs its `reason`.
- A test that runs the pipeline's real order in a fresh `git clone` and gets base `reviewed-blob`.

**Expected outcome:** the drift check no longer depends on a loose object that a push cannot carry
and gc prunes.

## 2. Motivation

### Current problems

- **The stamp resolves only in the clone that ran the review.** PR #1016 (merge `c861dc33c`) made
  `record-reviewed-blob.js` store the reviewed bytes with `git hash-object -w`
  (`shared/resources/record-reviewed-blob.js:123`, the `hash-object", "-w"` call). That object is
  loose and unreachable. A push does not send it, so another clone or a later CI reader falls back to
  the review commit.
- **gc prunes it.** An unreachable loose object is eligible for pruning after `gc.pruneExpire`
  (two weeks by default). A long-running task, or a QA re-entry after a pause, can lose the base in
  the very clone that made it.
- **The fallback is the wrong base by construction.** In both pipelines Step 4 commits the review
  report apart from the document. The document is first committed only after Step 3 has edited it.
  The fallback, the commit that added the report (`shared/resources/criteria-drift.js:291`,
  `reportCommit`), therefore holds the pre-review document, and every criterion the review added
  reads as unapproved drift. This happened on tasks 327, 334 and 315 (observation #193). Each time QA
  rebuilt the reviewed bytes by hand.
- **Readers act on the verdict.** `/finalise` fails every unapproved `added` or `reworded` criterion
  (`shared/resources/finalise-dod-ac-prompt.md:62`, the amendment rule). A false drift is a false
  FAIL.

### Benefits

- The stamp names a reachable blob, so `criteria-drift.js` takes its `reviewed-blob` branch
  (`shared/resources/criteria-drift.js:319`) in any clone that has the branch.
- The `review-commit` fallback becomes exact too, because the commit that adds the report also holds
  the reviewed document (`exact: true` at `criteria-drift.js:338`).
- No more manual rebuilds of the reviewed bytes in QA.
- Nothing changes for a run that skips the review: the reused report's stamp was committed by the run
  that wrote it.

## 3. Technical Background

### Current architecture

1. **Step 2 (review).** `review-task` / `review-story` edit the document, write
   `{prefix}.review.{N}.{name}.md`, and as their last edit run `record-reviewed-blob.js`
   (`skills/review-task/SKILL.md:2260`, `skills/review-story/SKILL.md:2564`). That writes
   `**reviewed_blob:** <sha>` and, since PR #1016, stores the blob locally. Step 2 commits nothing,
   except on a blocking HALT (`shared/resources/develop-pipeline-step-2-review.md`, § Handling
   Findings: `/commit-changes` before the HALT).
2. **Step 3 (develop).** The develop loop edits the document: ticks, status `in-progress`, a Change
   Log row.
3. **Step 4 (create PR).** `/create-pr` commits the work item's directory and code. The
   implementation report's first commit belongs here and only here
   (`shared/resources/develop-pipeline-step-4-create-pr.md:213`, § "The implementation report IS
   committed here").
4. **QA, finalise.** `qa-task` (`skills/qa-task/SKILL.md:1138`), `qa-story`
   (`skills/qa-story/SKILL.md:1672`) and `/finalise` (`finalise-dod-ac-prompt.md:62`) run
   `criteria-drift.js --base-from-review`. `resolveBase` tries the stamp's blob, then the commit that
   added the report, then the merge-base.

### Target architecture

Steps 1, 3, 4 and the readers are unchanged. Step 2 gains one action after the review, and before
§ Post Review Outcome to Tracker Issue:

- Run `commit-reviewed-doc.sh --doc <document> --report <newest review report>`.
- The engine reads the stamp through `review-report-freshness.js` (`reportReviewedBlob`). It is the
  same reader `record-reviewed-blob.js` uses, so writer and committer cannot disagree about the
  line.
- It commits only when the document's current hash equals the stamp. If they differ, something
  edited the document after the review, and committing would give that later text the reviewed
  name. Then it commits nothing and answers `stale-stamp`.
- It stages exactly the two paths, never the implementation report, which belongs to Step 4.
- After the commit it checks that `git rev-parse HEAD:<document>` equals the stamp.
- It is non-blocking, like the stamp itself: every outcome exits 0, and only a usage error exits 2.
  The cost of a missing commit is today's fallback, not a halt.

**Reasons** (one `--json` object, the same shape as the other engines):

| reason | meaning | Step 2 action |
| --- | --- | --- |
| `committed` | both paths committed; `HEAD:<doc>` is the stamped blob | log the commit SHA |
| `already-committed` | `HEAD` already holds both, the document as the stamped blob | log; nothing to do (a resume) |
| `stale-stamp` | the document no longer hashes to the stamp | log as an Issue; continue |
| `no-stamp` | the report carries no `reviewed_blob` line | log; continue |
| `no-report` / `no-doc` | an input is missing | log; continue |
| `git-failed` | the document is not inside a git repository, or a git read failed (the name `record-reviewed-blob.js` uses) | log as an Issue; continue |
| `commit-failed` | `git commit` exited non-zero (a hook refusal) | log git's output as an Issue; continue |
| `unverified` | committed, but `HEAD:<doc>` is not the stamp | log as an Issue; continue |

**Existing mechanisms (§ 3.5, obs #103).** Three already exist, and the new one sits beside them:

- `record-reviewed-blob.js` writes the stamp and stores the blob. It is unchanged; the new engine
  reads its line.
- `criteria-drift.js` `resolveBase` reads it. It is unchanged; this task makes its first branch
  succeed in other clones.
- `/commit-changes` is the general committer. It is not used here because this commit needs exactly
  two paths, a precondition (the stamp matches) and a post-check (`HEAD:<doc>` is the stamp), and
  `--scope` cannot express the last two. The pre-commit hook (`.githooks/pre-commit`) still runs.

**Why not commit inside `review-task` itself.** A standalone `/review-task` run is often on
`develop`, or on a branch the user has not chosen. A review skill that commits there is the obs #188
hazard, documents riding into an unrelated PR. The pipelines know they are on the work item's own
branch: Step 1 cut it.

**Out of scope, with reason:** `develop-bug`. `review-bug` stamps too, but no bug-mode reader runs
`criteria-drift.js` (`grep -rln criteria-drift skills/develop-bug/` returns nothing). A bug report
has no criteria list.

## 4. Scope

**In scope**

- ✅ `shared/resources/commit-reviewed-doc.sh` (new engine) and its test.
- ✅ `shared/resources/develop-pipeline-step-2-review.md`: a new section after § Handling Findings.
- ✅ Bundled copies into `develop-task` and `develop-story` (`npm run bundle`).
- ✅ The fresh-clone regression test through `criteria-drift.js`.
- ✅ CHANGELOG `[Unreleased]`.

**Out of scope**

- ❌ `develop-bug` / `review-bug` (no drift reader; see § 3).
- ❌ Standalone `/review-task`, `/review-story` runs: the user owns that commit.
- ❌ Any change to `criteria-drift.js` or `record-reviewed-blob.js` behaviour.
- ❌ Re-stamping old reports.

## 5. Breaking Changes

None. A pipeline run gains one docs-only commit on the work item's own branch, between Step 2 and
Step 4. No consumer-visible interface, flag or file name changes. The PR gains one commit, which a
squash merge folds away.

## 6. Implementation Plan

> Detailed implementation guide: [task.352.plan.commit-reviewed-document-at-step-2.md](task.352.plan.commit-reviewed-document-at-step-2.md)

### Phase 1: The engine (Risk: Low)

Files: `shared/resources/commit-reviewed-doc.sh`, `shared/resources/tests/commit-reviewed-doc.test.mjs`

- [x] Parse `--doc`, `--report`, `--json`. An unknown flag or a missing value is `usage`, exit 2.
- [x] Read the stamp with `review-report-freshness.js` (`reportReviewedBlob`) via `command node`.
- [x] Hash the document in its own repository (`git -C <dir> hash-object`) and compare it with the
      stamp. A mismatch is `stale-stamp` and nothing is staged.
- [x] `already-committed` when `git diff --quiet HEAD -- <doc> <report>` holds and `HEAD:<doc>` is the
      stamp.
- [x] `git add -- <doc> <report>` then `git commit -m "docs(<id>): review — reviewed document and report"`.
      Only these two paths are passed: nothing else is staged even when other files are dirty or
      already staged. The commit uses `git commit -- <doc> <report>` so a pre-staged unrelated path is
      not swept in.
- [x] Post-check `git rev-parse HEAD:<rel-doc>` against the stamp: `committed` or `unverified`.
- [x] Every reason exits 0, and only `usage` exits 2.

Dependencies: none.

### Phase 2: Wire it into Step 2 (Risk: Low)

Files: `shared/resources/develop-pipeline-step-2-review.md`

- [x] Add § "Commit the Reviewed Document" after § Handling Findings and before § Post Review Outcome
      to Tracker Issue. It runs on every path that proceeds to Step 3, whether the review ran this run
      or a current report was reused: on a resume the engine answers `already-committed`, and an
      unstamped legacy report answers `no-stamp`. A blocking HALT does not reach it.
- [x] Spell the call as `.agents/skills/{develop-task|develop-story}/references/commit-reviewed-doc.sh`
      in a fenced block, so the bundler reaches the engine from both skills (a bare `{placeholder}`
      spelling reaches nothing and `bundle:check` reports `UNREACHED`), and so a test can extract and
      run the shipped block (Phase 3).
- [x] The block uses no `find` or glob: the report path is the value Step 2 already resolved, so
      `evals/shared/tests/optional-file-lookups.test.mjs` (which pins the section's two `find` lookups
      by needle) is unaffected.
- [x] Give the reason table above and the action for each reason.
- [x] State that the implementation report is not staged, citing Step 4's rule.

Dependencies: Phase 1.

### Phase 3: The fresh-clone regression and the bundle (Risk: Low)

Files: `shared/resources/tests/criteria-drift.test.mjs`, the bundled copies, `CHANGELOG.md`

- [x] Test (fresh clone): run the review, stamp, the engine, Step 3 ticks, then a Step 4-style commit of the
      document. Push to a bare remote, `git clone` it fresh, and run `criteria-drift.js
      --base-from-review` in the clone. Expect base `reviewed-blob` and `clean`.
- [x] Test: extract the fenced `commit-reviewed-doc.sh` block from the shipped
      `develop-pipeline-step-2-review.md` (`extractBlocks` from `qa-execute-snippets.mjs`), substitute
      `DOC` and `REPORT` in a temp repository, run it, and expect `committed`. This is the only test
      that holds the Step 2 call itself; the engine tests call the engine directly.
- [x] `npm run bundle`; `npm run bundle:check` passes.
- [x] CHANGELOG `[Unreleased]` Fixed entry citing (task 352) and obs #193.

Dependencies: Phases 1 and 2.

## 7. Files Summary

**Core implementation**

1. ✅ `shared/resources/commit-reviewed-doc.sh` (new): commits the reviewed document with its report.
2. ✅ `shared/resources/develop-pipeline-step-2-review.md`: the new Step 2 section.

**Tests**

3. ✅ `shared/resources/tests/commit-reviewed-doc.test.mjs` (new): one case per reason, under bash and zsh.
4. ✅ `shared/resources/tests/criteria-drift.test.mjs`: the fresh-clone regression.

**Generated (by `npm run bundle`)**

5. ✅ `skills/develop-task/references/commit-reviewed-doc.sh`, `skills/develop-story/references/commit-reviewed-doc.sh`
6. ✅ `skills/develop-task/references/develop-pipeline-step-2-review.md`, `skills/develop-story/references/develop-pipeline-step-2-review.md`

**Documentation**

7. ✅ `CHANGELOG.md`

**Not edited:** `record-reviewed-blob.js`, `criteria-drift.js`, `review-*/SKILL.md`, `develop-bug`.

## 8. Testing Strategy

**Unit (engine).** `node --test shared/resources/tests/commit-reviewed-doc.test.mjs`, each case in a
temp repository removed with `t.after` (obs #137):

- one case per reason in the § 3 table;
- a dirty unrelated tracked file and a pre-staged unrelated file both stay out of the commit;
- the implementation report beside the document stays out;
- the engine invoked from a cwd outside the repository still commits in the document's repository;
- both shells: run under `bash` and `zsh` (the shell matrix the repository's shell engines use).

**Integration.** The fresh-clone test in `criteria-drift.test.mjs`, the pipeline's real order end to
end, and the extracted-block test that runs the Step 2 call as shipped.

**Tests that already read the Step 2 document (found with `git grep -l "step-2-review"`).** Run each
after Phase 2: `evals/shared/tests/optional-file-lookups.test.mjs`,
`evals/shared/tests/transition-protocol-parity.test.mjs`,
`evals/develop-task/protocol/step-contract.test.mjs`, `evals/develop-story/protocol/step-contract.test.mjs`,
`evals/develop-task/protocol/pipeline-shape.test.mjs`, `evals/develop-story/protocol/pipeline-shape.test.mjs`,
`shared/resources/tests/review-report-freshness.test.mjs` and
`shared/resources/tests/pipeline-answers-docs.test.mjs`. None pins the new section; the run confirms
it. The engine uses no `mktemp` (`mktemp-template-portable.test.mjs`) and takes the id from
`doc-id.js` (`.id`, which reads `task.352` for this task), so `tests/doc-id-chokepoint.test.js` stays
green.

**Mutation list** (each must turn a named test red):

- Drop the stamp comparison: `stale-stamp` case red, because it commits an edited document.
- Stage the directory instead of the two paths: the unrelated-file and implementation-report cases
  red.
- Skip the commit, so nothing reaches the clone: the fresh-clone case red, because the base falls back
  to `review-commit` with `added` unapproved.
- Drop the post-check: `unverified` case red.
- Remove the engine call (or the whole section) from the Step 2 document: the extracted-block test red.

**Performance.** Not applicable: one `git commit` per run, no bound to meet.

## 9. Success Criteria

### Functional

- [x] In a fresh `git clone` of a branch that ran Step 2 then Step 3, `criteria-drift.js
      --base-from-review` answers base `reviewed-blob` and `clean` for criteria the review added
      (Phase 3 test).
- [x] `commit-reviewed-doc.sh` returns each reason in the § 3 table for its stated input, and stages
      no path other than the document and the report (Phase 1 tests).
- [x] A document edited after its stamp is not committed (`stale-stamp`).
- [x] The Step 2 call, extracted from the shipped `develop-pipeline-step-2-review.md` and run in a
      temp repository, commits the document and report (`committed`). Held by the extracted-block test
      (Phase 3).

### Performance

- [x] Not applicable: no bound to meet.

### Code quality

- [x] Every mutation in § 8 turns its named test red. The red run is recorded in the QA report.
- [x] `npm run validate -- skills/develop-task/`, `npm run validate -- skills/develop-story/` and
      `npm run ci:fast` pass.
- [x] `npm run lint:shell` passes on the new engine.

### Migration

- [x] `npm run bundle:check` passes (bundled copies current).
- [x] CHANGELOG.md `[Unreleased]` entry cites (task 352).

## 10. Risk Assessment

**HIGH:** none.

**MEDIUM**

1. **The pre-commit hook refuses the commit.**
   - Probability: Low. Impact: Medium (no commit, so today's fallback).
   - Mitigation: `commit-failed` is logged as an Issue with git's output, and the run continues. The
     hook's refusal is the signal to read, not to bypass. Never `--no-verify`.
2. **A step later than Step 2 assumes the branch's first commit is Step 4's.**
   - Probability: Low. Step 4's rule is about the implementation report's first commit, which this
     commit does not touch.
   - Mitigation: grep the Step 3–8 documents and resume logic for `rev-list --count` /
     `first commit` before Phase 2. Today it returns only Step 4:140 and :213, both about the
     implementation report.

**LOW**

1. **One extra commit per PR.** Informational; a squash merge folds it.

## 11. Rollback Plan

**Immediate rollback (< 1 hour)**

- Triggers: a Step 2 HALT or a Step 4 failure traced to the new commit.
- Steps: revert the PR's merge commit on `develop`; `npm run bundle`; commit.
- Validation: `npm run bundle:check` and `npm run ci:fast` pass; a pipeline run commits nothing at
  Step 2.

**Partial rollback**

- When the engine is sound but the Step 2 call misfires, remove only the § "Commit the Reviewed
  Document" section. The engine is then unreferenced and `bundle:check` reports it `UNREACHED`;
  `git rm` its copies.

**Forward fix**

- For a wrong `reason` or a missing log line, fix forward: every outcome is already non-blocking.

**Rollback triggers**

- Critical: any pipeline HALT caused by Step 2's commit.
- Non-critical: a `stale-stamp` or `commit-failed` logged where none is expected. Fix forward.

## Implementation Summary

`shared/resources/commit-reviewed-doc.sh` commits the reviewed document and its newest review report
while the document still hashes to the report's stamp, and checks that `HEAD:<document>` is the
stamped blob. Step 2 of both pipelines calls it from a new § "Commit the Reviewed Document", reached
from § Handling Findings and from § If Skipping. `commit-reviewed-doc.test.mjs` holds 25 cases (each
reason, containment, a foreign cwd, bash and zsh, and the Step 2 block extracted from the shipped
document); `criteria-drift.test.mjs` holds the fresh-clone test and its control, which reads
`review-commit` with unapproved drift when the commit is absent. Five mutations were each run and each
turned its named test red: the stamp comparison, staging more than the two paths, skipping the commit,
the post-check, and the Step 2 call. The fast gate passed on the LAN server (9561 passed, 0 failed, 3
skipped). **Completion date:** 2026-12-05. **Deferred work:** none at implementation; two low QA findings were carried later, see `## Deferred Work`.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-05
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.352.qa.4.commit-reviewed-document-at-step-2.md](./task.352.qa.4.commit-reviewed-document-at-step-2.md) (cycle 4; earlier: [qa.3](./task.352.qa.3.commit-reviewed-document-at-step-2.md), [qa.2](./task.352.qa.2.commit-reviewed-document-at-step-2.md), [qa.1](./task.352.qa.1.commit-reviewed-document-at-step-2.md))
- **Gate File**: [task.352.gate.4.commit-reviewed-document-at-step-2.yml](./task.352.gate.4.commit-reviewed-document-at-step-2.yml) (earlier: [gate.3](./task.352.gate.3.commit-reviewed-document-at-step-2.yml), [gate.2](./task.352.gate.2.commit-reviewed-document-at-step-2.yml), [gate.1](./task.352.gate.1.commit-reviewed-document-at-step-2.yml))

### Test Coverage Summary
- **Tests Executed**: 54
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Cycle 1 found the Step 2 block's unguarded script-path placeholder (T352-QA-1), a missing `jq` making `--json` print nothing (T352-QA-2) and a dash-leading relative path (T352-QA-3); all three were fixed and re-proved by reverting each. Cycle 2 reproduced two medium findings and one low in the same engine file: the work item id is still read through `jq`, so with `jq` absent the commit is made as `docs(work-item)` (T352-QA-4); a `jq` that is present but fails prints nothing (T352-QA-5); and `CDPATH` misdirects a relative path (T352-QA-6). The fix is one move, removing `jq` from the engine. Cycle 3 closed those and reproduced two more: a hook output over about 128 KB degraded the `--json` answer to the reason alone (T352-QA-7), and a host global `core.hooksPath` turned four tests red (T352-QA-8). Both were fixed (the values reach `node` on stdin; the fixture sets `core.hooksPath` locally). Cycle 4 reproduced no medium or high finding and two low ones, carried to the gate's `recommendations.future` by the Cosmetic-residue exit (T352-QA-9, T352-QA-10); the gate is PASS.

## Deferred Work

- **T352-QA-9** (LOW) — carried to gate 4 `recommendations.future` (route 2b, cycle 4): `emit` prints a second, degraded JSON line when `node` prints its object and then exits non-zero (reproduced with a stub only)
- **T352-QA-10** (LOW) — carried to gate 4 `recommendations.future` (route 2b, cycle 4): the Step 2 block's `ENGINE` path is relative to the working directory, so another directory exits 127 with no JSON

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.352.qa.4.commit-reviewed-document-at-step-2.md`
**Gate File**: `task.352.gate.4.commit-reviewed-document-at-step-2.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** All 10 success criteria met (#7 to #9 graded from CI reading 1)
✅ **Tests:** 33 engine tests and 21 criteria-drift tests, run per PR by `npm test`; every § 8 mutation turned its named test red
✅ **PR Review:** PR #1030, Step 5c verdict APPROVE (`task.352.pr-review.1.commit-reviewed-document-at-step-2.md`)
✅ **Documentation:** Step 2 section added to the shared step document, bundled into both pipelines; CHANGELOG cites (task 352)
✅ **Security Review:** PASS — the stale-stamp guard was probed (4 executed, 0 reproduced)
⚠️ **Compliance Review:** NOT_APPLICABLE — internal developer tooling
✅ **CI:** reading 1 SUCCESS at `94cbf2fc70d8`

**Detailed Verification Log:** See `task.352.dod.1.commit-reviewed-document-at-step-2.md` for complete verification evidence and timestamps.

**Task marked as ACCEPTED on:** 2026-12-05
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-03 | 1.0     | Initial draft — portable follow-up to observation #193 (after PR #1016)     | create-task |
| 2026-12-05 | 1.1     | Review passed (8/10) — added the extracted-block test for the Step 2 call, the `git-failed` reason, and the list of tests that read the Step 2 document | review-task |
| 2026-12-05 |         | Status → ready-for-development                                              | review-task |
| 2026-12-05 |         | Implemented — 11 files (1 engine, 1 doc section, 2 test files, 2 bundled engine copies, 2 bundled doc copies, CHANGELOG, task docs), 27 tests added | develop |
| 2026-12-05 |         | QA gate CONCERNS (90/100) — 3 findings (2 medium, 1 low) | qa-task |
| 2026-12-05 |         | QA findings fixed — gate CONCERNS (90/100), 1 iteration | qa-fix |
| 2026-12-05 |         | QA gate CONCERNS (90/100) — 3 findings (2 medium, 1 low) | qa-task |
| 2026-12-05 |         | QA findings fixed — gate CONCERNS (90/100), 2 iterations | qa-fix |
| 2026-12-05 |         | QA gate CONCERNS (90/100) — 2 findings (1 medium, 1 low) | qa-task |
| 2026-12-05 |         | QA findings fixed — gate CONCERNS (90/100), 3 iterations | qa-fix |
| 2026-12-05 |         | QA gate PASS (100/100) — 2 low findings carried to recommendations.future (route 2b) | qa-task |
| 2026-12-05 | 1.2 | DoD passed — accepted (PR #1030) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: The engine
- [x] Phase 2: Wire it into Step 2
- [x] Phase 3: The fresh-clone regression and the bundle

## References

- Observation #193 (actioned 2026-12-03): review-task stamps reviewed_blob without storing the blob.
- PR #1016 (merge `c861dc33c`): the same-clone fix, `hash-object -w`.
- `shared/resources/criteria-drift.js` `resolveBase`; `shared/resources/record-reviewed-blob.js`.

## Notes

- QA report: `task.352.qa.{N}.commit-reviewed-document-at-step-2.md`
- Bug reports: `task.352.bug.{N}.{name}.md`
- Quality gate: `task.352.gate.{N}.commit-reviewed-document-at-step-2.yml` (co-located)
