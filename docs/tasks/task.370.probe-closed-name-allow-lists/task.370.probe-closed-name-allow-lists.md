---
id: task.370
title: "Probe closed name allow-lists with their own cases"
type: task
description: "Stop the security probe reading a closed name allow-list as rejects-every-input under a stock corpus: state the rule once for every sink, keep QA's cases file beside its run record, and record each control's case source."
tags: [security-probe, finalise, qa-task, qa-story, probe-corpus]
category: testing
status: accepted
priority: Medium
created: 2026-12-14
updated: 2026-12-14
completed_date: 2026-12-14
assignee:
estimated_effort_hours: 8
github_issue: 1076
pr_number: 1077
---

# Probe closed name allow-lists with their own cases

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.370.review.1.probe-closed-name-allow-lists.md` implemented 2026-12-14
**GitHub Issue**: [#1076](https://github.com/Gamaroff/agent-skills/issues/1076)

---

## 1. Overview

**Description**: A closed name allow-list accepts only a fixed set of names. When the security probe runs one under a stock corpus, it refuses the corpus's legitimate cases. The control then reads `rejects-every-input` even though it works correctly. This task routes such controls to their own cases, keeps the cases QA used where `/finalise` can read them, and records in the run record where each control's cases came from.

**Scope**: The probe rule in `shared/resources/probe-boundary-rule.md`, the sink-choice step of the security prompts, the QA skills' probe step, and the run record written by `security-probe.mjs`.

**Key deliverables**:
- One rule, stated once, for a closed name allow-list under any stock corpus
- QA's probe cases file committed beside its run record
- A `cases_source` field on each control in the run record

**Expected outcome**: The task.369 control (`bootstrap.sh --agent`) reads `engages` at both QA and the DoD, and no owner deferral is needed for it.

---

## 2. Motivation

### Current Problems

- **A false finding at the DoD.** In task.369, the finalise security agent planned `bootstrap.sh --agent` under `--sink shell-exec` with no cases. The corpus's 4 legitimate cases (`cat README.md`, `git status` and the like) are not agent names, so the control refused them under bash and zsh: 8 over-blocks and the verdict `unverifiable` (`rejects-every-input`). The owner had to defer them to this task (`task.369.colab-agent-cli-choice/deferrals.json`).
- **QA and the DoD disagreed on the same control.** QA gate 6 recorded `engages`, 84 executed. QA had passed `--cases-file .claude/state/agent-cases-2.json`, with 42 cases (39 hostile, 3 legitimate: `agy`, `claude`, `codex`). That file sits under the gitignored `.claude/*` (`.gitignore:21`), so the DoD could not see it. The DoD ran the stock corpus: 31 cases × 2 shells = 62 executed.
- **The run record cannot show the difference.** Neither the QA record nor the DoD record says which cases a control ran. `toRecordEntry` (`shared/resources/security-probe.mjs:5100`) writes no case source, and `git grep -n cases_file shared/resources/security-probe.mjs` returns nothing. Two records with the same sink, entry and argv but different case sets look the same.
- **The rule exists for only one sink.** `probe-boundary-rule.md:117` (*An exact-host allow-list predicate does not fit the stock `url-authority` corpus*) states this mismatch for `url-authority` alone (task.264). The `shell-exec`, `path`, `filename` and `git-name` corpora carry legitimate cases that a closed name list refuses in the same way.

### Benefits of the change

- A correct closed allow-list reads `engages` at QA and the DoD, with no deferral.
- QA and the DoD run the same cases for the same control, and the record proves it.
- A reviewer can tell from the record alone whether a verdict came from the corpus or from authored cases.

---

## 3. Technical Background

### Current Architecture

- **Sink choice**: `shared/resources/finalise-dod-security-prompt.md:161` lists the sinks. Choosing a sink is choosing the corpus (`corpusFor(sink)`). Inline cases are allowed when *the corpus does not fit the control* (`finalise-dod-security-prompt.md:183`), but nothing says a closed name list is such a control.
- **Verdict**: in `security-probe.mjs`, with nothing reproduced and no legitimate case accepted, the verdict is `unverifiable` with reason `rejects-every-input` (`security-probe.mjs:1836`).
- **QA probe step**: `skills/qa-task/SKILL.md:739` and `skills/qa-story/SKILL.md` give the `shell-argv:` form with `--cases-file <cases.json>` and do not say where that file lives. In task.369 it lived in `.claude/state/`.
- **Finalise cases**: inline cases from the plan are written beside the run record as `<stem>.dod.<N>.security.cases.json` (`finalise-dod-security-prompt.md:185`). They are committed with the DoD.
- **Corpus**: `corpusFor("shell-exec")` returns 31 cases, 27 hostile and 4 legitimate (`shell-exec.grep-only-matching`, `shell-exec.find-or-operator`, `shell-exec.plain-read`, `shell-exec.git-status-read`). Measured with `command node --input-type=module -e` over `shared/resources/security-input-corpus.mjs`.

### Target Architecture

- **One rule** in `probe-boundary-rule.md`, generalising the `url-authority` paragraph: a control that accepts only a fixed, enumerable set of values (a name table, an enum, an exact-host list) does not fit any stock corpus. Keep the sink that names what the value reaches, and supply a cases file: every accepted value as a legitimate case, plus hostile cases (the corpus's hostile inputs, look-alikes and case or whitespace variants of the accepted names). The `url-authority` paragraph becomes one instance of this rule, not a second copy. The security prompts and the QA skills cite it, and none restates it.
- **QA's cases file is committed**: QA writes it beside its run record as `<stem>.qa.<N>.security.cases.json`, the same shape finalise uses, never under `.claude/state/`.
- **The record names its cases**: `toRecordEntry` adds `cases_source`, either `{ "kind": "corpus", "sink": "<sink>", "count": N }` or `{ "kind": "cases-file", "path": "<repo-relative path>", "sha256": "<hex>", "count": N }`.
- **The verdict says why**: when the reason is `rejects-every-input` and the cases came from the corpus, the result carries `reasonDetail` and the record entry carries `reason_detail`, a sentence that names `probe-boundary-rule.md#33-a-closed-allow-list-needs-its-own-cases` (§3.3). `computeVerdict` does not change. It sees only case results, so the detail is set where the case source is known (`runProbeSpec` or the CLI). `reason_detail` is `null` in every other case. It adds a line, and the verdict does not change.

### Important Clarifications

- No verdict changes. The probe stays strict: a corpus run against a closed list still reads `unverifiable`. This task changes which cases get planned, and makes the record show the choice.
- `cases_source` is **not** part of a control's record key (`controlKey`, `security-probe.mjs:5023`). A corpus run and a cases-file run of one control in one record are one control: the later replaces the earlier, and its `cases_source` shows which ran. No entry-file name changes. The QA-versus-DoD gap this task closes spans two records, so the key does not need the source to show it.
- A cases-file hash already exists. `security-probe-plan.mjs` stores `cases_sha256` per plan entry via `resolveCasesFile` (`security-probe-plan.mjs:187`), confined to the work-item directory. The engine's new hash **sits beside** it, because `--cases-file` may name any path (a fixture under `tests/fixtures/probe/`). It uses the same algorithm and encoding (sha256, lowercase hex) over the bytes the engine parsed, so a reader can compare a record's `cases_source.sha256` with its plan's `cases_sha256`.
- The one reader of a run record is `readRecord` (`security-probe.mjs:5214`). `security-probe-plan.mjs` calls it for `probes_executed`, and so does `--emit-block`. Its `validControl` checks counts, verdict and `ran_at`, and ignores unknown keys. `security-probe-plan.mjs reuse` reads the prior **plan**, not the record.
- Observation #212 (the deferral matcher refuses `@bash`/`@zsh` case ids) is related but a separate shippable unit. It is out of scope here.

---

## 4. Scope

### In Scope

✅ The closed-allow-list rule in `shared/resources/probe-boundary-rule.md`, replacing the `url-authority`-only paragraph
✅ Citations of that rule from `finalise-dod-security-prompt.md`, `security-review-prompt.md`, `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md`
✅ QA's cases file written beside the QA run record
✅ `cases_source` and `reason_detail` in `toRecordEntry`, the second set for a corpus-driven `rejects-every-input`
✅ Tests in `shared/resources/tests/security-probe.test.mjs`, the bundle refresh and a CHANGELOG entry

### Out of Scope

❌ The deferral matcher's `@shell` case ids (observation #212): a separate fix to `finalise-deferral-match.js`
❌ Changing any verdict branch or the corpus contents
❌ Rewriting earlier run records. The new field is additive, and old records read as `cases_source` absent
❌ Re-running task.369's DoD. Its deferral stays as recorded history

---

## 5. Breaking Changes

None. The API stays stable. `cases_source` is a new optional key on each control. Readers that do not know it ignore it, and records without it remain valid.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.370.plan.probe-closed-name-allow-lists.md](task.370.plan.probe-closed-name-allow-lists.md)

### Phase 1: One rule for closed allow-lists

**Risk**: Low

**Files**: `shared/resources/probe-boundary-rule.md`, `shared/resources/finalise-dod-security-prompt.md`, `shared/resources/security-review-prompt.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`

- [x] Replace the paragraph at `probe-boundary-rule.md:117` with a general closed-allow-list rule; keep `url-authority` and `bitbucket-remote.cases.json` as its worked example
- [x] Cite the rule (by fragment, not restated) from `finalise-dod-security-prompt.md` step 2 and beside the `shell-argv:` form in `security-review-prompt.md`
- [x] Cite it from the QA skills' probe step, and say the cases file goes beside the QA run record
- [x] Run the population probe for restatements of the old `url-authority`-only rule and update each hit. At review, `git grep -n -i 'exact-host allow-list'` found the rule (`probe-boundary-rule.md:117`), its two bundled copies and one test **name** (`security-probe.test.mjs:1530`, which runs the predicate and pins no text). The tests that pin `probe-boundary-rule.md` by pattern (`probes-executed-population.test.mjs`, `security-probe-eslint.test.mjs`) match text outside the replaced paragraph

**Dependencies**: none

### Phase 2: Record the case source

**Risk**: Medium (the run record is read by finalise, qa-task and security-probe-plan)

**Files**: `shared/resources/security-probe.mjs`, `shared/resources/tests/security-probe.test.mjs`

- [x] Carry the case source (corpus sink, or cases-file path) from the CLI into the result as `result.casesSource`. `path` is relative to the probe's `repoRoot` when the file is inside it, else the path as given. `sha256` is lowercase hex over the bytes the CLI read and parsed (read once), the same form as the plan's `cases_sha256`
- [x] Add `cases_source` in `toRecordEntry`, with sha256 and count for a cases file (`null` when the result carries none, for example a programmatic `runProbeSpec` call with inline cases)
- [x] Set `result.reasonDetail` (in `runProbeSpec` or the CLI, never in `computeVerdict`) when the verdict is `unverifiable`, the reason is `rejects-every-input` and the source kind is `corpus`, and write it as `reason_detail` in `toRecordEntry`
- [x] Tests: corpus run, cases-file run, a record read without the field, and the pointer present only on the corpus branch

**Dependencies**: none (independent of Phase 1)

### Phase 3: Prove it on task.369's control

**Risk**: Low

- [x] Commit a cases file for `bootstrap.sh --agent` (`agy`, `claude`, `codex` legitimate, plus hostile cases) as a probe fixture
- [x] Run the probe with it: verdict `engages`, `cases_source.kind` `cases-file`
- [x] Run it with the stock corpus: verdict `unverifiable`, and the reason detail names the rule
- [x] `npm run bundle`, `npm run bundle:check`, CHANGELOG entry
- [x] `python skills/create-skill/scripts/quick_validate.py skills/qa-task` and `skills/qa-story`, then `npm run generate-catalog`

**Dependencies**: Phases 1 and 2

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/probe-boundary-rule.md`: the one rule
2. ✅ `shared/resources/finalise-dod-security-prompt.md`: citation at sink choice
3. ✅ `shared/resources/security-review-prompt.md`: citation at sink choice
4. ✅ `skills/qa-task/SKILL.md`: citation, cases-file location
5. ✅ `skills/qa-story/SKILL.md`: citation, cases-file location
6. ✅ `shared/resources/security-probe.mjs`: `cases_source`, reason detail

### Files to Modify (Tests)

7. ✅ `shared/resources/tests/security-probe.test.mjs`
8. ✅ `tests/fixtures/probe/agent-names.cases.json` (new)

### Files to Modify (Dependencies)

None.

### Files to Modify (Documentation)

9. ✅ `CHANGELOG.md`
10. ✅ Bundled `skills/*/references/` copies (generated by `npm run bundle`)

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- **Scope**: `toRecordEntry` and the verdict detail.
- **Cases**: a corpus run records `{kind: "corpus", sink, count}`; a cases-file run records its path, sha256 and count; a `rejects-every-input` from the corpus carries `reason_detail` naming the rule, while the same reason from a cases file records `reason_detail: null`; a legacy record entry with no `cases_source` and no `reason_detail` still loads through `readRecord`.
- **Command**: `command node --test shared/resources/tests/security-probe.test.mjs`

### Integration Tests

- Run `security-probe.mjs` against `skills/colab-workstation/scripts/bootstrap.sh` with the stock corpus and with `tests/fixtures/probe/agent-names.cases.json`, and assert the two verdicts.

### Contract Tests

- `npm run bundle:check` passes. The bundled-links guard passes for the new fragment citations.

### Performance Tests

Not applicable.

### Consumer Tests

- `readRecord` (used by `security-probe-plan.mjs` for `probes_executed`, and by `--emit-block`) reads a record whose entries carry the new fields.

**Mutation proofs**: drop `cases_source` from `toRecordEntry` → the record test goes red; set `reason_detail` on every `rejects-every-input` → the cases-file test goes red.

---

## 9. Success Criteria

### Functional

- [ ] `probe-boundary-rule.md` states the closed-allow-list rule once. The `url-authority` paragraph is an instance of it, and the two security prompts and the two QA skills cite it by fragment, with no copy of the rule.
- [ ] Each control in a run record carries `cases_source`, with `kind` `corpus` (sink, count) or `cases-file` (path, sha256, count).
- [ ] With `tests/fixtures/probe/agent-names.cases.json`, the `bootstrap.sh --agent` control reads `engages`. With the stock `shell-exec` corpus it reads `unverifiable` (`rejects-every-input`), and its `reason_detail` names the closed-allow-list rule. A test in `shared/resources/tests/security-probe.test.mjs` asserts both.
- [ ] The QA skills say the cases file goes beside the QA run record as `<stem>.qa.<N>.security.cases.json`, never under `.claude/state/`.

### Performance

Not applicable: this task sets no performance bound. Its only new work per run is hashing one cases file.

### Code Quality

- [ ] `command node --test shared/resources/tests/security-probe.test.mjs` passes, and both mutation proofs in § 8 go red when applied. The QA report records the mutations and the test that failed for each.
- [ ] `npm run bundle:check` passes.
- [ ] `CI=true npm run test:remote` passes.

### Migration

- [ ] CHANGELOG entry under `## [Unreleased]` citing task 370.
- [ ] Old run record entries without `cases_source` or `reason_detail` still load through `readRecord`. A test in `shared/resources/tests/security-probe.test.mjs` asserts it.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **A reader rejects the new record field**
   - **Risk**: a strict reader of the run record refuses an unknown key.
   - **Probability**: Low. **Impact**: Medium (finalise halts on a record it cannot read).
   - **Mitigation**: the one reader is `readRecord`, and its `validControl` ignores unknown keys. A test loads a record with the new fields and a legacy one without them.

