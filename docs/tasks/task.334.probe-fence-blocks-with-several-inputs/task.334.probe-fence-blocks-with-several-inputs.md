---
id: task.334
title: "Probe fenced blocks that take several inputs"
type: task
description: "The security probe's fence: form substitutes one placeholder, so a fenced bash block with several substituted inputs HALTs on its own placeholder guard in every case; a repeatable --bind fixes the others to stated values and the probe refuses a placeholder left unbound."
tags: [security-probe, finalise, probe, follow-up]
category: testing
status: accepted
priority: Medium
risk_level: low
created: 2026-11-28
updated: 2026-12-02
completed_date: 2026-12-02
pr_number: 1002
assignee:
estimated_effort_hours: 4
github_issue: 967
---

# Probe fenced blocks that take several inputs

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.334.review.1.probe-fence-blocks-with-several-inputs.md` implemented 2026-12-02

**GitHub Issue**: [#967](https://github.com/Gamaroff/agent-skills/issues/967)

---

## 1. Overview

The security probe's `fence:` entry form runs a fenced bash block once per case, with the case's
input substituted for one placeholder (`--slot`). Many blocks in this repository now take **several**
substituted inputs, each guarded by `case "$A$B" in *'{'*) echo "HALT: …"; exit 1 ;; esac`. Probed
today, the placeholders the slot does not fill stay verbatim, the block's own guard HALTs, and every
case reads as a refusal: a probe that cannot fail.

**Scope:** a repeatable `--bind '<token>=<value>'` on the `fence:` form that fixes every other
placeholder to a stated value; a new refusal for a block that still holds a `{…}` placeholder after
substitution; the result records the binds; the probe-boundary rule and the security prompts name the
flag.

**Key deliverables:**

- `--bind` on `security-probe.mjs`, `fence:` only, recorded as `binds` in the result.
- A distinct decline, `unbound-placeholder`, when a placeholder survives the slot and the binds.
- A test that probes a real two-placeholder block (review-story's Step 10 pin block) and scores both
  an accepted and a refused case.

**Expected outcome:** a `fence:` probe of a multi-input block reaches the guard it exists to test, and
a probe that would only ever hit the placeholder HALT is refused before any case runs.

## 2. Motivation

### Current problems

- **A multi-input block cannot be probed.** `security-probe.mjs:4467`
  (`const script = block.replaceAll(slot, () => c.input);`) replaces one token. review-story's two pin
  blocks (`STORY_FILE_PATH`, `PIN_BRANCH`) and finalise's Step 3c inputs each hold two or more.
- **The failure is silent and reads as a pass.** The surviving placeholder trips the block's own
  `*'{'*` HALT, which prints a non-empty refusal. `scoreFenceRun` counts that as the guard refusing,
  so hostile cases score as rejected and benign cases as wrongly rejected, with no hint why.
- **The only check is that the slot appears** (`security-probe.mjs:2315`, `bad-slot`: "a slot that
  substitutes nothing tests nothing"). Nothing checks that the slot is the **only** thing left to
  substitute.

### Benefits

- Every multi-input guard the pipelines ship as Markdown becomes probeable, the class task 333 added
  two more of.
- A probe that can only hit the placeholder HALT is declined up front, with its reason, instead of
  producing a misleading verdict.
- The binds are recorded, so a reader of the result sees what the other inputs were held at.

## 3. Technical Background

### Current architecture

- `--slot` is parsed at `security-probe.mjs:5162` (`"--slot": "slot"`), validated at
  `security-probe.mjs:1983-1995` (`bad-slot` when missing with `fence:` or given with another form),
  and checked against the block at `security-probe.mjs:2315`.
- The block is extracted by `extractFencedBlock` (`security-probe.mjs`, § "The fence entry form",
  line 4040) and substituted per case at `security-probe.mjs:4467`.
- The result carries `slot` (`security-probe.mjs:1969`, `base.slot = slot`).
- `security-probe-plan.mjs` passes a plan entry's `argv` through to the engine and refuses only flags
  the runner owns (`planArgvAllowed`, `security-probe-plan.mjs:136`); it has no `slot` handling
  (`grep -n slot shared/resources/security-probe-plan.mjs` returns nothing), so `--bind` needs no
  change there unless it is added to the owned set (it is not).
- Docs naming the form: `shared/resources/probe-boundary-rule.md` (§5 and the decline table, `bad-slot`
  row at line 181), `shared/resources/security-review-prompt.md` (lines 124, 183, 278),
  `shared/resources/finalise-dod-security-prompt.md`.

### Target architecture

- `--bind '<token>=<value>'`, repeatable. Split on the **first** `=`; the token is non-empty and is
  neither the slot nor a duplicate of another bind. `fence:` only. These argument-shape refusals are
  `bad-bind` at the CLI (exit 2, before any record is touched), as `--slot`'s are. Each token must
  also appear in the block, else a `bad-bind` **decline** ("a bind that substitutes nothing"): that
  is known only once the block is read, so it takes the path `bad-slot`'s "does not appear in the
  block" takes today, verdict `unverifiable`, exit 1. `unbound-placeholder` is a decline on the same
  path (exit 1). The programmatic entry (`runProbeSpec`) takes `binds` beside `slot` and declines
  each refusal with reason `bad-bind`.
- Per case: apply every bind (`replaceAll`, function replacer, as the slot is), then the slot. Binds
  first, so a case input that happens to contain a bind token is not rewritten.
- After the binds, before any case runs: if the block (with the slot token removed) still holds an
  assignment whose value **starts with `{`** — `NAME="{…"` or `NAME='{…'`, anywhere on a line —
  decline `unbound-placeholder`, naming each token and its line. Keyed on the repository's
  substituted-input spelling, not on any brace: a `${X}` or a `{a,b}` brace list must stay legal
  (calibration cases in the tests). The pattern is **unanchored** and reads the value to its closing
  quote, not to a closing brace:
  `/(?<![A-Za-z0-9_])([A-Za-z_][A-Za-z0-9_]*)=(?:"(\{[^"]*)"|'(\{[^']*)')/g`. The shipped
  placeholder lines take four shapes a line-anchored `^NAME="{…}"$` misses: a trailing comment
  (`CL="{roadmapChangeLog}"   # …`), several assignments on one line
  (`ROADMAP="{roadmapPath}"; ITEM="{id}"; … DETAIL='{detail}'`), a single-quoted value, and a
  placeholder followed by a suffix (`AC_RECORD="{document-directory}/${STEM}…"`). Measured over the
  108 distinct `NAME="{` lines in `skills/*/SKILL.md` and `shared/resources/*.md`
  (`git ls-files 'skills/*/SKILL.md' 'shared/resources/*.md' | xargs grep -hE '[A-Za-z_][A-Za-z0-9_]*="\{' | sort -u`),
  the anchored pattern missed 36 and this one misses none. Placeholders that nest braces are
  covered too: finalise's Step 0 `STEM="{story.{P}.{E}.{S} | task.{id} | …}"`
  (`skills/finalise/SKILL.md`, the `next_numbered` block).
