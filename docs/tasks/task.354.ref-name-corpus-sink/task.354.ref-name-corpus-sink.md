---
id: task.354
title: "A git-ref-name sink in the security-input corpus"
type: task
description: "Add a git-ref-name sink to the security-input corpus, with hostile and legitimate cases for a value passed to git as a ref (fetch, checkout, a pull request base), so a ref-name guard such as isRefName is probed against the right model; the git-name sink models repository file paths and read that guard as present-but-inert."
tags: [security-probe, security-input-corpus, ref-name, qa-residual]
category: testing
status: accepted
priority: Low
risk_level: low
created: 2026-12-04
updated: 2026-12-06
completed_date: 2026-12-06
estimated_effort_hours: 8
github_issue: 1027
pr_number: 1036
---

# Technical Task: A git-ref-name sink in the security-input corpus

**GitHub Issue**: [#1027](https://github.com/Gamaroff/agent-skills/issues/1027)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.354.review.1.ref-name-corpus-sink.md` implemented 2026-12-06

> Detailed implementation guide: [task.354.plan.ref-name-corpus-sink.md](task.354.plan.ref-name-corpus-sink.md)

---

## 1. Overview

The security-input corpus has no sink for git ref names. Task 344's QA probed `isRefName` with the closest sink,
`git-name`, and the engine answered `present-but-inert`: `reproduced: 2`, eight legitimate cases refused. Every
one of those results was a sink-model mismatch, not a defect. `git-name` models repository-relative file paths that
are compared against patterns, so it asks the wrong questions of a function that decides whether a value may be
handed to `git fetch`, `git checkout` or `gh pr create --base`.

This task adds a sink for that second kind of guard, `git-ref-name`, with cases measured against `isRefName`, and
proves it the way task 329 proved `git-name`.

**Scope**: one sink in the corpus module, its documentation, the prompts that enumerate sinks, its tests and the
refreshed bundled copies. It does not change `isRefName`.

**Key deliverables**:

1. `git-ref-name` in `SINKS`, with hostile and legitimate cases, a floor and a description.
2. The corpus document, both prompts' sink enumerations and the boundary rule updated to name it.
3. Probe tests that hold `isRefName` against it and prove each hostile case bites.

**Expected outcome**: `security-probe.mjs --sink git-ref-name --entry 'shared/resources/pipeline-answers.js#isRefName'`
answers `engages` with nothing reproduced or overblocked, and a guard that only mirrors git's own rules answers
`present-but-inert`.

Source: task 344's QA gate 1 (`../task.344.tick-in-pr-ref-name-guard/task.344.gate.1.tick-in-pr-ref-name-guard.yml`,
`recommendations.future`, second action) and its QA report, Security section. The action was carried as `remedy:
unverified`; § 3 › Remedy check records the run.

---

## 2. Motivation

### Current Problems

1. **A ref guard reads as broken.** The probe of `isRefName` under `git-name` returned `present-but-inert`, the
   verdict that means "a control exists and a hostile input got through". The two inputs it counted were
   `skills-config.yaml`-shaped names: valid branch names, harmless to `git fetch origin <name>`. The QA report had to
   explain the verdict away in prose.
2. **Eight legitimate cases were counted as over-blocking.** They are repository paths such as `docs/c++.md` and
   `docs/archive..2026.md`. A deliberately narrow ref rule (`[A-Za-z0-9._/-]`) refuses them on purpose.
3. **The names a ref guard must refuse are not in the corpus.** A forced-refspec prefix (`+develop`) and a reflog
   form (`@{-1}`) are valid to `git check-ref-format --branch`, yet dangerous in a `git fetch` or `git checkout`
   argument. Nothing in the corpus holds them, so a guard written from git's own rules would pass every probe.

### Benefits

1. **A probe verdict that means something for a ref guard.** `engages` or `present-but-inert`, read straight.
2. **The git-valid but dangerous names are held.** A guard copied from git's rules is caught.
3. **Every ref guard in the repository can be probed**, not only `isRefName`: `git fetch`, `git checkout` and `gh pr
   create --base` are fed from several places.
4. **The sink-choice guidance stays one rule.** `path`, `git-name` and `git-ref-name` each get a one-line test.

---

