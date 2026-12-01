---
id: task.326
title: "Task 320's accepted residual is closed"
type: task
description: "Close the three findings the owner accepted at task 320's QA loop limit: a comment opener inside an HTML block that hides a fenced heading, an exact ci or pipeline key behind `?` or an alias that reads as the defaults, and a closed comment holding a fence marker that is refused."
tags: [finalise, ci, skills-config]
category: refactoring
status: accepted
priority: Low
risk_level: low
created: 2026-11-26
updated: 2026-12-01
completed_date: 2026-12-01
estimated_effort_hours: 4
github_issue: 995
pr_number: 996
---

# Technical Task: Task 320's accepted residual is closed

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.326.review.1.task-320-accepted-residual.md` implemented 2026-12-01
**GitHub Issue**: [#995](https://github.com/Gamaroff/agent-skills/issues/995)

---

## 1. Overview

Task 320 reached its QA loop limit with three findings open. The owner accepted them on 2026-11-26
(`task.320.gate.6.task-319-leftover-findings.yml`, `WAIVED`) and moved them here. This task closes
all three, in the two engines task 320 changed.

**Key deliverables:**

- `partsOf` in `shared/resources/finalise-rerun-at-head.js` opens a comment block only where Markdown
  does, so a comment opener inside an HTML block no longer hides a fenced `## ` line (T320-CR-601,
  [bug 5](../task.320.task-319-leftover-findings/task.320.bug.5.opener-inside-an-html-block-hides-a-fence.md)).
- `partsOf` reads a closed comment as closed at an indent of 1–3 spaces, also in a list item's content,
  so a legitimate document is no longer refused as `scan-broken` (T320-CR-603). An opener on a
  list-item marker line is read as develop reads it, and is refused (T326-CR-501, amended criterion 2).
- `topLevelKeys` in `shared/resources/ci-tree-equivalence.js` refuses an exact `ci` or `pipeline`
  key written behind `?` with a comment, or as an alias, instead of reading the defaults (T320-CR-602).
  As delivered, the rule is wider: any top-level row that is not a plain key is refused (T326-CR-502 to 504).

**As delivered (QA cycles 3–6, by owner decision):** the HTML-block tracking planned in §3 was
replaced by a narrower contract. A document that holds any line that may start an HTML block, at any
indent or behind a container marker, is searched whole. This accepts over-refusal (a valid document
answering `scan-broken`), and refuses all under-refusal. See §5.

**Expected outcome:** the eight security probe cases that fail at task 320's head (DoD run 2, plan
entries 19, 20 and 21: six hostile cases reproduced and two legitimate cases over-blocked) are held,
and every case that held before still holds.

## 2. Motivation

**Current problems:**

- **T320-CR-601 (medium, fails open).** A criteria section holding an HTML block (`<details>`, `<div>`,
  `<pre>`, `<table>`), then a column-0 `<!--`, then a fence holding `## y`, then a listed command,
  with a closing `-->` later in the document, answers `none-named` at exit 0. The command is not
  re-run, and nothing says so. Recorded 4 of 4 in `task.320.qa.6.task-319-leftover-findings.md`
  (Findings table, row T320-CR-601).
- **T320-CR-602 (low, fails open).** `? ci # c` followed by `: docsOnly:`, or `*k :` after
  `a: &k ci`, and the same for `pipeline`, is read as the defaults. `? ci` alone is refused. Four of 4
  in the same report (row T320-CR-602).
- **T320-CR-603 (low, fails closed).** A closed comment holding a fence marker, indented 1 or 3 spaces
  or in a list item, with the command only under `## Other`, answers `scan-broken`. The same document
  at column 0 answers `none-named`. Of the 5021 tracked documents, none has this shape (QA report 6).

**Benefits:**

- The re-run engine's refusal is no longer bypassed by an HTML block (fails open → refused).
- A configuration opt-out is never silently replaced by the defaults.
- No legitimate document is refused for an indented closed comment.
- Task 320's criteria 1 and 8 hold without an exception.