- Result: `binds` as `[{token, value}]` beside `slot`.

No existing mechanism does this job: the `fixture: {env, files}` of a case supplies the environment
and files a block reads, not text substituted into its source.

## 4. Scope

**In scope**

- ✅ `--bind` parsing, validation and substitution in `shared/resources/security-probe.mjs`.
- ✅ The `unbound-placeholder` decline and the `bad-bind` usage refusal.
- ✅ `binds` in the result record.
- ✅ The probe-boundary rule's decline table and §5, and the two security prompts.
- ✅ Tests in `shared/resources/tests/security-probe.test.mjs`.
- ✅ `npm run bundle` for every skill that bundles the changed shared files.

**Out of scope**

- ❌ Varying more than one input per case (a case still carries one `input`). Two varied inputs are
  two probes.
- ❌ The `cli:` and `shell-argv:` forms, which already take a full argv template.
- ❌ Changing any shipped block's guard.

## 5. Breaking Changes

None. `--bind` is new and optional. The `unbound-placeholder` decline only fires on a probe that
today produces a meaningless verdict; any recorded result that would now decline was already wrong.

## 6. Implementation Plan

> Detailed implementation guide: [task.334.plan.probe-fence-blocks-with-several-inputs.md](task.334.plan.probe-fence-blocks-with-several-inputs.md)

### Phase 1: `--bind` and the decline (Risk: Medium)

Files: `shared/resources/security-probe.mjs`

- [x] Parse `--bind` as a repeatable flag; validate it beside `slot` (fence: only, `=` present,
      non-empty token, not the slot, no duplicate).
- [x] Check each bind token appears in the extracted block (`bad-bind` otherwise).
- [x] Apply binds before the slot at the per-case substitution.
- [x] Decline `unbound-placeholder` when a `NAME="{…}"` placeholder survives, before any case runs.
- [x] Record `binds` in the result.
- [x] Update the header usage block.

Dependencies: none.

### Phase 2: Tests (Risk: Low)