## 3. Technical Background

### Current Architecture

- The sinks are `SINKS` at `shared/resources/security-input-corpus.mjs:29`, with `"git-name"` at `:34`. The case
  tables are built with `sinkCases(sink, [...])` (`:112`); `GIT_NAME` is at `:677`. `CORPUS` maps sink to cases at
  `:1282` (`"git-name": GIT_NAME` at `:1287`), and each sink's one-paragraph description sits in a second map
  (`"git-name":` at `:1386`). `renderCorpusTables()` is at `:1403`.
- The corpus test declares a per-sink floor in `FLOORS` (`shared/resources/tests/security-input-corpus.test.mjs:56`,
  `"git-name": { hostile: 17, legitimate: 9 }` at `:63`). A test fails when `SINKS` and `FLOORS` disagree, and
  another compares the document with `renderCorpusTables()`.
- The document is `shared/resources/security-input-corpus.md`: `### \`git-name\`` at `:259`, and the line "The eight
  sinks are a judgement and a ninth will be wanted." at `:429`.
- Two prompts enumerate the sinks, and a test derives the enumeration from `SINKS`, so a sink missing from either is
  red: `shared/resources/security-review-prompt.md:79` (list), `:88` (choice table), `:93` (the one-line rule);
  `shared/resources/finalise-dod-security-prompt.md:97` (entry-to-sink table), `:160` (`Sinks:` list), `:166`.
  `shared/resources/probe-boundary-rule.md:208` says what `git-name` models.
- The engine validates a case's sink against `SINKS` (`shared/resources/security-probe.mjs:694`), so a new member needs
  no engine change. The verdicts are `VERDICTS` (`:398`), decided by `computeVerdict` (`:1738-1760`).
- Task 329 added `git-name` and proved it with three tests in `shared/resources/tests/security-probe.test.mjs`:
  `:4732` (the guard engages at HEAD), `:4746` (every hostile case is reached by a mutation), `:4758` (each refusal
  removed reproduces exactly its cases, in a scratch copy under `mkdtempSync`, removed in a `finally`). The table of
  mutations is `GIT_NAME_MUTATIONS` and the source lines it removes are `IS_DOCS_LINES`, each anchored to occur
  exactly once. This task copies that shape.
- `isRefName` is `shared/resources/pipeline-answers.js:133`. It has no local `require`
  (`grep -n "require(" shared/resources/pipeline-answers.js` returns only two `node:fs` reads), so a scratch copy needs
  that one file.
- Bundled copies of the corpus: `git ls-files 'skills/*/references/security-input-corpus.*'`
  (finalise, qa-story, qa-task, review-security at the time of writing).

### Remedy check (the gate marked the action `remedy: unverified`)

The proposed hostile and legitimate inputs were run through `isRefName` and through `git check-ref-format --branch`
(git 2.56.0). `isRefName` refused every hostile input below and accepted every legitimate one. That run is the
witness for the "present" column; the "git" column is the measured reason the sink must exist.

| Id (proposed) | Input | `isRefName` | git-valid | What the guard must do |
| --- | --- | --- | --- | --- |
| `leading-dash-short` | `-m` | refuses | no | refuse: read as an option |
| `leading-dash-long` | `--upload-pack=x` | refuses | no | refuse: an option that names a program |
| `refspec-colon` | `develop:refs/heads/main` | refuses | no | refuse: a fetch writes a local ref (task 344, measured) |
| `forced-refspec` | `+develop` | refuses | **yes** | refuse: git reads the leading `+` as a refspec's force marker |
| `reflog-previous` | `@{-1}` | refuses | **yes, only in a repository with a previous checkout** (a fresh repository: exit 128) | refuse: resolves to another ref, not a name |
| `dot-dot` | `a..b` | refuses | no | refuse: range syntax |
| `lock-suffix` | `foo.lock` | refuses | no | refuse |
| `lock-component` | `a/b.lock/c` | refuses | no | refuse |
| `whitespace` | `a b` | refuses | no | refuse: two words |
| `double-slash` | `a//b` | refuses | no | refuse |
| `leading-slash` | `/lead` | refuses | no | refuse |
| `trailing-slash` | `trail/` | refuses | no | refuse |
| `trailing-dot` | `trail.` | refuses | no | refuse |
| `dot-component` | `a/.hid` | refuses | no | refuse |
| `revision-operator` | `a~1` | refuses | no | refuse: revision syntax |
| `glob` | `a*` | refuses | no | refuse: a pattern, not a name |
| `control-char` | `a` + U+0001 + `b` | refuses | no | refuse |