## 3. Technical Background

**Current architecture** (grepped 2026-11-26 at `f1ad02845`):

- `partsOf(text)` — `shared/resources/finalise-rerun-at-head.js:325`. It opens a comment block on any
  line where `line.startsWith("<!--")` and the line is before the last `-->`
  (`comment = i < lastEnd && !line.includes("-->")`). It does not track HTML blocks, so an opener
  inside `<details>` opens a block that Markdown never opens there (601). `startsWith` also means an
  opener indented 1–3 spaces, or inside a list item, opens nothing, so the fence marker inside it is
  read as a real fence and the document splits wrongly (603).
- `topLevelKeys(text, parsed)` — `shared/resources/ci-tree-equivalence.js:509` (re-grepped
  2026-12-01). It returns `[...Object.keys(parsed), ...writtenKeys(text)]`. `writtenKeys` (`:492`)
  reads the anchor, tag and `?` forms (task 320, T320-CR-502), but not `?` followed by a comment, and
  not an alias key (`*k`). A bare `? ci` or `? pipeline` is already refused by the written-versus-read
  count in `assertBlockRows` (`:593`), in both `parseConfig` and `parsePipelineConfig` (run at
  review, 2026-12-01), so a key `writtenKeys` reads goes through that same refusal in both arms.
- Both functions are read by the near-miss and block-row checks task 320 added: `assertBlockRows`
  and the re-run's criteria scan (`finalise-rerun-at-head.js:991`, `:1000`).
- **Same-class mechanism:** `withoutComments` (`finalise-rerun-at-head.js:294`) also decides where a
  comment opens, by its own rule (anywhere on a line, past code spans). This task leaves it unchanged
  and it sits beside `partsOf`: it feeds only the `placed` reading and the `visible` parts, and a
  comment it reads too widely hides more text, which widens `where` to the whole body or merges a
  command into the criteria part. Both of those fail closed (`scan-broken`).

**Target architecture:**

- `partsOf` follows CommonMark's rules for an HTML block. It opens no comment while inside one:
  - types 6 and 7 (`<details>`, `<div>`, `<table>`, `<section>` and the like) end at a blank line,
    and a type-7 tag cannot interrupt a paragraph;
  - type 1 (`<pre>`, `<script>`, `<style>`, `<textarea>`) ends at the line holding its closing tag,
    not at a blank line, so a `<pre>` block with a blank line in it still holds the opener.
- A comment (type 2, `<!--`) opens at column 0, as today. An opener indented 1–3 spaces, or inside a
  list item's content, opens a comment block **only when its `-->` comes before the next blank line**.
  A comment in a list item ends with the item in CommonMark, so one whose only closer stands after the
  item must not hide the fences up to it: that is the T320-CR-501 bypass. The bound holds both the
  603 fixtures (each closes two lines on) and every T320-CR-501 assertion.
- `writtenKeys` strips a trailing comment from a `?` key row before reading the key, and resolves an
  alias key against the anchors written in the file, so either form counts as a written `ci` or
  `pipeline` key and goes through the same refusal.

The probe cases are in `docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.cases.{20,21,22}.json`
(plan entries 19, 20 and 21; file indexes are 1-based).

## 4. Scope

**In scope:**

- ✅ `partsOf` in `shared/resources/finalise-rerun-at-head.js` (601, 603)
- ✅ `writtenKeys` / `topLevelKeys` in `shared/resources/ci-tree-equivalence.js` (602)
- ✅ Tests in `finalise-rerun-at-head.test.mjs`, `ci-tree-equivalence.test.mjs` and `push-policy.test.mjs`
- ✅ Closing task 320's bug 5

**Out of scope:**

- ❌ T320-CR-401 to 404, which task 320 carries separately
- ❌ A full CommonMark parser. The rules above cover the HTML block types that hide a fence, nothing more

## 5. Breaking Changes

