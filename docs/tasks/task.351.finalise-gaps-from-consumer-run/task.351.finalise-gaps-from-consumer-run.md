---
id: task.351
title: "Close four /finalise gaps found running it in a large consumer monorepo"
type: task
description: "Fix the git ENOBUFS failures that block /finalise and the QA read-back in repositories with a large tracked-path list, give compliance findings an owner-deferral route like security probe cases have, let the probe engine model a returns-the-offending-key predicate, and remove the gh assumption from the Bitbucket-hosted finalise steps."
tags: [finalise, qa-story, probe-engine, deferral, bitbucket, consumer-feedback]
category: infrastructure
status: accepted
priority: High
risk_level: medium
created: 2026-12-03
updated: 2026-12-07
assignee: Claude
estimated_effort_hours: 24
github_issue: 1011
completed_date: 2026-12-07
pr_number: 1039
---

# Technical Task: Close four /finalise gaps found running it in a large consumer monorepo

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.351.review.1.finalise-gaps-from-consumer-run.md` implemented 2026-12-07
**GitHub Issue**: [#1011](https://github.com/Gamaroff/agent-skills/issues/1011)

> Detailed implementation guide: [task.351.plan.finalise-gaps-from-consumer-run.md](task.351.plan.finalise-gaps-from-consumer-run.md)

---

## 1. Overview

A consumer repository with about 3,400 tracked documents ran `/finalise` twice and the QA read-back three
times on one story. It surfaced four problems in the shipped skills. One is a bug that stops `/finalise`
outright, one is a missing route that ends an otherwise sound run on gaps only the owner can close, one is a
probe engine limit, and one is friction on a Bitbucket host with no `gh`. Nothing here is specific to that
repository. The vendored copies were never edited in place; patched copies ran from a scratch directory, and
this task replaces those patches with fixes in the source.

**Scope**: `shared/resources/` sources for the finalise and qa-story reference scripts (and their bundled
copies), the finalise skill's Step 0b, Step 3b and Step 8a prose, and the probe engine's JS-export adapter.

**Why one task.** The four items share a root cause (a skill written for a smaller repository than the one
that ran it) and one evidence run, and they are filed together so the evidence stays together. They are
independent and each phase ships alone. If review prefers four cards, split along the phases below.

---

## 2. Motivation

### Current Problems

1. **ENOBUFS blocks `/finalise` and the QA read-back.** `finalise-rerun-scope.js merge` exits 2 with
   `Error: spawnSync git ENOBUFS` because `git ls-files -z` printed 1,109,563 bytes, past Node's 1 MiB
   default `maxBuffer`. Without the merge there is no AC record, so Step 3c, Step 6 action 2a and the commit
   of `dod.{N}.ac.json` cannot run. `qa-read-back.js` fails the same way (seen on 3 QA cycles in the same
   run). It gets worse as a repository grows.
2. **A compliance finding cannot be deferred.** A reproduced security probe case can be deferred by the
   owner through a `deferrals.json` that `finalise-deferral-match.js` matches mechanically. A compliance
   finding has no such route. On a schema-only story the GDPR "Right to delete" check returned one low FAIL
   because erasure belongs to a later story, even though the owner had approved the deferral in writing and
   the schema fails closed. The compliance agent graded it correctly: an approved deferral makes a gap known,
   not closed. Step 8a (fix-and-recheck) did not fit either: it needs a mutation proof, which is impossible
   when the missing control is another work item's feature. The run ended on gaps and the owner merged outside
   the pipeline.
3. **The probe engine cannot model a "returns the offending key, or null" predicate.** For an exported
   predicate shaped `fn(value: unknown): string | null`, where `null` means "nothing refused" and any string
   (including `""`) means "refused", the `filename` sink reads `null` as "rejected" and feeds each case as a
   string. Every legitimate filename then read as rejected: 14 candidates executed, 5 reproduced, all five the
   instrument and not the code. With `boundary: true` there is no honest outcome: the run reads as FAIL, or
   `probes_executed: 0` takes the zero-guard FAIL, and no override format exists for a TypeScript entry.
4. **`gh` is assumed in several finalise steps.** On a Bitbucket remote with no `gh`, each needed a manual
   workaround (section 3).

### Benefits

1. `/finalise` runs to the end in a repository of any size, and the guard test stops the defect returning.
2. A story whose only open finding is an owner-approved deferral can be closed by a record the DoD reads,
   instead of a merge outside the pipeline. The deferred check is listed beside the verdict and never reads PASS.
3. A security probe on a payload-key predicate returns an honest result, so a reproduced probe means a defect.
4. Bitbucket-hosted runs need no hand-passed PR state.

---

## 3. Technical Background

### Current Architecture

**Item 1: the git helpers.** The failing stack is `git()` (`finalise-rerun-scope.js:260`) from `tracked()`
(`:297`, `git ls-files -z`) from `merge()` (`:812`). Line numbers are from the consumer run's vendored copy
(bundled from `shared/resources/`); re-measure against the source with the grep in the plan. Calls with no
`maxBuffer` found by grep across `finalise/references` and `qa-story/references`:

| File | Line | Call |
|---|---|---|
| finalise-rerun-scope.js | 260 | `git()` helper, used for `ls-files -z` and `diff --name-only -z` (the failing one) |
| criteria-drift.js | 182 | `execFileSync("git", args, …)` |
| finalise-record-preflight.js | 200 | `execFileSync("git", args, …)` |
| doc-links.js | 312 | `spawnSync("git", args, …)` |
| change-log.js | 1280 | `git show` of a whole file. **Already bounded** (64 MiB); the table was wrong, from an older vendored copy |
| qa-read-back.js (qa-story) | n/a | the same defect |

`finalise-rerun-at-head.js` already sets `maxBuffer`; its shape is the model.

**Item 2: the deferral route.** Security probe cases defer through `{ "deferrals": [ { "case", "deferred_to",
"approved_by", "approved_on" } ] }`. The approver must equal `finalise.deferralApprover` in `skills-config.yaml`;
the engine reads no configuration itself. Compliance checks come back from the compliance agent as YAML with a
`status` and `severity` and have no equivalent record.

**Item 3: the JS-export form.** The `filename` sink models a validator that returns `null` for "rejected" and
passes each case as a string. No sink models object-input payload predicates.

**Item 4: where `gh` is assumed.**

- Step 0b takes `PR_STATE` and `REVIEW_DECISION` from `gh pr view`; without `gh` they read `unknown`, and the
  preconditions engine then reports the PR as missing unless `--pr`, `--pr-state` and `--review-decision` are
  passed by hand.
- The AC agent prompt (Step 2) tells the agent to run `gh pr view`, and its amendment rule runs
  `criteria-drift.js … --base-from-review "$(gh pr view …)"`. The caller had to override both in the agent brief.
- `resolve-pr-number.sh` needs the Bitbucket credential in the environment; without it every rung prints
  "no Bitbucket credential" and the PR reads as unresolved. Step 0b could source `bitbucket-auth.sh` first, as
  Step 6 already does.

### Target Architecture

1. **Items 1:** a shared git helper with a large `maxBuffer`, or a membership test where the list is not needed
   (`git ls-files --error-unmatch`, `git cat-file -e`), used at every site above; a guard test that fails on any
   new unbounded `execFileSync("git"` / `spawnSync("git"` in `references/*.js`.
2. **Item 2 (pick one in Phase 2):**
   - extend the deferral record to compliance checks: the same JSON shape keyed by check id (for example
     `gdpr.right-to-delete`), matched by the same engine and the same configured approver; a matched check reads
     `DEFERRED`, is shown in the DoD with its task, approver and date, and never reads PASS; or
   - let Step 8a accept a documented follow-up task in place of a mutation proof when the finding is low
     severity and the control is out of the change's scope. The proof stays required for defects.
3. **Item 3 (pick one in Phase 3):** a sink for object-input predicates with a corpus of hostile and legitimate
   key names; or an adapter option on the JS-export form declaring the verdict direction (`refusal: non-null`
   versus `refusal: null`) and the argument shape (string versus object built from the case); or a documented
   override record for `entry-not-probeable` and adapter mismatch.
4. **Item 4:** every PR read in the finalise steps goes through `pr-read.sh`, the existing two-forge reader
   (`resolve-pr-number.sh` and `finalise-diff.sh` already use it), branched on `VCS` from `resolve-platform.sh`,
   never on whether `gh` is installed: `gh` cannot address a Bitbucket remote even when it is. `pr-read.sh` gains
   the PR's state and merge commit. Sourcing `bitbucket-auth.sh` before `resolve-pr-number.sh` is a no-op and is
   dropped: `pr_read` sources it itself, and it only reads the environment (review 1).

### Important Clarifications

- **The security agent returning `probes_executed: 0` is by design.** It plans the probes and `/finalise` runs
  them; the counts come from the engine's record. That is not part of item 3.
- **The guardrails for item 2 are not optional.** Deferral is the owner's act, never the agent's. The approver is
  read from configuration, not from the record. An unmatched or unapproved record leaves the FAIL standing.
  The DoD lists every deferred check beside the verdict, so an accepted story cannot hide an unbuilt control.

---

## 4. Scope

### In Scope

✅ A `maxBuffer` (or membership-test) fix at every site in the table, in `shared/resources/`, re-bundled
✅ A guard test for unbounded git calls in `references/*.js`
✅ A deferral route for compliance checks, with its engine change, prose and tests
✅ A probe engine change for a returns-the-offending-key predicate
✅ A Bitbucket path for Step 0b and the AC agent's `gh pr view` calls

### Out of Scope

❌ Editing any consumer's vendored copy (consumers pick the fixes up through `setup-consumer.sh --update`)
❌ Changing what the compliance agent grades (a deferral changes the verdict's route, not its finding)
❌ A general-purpose Bitbucket client (only the calls the finalise steps already make)

---

## 5. Breaking Changes

**None expected.** Item 1 raises a buffer limit. Item 2 adds a record and, if chosen, a Step 8a branch; a repo
that writes no compliance deferral sees no change. Item 3 adds a sink or an adapter option, so existing plans
keep their meaning. Item 4 adds a branch taken only when `VCS` is `bitbucket`; the GitHub path keeps its calls.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.351.plan.finalise-gaps-from-consumer-run.md](task.351.plan.finalise-gaps-from-consumer-run.md)

### Phase 1: ENOBUFS (ships first; it blocks every finalise run in a large repository)

**Risk**: Low. **Dependencies**: none.

- [x] Re-measure the sites with the plan's grep against `shared/resources/` and `skills/*/scripts/` (14 unbounded calls, not 6; `change-log.js` was already bounded)
- [x] Fix each site (`maxBuffer` of 256 MiB at all 14; no membership-test rewrite, to keep the change to the bug)
- [x] Add the guard test and mutation-prove it (`git-output-bounded.test.mjs`; four mutants went red, one of them on the guard alone)
- [x] Re-bundle (`bundle --check`: 129 skills, 0 problems)

### Phase 2: Compliance deferral route

**Risk**: Medium. **Dependencies**: none (Phase 1 first by priority).

- [x] Choose between the two routes in the target architecture: **route 1, extend the deferral record.** Route 2 would let a documented follow-up replace the mutation proof for every low finding, which weakens Step 8a for defects as well as for out-of-scope controls, and it records no owner approval. Route 1 reuses the audited matcher, the one record and the one configured approver
- [x] Implement the engine change (`--area`/`--check`, `complianceCheckId`), the finalise prose (new Step 3b.2) and the DoD listing (a `**Deferred**` line in the compliance section). **The route depends on name stability**: the id is derived from the compliance agent's `area` and `check` strings, and a real run already wrote "Data minimisation" where the prompt says "minimization". The compliance prompt now carries a Name rule (copy the Step 2 names verbatim); a paraphrase fails safe, to a `no-match` and a standing FAIL, never to a wrong deferral
- [x] Tests: matched, `no-match` (unlisted check), `unapproved` (wrong approver), `no-approver-configured`, usage errors, and the Step 3b.2 block executed under bash and zsh with a hostile check name; mutation-proved (the engine tests were red before the change; swapping the block's single quotes for double quotes turned the hostile-name test red in both shells, and the mutated block ran the injected command)

### Phase 2b: Render the deferred check in the compliance section (found by Phase 2's first real use)

**Risk**: Low. **Dependencies**: Phase 2 (shipped in v0.75.0).

Found 2026-12-03, on the first consumer run to use the route (one story's DoD run 3). The route worked: the matcher returned `matched` and the check moved to `deferred_checks[]`. The rendering is wrong: in `skills/finalise/SKILL.md` at v0.75.0 (line 1335) the `**Deferred**` loop sits inside Append 2, the security section, under the `{if security_result.spec_challenges or spec_questions is non-empty}` block. That is wrong twice. It is the wrong section (Step 3b.2 says the line renders under the compliance section), and it renders only when the security agent happens to return a spec challenge. Append 3, the compliance section, has no deferred loop. The run rendered the line by hand.

- [x] Move the loop into Append 3, beside the check list, outside any security conditional
- [x] Add a test that the loop sits between the `Append 3` and `Append 4` headings, and that no `deferred_checks` loop remains in Append 2. The Phase 2 prose-wiring test missed this because it asserts that the loop exists, not where
- [x] Mutation-prove it: the test was red before the move (22 pass, 1 fail, on the security append still holding `deferred_checks`). Three more mutants each went red on their own assertion: the loop wrapped in an `{if}` in Append 3 (not nested), the loop after the agent summary (precedes the summary), the loop removed from Append 3 (Append 3 carries it)
- [x] Release (`SKILL.md` is not a bundled copy, so there is nothing to re-bundle): shipped in v0.75.1

### Phase 3: Probe engine, returns-the-offending-key predicate

**Risk**: Medium. **Dependencies**: none.

Seen again 2026-12-03, same consumer story, runs 2 and 3: the corpus `filename` sink reported 5 overblocked cases against a predicate shaped `fn(value): string | null`, and the security agent said why: the predicate returns a path string when it refuses and `null` when it accepts, and the engine reads `null` as rejected. Both runs ended with the owner deferring the 5 cases to a follow-up task instead of the engine being fixed.

- [x] Choose among the three asks, and write the chosen contract in the sink or adapter's header. **Chosen (review 1): the adapter option.** Two flags on the JS-export form only, each refused (exit 2) with every other form: `--refusal null|non-null` (default `null`, today's reading; `non-null` reads any value other than `null`/`undefined`, `""` included, as a refusal) and `--input-shape string|object-key` (default `string`; `object-key` calls `fn({ [input]: <fixed value> })`, the key set as an own property so `__proto__` stays a key). Both are recorded in the run record. The `filename` sink is not changed
- [x] Add a `payload-key` corpus sink of hostile and legitimate key names (hostile: prototype-pollution keys `__proto__`, `constructor`, `prototype`; legitimate: camelCase, snake_case, kebab-case, run-together, non-ASCII, the empty key), each with a `why` and `correct` like every corpus case, and update the tests and `security-input-corpus.md` that enumerate `SINKS`
- [x] Prove it on a predicate shaped `fn(value): string | null` that returns the offending key: with `--refusal non-null --input-shape object-key` no legitimate key reads as refused, and every hostile key does; mutation: a truthiness check in place of `!== null` turns the `""`-return case red
- [x] Regression: the `filename` sink's verdicts on an existing predicate are unchanged with neither flag

### Phase 4: Bitbucket without `gh`

**Risk**: Low. **Dependencies**: none.

Seen again 2026-12-03, same consumer story, run 3, on a **merged** Bitbucket PR. Four places needed a hand route: `finalise-diff.sh` answered `unresolved` (the forge fallback is GitHub-only, and a merged PR's merge base equals its head); `resolve-pr-number.sh` refused the PR the body cites; Step 0b could not read the PR state; and Step 6c compares the PR head with the pushed head using `gh`, which cannot run on a merged PR. The hand route was the PR's merge commit for the diff, and `/pullrequests/{id}/statuses` read by key (`prs:**:develop`) for CI. Add a merged-PR route for both forges, and decide what CI reading 2 is when the PR is already merged.

- [x] `pr-read.sh` also returns `PR_READ_STATE` (`OPEN`, `MERGED`, `CLOSED`/`DECLINED`) and `PR_READ_MERGE_COMMIT` (best-effort, empty when the forge omits it), on both forges
- [x] Step 0b reads the PR state through `pr-read.sh` on both forges; the review decision stays a GitHub read (`gh pr view … reviewDecision`), and on Bitbucket reads `unknown` (unverifiable, never missing)
- [x] The AC agent prompt runs no `gh`: the caller passes the PR state and base branch it already read, and the amendment rule takes the base from that input
- [x] Step 6c reads the PR head through `pr-read.sh` instead of `gh pr view … headRefOid`
- [x] `finalise-diff.sh` merged-PR route, both forges: when the branch adds nothing to the base, the PR reads `MERGED` and its merge commit is in this checkout, the change is `git diff <merge>^1 <merge>` (`source=merge-commit`); otherwise today's answer. Implemented only for a true merge (two parents, the second the PR head): a fast-forward or rebase merge's `^1..merge` is its last commit alone, so it keeps today's answer. The route also serves a PR whose head is not in the checkout but whose merge commit is
- ~~Source `bitbucket-auth.sh` before `resolve-pr-number.sh` in Step 0b~~ — dropped (review 1): a no-op, `pr_read` sources it itself
- [x] Test with stubs for `gh` and `curl` on `PATH`, under `CI=true`: on a Bitbucket remote Step 0b resolves the PR state with no `gh` call; on a GitHub remote it makes no `curl` call
- **Deferred (review 1) to a follow-up task filed during this run:** what CI reading 2 (Step 6c) means on an already-merged PR, and the resolver's body rung on a merged PR. Both fail closed today: 6c HALTs on a head it cannot match, and the body rung refuses the PR

---

## 7. Files Summary

The list is the plan; the count is measured by `git diff --name-only origin/develop...HEAD` at the head under test.

Core Implementation:

1. `shared/resources/finalise-rerun-scope.js`, `criteria-drift.js`, `finalise-record-preflight.js`,
   `doc-links.js`, `change-log.js`, `qa-read-back.js` — Phase 1
2. `shared/resources/finalise-deferral-match.js` and the finalise skill's Step 3b.1 / Step 8a prose — Phase 2
3. `shared/resources/security-probe.mjs` (the two adapter flags), `shared/resources/security-input-corpus.mjs` and
   `security-input-corpus.md` (the `payload-key` sink) — Phase 3
4. `shared/resources/pr-read.sh`, `shared/resources/finalise-diff.sh`, `skills/finalise/SKILL.md` Step 0b and Step 6c,
   `shared/resources/finalise-dod-ac-prompt.md` — Phase 4
5. `CHANGELOG.md` `[Unreleased]` (one entry per phase; phases 1 and 2 shipped in v0.75.0 without one) and
   `docs/reference/configuration.md` (`finalise.deferralApprover` row names compliance check ids) — Migration

   As built, Phase 3 also touched `probe-boundary-rule.md` (the flags and their decline reasons) and the two
   prompts that enumerate the sinks (`finalise-dod-security-prompt.md`, `security-review-prompt.md`); Phase 4
   also added Step 3a's one PR read in `skills/finalise/SKILL.md`, which feeds the AC prompt. The follow-up is
   `docs/tasks/task.357.finalise-merged-pr-ci-and-body-rung/` with its registry row.

Tests:

6. A test per phase beside its engine (`shared/resources/tests/`, `shared/resources/*.test.sh`), plus the Phase 1
   guard test, which gains a >1 MiB case for `criteria-drift.js`'s git read (the path `qa-read-back.js` reaches).
   As built: `security-probe.test.mjs` (eight task 351 cases), `fixtures/security-probe/payload-key-control.mjs`,
   `security-input-corpus.test.mjs` (the sink's floor), `pr-read.test.sh`, `finalise-diff.test.mjs`, and
   `evals/shared/tests/finalise-preconditions.test.mjs` (Step 0b) and `finalise-6c-head-read.test.mjs` (Step 6c),
   both executed from `SKILL.md`

Generated:

7. Bundled copies under `skills/*/references/`, produced by `npm run bundle`

---

## 8. Testing Strategy

### Unit Tests

- **Phase 1**: stub the git call to return more than 1 MiB and assert the merge completes; the guard test
  fails on any new `execFileSync("git"` or `spawnSync("git"` with no `maxBuffer` in `references/*.js`
- **Phase 2**: a record naming the check and the configured approver matches; an unlisted check id returns
  `no-match`; a wrong approver returns `unapproved`
- **Phase 3**: a predicate returning `null` for "nothing refused" yields no false overblock on legitimate keys;
  a predicate returning `""` for a refused key reads refused; the two flags are refused with every other form;
  the `filename` sink's verdicts are unchanged without the flags
- **Phase 4**: on a Bitbucket remote, with stubs for `curl` (and a `gh` that records any call), the Step 0b block
  resolves the PR state with no `gh` call; on a GitHub remote it makes no `curl` call; `pr-read.sh` returns state
  and merge commit on both forges; `finalise-diff.sh` reads a merged PR's change from its merge commit, and stays
  `unresolved` when the merge commit is not in the checkout

### Mutation Proofs

Revert each behaviour and confirm the named test goes red: the `maxBuffer` option (Phase 1), the compliance
lookup (Phase 2, the matched case goes back to FAIL), the verdict-direction handling (Phase 3), the REST branch
(Phase 4). A green suite with a reverted behaviour is a failed proof.

### Commands

`command npm test`, `command npm run ci:fast`, `command npm run bundle -- --check`.

---

## 9. Success Criteria

### Functional

- [x] `finalise-rerun-scope.js merge` and `qa-read-back.js` complete on a repository whose tracked-path list
      exceeds 1 MiB, and no `references/*.js` git call is unbounded — held by `git-output-bounded.test.mjs`
      (its >1 MiB cases, including `criteria-drift.js`, the CLI `qa-read-back.js` spawns, and its guard)
- [x] A compliance check named in an owner-written record reads `DEFERRED` in the DoD, with task, approver and
      date, and never PASS; an unlisted check or a wrong approver leaves the FAIL standing
- [x] A probe on a `fn(value): string | null` predicate reports no false overblock on legitimate keys — held by the
      Phase 3 test (`--refusal non-null --input-shape object-key` over the `payload-key` sink)
- [x] `/finalise` on a Bitbucket remote with no `gh` resolves the PR state without hand-passed flags — held by the
      Phase 4 stub test of the Step 0b block

### Performance

- [x] `finalise-rerun-scope.js merge` on this repository runs within 10% of its v0.74.0 version (before the
      `maxBuffer` change): 10 paired, interleaved runs of each, the median of the per-pair ratios, with `uptime`
      recorded beside them; the measurement and its command are recorded in the QA report
- ~~The membership-test replacements do not read the whole path list into memory~~ — not applicable (review 1):
  Phase 1 made no membership-test replacement, by its own recorded choice
- [x] No extra network call is added when `gh` is present — held by the Phase 4 stub test: on a GitHub remote the
      Step 0b block makes no `curl` call

### Code Quality

- [x] `command npm test` and `command npm run ci:fast` pass
- [x] `command npm run bundle -- --check` reports 0 problems
- [x] Every new test is mutation-proved

### Migration

- [x] No consumer action is needed beyond `setup-consumer.sh --update`
- [x] The CHANGELOG records each of the four fixes (`CHANGELOG.md` `[Unreleased]`, one entry per phase)
- [x] The deferral record's new key is documented where `deferrals.json` is documented
      (`docs/reference/configuration.md`, the `finalise.deferralApprover` row)

---

## 10. Risk Assessment

### HIGH RISK

None.

### MEDIUM RISK

1. **A compliance deferral that hides an unbuilt control**
   - Probability: Low. Impact: Medium
   - Mitigation: the owner writes the record, the approver comes from configuration, the DoD lists every
     deferred check, and a deferred check never reads PASS
   - Rollback: revert Phase 2; the FAIL stands again
2. **The probe engine change alters existing plans' results**
   - Probability: Low. Impact: Medium
   - Mitigation: add a sink or an opt-in adapter option; leave the `filename` sink's behaviour unchanged
   - Rollback: revert Phase 3

### LOW RISK

1. **A raised `maxBuffer` hides a runaway output** — pick a bound, not unlimited.
2. **A Bitbucket branch drifts from the GitHub one** — one shared test per call site.

---

## 11. Rollback Plan

### Immediate Rollback (under 1 hour)

- **Triggers**: `/finalise` fails on a repository it ran on before; a bundled copy drifts from its source
- **Steps**: revert the PR; `npm run bundle`; consumers re-run `setup-consumer.sh --update`
- **Validation**: `command npm run bundle -- --check` reports 0 problems; the previous suite is green

### Partial Rollback (1 to 2 hours)

- **When**: one phase misbehaves; the phases are independent
- **Steps**: revert that phase's commit only

### Forward Fix

- **When**: a missed git call site — add the option and extend the guard test

### Rollback Triggers

- **Critical**: `/finalise` blocked in a consumer
- **Non-critical**: a documentation gap, a test that needs a wider case set

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-07
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.351.qa.1.finalise-gaps-from-consumer-run.md](./task.351.qa.1.finalise-gaps-from-consumer-run.md)
- **Gate File**: [task.351.gate.1.finalise-gaps-from-consumer-run.yml](./task.351.gate.1.finalise-gaps-from-consumer-run.yml)

### Test Coverage Summary
- **Tests Executed**: 9625
- **Phases Verified**: 5/5
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified. Two advisory findings from the diff review: CR-1, a missed recovery when a merged PR's merge commit is not in the checkout (fails closed; routed to task 357), and CR-2, a cleanup in `security-probe.mjs`. Performance 1 re-measured at this head: median ratio 1.046.

## Definition of Done - Gaps Identified — run 1 (historical, superseded by run 2 below)

**Status:** IN PROGRESS (superseded)

### QA Gate Status

**QA Report**: `task.351.qa.1.finalise-gaps-from-consumer-run.md`
**Gate File**: `task.351.gate.1.finalise-gaps-from-consumer-run.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

### Missing Criteria:

- [ ] Success criterion "Every new test is mutation-proved": about 17 of the new tests have no committed mutation record naming the test that went red (security-probe `:4664`, `:4687`, `:4701`, `:4750`, `:4794`, `:4809`, `:4826`; finalise-diff `:351`, `:382`, `:406`, `:430`; finalise-preconditions `:556`; finalise-6c-head-read 6c and Step 3a cases; `pr-read.test.sh` §8b)

### Next Steps:

- Run one mutant per listed test, each making its guard permissive or its behaviour wrong, and record the red test by name in a committed artifact
- A test that will not go red is a test defect: fix it, and the code change re-enters QA
- `#7` and `#8` (CI-state) are graded from CI on the next run; CI was still running at this reading

**Estimated Effort:** Medium (1-2 hours)

**Gap Report Generated:** 2026-12-07

**Detailed Verification Log:** See `task.351.dod.1.finalise-gaps-from-consumer-run.md` for complete verification evidence and timestamps.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.351.qa.1.finalise-gaps-from-consumer-run.md`
**Gate File**: `task.351.gate.1.finalise-gaps-from-consumer-run.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 12/12 met. #9 is now held by the committed `## Mutation proofs (criterion #9)` section of qa.1, which has 21 members, each naming its test, its mutant and the red line. #7 and #8 were graded from CI reading 1 (SUCCESS).
✅ **PR Review:** PR #1039. The host requires no review, and the Step 5c `/review-pr` verdict is APPROVE.
✅ **Documentation:** CHANGELOG `[Unreleased]` cites task 351 for every phase. The skill, reference and configuration docs are updated.
✅ **Security Review:** PASS. The probe boundary held (9 executed, 0 reproduced, 0 escapes).
✅ **Compliance Review:** NOT_APPLICABLE (internal developer tooling).
✅ **CI:** reading 1 SUCCESS on `a15c65cb3d52`, over 6 checks.

**Task marked as ACCEPTED on:** 2026-12-07

**Detailed Verification Log:** See `task.351.dod.2.finalise-gaps-from-consumer-run.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-03 | 1.0     | Initial draft | create-task |
| 2026-12-03 | 1.1     | Phase 1 done: `maxBuffer` at 14 git call sites, `git-output-bounded.test.mjs`; the `change-log.js` row of section 3 corrected (already bounded); phases 2 to 4 open | develop-task |
| 2026-12-03 | 1.2     | Phase 2 done: a failing compliance check is deferred through `deferrals.json` by `--area`/`--check`, finalise Step 3b.2 renders it `Deferred`, and the block is tested under bash and zsh; phases 3 and 4 open | Lorien Gamaroff |
| 2026-12-03 | 1.3     | Phase 2b added after Phase 2's first real use: the `**Deferred**` loop is in the security append, not the compliance one (v0.75.0, `SKILL.md:1335`); evidence added to phases 3 and 4; Progress Tracking now ticks Phase 2 | Lorien Gamaroff |
| 2026-12-03 | 1.4     | Phase 2b built: the `**Deferred**` loop moved from the security append to the compliance append of `finalise` `SKILL.md`, with a placement test, mutation-proved four ways; release still to cut | Lorien Gamaroff |
| 2026-12-04 | 1.5     | Phase 2b released in v0.75.1: its Release line and Progress Tracking row ticked; phases 3 and 4 open | Lorien Gamaroff |
| 2026-12-07 | 1.6     | Review passed (8/10) — Phase 3 contract named (adapter flags + `payload-key` sink); Phase 4 rescoped onto `pr-read.sh` and `VCS`, the no-op `bitbucket-auth.sh` bullet dropped, two merged-PR items deferred; four success criteria made gradable; CHANGELOG and configuration.md named for Migration | review-task |
| 2026-12-07 |         | Status → ready-for-development | review-task |
| 2026-12-07 |         | Phases 3 and 4 done: `--refusal`/`--input-shape` and the `payload-key` sink; `pr-read.sh` state and merge commit, Step 0b, Step 3a and Step 6c through it, the AC prompt gh-free, `finalise-diff.sh`'s merge-commit arm; the `criteria-drift.js` >1 MiB test; CHANGELOG for all four phases; configuration.md row; follow-up task 357 filed; Status → ready-for-review | develop-task |
| 2026-12-07 |         | QA gate PASS (100/100) — 0 blocking findings; 2 advisory (CR-1 routed to task 357, CR-2 cleanup) | qa-task |
| 2026-12-07 |  | DoD incomplete — 1 gap identified (mutation records) | finalise |
| 2026-12-07 | 1.7 | DoD passed — accepted (PR #1039) | finalise |
<!-- change-log-end -->

## Implementation Summary

**Completed**: 2026-12-07 (phases 3 and 4; phases 1, 2 and 2b earlier).

**Approach**: Phase 3 kept the engine's default reading and added the two adapter flags on the JS form
only, validated at both the CLI and the library boundary, recorded, and keyed into an unnamed control's
identity only when non-default, so every existing record entry keeps its file name. Phase 4 routes every
PR read in `/finalise` through `pr-read.sh`, which chooses its forge by `vcs`; the review decision stays a
GitHub read. The merge-commit arm of `finalise-diff.sh` takes only a true two-parent merge of the PR head:
a fast-forward's one-parent "merge commit" would have handed the agents its last commit alone.

**Testing**: each behaviour mutation-proved red then green: the `maxBuffer` removal in `criteria-drift.js`;
a truthiness `--refusal`; an assigned (not defined) `__proto__` key; the adapter dropped from the control
key; the merge-commit arm disabled; the one-parent guard removed; Step 0b's state read limited to GitHub;
Step 6c's head read put back on `gh`.

**Performance** (Performance 1): `finalise-rerun-scope.js merge` on this repository, v0.74.0 against head,
10 paired interleaved runs, order alternating: median per-pair ratio 0.955 (head/v0.74.0), within the 10%
bound. `uptime` load average 2.10 before and 2.09 after. Recorded in the QA report by Step 5.

**Deferred work**: task 357 (CI reading 2 on an already-merged PR; the resolver's body rung on one). Bug
mode's `finalise-dod-fix-evidence-prompt.md` still reads PR state with `gh`; it is task 357's to carry.

## Progress Tracking

- [x] Phase 1: ENOBUFS
- [x] Phase 2: Compliance deferral route
- [x] Phase 2b: Render the deferred check in the compliance section
- [x] Phase 3: Probe engine, returns-the-offending-key predicate
- [x] Phase 4: Bitbucket without `gh`

## References

- The probe deferral engine this extends: `shared/resources/finalise-deferral-match.js`
- The git call that already sets `maxBuffer`: `shared/resources/finalise-rerun-at-head.js`
- Evidence: one consumer story's DoD runs 1 and 2 and its QA cycles (finalise runs, 2026-12-03)

## Notes

- QA report: `task.351.qa.{N}.finalise-gaps-from-consumer-run.md`; gate: `task.351.gate.{N}.finalise-gaps-from-consumer-run.yml`; bugs: `task.351.bug.{N}.{name}.md`, all co-located here.
- Suggested order: Phase 1 (blocks every finalise run in a big repository), then Phase 2 (ends a run on gaps only the owner can close), then Phase 3, then Phase 4.
- The line numbers in section 3 are from a consumer's vendored copy and must be re-measured against the source before editing.
- Review 1 (2026-12-07, `task.351.review.1.finalise-gaps-from-consumer-run.md`) took three decisions without a user present, each the plan's recommended option: Phase 3 is the adapter option; Phase 4 branches on `VCS` and reads through `pr-read.sh`; CI reading 2 on a merged PR and the resolver's body rung on a merged PR are deferred to a follow-up task filed during development.

---

**Status:** Accepted