2. **The rule is read as a licence to skip the corpus**
   - **Risk**: an agent writes only three hostile cases and calls the control a closed list.
   - **Probability**: Medium. **Impact**: Medium.
   - **Mitigation**: the rule requires the corpus's hostile inputs in the cases file, and the record's `count` shows how many were run.

### Low Risk Areas

1. **Fragment citations break on a heading rename**: caught by the bundled-links guard.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**: finalise or qa-task halts on run records after merge.

**Steps**:
1. Revert the merge commit on `develop`.
2. Run `npm run bundle:check`.
3. Re-run one finalise probe plan to confirm the record loads.

### Partial Rollback (1-2 hours)

**When to Use**: the record field causes trouble but the rule text is fine.

**Steps**:
1. Revert Phase 2's commit only.
2. Keep Phase 1's rule and Phase 3's fixture.

### Forward Fix (< 4 hours)

**When to Use**: wording or citation problems in the rule.

**Approach**: edit `probe-boundary-rule.md` and re-bundle.

### Rollback Triggers

**Critical (Immediate Rollback)**:
- A finalise or QA run cannot read a run record.

**Non-Critical (Forward Fix)**:
- The rule's wording is unclear, or a citation points at the wrong heading.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-14
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.370.qa.3.probe-closed-name-allow-lists.md](./task.370.qa.3.probe-closed-name-allow-lists.md)
- **Gate File**: [task.370.gate.3.probe-closed-name-allow-lists.yml](./task.370.gate.3.probe-closed-name-allow-lists.yml)