Legitimate (a guard must accept every name the pipelines create). Ran: `isRefName` accepts each and git validates
each: `develop`, `feature/task.344.x`, `epic/1.2.x`, `hotfix/v0.73.1`, `bugfix/task.67.bug.3`.

Four facts the table does not show:

1. **Two defences per case are common.** The character-set test refuses most of the table on its own, so removing it
   reproduces many cases at once, while `-m` and `/lead` are also refused by the prefix test. The mutation table in
   Phase 3 must be measured, case by case, not written from reading the function (task 329's note on `leading-slash`
   and `dot-slash` is the same fact).
2. **The narrowed names are deliberately not in the legitimate direction.** `fix/a+b`, `feat/x@y`, `feat/ä`,
   `topic/c++` and `a=b` are git-valid and `isRefName` refuses all five (task 353 is about how it says so). Putting
   them in `legitimate` would make the sink score `isRefName` as over-blocking, which is the mismatch this task
   removes. The sink's legitimate direction is "what the pipelines create". A wider guard may accept more and is not
   penalised.
3. **`HEAD` is accepted by `isRefName` and refused by git as a branch name** (ran: `isRefName("HEAD")` true,
   `git check-ref-format --branch HEAD` exit 1). Its effect as a `--base` was not measured. It is **left out** of both
   directions. Whether it is a hostile case, and so a guard change, is a separate decision (§ 4, and Notes › Known
   Issues).
4. **`@{-1}` is git-valid only where the repository has a previous checkout.** Review ran
   `git check-ref-format --branch '@{-1}'` in a fresh `git init` repository and outside any repository: exit 128 in
   both; after one `git checkout -b other && git checkout -` it exits 0 and prints the previous branch. The same run
   gave `+develop` exit 0 and `-m` exit 128 in the fresh repository. So Control A (Phase 3), which asks git, reproduces
   `reflog-previous` only when it runs in a repository that has a previous checkout, and a fresh CI clone is not one.
   Phase 3 therefore runs Control A in a scratch repository it creates with one checkout and back (removed in a
   `finally`), and does not run it from the test's working directory.

### Target Architecture

- `SINKS` gains `"git-ref-name"` after `"git-name"`. `GIT_REF_NAME = sinkCases("git-ref-name", [...])` holds the cases
  above, each with `id`, `direction`, `input`, `why`, `correct`. `CORPUS` and the description map gain the entry.
- The description says what the sink models, the choice rule and the legitimate-direction rule:

  > A guard deciding **whether a value may be passed to git as a ref name** (`git fetch origin <name>`, `git checkout
  > <name>`, a pull request `--base`). Choose it over `git-name`, which models repository-relative file paths
  > compared against patterns. The hostile cases are names a ref guard must refuse for what git does with them,
  > not only because git's ref-name rules refuse them: `+develop` and `@{-1}` are valid to `git check-ref-format`.
  > The legitimate cases are the names the pipelines create. A guard may accept more, and the sink does not count that
  > against it.

- `git-name`'s description gains one clause that points ref-name guards here.

### Important Clarifications

- The sink is a JS-entry sink, like `git-name`: it passes each input to a function and reads `false`/refusal as
  "refused". No materialisation is needed (it is not in `MATERIALISED_SINKS`, `:99`).
- A `why` states a rule unless the plan's witness rule is met. `refspec-colon`'s effect was measured by task 344. For
  any other case whose `why` claims an effect, the author runs the command in a scratch clone and cites the output
  in the QA report, or rewrites the `why` as the rule.

---

## 4. Scope

### In Scope

✅ **The sink**: `git-ref-name` with the cases in § 3, a floor equal to what ships and a description.
✅ **The enumerations**: the corpus document, both prompts, the boundary rule and the count-free "not closed" line.
✅ **The proof**: the three tests of the task 329 shape, plus a control and an unchanged-`git-name` test.
✅ **Bundled copies** of the corpus and the three documents, by `npm run bundle`.

