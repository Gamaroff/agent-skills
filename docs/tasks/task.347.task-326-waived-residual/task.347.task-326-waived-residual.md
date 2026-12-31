---
id: task.347
title: "Task 326's waived residual is closed"
type: task
description: "Refuse a skills-config.yaml document-marker row that carries content (`--- {pipeline: …}`), which today reads as the ci and pipeline defaults, and classify the unconfirmed `1. <!-- c` criteria-scan finding before fixing it."
tags: [ci, skills-config, finalise]
category: refactoring
status: accepted
priority: Low
risk_level: low
created: 2026-12-01
updated: 2026-12-07
completed_date: 2026-12-07
pr_number: 1040
estimated_effort_hours: 4
github_issue: 997
---

# Technical Task: Task 326's waived residual is closed

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.347.review.1.task-326-waived-residual.md` implemented 2026-12-07
**GitHub Issue**: [#997](https://github.com/Gamaroff/agent-skills/issues/997)

---

## 1. Overview

Close the two findings that task 326's gate 7 waived to a follow-up task (approved by Lorien Gamaroff, 2026-12-01). The first is reproduced: a top-level YAML document-marker row that carries content (`--- {pipeline: {pushRecordCommits: eager}}`) is read as no key, so `skills-config.yaml` silently yields the defaults. The second, the `1. <!-- c` "withoutComments" shape, did not reproduce as described when this task was written, so it is diagnosed before anything is changed.

**Scope**: `writtenKeys` in `shared/resources/ci-tree-equivalence.js` refuses a document-marker row with content, on both the `ci` and the `pipeline` path. The `1. <!-- c` finding is reproduced and classified, and is fixed here only if it is a real wrong answer with a small fix.

---

## 2. Motivation

### Current Problems

1. **A document-marker row with content reads as the pipeline defaults (T326-CR-701, medium).** `RE_NOT_PLAIN_KEY` (`shared/resources/ci-tree-equivalence.js:496`) does not match a row starting with `-`. `parseYamlSubset` drops the row, and `parsePipelineConfig` (`:698`) returns `{ pushRecordCommits: "batched" }`. A file holding `--- {pipeline: {pushRecordCommits: eager}}` asked for `eager`.
2. **The ci path has the same hole, wider than gate 7 recorded.** Gate 7 says the ci path "already refuses the shape via assertMapping". That holds only when the row is the file's only content. With any second top-level key, `assertMapping` (`:574`) sees a non-empty mapping and passes, and `parseConfig` (`:623`) returns the `ci.docsOnly` defaults. Measured below.
3. **The `1. <!-- c` finding is recorded with an unverified remedy and a cause that does not hold.** Gate 8 lists "`1. <!-- c` then a fence indented 2 answers none-named via withoutComments" with `remedy: unverified`. The same `none-named` answer appears with no comment at all, so the stated cause is wrong (measured below).

### Benefits

- A configuration that asks for `eager`, or opts out of the docs-only rule, is either read or refused, never silently replaced by the defaults.
- One rule in `writtenKeys` covers both config paths, as `RE_NOT_PLAIN_KEY` already does for the other non-plain spellings.
- The second finding is either fixed with a named cause or closed with evidence, rather than left as a recommendation nobody ran.

---

## 3. Technical Background

### Current Architecture

- `writtenKeys(text)` (`shared/resources/ci-tree-equivalence.js:504`) walks the top-level rows and throws a `UsageError` on any row `RE_NOT_PLAIN_KEY` (`:496`, `/^(?:[?:](?:\s|$)|[[{&*!|>%@`]|<<\s*:)/`) matches. A row starting with `-` or `.` is not matched.
- `topLevelKeys(text, parsed)` (`:524`) feeds both `parseConfig` (`:623`) and `parsePipelineConfig` (`:698`).
- `assertMapping(text, parsed)` (`:574`) refuses content that parses to no mapping. `parseConfig` calls it; `parsePipelineConfig` does not.
- Since task 326 (`4feab2e82`), `writtenKeys` tests `raw.trim()` with no trailing-comment strip (`:510-513`).

**Reproduction of T326-CR-701 (run on develop at `27531e201`, 2026-12-01):**

```bash
command node -e '
const m=require("./shared/resources/ci-tree-equivalence.js");
const show=(n,f,t)=>{try{console.log(n,JSON.stringify(f(t)))}catch(e){console.log(n,"THROWS")}};
show("pipe only",  m.parsePipelineConfig, "--- {pipeline: {pushRecordCommits: eager}}\n");
show("ci only",    m.parseConfig,         "--- {pipeline: {pushRecordCommits: eager}}\n");
show("pipe+key",   m.parsePipelineConfig, "--- {pipeline: {pushRecordCommits: eager}}\nother: 1\n");
show("ci+key",     m.parseConfig,         "--- {ci: {docsOnly: {enabled: false}}}\nother: 1\n");
show("... +key",   m.parsePipelineConfig, "... {pipeline: {pushRecordCommits: eager}}\nother: 1\n");
show("bare ---",   m.parsePipelineConfig, "---\npipeline:\n  pushRecordCommits: eager\n");'
```

| Input | Function | Today |
| --- | --- | --- |
| `--- {pipeline: …}` alone | `parsePipelineConfig` | `batched` (defaults) ❌ |
| `--- {pipeline: …}` alone | `parseConfig` | refused by `assertMapping` ✅ |
| `--- {pipeline: …}` + `other: 1` | `parsePipelineConfig` | `batched` (defaults) ❌ |
| `--- {ci: {docsOnly: {enabled: false}}}` + `other: 1` | `parseConfig` | `enabled: true` (defaults) ❌ |
| `... {pipeline: …}` + `other: 1` | `parsePipelineConfig` | `batched` (defaults) ❌ |
| bare `---` then a block `pipeline:` (control) | `parsePipelineConfig` | `eager` ✅ |

**Corpus:** no tracked YAML file carries the shape. `git ls-files '*.yaml' '*.yml' | xargs grep -lE '^(---|\.\.\.)[[:space:]]+[^[:space:]]'` returned nothing over 1322 files on 2026-12-01. A bare `---` or `...` row is legitimate and must keep working.

**The `1. <!-- c` finding, probed (2026-12-01, develop at `27531e201`).** It was run through the `reader()` helper at `shared/resources/tests/finalise-rerun-at-head.test.mjs:1181` (as of `27531e201`), in a scratch copy of the suite (removed after). Config `finalise.rerunAtHead: [echo a]`, document `# T / ## Success Criteria / See below. / {block} / ## AC1 x / - \`echo a\` passes / ## Other / None.`:

| `{block}` | Answer |
| --- | --- |
| `1. <!-- c` / two-space fence / `  -->` / two-space fence | `none-named` |
| `1. text` / two-space fence / `  x` / two-space fence (**no comment**) | `none-named` |
| `1. <!-- c` / three-space fence / `   -->` / three-space fence | `none-named` |
| `- <!-- c` / two-space fence / `  -->` / two-space fence | `scan-broken` |
| (empty: no block) | `scan-broken` |
| column-0 `<!-- c` / fence / `-->` | `scan-broken` |

Because the comment-free `1. text` row gives the same answer, the cause is not `withoutComments` (`shared/resources/finalise-rerun-at-head.js:294`). The likelier cause is that `readCriteriaEntries` (imported from `criteria-section.js`, `finalise-rerun-at-head.js:95`) reads a numbered item in the criteria section as a criterion. Then `entries` is non-empty (`:1106-1107`), the whole-document search is skipped, and a command under a later `## AC1` heading is not searched. That may be correct behaviour. This is **unverified**, and Phase 1 decides it.

### Target Architecture

- `writtenKeys` refuses a top-level row that is a document marker followed by content: `/^(?:---|\.\.\.)[ \t]+\S/`. A bare `---` or `...` row (optionally followed by a comment) is not refused, because `significantLines` (`:467`) strips the comment and drops the bare marker before the rule is asked. Review 1 proposed a `(?!#)` lookahead (the plan's form) so that the regex would also be right on its own. At develop, the mutation proof showed it is held by no input: with it removed, every control stays green, because `--- # c` never reaches the rule. So it is not shipped. The `--- # c` controls hold the behaviour through `significantLines`. Both config paths go through `writtenKeys` via `topLevelKeys`, so one rule covers both.
- As built (QA cycles 2–3), one shape of content on a `---` row stays readable: root node properties from a closed allow-list, `RE_MARKER_PROPERTIES_ONLY`. That is `!!map`, `!<tag:yaml.org,2002:map>`, or an anchor named in `[A-Za-z0-9_-]`, optionally followed by a comment. `writtenKeys` drops such a row before it takes its indent reference (T347-CR-201, 301, 302). Any other property, or a node against one, is refused.
- The `1. <!-- c` finding ends in one of two states. Either it is fixed, with a named cause and a test. Or it is closed as correct behaviour, with the probe table above, re-run, recorded in the QA report.

### Existing mechanisms this sits beside

`RE_NOT_PLAIN_KEY` is the one refusal for non-plain top-level rows. The new pattern extends that rule (a second alternative or a sibling regex tested in the same place), not a second mechanism. `assertMapping` stays as it is. Adding it to `parsePipelineConfig` would cover only the alone-in-the-file case (table rows 1 and 2), so it is not the fix.

---

## 4. Scope

### In Scope

✅ `writtenKeys` refuses a document-marker row with content, for `ci` and `pipeline`
✅ Regression tests in `ci-tree-equivalence.test.mjs` and `push-policy.test.mjs`, with bare-marker controls
✅ Bundled `references/` copies regenerated (`npm run bundle`)
✅ `docs/reference/configuration.md` and CHANGELOG updated
✅ Reproduce and classify the `1. <!-- c` finding; fix it only if Phase 1 finds a wrong answer with a small, local fix

### Out of Scope

❌ Multi-document YAML support (a `skills-config.yaml` is one document)
❌ A rewrite of `readCriteriaEntries` or `criteria-section.js`. If Phase 1 finds a real defect there that needs more than a local fix, file it as its own task
❌ Changing `assertMapping`

---

## 5. Breaking Changes

### A document-marker row with content is refused

**Before:** `--- {pipeline: {pushRecordCommits: eager}}` reads as the defaults (`batched`), with no message.
**After:** the same file is refused with a `UsageError` (exit 2) naming the row.

**Affected:** a `skills-config.yaml` that puts content on its `---` or `...` line. No tracked file does (corpus count above).

**Migration path:** move the content to its own line under a bare `---`, as a block mapping:

```yaml
---
pipeline:
  pushRecordCommits: eager
```

---

## 6. Implementation Plan

> Detailed implementation guide: [task.347.plan.task-326-waived-residual.md](task.347.plan.task-326-waived-residual.md)

### Phase 1: Classify the `1. <!-- c` finding (Risk: Low)

- [x] Re-run the probe table in § 3 at the branch head, in a scratch copy of the suite, and record it in the QA report
- [x] Find what makes the `1.` rows answer `none-named`: read `readCriteriaEntries` in `shared/resources/criteria-section.js` and name the line
- [x] Decide whether `none-named` is wrong for that document (a command the document shows as a criterion that is never re-run), and record the decision with its reason
- [x] Wrong, with a local fix: add a test that is red first, then fix. Correct, or the fix is not local: record the decision; for the second case, file a task — **outcome: wrong, fix not local; filed as general bug [bug.24](../../bugs/bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md)** (a bug, not a task: it is a wrong answer in an existing engine, and the bug registry feeds the same `/develop-next` fallback)

**Phase 1 result (2026-12-07, at `952492faa`).** Cause: `RE_NUMBERED` (`criteria-section.js:28`), matched in `readCriteriaEntries` at `:107`, reads `1. <!-- c` and `1. text` as a criterion. `entries` is then non-empty, so the branch at `finalise-rerun-at-head.js:1106-1107` that searches AC headings is skipped, and `echo a` under `## AC1 x` is never compared. The comment and the fence play no part: `1. text` with no fence also answers `none-named`. By the engine's own model, a `none-named` here is wrong: the fallback branch treats an AC heading that holds criteria as a place criteria stand. The fix is not local. It has to settle every AC-heading edge case the fallback settled over more than ten review findings, and it changes answers. So it is filed as bug.24 and not fixed here.

### Phase 2: Refuse a document-marker row with content (Risk: Low)

- [x] Add the document-marker refusal next to `RE_NOT_PLAIN_KEY` in `writtenKeys`, with an error that names the row and the migration
- [x] Tests red before the change: every ❌ row of the § 3 table refused, on both paths, `---` and `...`
- [x] Controls green before and after: a bare `---`, a bare `...`, `--- # comment`, and a block mapping after a bare marker
- [x] `npm run bundle`

### Phase 3: Docs and changelog (Risk: Low)

- [x] `docs/reference/configuration.md` (the not-plain-key paragraph, `:471`): add the document-marker row with content
- [x] CHANGELOG `[Unreleased]`: one entry citing (task 347), marked Breaking, naming the refused spelling and the migration

---

## 7. Files Summary

**Core implementation:**
1. `shared/resources/ci-tree-equivalence.js` — the refusal in `writtenKeys`
2. `shared/resources/criteria-section.js` or `shared/resources/finalise-rerun-at-head.js` — only if Phase 1 fixes something

**Tests:**
3. `shared/resources/tests/ci-tree-equivalence.test.mjs` — ci-path cases (beside the T320-CR-602 test, `:3947`)
4. `shared/resources/tests/push-policy.test.mjs` — pipeline-path cases (beside the T320-CR-602 test, `:1982`)
5. `shared/resources/tests/finalise-rerun-at-head.test.mjs` — only if Phase 1 fixes something

**Generated:**
6. `skills/*/references/ci-tree-equivalence.js` and `.agents/skills/*/references/` copies — via `npm run bundle`

**Documentation:**
7. `docs/reference/configuration.md`
8. `CHANGELOG.md`

**Added at develop (Phase 1 outcome):**
9. `docs/bugs/bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md`: the Phase 1 defect, filed because its fix is not local
10. `docs/bugs/bug-registry.md`: row 24, and the next number moved to 25

As implemented, item 2 is unchanged: Phase 1 fixed nothing in task 347. Item 5 gained regression tests in the QA loop, not in Phase 1: the finalise-path refusal (T347-CR-101) and the properties-only marker cases (T347-CR-201, T347-CR-301). Item 6 is 8 copies under `skills/*/references/` (develop-batch, develop-bug, develop-next, develop-story, develop-task, finalise, qa-story, qa-task).

---

## 8. Testing Strategy

**Unit tests:** `command node --test shared/resources/tests/ci-tree-equivalence.test.mjs shared/resources/tests/push-policy.test.mjs`. Each new refusal case is red before Phase 2's change and green after. The bare-marker controls are green throughout.

**Mutation proof:** remove the new pattern; the new refusal tests turn red and the controls stay green. Widen it to refuse a bare `---`; a control turns red.

**Corpus:** run every tracked YAML file through `parseConfig` and `parsePipelineConfig` on develop and on the branch; no answer changes. Record the counts in the QA report.

**Phase 1:** the probe table, re-run at the head with a control that has no comment. Any fix gets a test that is red first.

**Full suite:** `CI=true npm run test:remote`.

---

## 9. Success Criteria

### Functional

- [ ] Every ❌ row of § 3's T326-CR-701 table is refused (exit 2, `UsageError`) by the function in its row, for both `---` and `...`
- [ ] A bare `---`, a bare `...`, and `--- # comment` before a block mapping are read as today
- [ ] The `1. <!-- c` finding is either fixed (a named cause, a test red before the fix) or closed with its decision and the re-run probe table recorded in the QA report

### Quality

- [ ] Every new test was red before its change; the red runs are recorded in the QA report
- [ ] Reverting the new pattern turns a named test red
- [ ] `npm test` passes under `CI=true`; `npm run bundle` leaves no diff

### Migration

- [ ] The corpus comparison with `develop` (every tracked YAML file through both parses) shows no changed answer, recorded in the QA report
- [ ] CHANGELOG `[Unreleased]` cites (task 347) and names the refused spelling and the migration
- [ ] `docs/reference/configuration.md` lists the document-marker row with content among the refused rows

---

## 10. Risk Assessment

### Medium

1. **Refusing a legitimate marker row.** A pattern that also matches `---` followed only by a comment, or trailing spaces, would refuse a valid file. Mitigation: the controls in § 8, and `\s+\S` with a comment excluded. Rollback: revert the commit.

### Low

1. **Phase 1 widens.** The cause may sit in `readCriteriaEntries`, which other engines import. Mitigation: a fix here must be local; anything wider is filed as its own task (§ 4).
2. **Bundle drift.** Mitigation: `npm run bundle`, checked by CI's bundle-freshness lane.

---

## 11. Rollback Plan

**Immediate (< 1 hour):** revert the merge commit on `develop`. Triggers: a tracked or consumer `skills-config.yaml` refused after merge; any CI lane red on the change.

**Partial:** Phases 1 and 2 are independent. Revert the Phase 1 fix alone if it changes a criteria answer the corpus did not predict.

**Forward fix:** a refusal message that is unclear but correct is fixed forward.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-07
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.347.qa.4.task-326-waived-residual.md](./task.347.qa.4.task-326-waived-residual.md)
- **Gate File**: [task.347.gate.4.task-326-waived-residual.yml](./task.347.gate.4.task-326-waived-residual.yml)

### Test Coverage Summary
- **Tests Executed**: 9633 (ci:fast at 418d7e18c)
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
T347-CR-301 to 304 are fixed. Three further reviewer findings reproduce identically on develop, so they are pre-existing. One is filed as [bug.25](../../bugs/bug.25.config-indent-mid-file-document/bug.25.config-indent-mid-file-document.md); the other two are routed to recommendations.future.

## Definition of Done - Gaps Identified (dod.1, superseded)

**Status:** SUPERSEDED. The gap was closed in `44440cdf1`, and dod.2 accepted the task (see below).

### QA Gate Status

**QA Report**: `task.347.qa.4.task-326-waived-residual.md`
**Gate File**: `task.347.gate.4.task-326-waived-residual.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

### Missing Criteria:

1. **CI (success criterion #6, graded from the PR rollup):**
   - [ ] `link-check` is red on `772cc4418`: `mailto:yaml@2.9.0 → Status: 400`, from a bare `yaml@2.9.0` at `task.347.qa.3.task-326-waived-residual.md:35`, which markdown-link-check autolinks as an email address. `test` and `validate` are green.

### Next Steps:

- [x] Wrap `yaml@2.9.0` in backticks at `task.347.qa.3…md:35`, commit and push (docs-only: resume at step 7, no QA re-entry). Done in `44440cdf1`.
- [x] Re-run `/finalise`. Done as dod.2, accepted.

**Estimated Effort:** Small (one-line docs edit)

**Gap Report Generated:** 2026-12-07

**Detailed Verification Log:** See `task.347.dod.1.task-326-waived-residual.md` for complete verification evidence and timestamps.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.347.qa.4.task-326-waived-residual.md`
**Gate File**: `task.347.gate.4.task-326-waived-residual.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 9/9 met. #6 was graded PASS from CI reading 1 (SUCCESS @ `44440cdf15b8`); the other 8 carried from dod.1.
✅ **Tests:** CI `test` (`npm test` under `CI=true`) and `validate` (bundle check) green; the new refused and control cases were red before their change (qa.1, qa.4).
✅ **PR Review:** PR #1040; 5c review `task.347.pr-review.1`, APPROVE.
✅ **Documentation:** CHANGELOG `[Unreleased]` (task 347, Breaking, narrow) and `docs/reference/configuration.md:473`.
✅ **Security Review:** PASS. 108 boundary probes, 0 reproduced, 0 escapes.
✅ **Compliance:** NOT_APPLICABLE (internal config parsing).

**Task marked as ACCEPTED on:** 2026-12-07

**Detailed Verification Log:** See `task.347.dod.2.task-326-waived-residual.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0 | Initial draft: task 326's waived residual (T326-CR-701 reproduced and widened to the ci path; the `1. <!-- c` finding probed, cause not confirmed) | create-task |
| 2026-12-07 | 1.1 | Review passed (9/10): Target Architecture regex aligned with the plan's `(?!#)` form (the old one refused the `--- # c` control); two drifted line anchors corrected | review-task |
| 2026-12-07 |  | Status → ready-for-development | review-task |
| 2026-12-07 |  | Implemented — 1 engine rule, 2 tests (11 refused + 12 control cases), docs and CHANGELOG, 8 bundled copies; Phase 1 filed as bug.24 | develop-task |
| 2026-12-07 |  | QA gate PASS (100/100) — 1 finding (LOW, T347-CR-101) | qa-task |
| 2026-12-07 |  | QA findings fixed — T347-CR-101 (finalise-path test + docs), 1 iteration | qa-fix |
| 2026-12-07 |  | QA gate CONCERNS (90/100) — 3 findings (1 MEDIUM T347-CR-201, 2 LOW) | qa-task |
| 2026-12-07 |  | QA findings fixed — T347-CR-201 (admit node properties on `---`), CR-202/203 (CHANGELOG), 1 iteration | qa-fix |
| 2026-12-07 |  | QA gate CONCERNS (80/100) — 4 findings (2 MEDIUM T347-CR-301/302, 2 LOW) | qa-task |
| 2026-12-07 |  | QA findings fixed — T347-CR-301..304 (allow-list of root properties, dropped before the indent reference; CHANGELOG scope), 1 iteration | qa-fix |
| 2026-12-07 |  | QA gate PASS (100/100) — 0 open; 3 pre-existing findings routed (bug.25 filed) | qa-task |
| 2026-12-07 |  | DoD incomplete — 1 gap identified (CI link-check red: `mailto:yaml@2.9.0` in qa.3) | finalise |
| 2026-12-07 | 1.2 | DoD passed — accepted (PR #1040) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: Classify the `1. <!-- c` finding
- [x] Phase 2: Refuse a document-marker row with content
- [x] Phase 3: Docs and changelog

---

## Implementation Summary

**Completed:** 2026-12-07 (develop-task run 1, `feature/task.347.task-326-waived-residual`)

**Approach.** `writtenKeys` (`shared/resources/ci-tree-equivalence.js`) tests a second rule, `RE_MARKER_WITH_CONTENT = /^(?:---|\.\.\.)[ \t]+\S/`, before `RE_NOT_PLAIN_KEY`. Its `UsageError` names the row and the migration. Both config paths reach it through `topLevelKeys`. A bare marker, or a marker followed by a comment, never reaches the rule, because `significantLines` drops it first.

The QA loop added one admitted shape. `RE_MARKER_PROPERTIES_ONLY` is an allow-list of root properties a `---` row may carry: `!!map`, `!<tag:yaml.org,2002:map>`, and an anchor named in `[A-Za-z0-9_-]`, then an optional comment. These tag the block mapping below them, which develop read correctly (T347-CR-201). `writtenKeys` drops such a row before it takes its indent reference, so a file indented whole under it is refused as it is under a bare `---` (T347-CR-302). Every other property on a `---` row is refused as content, including a node written against the property (`--- !!map{…}`, T347-CR-301).

**Phase 1.** The cause is `RE_NUMBERED` (`criteria-section.js:28`). The answer is wrong, and the fix is not local, so it is filed as [bug.24](../../bugs/bug.24.rerun-misses-ac-heading-command/bug.24.rerun-misses-ac-heading-command.md). Probe table and decision: § 6 Phase 1 result above.

**Testing results.**
- Two new table-driven tests: `ci-tree-equivalence.test.mjs` and `push-policy.test.mjs` (`a document marker that carries content on its row is refused, not read as the defaults (T326-CR-701, task 347)`), with 11 refused cases and 12 controls.
- Red before the change. Each case was run on the develop engine (`db55d1657`): every refused case except ci-alone (already refused by `assertMapping`) read as the defaults.
- Green after: both suites 182/182.
- Mutation: with the rule disabled, both tests go red.
- Corpus: 1370 tracked YAML files through both parses, develop against branch: 0 answers changed.
- `CI=true npm run test:remote` (`ci:fast` on the LAN server): 9630 tests, 0 failures. The first run failed `prettier --check` on one test file; it was formatted and re-run.

**Deviations from the plan.**
- The plan's `(?!#)` lookahead is not shipped: no input holds it, because removing it leaves every case green. The plan's mutation "drop `(?!#)` → `--- # c` red" was falsified.
- § 8's "widen it to refuse a bare `---`; a control turns red" cannot fire for the same reason: `significantLines` drops a bare marker before the rule. The `--- # c` and bare-marker controls hold that behaviour through `significantLines`.

**Deferred Work.** bug.24 (Phase 1's defect in `finalise-rerun-at-head.js`), Minor/Low, in the bug registry.

---

## References

- Task 326: [`task.326.task-320-accepted-residual.md`](../task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md)
- Gate 7 (T326-CR-701, waiver): [`task.326.gate.7.task-320-accepted-residual.yml`](../task.326.task-320-accepted-residual/task.326.gate.7.task-320-accepted-residual.yml)
- Gate 8 (`recommendations.future`): [`task.326.gate.8.task-320-accepted-residual.yml`](../task.326.task-320-accepted-residual/task.326.gate.8.task-320-accepted-residual.yml)

---

## Notes

- QA artifacts land beside this document: `task.347.qa.{N}.task-326-waived-residual.md`, `task.347.gate.{N}.task-326-waived-residual.yml`, and bug reports as `task.347.bug.{N}.{name}.md`.
- Gate 7 said the ci path "already refuses" this shape. It does only when the row is the file's only content; § 3's table shows the rest.