**1. Two key spellings are refused that were read as the defaults.** Before: `? ci # c` / `: docsOnly:`
gave the default `ci` block, and so did an alias key (`a: &k ci` then `*k :`). The same holds for
`pipeline`. After: both are refused as a usage error, as `? ci` alone already is.
Affected: a `skills-config.yaml` using either spelling (none in this repository). Migration: write the
key plainly, `ci:`.

**2. As delivered, every top-level key that is not plain is refused.** QA cycles 3–5 replaced the
spelling list with one grammar rule. A top-level row that starts with a YAML indicator (an explicit
`?` key, an alias, an anchor, a tag, a flow collection, a block scalar) or that is a merge key `<<` is a
usage error. Migration: write every top-level key plainly. Anchors and aliases in values are not
affected.

**3. As delivered, a document that holds an HTML block is searched whole.** A listed command anywhere
in it is refused (`scan-broken`). This includes a few documents that Markdown reads correctly, such as
a column-0 `<div>` holding the criteria heading. The owner accepted this over-refusal at the cycle-3
escalation. The corpus comparison showed no tracked document changing its answer.

Neither change is breaking for a correct reader: 601 turns a silent `none-named` into the refusal
that criterion 1 always promised, and 603 turns a refusal into the answer the column-0 form already
gives.

## 6. Implementation Plan

> Detailed implementation guide: [task.326.plan.task-320-accepted-residual.md](task.326.plan.task-320-accepted-residual.md)

### Phase 1: Comment blocks by Markdown's rule (Risk: Medium)

Files: `shared/resources/finalise-rerun-at-head.js`, `shared/resources/tests/finalise-rerun-at-head.test.mjs`

- [x] Write the T320-CR-601 cases (each HTML block type, with and without a later closer) and see them red
- [x] Write the T320-CR-603 cases (indent 1 and 3, list item) and see them red
- [x] Write the `<pre>` case with a blank line inside the block (type 1 ends at `</pre>`) and see it red
- [x] Track HTML blocks of types 1, 6 and 7 in `partsOf`; open no comment inside one. Superseded at QA cycle 3: HTML blocks are not modelled, and a document that holds one is searched whole (`holdsHtmlBlock`)
- [x] Open a comment indented 1–3 spaces only when its `-->` comes before the next blank line and every line up to it keeps the indent. An opener on a list-item marker line is text (T326-CR-401, T326-CR-501)
- [x] Hostile control: a list-item opener whose only closer stands after the item ends answers `scan-broken`
- [x] Controls: every assertion in the T320-CR-501 test (`finalise-rerun-at-head.test.mjs:1308`) still holds, unchanged; an indent of 4 at top level after a blank line is code, not a comment; a column-0 opener still behaves as today

### Phase 2: Keys behind `?` with a comment, and alias keys (Risk: Low)

Files: `shared/resources/ci-tree-equivalence.js`, `shared/resources/tests/ci-tree-equivalence.test.mjs`, `shared/resources/tests/push-policy.test.mjs`

- [x] Write the four T320-CR-602 cases (`ci` and `pipeline`, each form) and see them red
- [x] Strip a trailing comment from a `?` row in `writtenKeys`. Removed after DoD 1: `RE_NOT_PLAIN_KEY` refuses every `?` row by its start, so the strip decided nothing (criterion 7)
- [x] Resolve an alias key against the file's anchors in `writtenKeys`
- [x] Controls: an alias that names another key is not counted; a `#` inside a quoted key is kept

### Phase 3: Verify and close (Risk: Low)