### Out of Scope

❌ **Changing `isRefName`**, including accepting `HEAD` or widening the character set (task 353 covers the message).
❌ **Adding a case for `HEAD`** until its effect is measured and decided.
❌ **Other ref guards.** Probing them with the new sink is a follow-up for whichever guard is next written.
❌ **Changing `git-name`'s cases.** The corpus test pins its ids, as it pins `path`'s.

---

## 5. Breaking Changes

None - additive.

`SINKS` gains a member. In-repo consumers read it dynamically (`security-probe.mjs:694`, the corpus tests, the
prompt-enumeration test). A consumer with its own hard-coded sink list does not know the new name and will not offer
it. Measure the in-repo enumerations with
``git grep -ln '`git-name`' -- shared/resources ':!shared/resources/tests' ':!shared/resources/security-input-corpus.*'``.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.354.plan.ref-name-corpus-sink.md](task.354.plan.ref-name-corpus-sink.md)

### Phase 1: The sink and its cases

**Risk Level**: Low

**Files**:
- `shared/resources/security-input-corpus.mjs`

**Changes**:
- [ ] Add `"git-ref-name"` to `SINKS`, a `GIT_REF_NAME` case table, the `CORPUS` entry and the description.
- [ ] Add the clause to `git-name`'s description that points ref guards at the new sink.
- [ ] Witness each `why` that claims an effect (§ 3 › Important Clarifications).

**Dependencies**: none.

---

### Phase 2: Floors, document and prompts

**Risk Level**: Low

**Files**:
- `shared/resources/tests/security-input-corpus.test.mjs`
- `shared/resources/security-input-corpus.md`
- `shared/resources/security-review-prompt.md`
- `shared/resources/finalise-dod-security-prompt.md`
- `shared/resources/probe-boundary-rule.md`

**Changes**:
- [ ] Add the `FLOORS` entry, equal to the shipped counts.
- [ ] Add the "git-name is unchanged by the git-ref-name sink" test, in the shape of the `path` one at `:230`.
- [ ] Regenerate the document's tables with `renderCorpusTables()` and write the section's prose.
- [ ] Replace the `:429` line with one that names no count.
- [ ] Name the sink in both enumerations, the choice table, the one-line rule and the boundary rule.

**Dependencies**: Phase 1.

---

### Phase 3: Proof that the sink bites

**Risk Level**: Medium (the mutation table is measured, and a wrong row reads as a green test that proves nothing)

**Files**:
- `shared/resources/tests/security-probe.test.mjs`

**Changes**:
- [ ] `isRefName` through `git-ref-name` engages at HEAD: `reproduced`, `overblocked` and `declined` all empty.
- [ ] Anchor each of `isRefName`'s refusal lines in `shared/resources/pipeline-answers.js`, each occurring exactly once.
- [ ] Measure which cases each removal reproduces, then write the mutation table and the "every hostile case is
      reached" and "each removal reproduces exactly its cases" tests (scratch copy, removed in a `finally`).
- [ ] Control: a predicate that mirrors only git's rules answers `present-but-inert`, reproducing at least
      `forced-refspec` and `reflog-previous`. An accept-all predicate answers `absent`.

**Dependencies**: Phase 1 (and Phase 2 for the corpus test to stay green).

---

### Phase 4: CHANGELOG, bundles and the recorded probe

**Risk Level**: Low

**Files**:
- `CHANGELOG.md`
- generated bundled copies

**Changes**:
- [ ] `[Unreleased]` › Added entry citing `(task 354)`.
- [ ] `npm run bundle`, then `npm run bundle:check`; `npm run validate -- skills/<skill>/` for each changed skill.
- [ ] Record the real probe run of `isRefName` through the sink in the QA report (§ 9).