Files: `shared/resources/tests/security-probe.test.mjs`

- [x] Probe review-story's Step 10 pin block with `--slot` on `PIN_BRANCH`'s placeholder and
      `--bind` on `STORY_FILE_PATH`'s: a benign branch is accepted, a hostile one is scored.
      The block runs from the case directory, so its fixture supplies what it reads: the bind names
      a story file the case's `fixture.files` writes (e.g. `story.md`), and `fixture.files` plants a
      stub at the block's own relative path, `.agents/skills/sync-jira-story/scripts/sync-jira-story.js`,
      that prints its argv. A PATH stub is not used: a case's `fixture.env` is static and cannot
      name the case directory. Benign: `develop`, `expected` stdout holds `--doc-branch develop`.
      Hostile: an input carrying `{` (e.g. `x{y}`), `expected` stdout holds the guard's
      `HALT: STORY_FILE_PATH and PIN_BRANCH must be substituted`.
- [x] The same probe with no `--bind` declines `unbound-placeholder`, naming the token, and runs no
      case.
- [x] `bad-bind` for each refusal: at the CLI, exit 2, for no `=`, an empty token, the slot's token,
      a duplicate, and a non-fence form; through `runProbeSpec`, reason `bad-bind`, for a token
      absent from the block.
- [x] Calibration: a block holding `${X}` and `{a,b}` but no `NAME="{…}"` is not declined; a block
      holding an unbound nested-brace placeholder (`STEM="{story.{P}.{E}.{S}}"`) is, and so is each
      of the four shapes in § 3 (a trailing comment, two assignments on one line, a single-quoted
      value, a suffixed value), each unbound with every other placeholder bound.
- [x] A case input containing a bind token is not rewritten.

Dependencies: Phase 1.

### Phase 3: Docs and bundle (Risk: Low)

Files: `shared/resources/probe-boundary-rule.md`, `shared/resources/security-review-prompt.md`,
`shared/resources/finalise-dod-security-prompt.md`, bundled copies.

- [x] Add `bad-bind` and `unbound-placeholder` rows to the decline table; describe `--bind` in §5.
- [x] Name `--bind` wherever the prompts give the `fence:` invocation.
- [x] `npm run bundle`; `npm run bundle:check` clean.

Dependencies: Phase 1.

## 7. Files Summary

**Core implementation**

1. ✅ `shared/resources/security-probe.mjs` — flag, validation, substitution, decline, record.

**Tests**

2. ✅ `shared/resources/tests/security-probe.test.mjs` — the cases in Phase 2.

**Documentation**

3. ✅ `shared/resources/probe-boundary-rule.md` — decline table and §5.
4. ✅ `shared/resources/security-review-prompt.md` — the `fence:` invocation.
5. ✅ `shared/resources/finalise-dod-security-prompt.md` — the `fence:` invocation.
6. ✅ `skills/*/references/` copies of 1, 3, 4 and 5 — regenerated by `npm run bundle`.

## 8. Testing Strategy

**Unit tests:** `command node --test shared/resources/tests/security-probe.test.mjs`, under bash and,
where installed, zsh (the `fence:` form already runs both).

**Integration:** the review-story Step 10 block is the real two-placeholder target. It is read from
`skills/review-story/SKILL.md` on every run, so a later edit to that block is exercised too.

**Mutation proof:**

- Drop the binds from the per-case substitution: the review-story probe's benign case turns red.
- Remove the `unbound-placeholder` check: the no-bind case turns red (it would run and score).
- Apply the slot before the binds: the "input contains a bind token" case turns red.
- Widen the placeholder pattern to any `{…}`: the calibration case turns red.
- Anchor the pattern to a whole line (`^NAME="{…}"$`): the trailing-comment and two-assignment
  calibration cases turn red.

**Regression:** the full suite through `npm run test:remote`.

## 9. Success Criteria

### Functional

- [ ] A `fence:` probe of review-story's Step 10 pin block with one `--bind` scores its cases by the
      guard's own behaviour, not by the placeholder HALT (Phase 2 test).
- [ ] The same probe without `--bind` declines `unbound-placeholder` (verdict `unverifiable`) naming
      `STORY_FILE_PATH`'s placeholder, and runs no case (Phase 2 test).
- [ ] Each argument-shape `bad-bind` refusal in Phase 2 exits 2 from the CLI with its reason, and a
      bind absent from the block declines `bad-bind` (Phase 2 tests).
- [ ] Each calibration shape in Phase 2 is declined or left legal as stated there (Phase 2 test).
- [ ] Every existing `security-probe.test.mjs` case still passes.

