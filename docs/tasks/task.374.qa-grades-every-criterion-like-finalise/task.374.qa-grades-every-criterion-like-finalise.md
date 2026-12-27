---
id: task.374
title: "QA grades every criterion the way finalise does"
type: task
description: "QA's read-back refuses a gate that leaves a criterion ungraded, passes a behaviour criterion with no test, passes a set criterion with an unmapped member, cites a record that is not in the named file, or records an invalid `boundary: internal`, using the same definitions /finalise grades by."
tags: [qa-task, finalise, qa-story, observation]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-15
updated: 2026-12-27
completed_date: 2026-12-27
pr_number: 1102
assignee:
estimated_effort_hours: 16
github_issue: 1094
---

# QA grades every criterion the way finalise does

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.374.review.1.qa-grades-every-criterion-like-finalise.md` implemented 2026-12-26
**GitHub Issue**: [#1094](https://github.com/Gamaroff/agent-skills/issues/1094)

---

## 1. Overview

QA (`/qa-task`, `/qa-story`) and the `/finalise` acceptance-criteria agent grade the same criteria, but
only finalise grades them by its rules. Four times between 2026-11-26 and 2026-12-02 a criterion went
through every QA gate and then failed at `/finalise`, after the whole QA loop had run. This task moves
the per-criterion check from prose into `qa-read-back.js`, which already decides QA's exit status.
After it, the gate must carry one structured grade per criterion, and the read-back refuses a grade
that finalise would fail.

**Scope**: a `criteria_grades:` block in both QA skills' gate schema; a new pure engine
(`criteria-grades.js`) that checks it against the document's criteria; a shared check for
`boundary: internal` reasons (`internal-boundary.js`) that both QA's read-back and finalise Step 3c
call; the story path's `record_criteria` hand-off; and three prose fixes (finalise Step 3a's `ok` row,
the test-comment check, one shared record-criteria rule).

**Key deliverables**:

1. `shared/resources/criteria-grades.js`: every criterion graded, by finalise's citation, set and record rules
2. `shared/resources/internal-boundary.js`: one validity check for `internal_reason`, read from finalise's own table
3. `qa-read-back.js` runs both, so a gate finalise would fail halts QA in the cycle that wrote it

---

## 2. Motivation

### Current Problems

1. **A criterion nobody graded reads as passed** (obs #221). On task 335, QA gates 1 to 4 had no row for
   criterion #12. The first `/finalise` pass failed it with one grep: the named step `needs-rebase`
   appeared 0 times in `skills/develop-next/SKILL.md`. The fix cost three more QA cycles.
2. **QA and finalise use different evidence rules** (obs #198). On task 331, QA graded a behaviour
   criterion PASS from reading the prose. Finalise's citation rule (`finalise-dod-ac-prompt.md:63`,
   `4. **Citation rule**`) needs a test as well, so it failed the criterion. The same thing recurred on
   task 334 with an unbounded "no measurable change" line, which finalise sends down the behaviour path.
3. **A grade contradicts its own count** (obs #194, #227). On task 327, QA graded an "every" criterion
   PASS while its own record showed 7 of 10. On task 348, seven gates passed a "`--check` agrees"
   criterion although fixture 15 never ran with `--check`. Finalise's quantifier rule
   (`finalise-dod-ac-prompt.md:65`, `6. **Quantifier rule**`) checks members one by one, and QA
   carries no member list for anything to compare.
4. **Only the last reader checks `boundary: internal`** (obs #203). Task 321's gates 1 to 3 recorded an
   `internal_reason` that opened with prose. Finalise Step 3c (`skills/finalise/SKILL.md:1112`,
   "forces `SEC_OVERALL = FAIL` unless its `internal_reason` holds") would have forced FAIL at acceptance. No
   code implements that rule: it lives only in the finalise prose.
5. **A record criterion is confirmed by place, not by item** (obs #190, #258). On task 329, three of
   § 8's four mutations were never run. A grep for `M[1-7]` confirmed the preflight's `ok`, and the AC
   pass failed the criterion. On the story path, `qa-story` never reads `record_criteria` at all, so a
   story criterion's record reaches finalise wherever the developer put it.

### Benefits

1. **One definition of a passing grade.** QA halts on the grades finalise would fail, in the cycle
   that wrote them, not after the loop.
2. **An ungraded criterion becomes a named halt** instead of silence.
3. **Set and parity criteria carry their members**, so a partial count cannot be graded PASS.
4. **One `internal_reason` check, run in code by both readers**, read from the table finalise already owns.
5. **The story path gets the record hand-off the task path got in task.311**, held by a behaviour test.

---

## 3. Technical Background

### Current Architecture

Every name below was grepped on develop at `7a6a97d2b`.

- **The prose rule exists and did not hold.** `skills/qa-task/SKILL.md:1097`
  (`Classify each success criterion the way finalise will`) and `skills/qa-task/SKILL.md:1134`
  (`A criterion over a set is checked member by member`) already tell QA to grade as finalise does.
  `git log -S` dates the first to `bdb1b5274` (2026-10-07) and the second to `fc58835dd` (2026-11-01,
  task.248). Observations #194, #221, #198 (recurrence) and #227 all happened later. Writing more prose
  is therefore not the fix.
- **The read-back already decides, and already re-derives two finalise rules.**
  `shared/resources/qa-read-back.js:208` (`function answerProblems`) re-runs
  `probe-boundary-signals.mjs` and `criteria-drift.js` and halts on a gate that does not answer them.
  `qa-read-back.js:543` calls it once per run. qa-task Step 12b (`skills/qa-task/SKILL.md:1850`) and
  qa-story item 3e (`skills/qa-story/SKILL.md:2406`) call the script. Nothing in it reads a
  per-criterion grade.
- **The gate has no per-criterion block.** The qa-task gate schema carries `criteria_drift:`
  (`skills/qa-task/SKILL.md:1452`), and qa-story's carries the same (`skills/qa-story/SKILL.md:2158`).
  Criterion grades live only in the QA report's free-form tables (`## Success Criteria Verification`,
  `skills/qa-task/SKILL.md:1605`). Obs #221 measured the gap with
  `grep -nE '^\| *#?12 ' task.335.qa.[1-4].*.md`, which returned no matches.