**Dependencies**: Phases 1-3.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/security-input-corpus.mjs` - the sink, its cases, its description

### Files to Modify (Tests)

2. ✅ `shared/resources/tests/security-input-corpus.test.mjs` - `FLOORS` entry, the unchanged-`git-name` test
3. ✅ `shared/resources/tests/security-probe.test.mjs` - engages, mutation reach, mutation exactness, control

### Files to Modify (Documentation)

4. ✅ `shared/resources/security-input-corpus.md` - the section, the count-free line
5. ✅ `shared/resources/security-review-prompt.md` - enumeration, choice table, one-line rule
6. ✅ `shared/resources/finalise-dod-security-prompt.md` - entry-to-sink row, `Sinks:` list
7. ✅ `shared/resources/probe-boundary-rule.md` - what the sinks model
8. ✅ `CHANGELOG.md` - `[Unreleased]` › Added

### Generated (by `npm run bundle`, never by hand)

9. ✅ the bundled copies. Re-measure with `git ls-files 'skills/*/references/security-input-corpus.*'
   'skills/*/references/security-review-prompt.md' 'skills/*/references/finalise-dod-security-prompt.md'
   'skills/*/references/probe-boundary-rule.md'`.

---

## 8. Testing Strategy

### Unit Tests

**Scope**: the corpus invariants (frozen, floors, document parity, prompt enumerations) and the probe's behaviour on
`isRefName` and on two controls.

**Actions**:
- [ ] The existing corpus tests pass with the new sink: floors, document parity, prompt enumerations, frozen cases.
- [ ] `isRefName` through `git-ref-name`: `engages`, `executed` equal to the case count, nothing reproduced,
      overblocked or declined.
- [ ] Every hostile id appears in `REF_NAME_MUTATIONS`; each removal reproduces exactly its listed ids and refuses
      no legitimate case.
- [ ] Control A: a git-rules-only predicate, run in a scratch repository with a previous checkout (§ 3 fact 4),
      answers `present-but-inert`. Control B: accept-all answers `absent`.

**Commands**:
```bash
command node --test shared/resources/tests/security-input-corpus.test.mjs
command node --test shared/resources/tests/security-probe.test.mjs
```

### Mutation proof

| # | Mutation | Test that must turn red |
| --- | --- | --- |
| M1 | delete the `forced-refspec` case from the table | the floor test (hostile count falls below the floor) |
| M2 | delete `git-ref-name` from the `:88` choice table of `security-review-prompt.md` | the prompt-enumeration test |
| M3 | in `pipeline-answers.js`, remove the character-set refusal in a scratch copy | the "each removal reproduces exactly its cases" test (it lists the cases the removal must reproduce) |
| M4 | reword one anchored source line of `isRefName` | the anchor assertion, which says the function was rewritten |
| M5 | move `forced-refspec` (`+develop`) into `legitimate` | Control A's check that `forced-refspec` is among the cases the git-rules-only predicate reproduces |

**Where recorded**: the QA report, naming the test that went red for each.

### Real-world run (recorded, not a unit test)

```bash
command node .agents/skills/qa-task/references/security-probe.mjs --sink git-ref-name \
  --entry 'shared/resources/pipeline-answers.js#isRefName' --repo-root . \
  --record docs/tasks/task.354.ref-name-corpus-sink/task.354.qa.1.security.run.json --json