### Performance

Design note, not a criterion: `--bind` adds one pass of string replacements over the extracted block,
made once per run before the case loop (`runProbeSpec` in `shared/resources/security-probe.mjs`).
There is no per-case cost to bound, so this task sets no timing criterion.

- [ ] The design note above records why this task sets no timing criterion. (Reworded 2026-12-02
      from "No measurable change: the binds are a few string replacements per case. No timing
      criterion.": a line with no bound and no test cannot be graded, /finalise DoD gap in
      `task.334.dod.1`; approved by Lorien Gamaroff.)

### Code quality

- [ ] `npm run lint:shell`, `npm run lint:secrets` and `npm run format:check` pass. (Reworded
      2026-12-02 from "`npm run lint` and …": the repository has no `lint` script, TASK-334-002;
      approved by Lorien Gamaroff.)
- [ ] `npm run bundle:check` reports no drift and no `UNREACHED` copy.
- [ ] Each mutation in § 8 turns its named test red, recorded in the QA report with the test name.

### Migration

- [ ] `probe-boundary-rule.md`'s decline table lists `bad-bind` and `unbound-placeholder`.
- [ ] Both security prompts show `--bind` in the `fence:` invocation.

## 10. Risk Assessment

**High:** none.

**Medium — the placeholder pattern misfires.** A pattern wider than `NAME="{…}"` would decline blocks
that are probeable today. Probability: medium. Impact: a working probe stops running. Mitigation: key
on the assignment spelling the repository uses, and pin legal shapes in the calibration test.
Rollback: revert Phase 1.

**Low — a bind token inside a case input.** Mitigation: binds are applied first, and a test holds it.

## 11. Rollback Plan

**Immediate (< 1 hour):** revert the task's commits; `npm run bundle`. Trigger: an existing probe
declines `unbound-placeholder` wrongly, or a `security-probe.test.mjs` case regresses.

**Partial:** keep `--bind`, revert the decline, if only the pattern misfires.

**Forward fix:** a calibration miss in the pattern is fixed forward with a new pinned case.

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-02
**Quality Score**: 95/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.334.qa.5.probe-fence-blocks-with-several-inputs.md](./task.334.qa.5.probe-fence-blocks-with-several-inputs.md)
- **Gate File**: [task.334.gate.5.probe-fence-blocks-with-several-inputs.yml](./task.334.gate.5.probe-fence-blocks-with-several-inputs.yml)

### Test Coverage Summary
- Probe file plus seed test: 346/346. Full suite on the LAN server: 9433 pass, 0 fail.
- Nine findings across five cycles, all closed (TASK-334-001 to -009).

### Key Findings
- No open findings. Two low cleanups recorded as follow-ups in the gate's `recommendations.future`.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.334.qa.5.probe-fence-blocks-with-several-inputs.md`
**Gate File**: `task.334.gate.5.probe-fence-blocks-with-several-inputs.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 95/100
**PR Review**: `task.334.pr-review.1.probe-fence-blocks-with-several-inputs.md`: ✅ APPROVE

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 11 of 11 met. #6 and #7 were reworded with owner approval. The first DoD run (`task.334.dod.1`) found #6 untestable as written, and the amendment in `dc8ba50ad` closed that gap.
✅ **Tests:** The new probe tests in `shared/resources/tests/security-probe.test.mjs` run on every PR. The full suite passed 9433/0 at `a1b4c07f8`, and every later commit changes documentation only.
✅ **PR Review:** PR #1002. Nine QA findings were closed over five cycles, and 5c returned APPROVE.
✅ **Documentation:** CHANGELOG cites task 334. The `probe-boundary-rule.md` decline table and both security prompts document `--bind`.
✅ **Security Review:** ✅ PASS, with an internal boundary (`security-probe.mjs#parseBinds`).
⚠️ **Compliance Review:** NOT_APPLICABLE (internal developer tooling).

**Task marked as ACCEPTED on:** 2026-12-02