### Test Coverage Summary
- **Tests Executed**: 7 (task 370 tests); 9933 in ci:fast
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
T370-CR-2 and T370-CR-3 are fixed. Open (low): T370-CR-4: with a symlinked repo root, an in-repo cases file is recorded as absolute. T370-CR-5: §3.3 does not say that `executed` counts (case, shell) runs.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.370.qa.3.probe-closed-name-allow-lists.md`
**Gate File**: `task.370.gate.3.probe-closed-name-allow-lists.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100
**PR Review (5c)**: `task.370.pr-review.1.probe-closed-name-allow-lists.md` — ✅ APPROVE, 0 findings

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 9/9 met (#7 graded from CI reading 1: SUCCESS @ `bb94fec827c3`)
✅ **Tests & PR:** PR #1077 open; per-PR `test` lane green; 5c review APPROVE stands in for the review decision (none required on this repo)
✅ **Documentation:** §3.3 of `probe-boundary-rule.md` states the rule once; four sites cite it; CHANGELOG cites task 370
✅ **Security Review:** PASS — no secrets, no unsafe patterns; not a boundary (recorded decision)
✅ **Compliance Review:** NOT_APPLICABLE — internal tooling, no personal, payment or health data

**Carried (low, `recommendations.future`):** T370-CR-4 (symlinked repo root records an in-repo cases file as absolute), T370-CR-5 (§3.3 does not say `executed` counts (case, shell) runs).

**Task marked as ACCEPTED on:** 2026-12-14

**Detailed Verification Log:** See `task.370.dod.1.probe-closed-name-allow-lists.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-14 | 1.0     | Initial draft — deferred from task.369 DoD (`task.369.colab-agent-cli-choice/deferrals.json`) | create-task |
| 2026-12-14 | 1.1     | Review passed (8/10) — named `readRecord` as the record reader, moved the reason detail out of `computeVerdict` as `reason_detail`, tied the hash to `cases_sha256`, kept `cases_source` out of `controlKey`, replaced the unbounded performance criterion | review-task |
| 2026-12-14 |         | Status → ready-for-development | review-task |
| 2026-12-14 |         | Implemented — 9 authored files (+10 bundled copies), 5 tests | develop |
| 2026-12-14 |         | QA gate PASS (100/100) — 1 finding (low) | qa-task |
| 2026-12-14 |         | QA findings fixed — T370-CR-1 (cases path containment via isWithin), 1 iteration | qa-fix |
| 2026-12-14 |         | QA gate CONCERNS (90/100) — 2 findings (1 medium, 1 low) | qa-task |
| 2026-12-14 |         | QA findings fixed — T370-CR-2 (cases path always resolved), T370-CR-3 (count wording), 2 iterations | qa-fix |
| 2026-12-14 |         | QA gate PASS (100/100) — 2 findings (low) | qa-task |
| 2026-12-14 | 1.2 | DoD verified — accepted (PR #1077) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: One rule for closed allow-lists
- [x] Rule in probe-boundary-rule.md
- [x] Citations from both security prompts
- [x] Citations and cases-file location in qa-task and qa-story

### Phase 2: Record the case source
- [x] `cases_source` in `toRecordEntry`
- [x] Reason detail for a corpus-driven `rejects-every-input`
- [x] Tests and mutation proofs

### Phase 3: Prove it on task.369's control
- [x] Fixture cases file
- [x] Both probe runs
- [x] Bundle and CHANGELOG

---

## References

- Deferral: `docs/tasks/task.369.colab-agent-cli-choice/deferrals.json`
- DoD: `docs/tasks/task.369.colab-agent-cli-choice/task.369.dod.1.colab-agent-cli-choice.md`
- QA run (cases file): `docs/tasks/task.369.colab-agent-cli-choice/task.369.qa.6.colab-agent-cli-choice.md`, line 48
- Precedent: task.264 (`url-authority` exact-host lists)
- Related, out of scope: observation #212

## Notes

QA artefacts will land in this directory: `task.370.qa.{N}.*.md`, `task.370.gate.{N}.*.yml`, and any `task.370.bug.{N}.*.md`.