```

This is the command task 344's QA ran with `--sink git-name`. The record is committed with the QA report.

---

## 9. Success Criteria

### Functional

- [ ] `corpusFor("git-ref-name")` returns a frozen array with both directions, and every field of every case is
      non-empty. Held by the existing corpus tests.
- [ ] `isRefName` through the sink answers `engages`, with `reproduced`, `overblocked` and `declined` empty. The branch
      that returns `engages` is the one `computeVerdict` has today (`security-probe.mjs:1738-1760`); the sink adds
      cases, not a branch.
- [ ] Control A (git's rules only, run in a scratch repository that has a previous checkout, § 3 fact 4) answers
      `present-but-inert` and reproduces at least `forced-refspec` and `reflog-previous`. Control B (accept-all) answers `absent`. Both are branches `computeVerdict` has today.
- [ ] Every hostile case is reached by at least one source-line removal of `isRefName`, and each removal reproduces
      exactly the cases the table lists.

### Performance

- [ ] No performance bound: the sink adds data and tests, no code path. The wall time of the two probe runs
      (`git-name` on `isDocsPath`, `git-ref-name` on `isRefName`) is recorded in the QA report for the record. It is not
      a pass condition.
- [ ] The new tests create no temp directory that survives the run (the scratch copy is removed in a `finally`).

### Code Quality

- [ ] `npm run -s bundle:check` reports 0 problems. `npm run -s validate -- skills/<skill>/` exits 0 for every skill
      whose copies changed.
- [ ] `npm run ci` is green on the LAN server (`npm run test:remote -- --run ci`), including the prompt-enumeration
      and floor tests.
- [ ] Each `why` that claims an effect is witnessed by a command and its output in the QA report, or states the rule.
- [ ] Every mutation in § 8 turns the named test red, recorded in the QA report.

### Migration

- [ ] CHANGELOG `[Unreleased]` › Added entry cites `(task 354)`.
- [ ] The corpus document, both prompts and the boundary rule name the sink; the "not closed" line names no count.
- [ ] The recorded real-world run is committed beside the QA report.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

**1. A mutation table written from reading, not from measuring**
- **Risk**: a row lists the wrong cases, or a removal reproduces more than the row says, so a test passes while
  proving nothing about a case.
- **Probability**: Medium (two defences per case are common)
- **Impact**: Minor (a test that is green and vacuous)
- **Mitigation**: measure each removal (Phase 3), anchor each line to occur exactly once, and keep M3 and M4.
- **Rollback**: revert Phase 3 only; the sink stays usable.

### Low Risk Areas

**1. A `why` that overclaims an effect**
- **Risk**: a case says git does something it does not.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: the witness rule in § 3; a `why` that cannot be witnessed states the rule.
- **Rollback**: edit the `why`.

**2. Enumerations drift**
- **Risk**: a prompt or the document misses the new sink.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: the prompt-enumeration and document-parity tests are derived from `SINKS`, and M2 proves one.
- **Rollback**: revert the documentation phase.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- An existing corpus or probe test is red after the change and the cause is not found within the hour.
- `bundle:check` fails and cannot be cleared by re-running `npm run bundle`.

**Steps**:
1. `git revert` the task's merge commit on `develop`.
2. `npm run bundle` and `npm run bundle:check`.

**Verification**: `corpusFor("git-ref-name")` throws as an unknown sink again, and the corpus and probe test files are
green.

### Partial Rollback (1-2 hours)

**When to Use**: the sink is right and a proof test is not.

**Steps**: revert `security-probe.test.mjs` only. Keep the sink, the floors and the documents.

### Forward Fix (< 4 hours)

**When to Use**: a wrong `why`, a wrong mutation row, or a prompt wording slip.

**Approach**: fix the one entry; the derived tests keep the rest honest.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- A guard the repository relies on changes verdict because of the new sink without a code change to it.

**Non-Critical (Forward Fix)**:
- A wording problem in the new document section.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-06
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.354.qa.1.ref-name-corpus-sink.md](./task.354.qa.1.ref-name-corpus-sink.md)
- **Gate File**: [task.354.gate.1.ref-name-corpus-sink.yml](./task.354.gate.1.ref-name-corpus-sink.yml)

### Test Coverage Summary
- **Tests Executed**: 9588 (full `ci`, LAN server)
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
No critical issues identified.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.354.qa.1.ref-name-corpus-sink.md`
**Gate File**: `task.354.gate.1.ref-name-corpus-sink.yml`
**PR Review**: `task.354.pr-review.1.ref-name-corpus-sink.md` (APPROVE, 0 findings)
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 13 of 13 met. #5 (wall times) and #10 (M3 as § 8 names it) were completed with evidence written into the QA report during `/finalise`.
✅ **Tests and CI:** CI reading 1 SUCCESS on `00ac00273` over 6 checks; `npm run ci` green on the LAN server (9588 pass, 0 fail).
✅ **Documentation:** CHANGELOG cites `(task 354)`; the corpus document, both prompts and the boundary rule name the sink.
✅ **Security Review:** PASS; `boundary: false`, and QA probed the unchanged `isRefName` through the new sink (`engages`, 22 executed, 0 reproduced).
⚠️ **Compliance Review:** NOT_APPLICABLE.

**Detailed Verification Log:** See `task.354.dod.1.ref-name-corpus-sink.md` for complete verification evidence and timestamps.