**Detailed Verification Log:** See `task.334.dod.2.probe-fence-blocks-with-several-inputs.md` for complete verification evidence and timestamps. Run 1's gap is in `task.334.dod.1.probe-fence-blocks-with-several-inputs.md`.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-11-28 | 1.0     | Initial draft | create-task |
| 2026-12-02 | 1.1     | Review passed (8/10) — placeholder pattern unanchored and measured over the shipped lines (36 of 108 missed by the anchored form); `bad-bind` exit codes split CLI (exit 2) vs decline; review-story probe fixture made reachable (stub at the block's relative path) | review-task |
| 2026-12-02 |         | Status → ready-for-development | review-task |
| 2026-12-02 |         | Implemented — 15 files (5 sources + 10 bundled copies), 8 tests; status → ready-for-review | develop |
| 2026-12-02 |         | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2026-12-02 |         | QA findings fixed — TASK-334-001 and -003 (2 tests, 3 mutation proofs), TASK-334-002 criterion reworded by the owner; 1 iteration | qa-fix |
| 2026-12-02 |         | QA gate CONCERNS (80/100) — cycle 1 findings closed, 3 new | qa-task |
| 2026-12-02 |         | QA findings fixed — TASK-334-004 to -006 (one-pass binding, overlap refusals, neutralised scan; 4 tests, 5 mutation proofs); 1 iteration | qa-fix |
| 2026-12-02 |         | QA gate CONCERNS (80/100) — cycle 2 findings closed, 2 new | qa-task |
| 2026-12-02 |         | QA findings fixed — TASK-334-007 (mid-value placeholder) and -008 (partial match); 2 tests, 3 mutation proofs; 1 iteration | qa-fix |
| 2026-12-02 |         | QA gate CONCERNS (90/100) — cycle 3 findings closed, 1 new | qa-task |
| 2026-12-02 |         | QA findings fixed — TASK-334-009 (mid-value placeholder rule scoped to a NAME-shaped {word}); 1 test, 3 mutation proofs; 1 iteration | qa-fix |
| 2026-12-02 |         | QA gate PASS (95/100) — all 9 findings closed, 2 low cleanups deferred | qa-task |
| 2026-12-02 |  | DoD incomplete — 1 gap identified (criterion #6 has no test) | finalise |
| 2026-12-02 |  | Criterion #6 reworded to a documentation criterion; the unbounded performance line moved to a design note (owner-approved, closes the dod.1 gap) | develop-task |
| 2026-12-02 | 1.2 | DoD passed — accepted (PR #1002) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: `--bind` and the decline
- [x] Phase 2: Tests
- [x] Phase 3: Docs and bundle

### Implementation Summary

**Completion date:** 2026-12-02

**Approach.** One parser, `parseBinds`, serves the CLI (exit 2, `bad-bind`) and `runProbeSpec` (a
`bad-bind` decline), so the two cannot disagree. Binds are applied once, to the extracted block,
before any case runs: the per-case slot substitution then runs on the bound block, so binds come
first by construction and a case input that holds a bind token is never rewritten. The unbound check
(`unboundPlaceholders`, exported for its test) runs over the block with the slot removed and each bind
token neutralised (not replaced by its value, since QA cycle 2), and declines `unbound-placeholder`
before any case runs. The result and the run record carry `binds`. QA cycles 1 and 2 added: binds as
part of an unnamed control's record key; one-pass binding, with nested or slot-overlapping tokens
refused; and a `bad-bind` decline when a token is never matched or the binds change the slot count.
QA cycle 3 added: a token must be matched at every occurrence. QA cycles 3 and 4 widened then scoped
the placeholder pattern: a quoted value that starts with `{`, or holds a NAME-shaped `{word}` inside it
(not after `$` or `{`), so program text such as an awk `{ f = 1 }` stays legal (§ 3's pattern above
is the original design; the shipped one and its stated limit are in `security-probe.mjs`).

**Testing results.** 8 new tests in `security-probe.test.mjs`; the existing 322 still pass. Each § 8
mutation was applied and reverted, and turned its named test red:

| Mutation | Test that went red |
| --- | --- |
| Drop binds from the substitution | review-story Step 10 probe; bind token in a case input |
| Remove the unbound check | no `--bind` declines `unbound-placeholder` |
| Slot before binds | bind token in a case input |
| Widen the pattern to any `{…}` | calibration; legal-shapes block; both review-story tests |
| Anchor the pattern to a whole line | calibration |
| Remove the slot line by line (a multi-line slot then stays) | calibration; also `create-task/tests/seed-step-block.test.js` |

**Deferred work.** None.

QA artifacts will land in this directory: `task.334.qa.{N}.probe-fence-blocks-with-several-inputs.md`,
`task.334.gate.{N}.probe-fence-blocks-with-several-inputs.yml`, and any `task.334.bug.{N}.*.md`.

## References

- Task 333 (PR #966): added the review-story pin-block inputs this task probes.
- `shared/resources/probe-boundary-rule.md` § the `fence:` form.

## Notes

Found while closing task 333's follow-ups: the `fence:` form could not probe the two pin blocks that
fix bound.