- **The criteria reader.** `shared/resources/criteria-section.js:100` (`function readCriteriaEntries`)
  returns the criteria in document order: top-level checkboxes for tasks, numbered items for stories.
  `finalise-record-preflight.js` keys `index` on that 1-based order, and so does finalise's
  rerun-at-head `criteria[].index` (`finalise-dod-ac-prompt.md:37`). Run on
  `story.1.1.5.readme-start-here-callout.md`, the preflight listed AC #3, so the reader handles
  stories (probe run for this document).
- **Finalise's kinds.** `finalise-dod-ac-prompt.md:63-66` holds the citation, execution, quantifier and
  amendment rules. Its "Six kinds of criterion" list (no-unit-tests, documentation, measured, process,
  CI-state, re-run) follows at `finalise-dod-ac-prompt.md:73` (`**Six kinds of criterion may carry`),
  one bold bullet per kind at `:76-97`. The AC agent applies them from prose,
  and no code exports the list.
- **The record preflight.** `shared/resources/finalise-record-preflight.js:84` (`const LOCATIONS`)
  defines `qa-report` (`/\.qa\.\d+\..*\.md$/`), `gate` and `dod`. `check` is exported at `:335`. The
  engine header (`:27-30`) and finalise's `ok` row (`skills/finalise/SKILL.md:639`) already say that
  `ok` means the place exists, not that the record is in it.
- **The `internal` rule.** `shared/resources/finalise-dod-security-prompt.md:88`
  (the bold heading "Entries disqualified from `internal`") owns the disqualified table at `:94-98`, matched by
  basename plus export. Finalise Step 3c (`skills/finalise/SKILL.md:1112`) states the three conditions
  in prose. `grep -rln disqualif shared/resources/*.js` finds no JS that checks them.
- **Story hand-off.** `shared/resources/develop-pipeline-step-5-6-qa-loop.md:295`
  ("Hand the record criteria to QA (task variant only — `qa-story` does not read this token)") and
  `:332` say so. The two story dispatches at `:255` and `:261` carry no `record_criteria`.
  `grep -c record_criteria skills/qa-story/SKILL.md` prints `0`. The task path's rule is
  `skills/qa-task/SKILL.md:50` (`` - `record_criteria=<path>` ``).

### Target Architecture

```mermaid
flowchart TD
  G[QA gate: criteria_grades + nfr_validation.security] --> RB[qa-read-back.js]
  D[work item: criteria section] --> CS[criteria-section.js readCriteriaEntries]
  CS --> CG[criteria-grades.js gradeProblems]
  RP[finalise-record-preflight.js check] --> CG
  G --> CG
  G --> IB[internal-boundary.js internalReasonProblems]
  T[finalise-dod-security-prompt.md disqualified table] --> IB
  CG --> RB
  IB --> RB
  IB --> F3c[finalise Step 3c block]
  RB -->|exit 1| HALT[QA halts this cycle]
```

