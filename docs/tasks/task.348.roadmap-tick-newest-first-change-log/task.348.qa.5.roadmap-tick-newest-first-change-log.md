# QA Report: Task 348 - roadmap-tick writes to a newest-first Change Log and a numbered table

**Task**: [Link to task document](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate File**: [task.348.gate.5.roadmap-tick-newest-first-change-log.yml](./task.348.gate.5.roadmap-tick-newest-first-change-log.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-02
**Testing Completed**: 2026-12-02
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 5 re-reviews qa-fix cycle 4 (`dc8e34e0f`), which replaced the GitHub-anchor selector with a
table number on the owner's decision. The replacement holds: T348-QA-9 is resolved, all 116 tests
pass, and the new flag's probe engages on all 16 cases. Two issues stay open, neither HIGH. A new
front-matter skip hides a table when line 1 of the history file is a `---` rule (T348-QA-10). Six
criteria reworded for the replacement carry no approver mark in their own text (T348-QA-11..16).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — the QA budget is exhausted (5/5 gates, 4/4 fixes).

---

## Re-Review Context

| Previous issue | Severity | Status | Evidence |
| --- | --- | --- | --- |
| T348-QA-9 (fence inside front matter picks another table) | high | ✅ FIXED | Mechanism replaced. The cycle-4 input with `--change-log-table 1` ticks the live 3.1 table and reports line 8 (fixture 18). Front matter is opaque, so the live table is counted. |

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented (the key is new and unreleased)
- [x] Code on feature branch with open PR (#999)

### Review Methodology

Re-review, direct tools, plus one Explore diff reviewer. It was dispatched 05:23:23 UTC and took
142518 ms (`duration_ms`).

Re-review scope: files changed since gate 4 (head 0e0c23af19a8; 14 files) — default.
`SAFETY_REPROBE=false` (clause 1 false; the prior FAIL was reliability, not security). The security
probe was still re-run, because the cycle-1 record named a flag this cycle removed.

Diff review: code review.

CI on dc8e34e0f6d6: pending

Step 4b: `skills/develop-next/SKILL.md` has 3 changed blocks, all classified `mutating` (they commit
and push), 0 executed by the snippet engine: `changed-blocks-not-executed`. All three blocks run
under test instead. `tick-in-pr-blocks.test.mjs` runs the Step 3 tick block and the Step 4
in-task-pr block, and `roadmap-tick-call-sites.test.mjs` runs the Step 4 push arm, each in a fixture
repository with `{roadmapChangeLogTable}` bound to `""`, `9` and `1`.

---

## New Findings This Cycle

- **[medium]** `shared/resources/roadmap-tick.js:244` — T348-QA-10. Any file whose line 1 is `---`
  and that has a later `---` is treated as front matter, so a table between them is hidden. →
  Do not skip a leading block that holds a Change Log heading or a table row.
- **[medium]** `task.348.roadmap-tick-newest-first-change-log.md` § 9 — T348-QA-11..16. Criteria
  #1, #3, #5, #6, #9 and #10 were reworded without an approved-by mark in their own text. →
  The owner marks each one.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| --- | --- | --- | --- |
| Phase 1: order detection and top insert | PASS | Verified | Unchanged this cycle; fixtures 1–10 green. |
| Phase 2: table selector | CONCERNS | Verified | Replaced by the table number; T348-QA-10 in the new front-matter skip. |
| Phase 3: call sites and docs | PASS | Verified | Three develop-next blocks, develop-batch, configuration.md, CHANGELOG. |

**Overall Phase Completion**: 3/3 implemented, 1 with an open finding.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| #1 Fixtures 1–19 pass, `--check` agrees | PASS (unapproved rewording) | `command node --test shared/resources/tests/roadmap-tick.test.mjs`: 82/82. `bothWays` runs `--check` and the real run per fixture. |
| #2 Newest-first row at `headerLine + 2`, re-run `already` | PASS | Fixture 1. |
| #3 `--change-log-table 1` writes the first table and names it; none → ambiguous | PASS (unapproved rewording) | Fixtures 11, 16 (`table` deep-equal), fixture 14. |
| #4 Existing tests pass | PASS | 116/116 across the three suites; fast gate run 5 TEST_EXIT=0. |
| #5 Performance not applicable | PASS (unapproved rewording) | One `changeLogTables` scan, `shared/resources/roadmap-tick.js:349`. |
| #6 Mutations M1–M3, M11–M13 red | PASS (unapproved rewording) | See Code Review. |
| #7 CI green | unverified | CI pending on dc8e34e0f6d6. |
| #8 quick_validate develop-next, develop-batch | PASS | `✓ develop-next`, `✓ develop-batch`. |
| #9 CHANGELOG names the behaviour, flag and key | PASS (unapproved rewording) | `changelog-cites.sh task.348` → `cites (task 348)`; CHANGELOG.md:14–18. |
| #10 configuration.md documents key and counting rule | PASS (unapproved rewording) | configuration.md:320; `doc-links.js`: 48 links resolve. |
| #11 Owner acceptance repro recorded | pending | Pending re-vendor; the repro command is now `--check --change-log-table 1`. |

criteria-drift: drift (base: review-commit 4350b2b8a). Six criteria were reworded, none with an
approver in its own text. The owner's approval is recorded in the blockquote above § 9 and in the
Change Log, but the engine reads only the criterion's own text. These are T348-QA-11..16.

---

## Breaking Changes Validation

### Breaking Change: `--change-log-heading` / `roadmapChangeLogHeading` removed

Documented: Yes (CHANGELOG `[Unreleased]`, configuration.md)
Migration Path Provided: N/A. The flag and key were never released (both were added on this branch).
Consumer Code Updated: Yes. All three develop-next blocks and develop-batch now use `CLT`, and
`git grep` finds no remaining caller.

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (7)

**Issue: a leading `---` rule is read as front matter (T348-QA-10)**
- **Severity**: MEDIUM
- **Category**: Functional
- **Bug Report**: [task.348.bug.2.leading-rule-read-as-front-matter.md](./task.348.bug.2.leading-rule-read-as-front-matter.md)
- **Observation**: run in a scratch fixture, with HEAD `shared/resources/roadmap-tick.js`:

  ```text
  file: ---, ## Change Log, table 1.0, ---, ## Change Log, table 5.0
  no table number      → {"reason":"would-tick","version":"5.1","table":null}
  --change-log-table 2 → {"reason":"no-change-log"}
  control (# History on line 1):
  no table number      → {"reason":"ambiguous-change-log"}
  --change-log-table 2 → {"reason":"would-tick","version":"5.1","table":{"n":2,"line":10,...}}
  ```

- **Impact**: a history file that opens with a horizontal rule loses its first table to the count.
  A file the engine used to refuse as ambiguous then gets its row in the other table.
- **Provenance**: new in `dc8e34e0f`. `fencedLines` on origin/develop and on `0e0c23af1` has no
  front-matter branch (`awk … | grep -c -- '---'` gives 0, 0, 3).
- **Recommendation**: skip a leading `---` block only when no line in it is a Change Log heading or
  a `|` row, and add the case beside fixture 19.

**Issues: criteria reworded without an approver mark (T348-QA-11..16)**
- **Severity**: MEDIUM (one entry per criterion, as criteria-drift.js lists them)
- **Category**: Quality
- **Observation**: `criteria-drift.js --base-from-review develop` lists #1, #3, #5, #6, #9 and #10
  as `reworded`, each with `approved: false`.
- **Impact**: `/finalise`'s AC agent fails an unapproved criterion edit.
- **Recommendation**: the owner, who approved the replacement, marks each criterion
  `(approved by <name>)` in its own text.

### LOW Severity Issues (0)

**Total Issues**: HIGH: 0, MEDIUM: 7, LOW: 0

---

## NFR Assessment

### Performance — PASS
One table scan per tick. I/O is unchanged.

### Reliability — CONCERNS
T348-QA-10 writes to another table with exit 0 on a file that was previously refused.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 16 (record `task.348.qa.5.security.run.json`, `totals.executed`). Escaped: 0.
- Entry: `cli:shared/resources/roadmap-tick.js` with `--change-log-table {input}`, sink
  `markdown-structure`, fixture `task.348.qa.1.probe-setup.sh`, and cases in
  `task.348.qa.5.probe-cases.json`. Verdict: `engages`, `hostile-rejected-legitimate-accepted`,
  0 reproduced, 0 overblocked.
- boundary: true; boundary_signals: `["refuses"]`.

### Maintainability — PASS
The anchor code is deleted (the engine shrinks by about 240 lines). The task doc still marks
anchor-era items as delivered (CR-3, advisory).

---

## Code Review

Reviewer: Explore, 142518 ms, 16 files, 2599-line patch.

**Correctness bugs (2):**
- [medium/medium] `shared/resources/roadmap-tick.js:244` — CR-1: a leading `---` rule with a later
  `---` is treated as front matter, hiding a table. QA reproduced it with a control, so it is
  promoted as T348-QA-10 (origin: code-review, reproduced by QA).
- [low/low] `shared/resources/roadmap-tick.js:353` — CR-2: a tableless `## Change Log` followed by a
  `### Change Log` with a table is counted twice, both resolving to the same table. Not reproduced
  by QA, so it stays advisory and is carried to `recommendations.future`.

**Cleanups (1):**
- `task.348.roadmap-tick-newest-first-change-log.md:41` — CR-3: the amendment note's section
  references are wrong, and § 3/4/6/7 still mark the removed design as delivered. Advisory.

Anchors: CR-1 and CR-2 were read at the cited lines and match the quoted text.

**Mutation proofs** (run in qa-fix cycle 4, before this review; each restored and `cmp`-clean):

```text
mutation-proven: selectChangeLogByOrder tables[n-1] → tables[n] → fixtures 11/16, 12, 18, 19 red → covered
mutation-proven: fencedLines front-matter skip disabled → fixture 18 red → covered
mutation-proven: push-arm block drops --change-log-table → population test + push-arm block test red → covered
```

M1–M3 (order detection, top insert) were proven in cycle 1 and are unchanged since.

---

## Regression Testing

| Area | Result |
| --- | --- |
| roadmap-tick engine (82 tests) | PASS |
| develop-next call sites (roadmap-tick-call-sites, tick-in-pr-blocks) | PASS |
| Full fast gate (`CI=true npm run test:remote`, run 5) | PASS, TEST_EXIT=0 |
| `npm run bundle:check` | PASS, 129 skills, 0 problems |

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs shared/resources/tests/roadmap-tick-call-sites.test.mjs shared/resources/tests/tick-in-pr-blocks.test.mjs
CI=true npm run test:remote
npm run bundle:check
python3 skills/create-skill/scripts/quick_validate.py skills/develop-next
python3 skills/create-skill/scripts/quick_validate.py skills/develop-batch
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task> --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.348
command node shared/resources/security-probe.mjs --sink markdown-structure --entry cli:shared/resources/roadmap-tick.js --name change-log-table --argv <…--change-log-table {input} --check --json> --cases-file task.348.qa.5.probe-cases.json --fixture-setup task.348.qa.1.probe-setup.sh --record task.348.qa.5.security.run.json
```

Standards-named validation: `npm run validate` is covered by `quick_validate.py` for both changed
skills.

---

## Recommendations

### Immediate Actions (Blocking)

1. T348-QA-10: the front-matter skip must not hide a leading `---` block that holds a Change Log
   heading or a table row.
2. T348-QA-11..16: the owner marks each reworded criterion approved, in its own text.

### Short-term Actions (Non-Blocking)

1. CR-2: number distinct physical tables.
2. CR-3: correct the amendment note and annotate the anchor-era delivered marks.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: No HIGH. One reproduced medium in this cycle's new code, plus six medium
criteria-approval gaps. The QA budget is exhausted, so the loop cannot run another fix.
**Quality Score**: 20/100 (100 − 10 × 7 medium − 10 × reliability CONCERNS)

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T348-QA-10 fixed and re-gated; the criteria approvals marked.

---

**QA Report**: co-located at `task.348.qa.5.roadmap-tick-newest-first-change-log.md`
**Gate File**: co-located at `task.348.gate.5.roadmap-tick-newest-first-change-log.yml`
**Next Steps**: budget exhausted, so the next steps are the owner's decision.