- [x] Re-run the DoD 2 probe plan, with the cases files copied to a scratch directory first (the plan's entries name them by `cases_file`, resolved in `--cases-base`; a base without them refuses every entry and still exits 0 with `reason: ran`). Never point `--cases-base` at task 320's directory. Expect 194 executed, 0 reproduced, 0 over-blocked
- [x] Corpus: every tracked `*.md` through the criteria scan, and every tracked YAML file through `parseConfig` and `parsePipelineConfig`, compared with `develop`
- [x] Mutation table: revert each remedy, name the test that goes red
- [x] Close task 320's bug 5; CHANGELOG entry citing (task 326)

## 7. Files Summary

**Core implementation:**

1. ✅ `shared/resources/finalise-rerun-at-head.js` — `partsOf`
2. ✅ `shared/resources/ci-tree-equivalence.js` — `writtenKeys`

**Tests:**

3. ✅ `shared/resources/tests/finalise-rerun-at-head.test.mjs`
4. ✅ `shared/resources/tests/ci-tree-equivalence.test.mjs`
5. ✅ `shared/resources/tests/push-policy.test.mjs`

**Bundled copies:** `npm run bundle` refreshes each skill's `references/` copy of both engines.

**Documentation:**

6. ✅ `CHANGELOG.md`
7. ✅ `docs/tasks/task.320.task-319-leftover-findings/task.320.bug.5.opener-inside-an-html-block-hides-a-fence.md` — status

## 8. Testing Strategy

**Unit tests.** New cases in the three suites above, each red before its change.
Command: `command node --test shared/resources/tests/finalise-rerun-at-head.test.mjs shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs`.

**Corpus.** Every tracked Markdown document answers as it does at `develop` (`git ls-files '*.md'`
through the re-run's criteria scan), and every tracked YAML file parses as it does at `develop`.

**Security.** The DoD 2 probe plan (22 entries, 194 cases) re-run against the change: 0 reproduced,
0 over-blocked. Run at review against the unchanged head (2026-12-01, 16 s): 194 executed, 6
reproduced, 2 over-blocked. The working command copies the cases files first:

```bash
S=$(mktemp -d)
cp docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.cases.*.json "$S/"
command node .agents/skills/finalise/references/security-probe-plan.mjs \
  --plan docs/tasks/task.320.task-319-leftover-findings/task.320.dod.2.security.plan.json \
  --record "$S/run.json" --cases-base "$S/task.320.dod.2.security.cases" \
  --repo-root "$(git rev-parse --show-toplevel)" --json
```

**Differential oracle for Phase 1.** Phase 1 widens what `partsOf` treats as a comment, so it must
still refuse what the base refuses. The T320-CR-501 test is that oracle: every case in it answers as
it does at `develop`. The corpus check cannot serve, because no tracked document has these shapes.

**Control cases.** Each rule has one instance of the same defect the cases above never name (a
`<section>` block, a `? pipeline` with a `#` in a quoted key) and one correct instance it must leave
alone.

## 9. Success Criteria

**Functional:**

- [ ] A criteria section whose HTML block holds a column-0 `<!--`, then a fence holding `## y`, then a listed command, is refused, with and without a later closer (T320-CR-601)
- [ ] A closed comment holding a fence marker, indented 1–3 spaces at document level, answers as the column-0 form does (T320-CR-603); one opened on a list-item marker line is read as `develop` reads it and is refused (approved by Lorien Gamaroff; amended 2026-12-01 for T326-CR-501)
- [ ] An exact `ci` or `pipeline` key behind `?` with a comment, or as an alias, is refused (T320-CR-602)
- [ ] The DoD 2 probe plan of task 320 runs 194 cases with 0 reproduced and 0 over-blocked, recorded in the QA report
- [ ] Every T320-CR-501 assertion in `finalise-rerun-at-head.test.mjs` holds unchanged, and a list-item opener whose only closer stands after the item ends answers `scan-broken` (held by that test)

**Code quality:**

- [ ] Every new test was red before its change; the red runs are in the QA report
- [ ] Reverting any one remedy turns a named test red; the table is in the QA report
- [ ] `npm test` passes under `CI=true`; `npm run bundle` leaves no diff
- [ ] The corpus comparison with `develop` (every tracked `*.md` through the criteria scan, every tracked YAML file through both parses) shows no changed answer, recorded in the QA report

**Migration:**

- [ ] CHANGELOG `[Unreleased]` cites (task 326) and names the refused key spellings
- [ ] Task 320's bug 5 reads Closed, citing this task

## 10. Risk Assessment

**MEDIUM — the HTML-block rule changes how every criteria section is split.** Probability: low.
Impact: a document that answered `none-named` could start answering a command, or (the widening of
the opener) a shape the base refuses could start answering `none-named`. Mitigation: the corpus check
above, compared with `develop`, and the T320-CR-501 test as the differential oracle for the widening.
Rollback: revert Phase 1 alone.

**LOW — the alias rule reads anchors the YAML subset may not.** Mitigation: resolve only an anchor
written on a top-level key row; anything else stays as it is.

**LOW — the bundle drifts.** Mitigation: `npm run bundle:check` in the gate.

## 11. Rollback Plan

**Immediate (< 1 hour).** Trigger: a tracked document's answer differs from `develop`, or a tracked
YAML file is refused. Steps: revert the phase's commit, run `npm run bundle`, re-run the three suites.

**Partial.** Phases 1 and 2 touch different engines, so each reverts alone.

**Forward fix.** A new spelling that slips past either rule is a forward fix with its own case.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-01
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.326.qa.8.task-320-accepted-residual.md](./task.326.qa.8.task-320-accepted-residual.md)
- **Gate File**: [task.326.gate.8.task-320-accepted-residual.yml](./task.326.gate.8.task-320-accepted-residual.yml)

### Test Coverage Summary
- **Tests Executed**: 9397 (fast gate; 9394 pass, 0 fail)
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Cycle 8 re-entered QA after DoD 1. The dead trailing-comment strip is removed with no change in behaviour, and the configuration reference states the refusal. One low docs cleanup is advisory. T326-CR-701 stays waived to a follow-up task.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.326.qa.8.task-320-accepted-residual.md`
**Gate File**: `task.326.gate.8.task-320-accepted-residual.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review**: `task.326.pr-review.2.task-320-accepted-residual.md` — APPROVE

All Definition of Done criteria have been verified (DoD run 2; run 1's two gaps were closed by `4feab2e82` and `aaa7ade30`):

✅ **Acceptance Criteria:** 11/11 met (4 re-judged, 7 carried from run 1; #8 graded from CI)
✅ **Tests & PR:** PR #996; 180/180 in the two engine suites at head; CI green on `7966d6f00` (all 6 checks, `test` after one recorded re-run of an unrelated red)
✅ **Documentation:** `docs/reference/configuration.md:471` states the refusal; CHANGELOG `[Unreleased]` cites (task 326)
✅ **Security Review:** PASS — probe plan re-run at head: 220 executed, 0 reproduced, 0 escaped
✅ **Compliance Review:** NOT_APPLICABLE — internal parsers only

**Carried forward:** T326-CR-701 (waived at gate 7) and the `1. <!-- c` withoutComments shape go to one follow-up task.

**Task marked as ACCEPTED on:** 2026-12-01

**Detailed Verification Log:** See `task.326.dod.2.task-320-accepted-residual.md` for complete verification evidence and timestamps. Run 1's gap report is `task.326.dod.1.task-320-accepted-residual.md`.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-26 | 1.0 | Initial draft: task 320's accepted residual (T320-CR-601, 602, 603) | create-task |
| 2026-12-01 | 1.1 | Review passed (8/10) after fixes: indented and list-item openers bounded so the T320-CR-501 assertions hold; type-1 `<pre>` ends at its closing tag; working probe command; 0 over-blocked added to the probe criterion; corpus criterion with a record; alias spelling in Breaking Changes; anchors re-grepped; GitHub issue #995 linked | review-task |
| 2026-12-01 |  | Status → ready-for-development | review-task |
| 2026-12-01 |  | Implemented — 2 engines, 3 test suites (4 new tests); probe plan 194/0 reproduced/0 over-blocked; corpus unchanged | develop |
| 2026-12-01 |  | Status → ready-for-review | develop |
| 2026-12-01 |  | QA gate FAIL (70/100) — 4 findings | qa-task |
| 2026-12-01 |  | Status → in-progress | qa-task |
| 2026-12-01 |  | QA findings fixed — T326-CR-101 to 104, 4 new tests; cycle 1; Status → ready-for-review | qa-fix |
| 2026-12-01 |  | QA gate FAIL (80/100) — 3 findings | qa-task |
| 2026-12-01 |  | Status → in-progress | qa-task |
| 2026-12-01 |  | QA findings fixed — T326-CR-201 to 203, 1 new test and 2 cases; cycle 2; Status → ready-for-review | qa-fix |
| 2026-12-01 |  | QA gate FAIL (50/100) — 5 findings | qa-task |
| 2026-12-01 |  | Status → in-progress | qa-task |
| 2026-12-01 |  | QA findings fixed — T326-CR-301 to 305 by narrowing the contract (third strike, user decision); cycle 3; Status → ready-for-review | qa-fix |
| 2026-12-01 |  | QA gate FAIL (60/100) — 2 findings | qa-task |
| 2026-12-01 |  | Status → in-progress | qa-task |
| 2026-12-01 |  | QA findings fixed — T326-CR-401, 402, 1 new test and 4 cases; cycle 4; Status → ready-for-review | qa-fix |
| 2026-12-01 |  | QA gate FAIL (50/100) — 4 findings; loop limit reached | qa-task |
| 2026-12-01 |  | Status → in-progress | qa-task |
| 2026-12-01 |  | Success criterion 2 amended: a list-item comment opener is read as on develop and refused (T326-CR-501; user decision at the loop-limit escalation) | develop-task |
| 2026-12-01 |  | QA findings fixed — T326-CR-501 to 504, 1 new test and 9 cases; cycle 5; Status → ready-for-review | qa-fix |
| 2026-12-01 |  | QA gate FAIL (70/100) — 2 findings | qa-task |
| 2026-12-01 |  | Status → in-progress | qa-task |
| 2026-12-01 |  | QA findings fixed — T326-CR-601, 602, 1 new test; cycle 6; Status → ready-for-review | qa-fix |
| 2026-12-01 |  | QA gate CONCERNS (90/100) — 1 finding (pre-existing) | qa-task |
| 2026-12-01 |  | Gate 7 residual accepted (WAIVED, approved by Lorien Gamaroff): T326-CR-701 goes to a follow-up task | develop-task |
| 2026-12-01 |  | PR review CONCERNS: overview, target architecture, Phase 1 and Breaking Changes brought into line with the delivered contract; pr_number added (PC-1 to PC-4) | review-pr |
| 2026-12-01 |  | DoD incomplete — 2 gaps identified (criterion #7, configuration reference) | finalise |
| 2026-12-01 |  | QA gate PASS (100/100) — 0 findings; DoD 1 gaps closed (cycle 8) | qa-task |
| 2026-12-01 | 1.2 | DoD passed — accepted (PR #996) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: Comment blocks by Markdown's rule
- [x] Phase 2: Keys behind `?` with a comment, and alias keys
- [x] Phase 3: Verify and close

## References

- [Task 320](../task.320.task-319-leftover-findings/task.320.task-319-leftover-findings.md) — gate 6 `WAIVED`, DoD run 2
- [Task 320 QA report 6](../task.320.task-319-leftover-findings/task.320.qa.6.task-319-leftover-findings.md)
- [Task 320 bug 5](../task.320.task-319-leftover-findings/task.320.bug.5.opener-inside-an-html-block-hides-a-fence.md)

## Notes

- QA report: `task.326.qa.{N}.task-320-accepted-residual.md`
- Bug reports: `task.326.bug.{N}.{name}.md`
- Quality gate: `task.326.gate.{N}.task-320-accepted-residual.yml`