- **Phase 1, `criteria-grades.js` (new, pure).** It exports `CRITERION_KINDS` (frozen: `behaviour` plus
  finalise's six), `SET_SIGNAL` (the pattern that flags a criterion as over a set or a parity of modes)
  and `gradeProblems({ criteria, grades, listing, resolve, cycleFiles, gate })`, where `gate` carries
  the decision token and the count of open `top_issues[]`. Every check below returns a problem
  naming the criterion's index:
  1. **Coverage.** Exactly one grade for each index 1..N of `readCriteriaEntries`. A missing,
     duplicate or out-of-range id is a problem (#221).
  2. **Citation by kind.** A `behaviour` PASS needs a `code_citation` and a `test_citation`, both
     `path:line`. Any other kind needs a `code_citation` and a `test_citation` of
     `NOT_APPLICABLE: <kind>`. `DEFERRED-CI` is allowed only with kind `ci-state`. This is finalise's
     citation rule, applied by QA (#198).
  3. **Citations resolve.** The path is in the index or the cycle's staged set, and the line is within
     the file. An empty or unresolved citation is the "absent mechanism" #221 asked to surface.
  4. **Sets and parity.** When `SET_SIGNAL` flags the criterion, the grade carries `members` (each with
     `member`, `evidence` as `path:line`, and `status`) or a non-empty `set_reason`. A PASS with any
     member not PASS is a problem that names those members (#194, #227). The flag works like
     `boundary_signals` and `boundary_reason`: it asks for an answer and does not decide the grade.
     The flag reads the whole criterion, its first line and its continuation lines joined, as
     `finalise-record-preflight.js` `criteriaTexts` does.
  5. **Measured.** A `measured` PASS whose `code_citation` is the implementation report is a problem,
     as finalise rules (`finalise-dod-ac-prompt.md`, measured criterion).
  6. **Records.** For each `listing` entry whose location is `qa-report` or `gate`, a PASS grade needs
     a `record` citation that resolves into a file of that kind. That means one of the entry's
     preflight `artifacts` (any committed `.qa.N.` report or `.gate.N.` file, which is what finalise
     accepts) or this cycle's staged report or gate. A `process` grade's member evidence must resolve
     the same way, one line per member (#190, #258). A record written in qa.1 still counts at cycle 3,
     as it does at finalise. The read-back is never stricter than finalise. The entry's `locations`
     (all the places the criterion names) decide this, not only its first `location`; a criterion that
     also names the DoD is left to finalise, because QA cannot write the DoD.
  7. **The verdict agrees with the grades.** A grade of `FAIL` or `UNVERIFIED` needs a gate that keeps
     the work in the QA loop: `gate: FAIL`, or `gate: CONCERNS` with at least one open `top_issues[]`
     entry. A `PASS` gate, or a `CONCERNS` gate with nothing open (which step 5–6 hands to 5c), beside
     such a grade is a problem, because finalise would fail that criterion. A `WAIVED` gate whose
     `waiver.active` is `true` is a recorded human decision and is exempt. `DEFERRED-CI` is exempt,
     as at finalise.
- **Phase 2, `internal-boundary.js` (new).** It exports `readDisqualified(text)`, which parses the
  table from `finalise-dod-security-prompt.md`, and `internalReasonProblems(reason, disqualified)`.
  That function checks finalise's three conditions: the reason is present, it begins with `path#export`,
  and that entry is not disqualified (the match the security prompt states). The CLI is
  `check --reason-file <f> [--json]`, exiting 0 when the reason holds, 1 when it does not and 2 on a
  usage error (#203).
- **Phase 3, the read-back.** `qa-read-back.js` requires both engines. When the document has criteria,
  it runs `gradeProblems` over the gate's `criteria_grades` and `finalise-record-preflight.js`'s
  `check`. When `nfr_validation.security.boundary` is `internal`, it runs `internalReasonProblems`.
  Every problem is exit 1. An engine that does not load is exit 2, as today.
- **Phase 4, skills.** The gate schemas in qa-task and qa-story gain `criteria_grades:`. Step 5 (qa-task)
  and qa-story's traceability step write it, and Step 12b and item 3e list the new checks. A new
  `shared/resources/qa-record-criteria.md` holds the record-writing rule now at `qa-task:50`. Both QA
  skills cite it, and qa-story accepts the `record_criteria=` token. Step 5–6's story variant runs the
  same preflight block and passes the token. Finalise Step 3c calls `internal-boundary.js check`
  instead of restating the conditions. Finalise Step 3a's `ok` row tells the confirm step to pair
  each item the criterion names with its line. Both QA skills' test-review steps check any comment or
  prose that counts or characterises test cases against the cases themselves (#188).

### Decisions the tests hold that this task overrides (obs #156)

- `shared/resources/tests/qa-read-back.test.mjs:969` (`a key-less gate over unchanged criteria reads
  clean`) will expect a halt after this task, because a gate with criteria and no `criteria_grades`
  halts. So will the other exit-0 tests that build a `## Success Criteria` document (the fixtures
  at `:773` and `:949`, asserted at `:835`, `:846`, `:884`, `:942`, `:984`). The decisions those tests
  hold (boundary answered, drift recorded) are **kept**: their fixtures gain a complete
  `criteria_grades` block and keep their verdicts. Only `:969`'s claim changes, deliberately.
- `shared/resources/tests/record-criteria-dispatch.test.mjs:161` (`both task-variant dispatches carry
  record_criteria and no story dispatch does`, asserted at `:183`) is inverted on purpose, because
  qa-story now reads the token.

### Important Clarifications

- **The criterion index is `readCriteriaEntries` order**, not a number written in the document. Of the
  20 newest task documents (372 down to 353), all 20 have a criteria section with 220 criteria in all,
  and they use unnumbered checkboxes. Command:
  `git ls-files 'docs/tasks/*/task.[0-9]*.md'`, keeping each directory's own document, read through
  `readCriteriaEntries`.
- **The set flag overmatches by design.** `/\b(every|each|all|any)\b|\bagrees?\b|\bparity\b/i` flags 60
  of those 220 criteria. Each flagged criterion costs QA a member list or one `set_reason` line. The
  pattern is a starting point. Phase 1 fixes the final pattern and records the count it gives with the
  same command.
- **Partly fixed already, so out of this task.** #194's "red before its change" half was fixed by
  `shared/resources/red-first.js` (added `b9777128b`, 2026-11-29, task.322, obs #177 actioned). #190's
  "say what `ok` means" half was already on develop before #190 was written: `c31964379`, 2026-11-04,
  task.259.

---

## 4. Scope

### In Scope

✅ **New engines**: `criteria-grades.js` and `internal-boundary.js`, each with its own test file
✅ **Read-back**: `qa-read-back.js` runs both engines and the record preflight
✅ **Skills**: qa-task and qa-story gate schema, Step 5 / traceability step, Step 12b / item 3e; qa-story `record_criteria`; finalise Step 3a `ok` row and Step 3c
✅ **Pipeline**: the story variant of `develop-pipeline-step-5-6-qa-loop.md` runs the preflight and passes the token
✅ **Shared rule**: `qa-record-criteria.md`, cited by both QA skills
✅ **Prose check for test-case comments** in both QA skills (#188)

### Out of Scope

❌ **Finalise's execution rule** (`finalise-dod-ac-prompt.md` rule 5: the cited test must run in a lane that gates the change). Deciding a test's lane needs the project's CI configuration, which a pure engine does not read. QA keeps judging it in prose, so here the read-back is laxer than finalise.
❌ **Making finalise's AC agent call `criteria-grades.js`.** The agent grades from evidence the engine cannot see. This task makes QA's grades meet finalise's rules, and leaves finalise's prompt as the definition.
❌ **#203's "`shell:` and `shell-argv:` both tried" premise.** Finalise Step 3c does not enforce it, so QA enforcing it would create a third rule. It stays as prose guidance.
❌ **review-task authoring checks** for unbounded or impossible criteria (#194, #198 recurrence). That is review-task's lane, and a separate card.
❌ **Backfilling grades into gates already written.** The read-back reads only this cycle's gate.

---

## 5. Breaking Changes

### Breaking Change 1: a QA gate over a document with criteria must carry `criteria_grades`

**What Changed**: `qa-read-back.js` exits 1 on a gate that has no `criteria_grades` block, or whose
block does not grade every criterion by finalise's rules.

**Before**:
```yaml
criteria_drift:
  reason: clean
```

**After**:
```yaml
criteria_grades:
  - id: 1
    kind: behaviour
    status: PASS
    code_citation: 'shared/resources/criteria-grades.js:40'
    test_citation: 'shared/resources/tests/criteria-grades.test.mjs:22'
criteria_drift:
  reason: clean
```

**Impact**: any work item whose next QA cycle runs after this merges, including work in flight.

**Migration Path**: QA writes the block in Step 5. The read-back names each missing or invalid grade
with its remedy, and the QA run fixes the gate and re-runs, as it does for every other read-back halt.
No document changes.

### Breaking Change 2: `boundary: internal` with an invalid reason halts QA

**What Changed**: the read-back runs the finalise Step 3c test on `internal_reason`.

**Impact**: a gate that carries an old prose-led reason forward ("Unchanged from gate 1.") halts.

**Migration Path**: write the reason to start with `path#export`, or probe the entry and record
`boundary: true`. The value must be quoted in the gate: `yaml-subset.js` reads an unquoted `#` as
the start of a comment and returns only `path`. Both gate schemas show it quoted, and the read-back's
message for a reason with no `#export` says so.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.374.plan.qa-grades-every-criterion-like-finalise.md](task.374.plan.qa-grades-every-criterion-like-finalise.md)

### Phase 1: `criteria-grades.js`

**Risk Level**: Medium

**Files**:
- `shared/resources/criteria-grades.js` (new)
- `shared/resources/tests/criteria-grades.test.mjs` (new)

**Changes**:
- [x] Export `CRITERION_KINDS`, `SET_SIGNAL` and `gradeProblems` with the seven checks in § 3 Target Architecture
- [x] Test `CRITERION_KINDS` equal to `behaviour` plus the six bold kind names read from `finalise-dod-ac-prompt.md` Step 3 (no restated list)
- [x] Measure the final `SET_SIGNAL` over the 20 newest task documents and record definition, command and count in the QA report
- [x] One failing and one passing test per check, plus a control case for each obs shape (the 7-of-10 member list, the missing #12, the parity fixture with no check-mode member)

**Dependencies**: none

### Phase 2: `internal-boundary.js`

**Risk Level**: Low

**Files**:
- `shared/resources/internal-boundary.js` (new)
- `shared/resources/tests/internal-boundary.test.mjs` (new)

**Changes**:
- [x] `readDisqualified(text)` parses the table under the bold heading "Entries disqualified from `internal`", and throws when it finds no rows (a broken reader is not an empty table)
- [x] `internalReasonProblems(reason, disqualified)` implements the three Step 3c conditions
- [x] CLI `check --reason-file <f> [--json]`, exit 0 / 1 / 2, with `reason` in the JSON output

**Dependencies**: none

### Phase 3: wire both into `qa-read-back.js`

**Risk Level**: Medium

**Files**:
- `shared/resources/qa-read-back.js`
- `shared/resources/tests/qa-read-back.test.mjs`

**Changes**:
- [x] Add a `gradeProblems` call beside `answerProblems`, fed by `readCriteriaEntries`, the gate's `criteria_grades` and `finalise-record-preflight.js` `check`
- [x] Run `internalReasonProblems` when `nfr_validation.security.boundary === "internal"`
- [x] Give the clean fixtures listed in § 3 a complete `criteria_grades` block, so they keep their verdicts; turn `:969` into a halt test
- [x] Add story fixtures: an AC naming the QA report, with and without a `record` citation into it

**Dependencies**: Phases 1 and 2

### Phase 4: skills, pipeline step and shared rule

**Risk Level**: Medium

**Files**:
- `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `skills/finalise/SKILL.md`
- `shared/resources/qa-record-criteria.md` (new)
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md`
- `shared/resources/tests/record-criteria-dispatch.test.mjs`, `shared/resources/tests/qa-finalise-rules-wiring.test.mjs`

**Changes**:
- [x] Add `criteria_grades:` to both gate schemas, have Step 5 and qa-story's traceability step write it, and list the new checks in Step 12b and item 3e
- [x] Move `qa-task:50`'s record rule into `qa-record-criteria.md`, and have both skills cite it; qa-story accepts `record_criteria=`
- [x] Add the story-variant preflight block and the token on both story dispatches in step 5–6; drop "task variant only" (`:295`, `:332`)
- [x] Finalise Step 3c runs `internal-boundary.js check`, and Step 3a's `ok` row asks for item-by-item pairing
- [x] Add the #188 test-comment check to both QA skills' test-review steps
- [x] Update the tests that pin text this phase moves or rewrites (see § 7 items 17 to 19), and run `npm run eval:all` as well as `npm run ci:fast`: `ci:fast` does not run `evals/`
- [x] Run `npm run bundle` and commit the regenerated `references/` copies

**Dependencies**: Phase 3

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/criteria-grades.js` (new): per-criterion grade check
2. ✅ `shared/resources/internal-boundary.js` (new): `internal_reason` check and CLI
3. ✅ `shared/resources/qa-read-back.js`: calls both engines and the record preflight
4. ✅ `shared/resources/qa-record-criteria.md` (new): the one record-writing rule
5. ✅ `shared/resources/develop-pipeline-step-5-6-qa-loop.md`: story preflight and token
6. ✅ `skills/qa-task/SKILL.md`: schema, Step 5, Step 12b, record-rule citation, #188 check
7. ✅ `skills/qa-story/SKILL.md`: schema, traceability step, item 3e, `record_criteria`, #188 check
8. ✅ `skills/finalise/SKILL.md`: Step 3a `ok` row, Step 3c calls `internal-boundary.js`

### Files to Modify (Tests)

9. ✅ `shared/resources/tests/criteria-grades.test.mjs` (new)
10. ✅ `shared/resources/tests/internal-boundary.test.mjs` (new)
11. ✅ `shared/resources/tests/qa-read-back.test.mjs`: fixtures gain grades; new halts
12. ✅ `shared/resources/tests/record-criteria-dispatch.test.mjs`: inverted story assertion, story block run
13. ✅ `shared/resources/tests/qa-finalise-rules-wiring.test.mjs`: runs finalise's Step 3c block
14. ✅ `tests/qa-read-back-block.test.js`: went red and now copies the new engine files into its fixture. `tests/qa-evidence-integrity.test.js` stayed green and is unchanged
17. ✅ `evals/shared/tests/finalise-dod-prompt-contract.test.mjs:762` pins the Step 3c sentence `begins with the entry as` `path#export`; repoint it at the `internal-boundary.js` call
18. ✅ `evals/shared/tests/qa-measured-figure-parity.test.mjs:172` reads qa-task's `record_criteria=<path>` line for the measured rule; point it at `qa-record-criteria.md`
19. ✅ `shared/resources/tests/record-criteria-dispatch.test.mjs:186` pins the record rule's wording (`Never edit a criterion's wording`) inside qa-task; point it at `qa-record-criteria.md`

### Files to Modify (Documentation)

15. ✅ `CHANGELOG.md`: entry citing task.374
16. ✅ Bundled `skills/*/references/` copies, regenerated by `npm run bundle`, never hand-edited

---

## 8. Testing Strategy

### Unit Tests

**Scope**: `criteria-grades.js` and `internal-boundary.js`, called directly.

**Actions**:
- [x] One red and one green case per `gradeProblems` check
- [x] Controls the observation text never names: a parity criterion worded "matches the dry run" with no `--check`-style flag, and a correct set grade the check must leave alone (Section 8 control rule, obs #176)
- [x] `readDisqualified` over the real prompt file returns at least the three rows it has today (non-vacuity), and over a scratch copy with one extra row refuses that entry
- [x] Each layer gets a test of its own (obs #154): the citation-resolve check is tested with a grade whose kind check passes, so it is the only check standing

**Command**: `npm run test:remote` (LAN server); for a single file, `command node --test shared/resources/tests/criteria-grades.test.mjs`

### Integration Tests

**Scope**: `qa-read-back.js` against real git fixtures, task and story.

**Actions**:
- [x] Gate missing one criterion's grade → exit 1 naming it
- [x] `boundary: internal` with `"Unchanged from gate 1."` → exit 1; with a valid `path#export` → exit 0
- [x] Story AC naming the QA report, PASS with no `record` citation into it → exit 1
- [x] Every existing clean fixture still exits 0 with a grades block added

### Contract Tests

**Scope**: finalise Step 3c's block, extracted and run (`qa-finalise-rules-wiring.test.mjs`), and step 5–6's story preflight block, extracted and run (`record-criteria-dispatch.test.mjs`).

### Mutation list

Each fix must be mutation-proven, and the QA report records the mutation and the test it turned red:
- M1: drop the coverage loop → the missing-#12 test goes red
- M2: accept an empty `test_citation` on a behaviour PASS → the #198 test goes red
- M3: ignore member status → the 7-of-10 test goes red
- M4: skip the citation-resolve check → the unresolved-path test, which only that check can catch, goes red
- M5: stop reading the disqualified table → the scratch-row test goes red
- M6: remove the qa-read-back `internalReasonProblems` call → the read-back internal test goes red
- M7: drop the `record_criteria` token from a story dispatch → `record-criteria-dispatch.test.mjs` goes red

### Performance Tests

**Metrics**: wall time of `qa-read-back.js` on this task's own document at its last QA cycle.
**Method**: at least five runs, median compared with the bound, `uptime` recorded beside each run, outliers reported.

---

## 9. Success Criteria

### Functional

- [ ] `gradeProblems` returns a problem naming criterion `#k` for a document of N criteria whose grades cover every index but k, and none when all N are graded (Phase 1; `criteria-grades.test.mjs`)
- [ ] `gradeProblems` returns a problem for a `behaviour` grade of PASS with an empty `test_citation`, and none for a `documentation` grade of PASS citing `NOT_APPLICABLE: documentation criterion` with a resolving `code_citation` (Phase 1; `criteria-grades.test.mjs`)
- [ ] `gradeProblems` returns a problem naming the failing members for a flagged criterion graded PASS with 7 of 10 members PASS, a problem for a flagged PASS with no `members` and no `set_reason`, and none when a `set_reason` is given (Phase 1; `criteria-grades.test.mjs`)
- [ ] `gradeProblems` returns a problem for a citation whose path is not tracked or staged, or whose line is past the end of the file (Phase 1; `criteria-grades.test.mjs`)
- [ ] `gradeProblems` returns a problem for a record criterion whose `listing` location is `qa-report` and whose PASS grade has no `record` citation resolving into a QA report (a committed `.qa.N.` file or this cycle's staged one), and none when the record sits in an earlier cycle's committed QA report (Phase 1; `criteria-grades.test.mjs`)
- [ ] `gradeProblems` returns a problem for a `FAIL` grade beside `gate: PASS`, and beside `gate: CONCERNS` with no open `top_issues[]` entry, and none beside `gate: FAIL`, `gate: CONCERNS` with an open entry, or `gate: WAIVED` (Phase 1; `criteria-grades.test.mjs`)
- [ ] `internalReasonProblems` returns a problem for an empty reason, for `"Unchanged from gate 1."`, and for `skills/x/references/report-lint.js#lintReport`, and none for a `path#export` entry not in the table (Phase 2; `internal-boundary.test.mjs`)
- [ ] `qa-read-back.js` exits 1 on a task fixture whose gate grades every criterion but one, on a gate recording `boundary: internal` with a prose-led reason, and on a story fixture whose AC names the QA report with no `record` citation, and exits 0 on the same fixtures completed (Phase 3; `qa-read-back.test.mjs`)
- [ ] Both qa-story dispatches in step 5–6 carry `record_criteria=`, and the story preflight block, extracted and run against a story fixture, writes the engine's own listing (Phase 4; `record-criteria-dispatch.test.mjs`)
- [ ] Finalise Step 3c's block, extracted and run with a prose-led reason, exits non-zero via `internal-boundary.js` (Phase 4; `qa-finalise-rules-wiring.test.mjs`)

### Performance

- [ ] Median wall time of `qa-read-back.js --doc` on this task's document, over at least five runs with `uptime` beside each, is under 10 s on the LAN server. The figures and command are recorded in the QA report.

### Code Quality

- [ ] `CRITERION_KINDS` equals `behaviour` plus the kind names read from `finalise-dod-ac-prompt.md` Step 3 at test time (`criteria-grades.test.mjs`)
- [ ] Every mutation M1 to M7 in § 8 is recorded in the QA report with the test it turned red
- [ ] `npm run validate -- skills/qa-task/`, `skills/qa-story/` and `skills/finalise/` each exit 0, recorded in the QA report
- [ ] CI is green on the PR head

### Migration

- [ ] `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md` each cite `qa-record-criteria.md` for the record rule, and `qa-task`'s args entry no longer restates it
- [ ] `skills/finalise/SKILL.md`'s Step 3a `ok` row tells the confirm step to pair each item the criterion names with its line in the artifact
- [ ] Both QA skills' test-review steps say that a comment or prose counting or characterising test cases is checked against the cases, case by case
- [ ] `CHANGELOG.md` has an entry citing task.374 that names the new `criteria_grades` requirement

---

## 10. Risk Assessment

### High Risk Areas

**1. Work in flight halts at its next QA cycle**
- **Risk**: any task or story whose QA runs after merge needs a `criteria_grades` block, and its first read-back halts until QA writes one.
- **Probability**: High
- **Impact**: Major (one extra QA step, no data loss)
- **Mitigation**: the halt message names each missing grade and the remedy; Step 5's prose and gate schema show the block. Say so in the CHANGELOG entry.
- **Rollback**: revert the Phase 3 call in `qa-read-back.js`; the engines can stay.

### Medium Risk Areas

**1. The set flag overmatches**
- **Risk**: 60 of 220 recent criteria match the draft pattern, and each costs a member list or a `set_reason`.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: the flag asks for an answer and does not decide the grade. `set_reason` is one line. Phase 1 records the measured count.
- **Rollback**: narrow `SET_SIGNAL`.

**2. Citation resolution reads the wrong tree**
- **Risk**: a citation into a file QA wrote this cycle but has not staged reads as unresolved.
- **Probability**: Medium
- **Impact**: Minor
- **Mitigation**: resolve after the read-back's existing staging pass (it stages the gate, the report and in-directory link targets first).
- **Rollback**: forward fix.

**3. qa-read-back.test.mjs fixtures are heavy to update**
- **Risk**: about ten clean tests build criteria documents, and all need a grades block.
- **Probability**: High
- **Impact**: Minor
- **Mitigation**: one fixture helper that writes a complete block for a given criteria list.

### Low Risk Areas

**1. The disqualified table's shape changes**
- **Risk**: a reformatted table reads as empty.
- **Mitigation**: `readDisqualified` throws on zero rows, and a test asserts at least today's three.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- QA halts on a gate that finalise would pass (a false halt on a correct grade)
- `qa-read-back.js` exits 2 on a valid repository after merge

**Steps**:
1. Revert the Phase 3 commit (`qa-read-back.js` and its tests)
2. Run `npm run bundle` and commit the regenerated copies
3. Re-run the halted QA cycle

**Verification**: `qa-read-back.test.mjs` passes, and the halted work item's read-back exits 0.

### Partial Rollback (1-2 hours)

**When to Use**: one check misfires (for example, the set flag or citation resolution).
**Steps**:
1. Disable that check in `gradeProblems` and keep coverage and the citation-by-kind check
2. Keep the test that showed the misfire as a regression case

### Forward Fix (< 4 hours)

**When to Use**: a narrow misfire with a clear cause (pattern too broad, a path form not resolved).
**Approach**: fix the engine and add the misfiring input as a test case.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- Exit 2 on valid input, or a halt on a correct gate the remedy text cannot fix

**Non-Critical (Forward Fix)**:
- An over-broad set flag, or an unclear halt message

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-27
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.374.qa.7.qa-grades-every-criterion-like-finalise.md](./task.374.qa.7.qa-grades-every-criterion-like-finalise.md)
- **Gate File**: [task.374.gate.7.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.7.qa-grades-every-criterion-like-finalise.yml)

### Test Coverage Summary
- **Tests Executed**: 10060 (10057 pass, 0 fail, 3 skipped)
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Bug 7 is fixed. Three low review findings, none gating. CI had not finished on this head.
## Definition of Done - PASSED ✅

**Status:** ACCEPTED

**QA gate:** ✅ PASS (100/100), [gate 7](./task.374.gate.7.qa-grades-every-criterion-like-finalise.yml), report [QA 7](./task.374.qa.7.qa-grades-every-criterion-like-finalise.md)

✅ **Acceptance criteria:** 19 of 19
✅ **Tests and CI:** all 6 checks green on PR #1102 head `1afc2ef47`
✅ **PR review:** [pr-review 2](./task.374.pr-review.2.qa-grades-every-criterion-like-finalise.md) — APPROVE
✅ **Documentation:** CHANGELOG and skill docs updated
✅ **Security:** 4 checks pass; 59 probe cases, 0 reproduced
**Compliance:** not applicable

**Task marked as ACCEPTED on:** 2026-12-27

**Detailed verification log:** [task.374.dod.1](./task.374.dod.1.qa-grades-every-criterion-like-finalise.md)

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #188, #190, #194, #198, #203, #221, #227, #258 | create-task |
| 2026-12-26 | 1.1     | Review passed (8/10) — added the verdict-agreement check, three pinned tests, whole-criterion set flag, quoted `internal_reason` | review-task |
| 2026-12-26 |         | Status → ready-for-development | review-task |
| 2026-12-26 |         | Implemented — 17 source and test files, 18 bundled copies, 40 test declarations added (`git diff` count) | develop |
| 2026-12-26 |         | QA gate CONCERNS (80/100) — 6 findings | qa-task |
| 2026-12-26 |         | QA cycle 1 findings fixed — 4 bugs and 2 low findings, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate CONCERNS (85/100) — cycle 2, 6 findings | qa-task |
| 2026-12-26 |         | QA cycle 2 findings fixed — 6 findings, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate CONCERNS (90/100) — cycle 3, 2 findings | qa-task |
| 2026-12-26 |         | QA cycle 3 findings fixed — 2 findings, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate CONCERNS (90/100) — cycle 4, 4 findings | qa-task |
| 2026-12-26 |         | QA cycle 4 findings fixed — 4 findings, 1 iteration | qa-fix |
| 2026-12-26 |         | QA gate PASS (100/100) — cycle 5, 2 low notes | qa-task |
| 2026-12-27 |         | Review findings PC-1 and PC-2 fixed: per-run uptime and set-flag command recorded, 1 iteration | qa-fix |
| 2026-12-27 |         | QA gate CONCERNS (90/100) — cycle 6, 3 findings | qa-task |
| 2026-12-27 |         | QA cycle 6 findings fixed — 3 findings, 1 iteration | qa-fix |
| 2026-12-27 |         | QA gate PASS (100/100) — cycle 7, 3 low review findings | qa-task |
| 2026-12-27 | 1.2 | DoD passed — accepted (PR #1102) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: `criteria-grades.js`
- [x] Engine and kinds
- [x] Tests and set-flag measurement

### Phase 2: `internal-boundary.js`
- [x] Engine and CLI
- [x] Tests

### Phase 3: read-back wiring
- [x] Calls added
- [x] Fixtures migrated

### Phase 4: skills and pipeline
- [x] qa-task, qa-story, finalise
- [x] Step 5–6 story path and shared rule
- [x] Bundle

### Implementation Summary (2026-12-26)

- **Built**: `criteria-grades.js` and `internal-boundary.js`, both run by `qa-read-back.js`; the gate
  schema and prose in qa-task and qa-story; `qa-record-criteria.md`; the story preflight block in
  step 5–6; finalise Step 3c calls the engine.
- **Approach**: the engines check that a grade answers finalise's rules and never decide one. Where
  finalise accepts several forms, so does the check.
- **Differs from the plan**: a documentation or other non-behaviour PASS may cite a real test as well
  as `NOT_APPLICABLE`; only an *active* waiver is exempt from the verdict check (the gate schema makes
  a `WAIVED` gate valid only with one, so success criterion 6 holds for every valid gate); finalise
  keeps its three-condition prose beside the new block, because other tests pin it.
- **Added in QA cycle 1**: a `members` value that is not a block list of maps is refused; a measured
  PASS cites a QA report, gate or DoD; a reversed line range is refused; a criteria section with text
  and no numbered or checkbox entry halts.
- **Changed in QA cycle 2**: an `internal` reason's `path#export` is accepted in any spelling, and
  headings count as criteria-section text.
- **Changed in QA cycle 3**: an entry is disqualified when the reason names both a listed file and its
  export, in any spelling; the security prompt states the rule.
- **Changed in QA cycle 4**: the file name is searched in the reason's first word and the export in
  all the text after `#`; a table row that gives no entry halts the check; finalise Step 3c keys its
  reason file by work item and removes it, and Step 6 renders by the check's exit status.
- **Set flag, measured**: 64 of 220 criteria in tasks 353–372 (whole criterion text). Definition:
  `SET_SIGNAL` in `criteria-grades.js` over `readCriteriaEntries` of each task's own document. QA
  cycle 6 added "match" and "matches" to the pattern; the count is unchanged. The final pattern,
  command and output are in the
  [cycle-7 QA report](./task.374.qa.7.qa-grades-every-criterion-like-finalise.md).
- **Set flag, known limit**: the flag reads a fixed word list (`every`, `each`, `all`, `any`, `agree`,
  `agrees`, `match`, `matches`, `parity`). A set or parity worded another way ("matched", "matching",
  "agreed", "identical to", "same as") is not flagged, so only the member-by-member rule in
  `qa-task` and `qa-story` covers it.
- **Mutations** (each on a scratch copy; test that went red):
  M1 coverage loop → "a missing index is named"; M2 empty `test_citation` → "a behaviour PASS with an
  empty test_citation"; M3 member status → "7 of 10 members PASS"; M4 citation resolve → "untracked
  file, or past the end"; M5 disqualified table → "a disqualified reason are refused" and the CLI
  test; M6 read-back internal call → "task.374: boundary: internal with a prose-led reason"; M7 story
  dispatch token → "both variants' dispatches carry record_criteria"; M8 verdict check → "a FAIL grade
  beside a gate that leaves the loop".
- **Deferred**: none.

---

## References

- Observation #188 — Comments that characterise test cases are not checked against the cases
- Observation #190 — Record preflight ok means the location exists, and was read as the record being complete
- Observation #194 — qa-task graded an 'every new test red' criterion PASS while its own record showed 7 of 10; finalise caught it after three gates
- Observation #198 — qa-task and finalise grade criteria with different test-evidence rules
- Observation #203 — QA records boundary: internal with a reason /finalise rejects; only the last reader checks it
- Observation #221 — qa-task gates passed four times without grading criterion #12; finalise found its named step absent with one grep
- Observation #227 — qa-task misses check-mode parity on refusal fixtures
- Observation #258 — qa-story does not read record_criteria, so a story criterion's named record location is never filled before finalise
- Related: task.248 (read-back re-derives finalise rules), task.311 (task-path `record_criteria`), task.322 (`red-first.js`), task.259 (record preflight)

---

## Notes

### Important Reminders

- Edit `shared/resources/` sources, never the bundled `skills/*/references/` copies: `npm run bundle` reverts copy-only edits.
- Inside `shared/resources/`, cite a sibling by bare filename. A `shared/resources/<file>` literal there is a bundling instruction.
- Keep the kind list in one place. The test reads it from finalise's prompt and does not restate it.

### Future Improvements

- review-task could flag an unbounded "no measurable change" criterion and an impossible "every test red" criterion at authoring time (#194, #198).

---

**Status:** Accepted

**Next Steps**:
1. Implement according to implementation plan
2. Mark checkboxes as completed
3. Hand off to QA when complete
4. QA will create:
   - QA Report: `task.374.qa.{N}.qa-grades-every-criterion-like-finalise.md`
   - Bug Reports (if needed): `task.374.bug.{N}.{name}.md`
   - Quality Gate: `task.374.gate.{N}.qa-grades-every-criterion-like-finalise.yml` (co-located in task directory)
