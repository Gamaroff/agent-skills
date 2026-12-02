# QA Report: Task 348 - roadmap-tick writes to a newest-first Change Log and a named table

**Task**: [task.348.roadmap-tick-newest-first-change-log.md](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate File**: [task.348.gate.1.roadmap-tick-newest-first-change-log.yml](./task.348.gate.1.roadmap-tick-newest-first-change-log.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-01
**Testing Completed**: 2026-12-01
**Gate Status**: CONCERNS

---

## Executive Summary

All three phases are in place and match the plan. The 17 fixtures pass both ways (`--check` and a real run), the six planned mutations each turn their tests red, and a 12-case probe of `--change-log-heading` found no accepted hostile input. Two reproduced findings keep the gate at CONCERNS: a false claim in `configuration.md` about the heading with the roadmap's own path (medium), and an anchor collision in `headingAnchors` (low).

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL — fix T348-QA-1 first.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and is complete (status `ready-for-review`)
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR (#999)

### Review Methodology

Direct tools, plus one read-only Explore subagent for the diff review (dispatched 21:32Z, returned after 125 s by its completion notice). First review, so the whole branch diff was reviewed (bundled `references/` copies excluded as byte copies).

- Diff review: code review (the change set holds code).
- Step 4b: `qa-execute-snippets.mjs` over `skills/develop-next/SKILL.md` and `skills/develop-batch/SKILL.md` with `--diff-base` the merge base. develop-next: 3 changed blocks, all classified `mutating` (they write the roadmap and run git), 0 executed → `changed-blocks-not-executed`. develop-batch: 0 changed blocks. All three changed develop-next blocks are executed instead by committed behaviour tests in scratch repositories: the Step 3 tick block and the Step 4 in-task-pr block (`tick-in-pr-blocks.test.mjs`, the two `task.348:` tests) and the Step 4 push arm (`roadmap-tick-call-sites.test.mjs`, push-arm test). Recorded as covered, not a gate finding.
- CI_SUMMARY=CI on 4350b2b8ae6d: pending

---

## New Findings This Cycle

First review — every finding is new; see Code Review.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: order from the newest row, and the top insert | PASS | Verified | `logOrder` at `roadmap-tick.js`; insert at `headerLine + 2` for newest-first; fixtures 1–10, 17 |
| Phase 2: the heading selector | CONCERNS | Verified | `headingAnchors`, `changeLogByAnchor`, usage guards; fixtures 11–16; T348-QA-2 (anchor collision) |
| Phase 3: config key, call sites, docs, bundle | CONCERNS | Verified | three blocks bind `CLH`; T348-QA-1 (configuration.md claim) |

**Overall Phase Completion**: 3/3 implemented; 2 with findings.

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Evidence |
| --------- | ------ | ------ | ------ | -------- |
| Fixtures 1–17 pass, `--check` agrees with a real run | all | all | PASS | `roadmap-tick.test.mjs` fixture tests; the `bothWays` helper asserts the pair on each |
| Newest-first row at exactly `headerLine + 2`, re-run `already` | yes | yes | PASS | fixture 1 test |
| `--change-log-heading change-log` writes only the first of three tables | yes | yes | PASS | fixtures 11/16 test (other lines byte-identical) |
| Existing roadmap-tick tests pass, `:628` rewritten | yes | yes | PASS | 114/114 across the three suites |
| Performance | not applicable | — | N/A | criterion states not applicable |
| Mutations M1–M6 each turn their named test red | 6/6 | 6/6 | PASS | table below |
| PR CI green | green | pending | UNVERIFIED | CI read once at 4350b2b: pending; graded at `/finalise` |
| `quick_validate.py` passes for develop-next and develop-batch | pass | pass | PASS | outputs below |
| CHANGELOG `[Unreleased]` names the behaviour, flag and key | yes | yes | PASS | `changelog-cites.sh 348` → cites (task 348) |
| `configuration.md` documents the key and the anchor rule | yes | partly | CONCERNS | T348-QA-1: the roadmap-own-path sentence is false |
| Owner acceptance repro | owner-run | not run | UNVERIFIED | owner-run in the consumer repository after re-vendor; not runnable here |

Criteria drift: `criteria-drift.js` → `clean` (base: review commit).

### Mutation evidence (M1–M6)

Each mutation was applied with the Edit tool on a `cp` snapshot and restored from it; the suite was green before and after.

```
mutation-proven: M1 insert forced to lastLine + 1 → fixtures 1, 3, 6, 8, 9, 11/16, 12, 17 red → covered
mutation-proven: M2 whole-column monotonic check reintroduced → fixtures 1, 3, 4/5, 9, 10, 11/16, 12, 17 red → covered
mutation-proven: M3 newest-end parse rule disabled → fixture 10 and the T337-QA-9 control red → covered
mutation-proven: M4 -N suffix dropped → fixtures 12, 13 and the headingAnchors unit test red → covered
mutation-proven: M5 Change Log heading check skipped on the selected heading → fixture 13 red → covered
mutation-proven: M6 push arm drops --change-log-heading → call-sites population test and push-arm behaviour test red → covered
```

### quick_validate outputs

```
$ python3 skills/create-skill/scripts/quick_validate.py skills/develop-next
  ✓ develop-next
$ python3 skills/create-skill/scripts/quick_validate.py skills/develop-batch
  ✓ develop-batch
```

---

## Breaking Changes Validation

### Breaking Change: newest-first tables now tick instead of refusing

Documented: Yes (task § Breaking Changes, CHANGELOG)
Migration Path Provided: Yes — none needed; oldest-first tables append exactly as before (fixture 2)
Migration Tested: Yes (fixture 2 control, ascending control in fixture 1)
Consumer Code Updated: N/A

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (1)

**Issue: configuration.md says the heading is ignored with the roadmap's own path; it is refused**
- **Severity**: MEDIUM
- **Category**: Functional (documentation contract)
- **Gate id**: T348-QA-1
- **Observation**: `docs/reference/configuration.md` row `developNext.roadmapChangeLogHeading` says that with `roadmapChangeLog` set to the roadmap's own path the heading "is not passed". The three develop-next blocks pass it for any `CL` other than empty or `none`, and `roadmap-tick.js` returns `usage` for that combination (fixture 15, re-run this cycle: ✔).
- **Impact**: a config the doc calls harmless makes every tick HALT after the merge (`merged: true, ticked: false`).
- **Recommendation**: state that the combination is refused as `usage`, in configuration.md and the develop-next paragraph.
- **Priority**: P2

### LOW Severity Issues (1)

**T348-QA-2 — anchor collision.** Reproduced:

```
$ command node -e '…headingAnchors(["## Change Log 1","## Change Log","## Change Log"])…'
[ 'change-log-1', 'change-log', 'change-log-1' ]
control: [ 'change-log', 'change-log-1' ]   # two plain headings, correct
```

GitHub gives `change-log-2` for the third heading. `headingAnchors` is not on `origin/develop` (grep count 0), so the defect is new to this change.

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Performance — PASS
Not applicable by the task criteria. `logOrder` and `headingAnchors` are single passes over the table and the file.

### Reliability — PASS
Every refusal leaves both files byte-identical (asserted in fixtures 4/5, 10, 13, 14, 15). `--check` and a real run agree on every fixture.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 12 (run record `task.348.qa.1.security.run.json`: executed 12, reproduced 0, escaped 0)
- `boundary: true` — `--change-log-heading` accepts or refuses an anchor; boundary signal from the criteria: `refuses`.
- Probe: `security-probe.mjs --sink markdown-structure --entry cli:shared/resources/roadmap-tick.js` with `--change-log-heading {input} --check`, fixture built by `task.348.qa.1.probe-setup.sh` (three Change Log tables), cases in `task.348.qa.1.probe-cases.json`. Accepted: `change-log`, `change-log-1`. Refused: empty, `change log`, `change-log\n`, `Change-Log`, `history`, `change-log-continued--v20v2x`, `change-log-2`, `change-.*`, `../change-log`, `$(touch PWNED)`. The NUL case errored: an argv element cannot carry NUL, so it never reaches the engine.

### Maintainability — PASS
Header, doc comments and the config reference updated. Cleanups CR-4 and CR-5 are advisory.

---

## Code Review

Reviewer: read-only Explore subagent, `code-review-prompt.md`. Anchors checked with `finding-anchors.js` (`ok`). `code_review_blocking=true` (pipeline run).

**Correctness bugs (3):**
- [medium/medium] `docs/reference/configuration.md:320` — the heading with the roadmap's own path is refused, not "not passed" → fix the doc. **Reproduced by QA → T348-QA-1** (origin: code-review, reproduced by QA; confidence recorded unchanged).
- [low/high] `shared/resources/roadmap-tick.js:350` — repeat numbering can collide with another heading's own slug → github-slugger rule. **Reproduced by QA with a control → T348-QA-2.**
- [low/medium] `shared/resources/roadmap-tick.js:425` — greatest version at both ends (e.g. two rows both `1.0`) is refused where the old rule appended. Not promoted: the task spec chose refusal for this case (fixture 5, "max at both ends → refuse"). Routed to `recommendations.future`.

**Cleanups (2):**
- `shared/resources/roadmap-tick.js:348` — the slug drops combining marks (`\p{M}`) and slugs raw Markdown (linked headings) → keep `\p{M}`, strip inline syntax, or document.
- `shared/resources/roadmap-tick.js:363` — `changeLogByAnchor` runs twice per tick → compute once.

---

## Regression Testing

| Area | Result |
| ---- | ------ |
| `roadmap-tick.test.mjs` (pre-existing tests, incl. T337-QA-9 control and the two-table refusal) | PASS |
| `roadmap-tick-call-sites.test.mjs` (commit blocks, push arm) | PASS |
| `tick-in-pr-blocks.test.mjs` (in-PR tick, in-task-pr Step 4) | PASS |
| Fast gate `npm run ci:fast`, `CI=true`, LAN server | PASS (run 2; run 1 failed Prettier only) |

---

## Test Artifacts

### Files Reviewed
`shared/resources/roadmap-tick.js`, the three test files, `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, `docs/reference/configuration.md`, `CHANGELOG.md`.

### Test Commands Executed
```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs shared/resources/tests/roadmap-tick-call-sites.test.mjs shared/resources/tests/tick-in-pr-blocks.test.mjs   # 114/114
CI=true npm run test:remote   # ci:fast, TEST_EXIT=0
npm run bundle:check          # 129 skills, 0 problems
command node .agents/skills/qa-task/references/security-probe.mjs --sink markdown-structure --entry 'cli:shared/resources/roadmap-tick.js' … --record docs/tasks/task.348.roadmap-tick-newest-first-change-log/task.348.qa.1.security.run.json
command node .agents/skills/qa-task/references/qa-execute-snippets.mjs --file skills/develop-next/SKILL.md --diff-base <merge-base> --copy-as skills:.agents/skills --json
```

### Coverage Report
Not measured (node:test without coverage); behaviour coverage is the fixture and mutation evidence above.

---

## Recommendations

### Immediate Actions (Blocking)
1. T348-QA-1 — correct the roadmap-own-path sentence (P2).
2. T348-QA-2 — make repeat anchors unique by GitHub's rule, with a fixture.

### Short-term Actions (Non-Blocking)
1. CR-3 Date-column fallback for a tie at both ends.
2. CR-4, CR-5 cleanups.

---

## Final Assessment

**Gate Status**: CONCERNS
**Rationale**: one reproduced medium documentation defect and one reproduced low engine defect; everything else verified.
**Quality Score**: 90/100

**Deployment Recommendation**: CONDITIONAL
**Conditions**: T348-QA-1 fixed.

---

**QA Report**: co-located at `task.348.qa.1.roadmap-tick-newest-first-change-log.md`
**Gate File**: co-located at `task.348.gate.1.roadmap-tick-newest-first-change-log.yml`
**Next Steps**: `/qa-fix` for T348-QA-1 and T348-QA-2, then QA cycle 2.