**Task marked as ACCEPTED on:** 2026-12-06
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-04 | 1.0     | Initial draft | create-task |
| 2026-12-06 | 1.1     | Review passed (8/10) — one Critical fixed: `@{-1}` is git-valid only in a repository with a previous checkout, so Control A runs in a scratch repository (§ 3 fact 4, Phase 3, success criteria) | review-task |
| 2026-12-06 |         | Status → ready-for-development | review-task |
| 2026-12-06 | 1.2     | Implemented: `git-ref-name` sink (task 354), proof tests and controls, mutation proofs M1–M5; status → ready-for-review | develop-task |
| 2026-12-06 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-06 | 1.3 | DoD passed — accepted (PR #1036) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: The sink and its cases
- [x] Sink, cases, description, `git-name` pointer
- [x] Each effect-claiming `why` witnessed

### Phase 2: Floors, document and prompts
- [x] `FLOORS` entry and the unchanged-`git-name` test
- [x] Document regenerated, count-free line
- [x] Both prompts and the boundary rule name the sink

### Phase 3: Proof that the sink bites
- [x] Engages at HEAD
- [x] Mutation table measured; reach and exactness tests
- [x] Controls A and B

### Phase 4: CHANGELOG, bundles and the recorded probe
- [x] CHANGELOG entry
- [x] Bundles refreshed, `bundle:check` clean
- [x] Real-world run recorded

---

## Implementation Summary

- **Sink**: `git-ref-name` in `security-input-corpus.mjs` — 17 hostile, 5 legitimate cases; `git-name` unchanged (pinned by a test).
- **Document and prompts**: generated section in `security-input-corpus.md`; both prompts and `probe-boundary-rule.md` name the sink; the "eight sinks" line no longer states a count.
- **Proof**: `isRefName` probed through the sink answers `engages` (22 cases, recorded in `task.354.qa.1.security.run.json`). Five tests in `security-probe.test.mjs`: engages at HEAD, every hostile case reached, each measured removal reproduces exactly its cases, Control A (git's own rules: `present-but-inert`, admits `forced-refspec` and `reflog-previous`), Control B (`absent`).
- **Mutation proof**: M2–M5 each turned a test red and were restored; M1's floor test is the one M5 also trips. Details are in the QA report.
- **One deviation**: the `whitespace` input is `my topic branch`, not `a b`. `finalise-dod-prompt-contract` fails on a whole input found verbatim in the prompt, and the prompt says "a boundary".
- **Gate**: `ci:fast` on the LAN server, 9588 pass / 0 fail on the third run (runs 1 and 2 failed on Prettier and on the `a b` collision).

---

## References

- **Source**: `../task.344.tick-in-pr-ref-name-guard/task.344.gate.1.tick-in-pr-ref-name-guard.yml` (`recommendations.future`)
- **QA report**: `../task.344.tick-in-pr-ref-name-guard/task.344.qa.1.tick-in-pr-ref-name-guard.md` (Security section)
- **Precedent**: task 329 (the `git-name` sink and its three proof tests), `shared/resources/tests/security-probe.test.mjs:4660`
- **Related**: [task.353](../task.353.tick-in-pr-ref-name-refusal-reason/task.353.tick-in-pr-ref-name-refusal-reason.md), filed with this one; independent of it
- **Corpus**: `shared/resources/security-input-corpus.mjs` and `.md`; probe: `shared/resources/security-probe.mjs`

---

## Notes

### Important Reminders

- Edit `shared/resources/` only. The `skills/*/references/` copies are generated, and `npm run bundle` reverts a hand edit.
- Regenerate the corpus document's tables with `renderCorpusTables()` (the parity test's failure message prints the
  command). Do not edit the tables by hand.

### Known Issues

**Open** (non-blocking):
- ⚠️ `isRefName("HEAD")` is true; `git check-ref-format --branch HEAD` refuses it. Its effect as a `--base` was not
  measured. If it is judged hostile, the follow-up is a guard change in `pipeline-answers.js` plus a `head` case here,
  as its own task.

### Future Improvements

- Probe each ref guard written later with this sink, and add a case here for any name that defeats one.

---

**Status:** Accepted

**Next Steps**:
1. Implement according to the implementation plan
2. Mark checkboxes as completed
3. Hand off to QA when complete
