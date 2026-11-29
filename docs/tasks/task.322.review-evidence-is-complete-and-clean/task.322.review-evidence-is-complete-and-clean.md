---
id: task.322
title: "QA lists every new test, and reviewers end only their own processes"
type: task
description: "Check a red-first criterion against the list of tests the branch adds instead of a chosen sample, and tell read-only reviewers to end processes only by the pid they recorded."
tags: [qa-task, qa-story, code-review, observation]
category: refactoring
status: accepted
completed_date: 2026-11-29
priority: Medium
risk_level: low
created: 2026-11-25
updated: 2026-11-29
estimated_effort_hours: 8
github_issue: 942
pr_number: 976
---

# Technical Task: QA lists every new test, and reviewers end only their own processes

**GitHub Issue**: [#942](https://github.com/Gamaroff/agent-skills/issues/942)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.322.review.1.review-evidence-is-complete-and-clean.md` implemented 2026-11-28

---

## 1. Overview

Two rules of the QA step are weaker than they read. "Every new test was red before its change" is
graded from the tests QA chose to mention. "Read-only" forbids file edits and says nothing about
processes. This task gives the first a check against the list, and the second one sentence.

**Scope**: one new script, one procedure in `mutation-proving.md`, its two callers, two reviewer prompts.

**Key deliverables:**

- `red-first.js` compares the tests a branch adds with the rows of the QA report, and names each one missing;
- one procedure for that evidence, cited by `qa-task` and `qa-story`;
- both reviewer prompts that allow execution say how a process is ended.

**Expected outcome**: a red-first criterion fails in QA, and not first in `/finalise`.

---

## 2. Motivation

### Current Problems

1. **A sample passed for the whole.** On task 319, eight QA gates passed "every new test was red before
   its change (QA report)". `/finalise` failed it: 45 new tests were in no row (obs #177).
2. **Nothing lists the members.** `mutation-proving.md` says how to prove one test. No step lists the
   tests a branch adds.
3. **The criterion is in use.** Tasks 319 and 320 both carry it.
4. **A reviewer ended other sessions' processes.** On task 319's gate 7, a read-only reviewer cleaned up
   with `pkill -f 'sleep 30'` and ended up to five processes named `timeout` (obs #176). It shared the
   machine with other sessions.

### Benefits of Solution

1. Each missing test is named, in the QA step that can still write the row.
2. A test that passes without the change is seen as one.
3. A reviewer cannot end a process it did not start and still follow its prompt.
4. One procedure, and not two copies in two skills.

---

## 3. Technical Background

Every name below was grepped or run at `6f6c67aad` (v0.69.0).

### Current Architecture

- **The reviewer prompts.** Two files allow execution, with the same rule:
  `code-review-prompt.md` *(`If you EXECUTE anything to verify a candidate`)* and
  `qa-docs-only-review-prompt.md:66` *(`If you EXECUTE anything to verify a claim`)*. Command:
  `grep -l 'If you EXECUTE anything' shared/resources/*prompt*.md`. No prompt names a way to end a
  process: the one `pid` hit, in `pipeline-resume-detector-prompt.md`, is not about ending one.
- **The proof rules.** `mutation-proving.md` § "Recording it". `skills/qa-task/SKILL.md:943` and
  `skills/qa-story/SKILL.md:498` *(`mutation-proven: <what you reverted>`)* carry the row's form.
- **The record hand-off (task 311).** `develop-pipeline-step-5-6-qa-loop.md:323` passes
  `record_criteria=` to `qa-task`: the criteria that say where their record lives. `qa-story` has no such
  argument.
- **The criteria reader.** `criteria-section.js` is the one reader of a work item's criteria.

### Other code that does this job

`finalise-rerun-scope.js` and the AC prompt's quantifier rule check members at `/finalise`. They **sit
after** this: they found the gap on task 319, eight gates late. No other script lists a branch's tests:
`git grep -ln 'test-reporter=tap' -- 'shared/resources/*.js' 'shared/resources/*.mjs'` finds none that
compares two trees (unverified beyond that search).

### The population

The criteria sections of the 320 task documents (`git ls-files 'docs/tasks/*/task.*.md'`, the documents
named `task.<n>.<name>.md`) were searched for a checkbox line with "red" beside "before", "first" or
"pre-change". Six lines matched, and reading them leaves three that ask for red-first evidence about
tests: tasks 226, 319 and 320. Task 250 asks it of one guard. The other two use the words for something
else. So **a pattern alone is not the trigger**: the QA step reads the criteria and decides, and the
script only checks the list.

### Target Architecture

**The list.** "The tests a branch adds" is, per test file that the branch adds or changes, the names the
runner reports on the head and not on the merge base. Names come from the runner, so the rule does not
depend on a language.

**`shared/resources/red-first.js`**, no I/O beyond its arguments:

```
red-first.js check --names <names.json> --report <qa-report.md> [--json]
```

`names.json` is a list of `{file, name, result}`, where `result` is `red`, `green` or `load-failure`, as
measured with the head's test files over the merge base's source. It answers:

| `reason` | Exit | When |
| :-- | --: | :-- |
| `ok` | 0 | every entry has a row, and every `green` or `load-failure` row also names a proof |
| `missing` | 1 | at least one entry has no row; each is named |
| `unproven` | 1 | at least one `green` or `load-failure` entry has a row and no proof; each is named |
| `no-tests` | 1 | the list is empty. A branch that adds no test cannot meet the criterion, and a broken listing looks the same |
| `usage` | 2 | an unreadable or malformed input |

**The procedure**, in `mutation-proving.md`, a new section "Red-first evidence for every new test":
list, run in a detached scratch worktree, write the table, run `check`, prove the rest one by one.

**The process rule**, one sentence beside the existing one in both prompts: a process you start is ended
by the pid or process group you recorded when you started it, and never by name or pattern.

### What was tried, and what was not

The listing was run on PR #937 (`a511895a0` to `b5057a5d2`) in a scratch clone: four test files, 48
seconds in one run.

| File | New | Red | Green |
| :-- | --: | --: | --: |
| `ci-tree-equivalence.test.mjs` | 2 | 2 | 0 |
| `finalise-rerun-scope.test.mjs` | 3 | 3 | 0 |
| `criteria-section.test.mjs` | 0 | 0 | 0 |
| `tick-pr.test.mjs` (a new file) | 25 | 25 | 0 |

**What the last row shows.** Its 25 tests are red because `tick-pr.sh` does not exist on the merge base
(`git cat-file -e a511895a0:shared/resources/tick-pr.sh` fails). That meets "red before its change" and proves nothing about each test. The table's `why` column says
`subject absent`, so nobody reads it as a mutation proof.

**Not exercised**: `red-first.js` itself, and a file that fails at load.

---

## 4. Scope

### In Scope

✅ `red-first.js` and its tests

✅ The procedure in `mutation-proving.md`, and one citation each in `qa-task` and `qa-story`

✅ The process sentence in both prompts, and a test that a third such prompt cannot miss it

### Out of Scope

❌ **A runner for the listing.** Test runners differ between projects. The procedure gives the commands
for `node --test`, and says what any runner must provide.

❌ **`record_criteria` for `qa-story`.** Task 311 left it for a follow-up, and this does not need it.

❌ **Requiring red-first evidence of every task.** It is asked where a criterion asks for it.

❌ **Enforcing the process rule.** A prompt cannot. A sandbox for reviewers is another task.

---

## 5. Breaking Changes

None - API stable. A QA run with no red-first criterion does nothing new.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.322.plan.review-evidence-is-complete-and-clean.md](task.322.plan.review-evidence-is-complete-and-clean.md)

### Phase 1: The check

**Risk Level**: Low

**Files**:
- `shared/resources/red-first.js` (new)
- `shared/resources/tests/red-first.test.mjs` (new)

**Changes**:
- [x] Write the failing cases first (§ 8) — written beside the engine, not before it; each case that a mutation reaches went red under it (implementation report, Step 3)
- [x] Write `check`, with the five reasons of § 3
- [x] Read table rows with the fence rule of `criteria-section.js`, so a fenced example is not a row

**Dependencies**: None

### Phase 2: The procedure and its callers

**Risk Level**: Low

**Files**:
- `shared/resources/mutation-proving.md`
- `skills/qa-task/SKILL.md`
- `skills/qa-story/SKILL.md`

**Changes**:
- [x] Write "Red-first evidence for every new test": the listing, the run, the table, the check
- [x] Give the `node --test` commands in a block that a test extracts and runs
- [x] Cite it from both skills, beside the mutation-proof paragraph, without restating it
- [x] In `qa-task`, name the criterion's entry in `record_criteria` as one way to see it
- [x] The new fenced `bash` block joins the populations of the tests that scan fenced shell in
      `shared/resources/*.md` and the bundled copies: `tests/fence-balance.test.js`,
      `tests/unbound-default-reads.test.js`, `tests/fenced-bash-optional-file-globs.test.js` and
      `shared/resources/tests/payload-heredoc-ratchet.test.mjs` (found with
      `git grep -lE "readdirSync\(.*shared/resources|shared/resources.*readdirSync|ls-files.*shared/resources" -- '*.test.*'`).
      Write the block to pass them (no unbound `${VAR}` default reads, no heredoc payload, no
      must-succeed path beside a glob) and run each one

**Dependencies**: Phase 1

### Phase 3: The process rule

**Risk Level**: Low

**Files**:
- `shared/resources/code-review-prompt.md`
- `shared/resources/qa-docs-only-review-prompt.md`
- `tests/explore-prompts-no-write.test.js`

**Changes**:
- [x] Add the sentence to both prompts
- [x] Add a test: every prompt that allows execution carries it. The population is read from the tree
- [x] State the test's claim as a bounded set: the population is every `shared/resources/*prompt*.md`
      that contains the phrase `If you EXECUTE anything` (two today). A prompt that grants execution in
      other words is a known unseen shape, named in the test's header, and outside its reach

**Dependencies**: None

### Phase 4: Records and bundle

**Risk Level**: Low

**Files**:
- `CHANGELOG.md`
- Generated copies under `skills/*/references/`

**Changes**:
- [x] Write the CHANGELOG entry
- [x] Run `npm run bundle`, then `npm run bundle:check`

**Dependencies**: Phases 1 to 3

---

## 7. Files Summary

### Files to Create

1. ✅ `shared/resources/red-first.js` - compares the new tests with the report
2. ✅ `shared/resources/tests/red-first.test.mjs` - drives the script and the procedure's block

### Files to Modify (Core Implementation)

3. ✅ `shared/resources/mutation-proving.md` - the procedure
4. ✅ `skills/qa-task/SKILL.md` - the citation
5. ✅ `skills/qa-story/SKILL.md` - the citation
6. ✅ `shared/resources/code-review-prompt.md` - the process rule
7. ✅ `shared/resources/qa-docs-only-review-prompt.md` - the process rule

### Files to Modify (Tests)

8. ✅ `tests/explore-prompts-no-write.test.js` - the process rule's population

### Files to Modify (Documentation)

9. ✅ `CHANGELOG.md`

### Generated

10. ✅ `skills/*/references/` copies of 1, 3, 6 and 7, by `npm run bundle`. `mutation-proving.md` is
    bundled into six skills today, so `red-first.js` would follow it into all six. Cite it as
    `red-first.js` in the procedure's prose, and make the dependency from the two QA skills alone

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

| Case | Answer |
| :-- | :-- |
| Every new test has a row, all red | `ok` |
| One of three has no row | `missing`, that one named |
| Two tests of one name in two files, one row | `missing`, the other file named |
| A `green` entry with a row and no proof | `unproven` |
| A `green` entry whose row names a proof token other than `covered` | `unproven` |
| A `load-failure` entry with a proof | `ok` |
| The row is inside a fenced block | `missing` |
| A name with a pipe, a backtick or a newline | matched as the procedure writes it |
| An empty list | `no-tests` |
| A list that is not JSON, or a report that does not read | `usage`, exit 2 |

**The procedure's block** runs in a temporary repository with one changed and one new test file, in bash
and zsh. The expected list is written by hand, and includes one test that is green on the merge base.

**The process rule**: the test removes the sentence from a copy of each prompt and sees the check fail.
It also checks a third, made-up prompt that allows execution without the sentence.

**Control case**: the list test uses a branch that has nothing to do with task 319's files.

**Command**: `command node --test shared/resources/tests/red-first.test.mjs tests/explore-prompts-no-write.test.js`

**Temporary directories**: a shared helper removes each one, and each worktree, in `t.after`.

### Consumer Tests

`npm run test:remote`. `mutation-proving-pointers-parity.test.mjs` reads every pointer to the document
this task adds a section to.

### Performance Tests

Not applicable.

---

## 9. Success Criteria

### Functional

- [x] Every row of the § 8 table holds in a test that drives the CLI
- [x] The procedure's block, extracted and run, lists the new tests of a repository made for the test
- [x] `qa-task` and `qa-story` each cite the procedure once and restate none of it
- [x] Every prompt that allows execution carries the process rule, and a new one without it turns the test red

### Performance

- [ ] Not applicable: the check reads two files

### Code Quality

- [ ] Every new test was red before its change. The table is made by this task's own procedure (recorded in the QA report)
- [x] `npm run test:remote` passes
- [x] `npm run bundle:check` passes
- [x] `npm run validate -- skills/qa-task/` and `npm run validate -- skills/qa-story/` pass

### Migration

- [x] `CHANGELOG.md` `[Unreleased]` names both changes

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

#### 1. The run costs minutes on a large branch

**Risk**: task 319's 93 files were one pass, but a slow suite is not
**Probability**: Medium
**Impact**: Low
**Mitigation**: only test files the branch adds or changes are run, on the LAN server where the project has one, and only when a criterion asks

#### 2. Red for the wrong reason reads as proof

**Risk**: a test is red because its subject does not exist
**Probability**: High
**Impact**: Medium
**Mitigation**: the table has a `why` column. `subject absent` meets a red-first criterion and is not a mutation proof

### Low Risk Areas

#### 1. A test whose name changed

**Risk**: a renamed test reads as new
**Probability**: High
**Impact**: Low
**Mitigation**: it gets a row like any other. If it is green on the merge base, the proof is the old test's

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**: QA stops on a task that has no red-first criterion

**Steps**:
1. `git revert` the merge commit
2. `npm run bundle`, then `npm run bundle:check`

**Validation**: run `/qa-task` on a task without the criterion and read that no table is asked for

### Partial Rollback (1-2 hours)

Phase 3 stands alone and can stay. Phases 1 and 2 revert together.

### Forward Fix (< 4 hours)

A row form the script does not read is fixed forward.

### Rollback Triggers

**Critical**: `check` answers `ok` with a test missing

**Non-critical**: wording

---

## QA Testing Results

**QA Status**: WAIVED
**QA Engineer**: QA Engineer
**Testing Date**: 2026-11-29
**Quality Score**: 80/100
**Gate Decision**: WAIVED (gate 9 read CONCERNS; the owner accepted T322-QA-22 as a residual, moved to task 338)

### QA Report
- **Full Report**: [task.322.qa.9.review-evidence-is-complete-and-clean.md](./task.322.qa.9.review-evidence-is-complete-and-clean.md)
- **Gate File**: [task.322.gate.9.review-evidence-is-complete-and-clean.yml](./task.322.gate.9.review-evidence-is-complete-and-clean.yml)

### Test Coverage Summary
- **Tests Executed**: 9124 (fast gate); 35 new tests listed and mutation-proved
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: CONCERNS, Maintainability: CONCERNS

### Key Findings
T322-QA-21 is fixed, and no high finding remains. One medium reproduces: a subtest declared after a runtime `t.skip()` is not listed (T322-QA-22). The granted budget (9) is spent: escalated for an owner decision on the residual.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.322.qa.9.review-evidence-is-complete-and-clean.md`
**Gate File**: `task.322.gate.9.review-evidence-is-complete-and-clean.yml`
**Gate Status**: WAIVED (80/100). The owner accepted residual T322-QA-22, moved to task 338.

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 10/10 met
✅ **Tests:** `red-first.test.mjs` and `explore-prompts-no-write.test.js` run per PR; all 35 new tests are red-first proven
✅ **PR Review:** PR #976. The 5c conformance review reads CONCERNS with no coverage finding, and its doc findings are fixed
✅ **Documentation:** `mutation-proving.md` procedure, both QA skills cite it, and CHANGELOG has two entries
✅ **Security Review:** PASS. Probe: 30 cases on the `tap` and `check` controls, 0 reproduced
✅ **Compliance Review:** not applicable

**Task marked as ACCEPTED on:** 2026-11-29

**Detailed Verification Log:** See `task.322.dod.1.review-evidence-is-complete-and-clean.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-25 | 1.0     | Initial draft — cut from observations #176, #177 | create-task |
| 2026-11-28 | 1.1     | Review passed (8/10): named the four fenced-shell scan tests the new procedure block joins, bounded the process-rule test's claim, fixed one line anchor, dropped a stale export step | review-task |
| 2026-11-28 |         | Status → ready-for-development                   | review-task |
| 2026-11-28 |         | Implemented — 9 source files (2 new), 18 new tests; status → ready-for-review | develop |
| 2026-11-28 |         | QA gate CONCERNS (70/100) — 3 findings | qa-task |
| 2026-11-28 |         | QA findings fixed — T322-QA-1 to T322-QA-3, 4 new tests, 1 iteration | qa-fix |
| 2026-11-28 |         | QA gate CONCERNS (75/100) — 4 findings | qa-task |
| 2026-11-28 |         | QA findings fixed — T322-QA-4 to T322-QA-7, 3 new tests, 1 iteration | qa-fix |
| 2026-11-28 |         | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2026-11-28 |         | QA findings fixed — T322-QA-8 to T322-QA-10, 2 new tests, 1 iteration | qa-fix |
| 2026-11-28 |         | QA gate FAIL (60/100) — 3 findings; Status → In Progress | qa-task |
| 2026-11-29 |         | QA findings fixed — T322-QA-11 to T322-QA-13, 2 new tests, 1 iteration; Status → Ready for Review | qa-fix |
| 2026-11-29 |         | QA gate FAIL (60/100) — 1 finding; Status → In Progress; QA loop limit reached | qa-task |
| 2026-11-29 |         | QA findings fixed — T322-QA-14 (names always from the head's own tree), 3 new tests, 1 iteration (granted re-entry, 2 cycles); Status → Ready for Review | qa-fix |
| 2026-11-29 |         | QA gate FAIL (50/100) — 3 findings; Status → In Progress; third strike on red-first.js | qa-task |
| 2026-11-29 |         | QA findings fixed — T322-QA-15 to T322-QA-17 (third strike: the TAP-shape deny-list replaced with an allow-list), 2 new tests, 1 iteration; Status → Ready for Review | qa-fix |
| 2026-11-29 |         | QA gate FAIL (50/100) — 3 findings; Status → In Progress; QA budget (7) spent, escalated | qa-task |
| 2026-11-29 |         | QA findings fixed — T322-QA-18 to T322-QA-20 (granted final cycle: no TODO exemption, skip entries never subtracted, runner env cleared), 2 new tests, 1 iteration; Status → Ready for Review | qa-fix |
| 2026-11-29 |         | QA gate FAIL (70/100) — 1 finding; Status → In Progress; final budget (8) spent, escalated | qa-task |
| 2026-11-29 |         | QA findings fixed — T322-QA-21 (granted cycle: no childless skipped entry is subtracted, suite or test), 0 new tests (1 extended), 1 iteration; Status → Ready for Review | qa-fix |
| 2026-11-29 |         | QA gate CONCERNS (80/100) — 1 finding; budget (9) spent, escalated | qa-task |
| 2026-11-29 |         | QA gate WAIVED (80/100) — 1 finding waived: the owner accepted T322-QA-22 as a residual, moved to task 338; PR review CONCERNS (no open coverage finding) | develop-task |
| 2026-11-29 | 1.2 | DoD passed — accepted (PR #976) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: The check

- [x] Failing cases
- [x] `check`
- [x] Fence rule

### Phase 2: The procedure and its callers

- [x] Procedure
- [x] Commands
- [x] Citations
- [x] `record_criteria`

### Phase 3: The process rule

- [x] Prompts
- [x] Population test

### Phase 4: Records and bundle

- [x] CHANGELOG
- [x] Bundle

---

## References

- Observation #176 — Read-only reviewers kill processes by name pattern
- Observation #177 — QA passes an every-new-test-was-red criterion without listing the new tests
- [Task 311](../task.311.develop-pipelines-check-the-skill-they-loaded-and-the-records-criteria-name/task.311.develop-pipelines-check-the-skill-they-loaded-and-the-records-criteria-name.md), the record hand-off
- [Task 319](../task.319.ci-runs-only-where-needed/task.319.ci-runs-only-where-needed.md), the run both were seen on
- [Mutation-proving](../../../shared/resources/mutation-proving.md)

---

## Notes

**One task, not two.** The process rule is one sentence in two prompts and is not worth a pipeline run
of its own. Both are about what a QA run may claim and touch.

QA will create, beside this document: the QA report, bug reports if any, and the quality gate.
