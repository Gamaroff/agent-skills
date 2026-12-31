---
id: task.376
title: "qa-fix fixes in the safe direction"
type: task
description: "qa-fix tests the costly side of every fix to an asymmetric rule, halts instead of adding an automatic recovery that acts on shared state, and treats history-following git lookups as identity rules."
tags: [qa-fix, observation]
category: refactoring
status: accepted
priority: Medium
risk_level: low
created: 2026-12-15
updated: 2026-12-29
completed_date: 2026-12-29
pr_number: 1106
assignee:
estimated_effort_hours: 16
github_issue: 1085
---

# qa-fix fixes in the safe direction

**Status:** Accepted
**Review**: ✅ All important review recommendations from `task.376.review.1.qa-fix-fixes-in-the-safe-direction.md` implemented 2026-12-29
**GitHub Issue**: [#1085](https://github.com/Gamaroff/agent-skills/issues/1085)

---

## 1. Overview

**Description**: Four QA loops lost cycles the same way: a qa-fix pass fixed the direction its finding named and moved the rule in the unsafe direction, which the next gate then found. This task adds three rules to `qa-fix` that point a fix toward the safe side, and widens one existing rule.

**Scope**: prose in `skills/qa-fix/SKILL.md` (Step 3, Step 3.5, the Step 7 fix-summary template), one sentence in the cycle-2 refute directive that `qa-task` and `qa-story` share byte for byte, the tests that hold those statements, and a CHANGELOG entry.

**Key deliverables**:

- **Costly side (obs #211, #230).** The Step 3.5 classifier probe gains an asymmetric-cost part. For a staleness, invalidation or permission rule, or a classifier whose output advises an irreversible action, the fixer lists the inputs that read the restrictive outcome before the fix and asserts each still does. The fix's test asserts the data-loss direction even when the finding named only the other. When the classifier cannot decide the boundary, the move is Step 2.6's existing **Scope the claim**, not another tightening.
- **HALT on shared state (obs #222).** A Step 3 rule: a fix that adds an automatic recovery acting on shared state (fast-forward, rebase, push, drop) defaults to a HALT that prints both sides. The automatic path is allowed only when the fix names the evidence that rules out another actor. The Step 7 fix summary gets a `Recovery arms:` slot, so the next gate's reviewer checks each new recovery on purpose.
- **History lookups are identity rules (obs #255).** The Step 3.5 identity-rule list names `git log --follow`, rename and copy detection (`diff -M`/`-C`) and blame or copy tracking, with a should-not-merge example. The shared refute directive in `qa-task`/`qa-story` names them too, so the two definitions stay one.

**Expected outcome**: a fixer reading qa-fix meets each of the four failure shapes, with the probe to run for it, before writing the fix. The next gate can see from the fix summary which recovery arms a cycle added.

---

## 2. Motivation

### Current Problems

1. **A fix loosened a safe outcome its proof never checked (obs #211).** In task 323, three of four qa-fix cycles each produced the next cycle's finding, all in `shared/resources/skill-resolution.js`. T323-QA-4 (`task.323.gate.2…yml:11`), T323-QA-7 (`task.323.gate.3…yml:11`) and T323-QA-11 (`task.323.gate.5…yml:18`, `file: 'shared/resources/skill-resolution.js'` at :20) each followed a fix that turned a stale (safe) case into a current one. Every mutation proof passed, because each only reverted its own fix. None asked which earlier restrictive outcome had become permissive.
2. **An automatic recovery merged someone else's commits (obs #222).** On task 335, qa-fix 5 added a fast-forward arm for "local behind origin". Gate 6 found it was T335-CR-601 (high): it fast-forwarded onto commits someone else pushed, the head-SHA check then passed, and unreviewed commits could merge (`docs/tasks/task.335.develop-next-ticks-inside-the-item-pr/task.335.implementation…md:144`). The fix that closed it deleted the arm and HALTs instead (`add857d96`, "never fast-forward onto origin before the in-PR tick"). It cost a seventh cycle on an owner grant.
3. **A heuristic marker was tightened three cycles running (obs #230).** task.345 spent three gates on one claim, that an origin line marked `=` makes a force-push safe. Gate 3 found a patch-id ignores whitespace and pairs empty commits, so `=` cannot prove two commits identical (`task.345.gate.3…yml:14`, reproduced with `git range-diff` showing `!`). Each cycle's test pinned only the direction its finding named. The data-loss direction, a false `=`, was never asked about.
4. **A history-following lookup was not seen as an identity rule (obs #255).** task 372 cycle 1 fixed T372-QA-2 with `git log --follow`. That brought in T372-QA-5: `--follow` treats any similar file as the same file, so it can return another document's add commit. Cycle 2 replaced it with an explicit walk that follows a rename only when its source carries the same bug id (`b370edc6c`). qa-fix's identity probe already existed, but its list (`skills/qa-fix/SKILL.md:798`) names keys, normalisers and equality functions, and not git lookups.

### Benefits of the change

- A fix to an asymmetric rule is tested on its costly side before the gate sees it, not after.
- A new automatic recovery on shared state becomes a HALT unless the fixer names its evidence, and the fix summary lists each recovery for the reviewer.
- A marker that cannot decide its boundary is scoped on the first cycle, instead of after three.
- `git log --follow` and its siblings get the both-directions probe.

---

## 3. Technical Background

### Current Architecture

All names below were grepped on `develop` at `7a6a97d2b`.

- **Identity-rule probe**: `skills/qa-fix/SKILL.md:798` (*"For a fix to an identity rule, probe both directions."*) with a Should merge / Should not merge / Which direction table (:808-812). Held by `tests/identity-rule-probe.test.js:123` (`"qa-fix Step 3.5 probes both directions of an identity rule"`).
- **Classifier probe**: `skills/qa-fix/SKILL.md:814` (*"For a fix that widens or narrows a classifier, probe both sides of it (obs #16)."*) with Must now catch / Must still leave alone / Which direction did the last fix move? (:819-823). No test asserts it: `git grep -n 'Must still leave alone' -- '*.test.*'` finds only code comments in three engine suites (`shared/resources/tests/git-output-bounded.test.mjs:879`, `security-probe.test.mjs:6400`, `skill-resolution.test.mjs:489`), which apply the probe and do not hold the qa-fix text.
- **Step 2.6 structural moves**: `skills/qa-fix/SKILL.md:633` (*"**Two triggers.**"*), the six moves at :659-666, including **Scope the claim** at :662. Held by `tests/qa-fix-structural-move.test.js:96` (six moves), `:113` (`"Step 2.6 carries both triggers"`) and `:120` (the `Narrowing residue: {subject} ({trigger: pipeline offer | repeat subject})` shape).
- **Step 3 rules**: the importer-audit bullet at `skills/qa-fix/SKILL.md:702` (*"A fix that widens what a shared parser, validator or resolver accepts audits its importers"*), which records its result in the Step 7 Verification section.
- **Step 7 fix-summary template**: `FIX_SUMMARY="…"` in `skills/qa-fix/SKILL.md`, with a `### 🔎 Probe and structural move` slot at :1156 that names the `Probe:`, `Narrowing residue:`/`Move:` and `Struck mechanism:` blocks. It is a double-quoted bash string. Held by `tests/qa-fix-structural-move.test.js:235` and `:281` (escaping).
- **Shared refute directive**: `skills/qa-task/SKILL.md:636` and `skills/qa-story/SKILL.md:1148` (*"Identity rules — for every change to a dedupe, cache or record key, a normaliser or an equality predicate"*), inside the `REFUTE PASS.` block (`qa-task/SKILL.md:619`, `qa-story/SKILL.md:1131`). `tests/identity-rule-probe.test.js:65` holds the two blocks byte-identical.
- **Searched and absent**: `git grep -n -i 'history-following\|costly direction\|errors cost differently\|Recovery arms\?:' -- ':!docs'` returns nothing, and `grep -n -i 'recovery arm\|restrictive\|permissive\|irreversible\|--follow' skills/qa-fix/SKILL.md` returns nothing. None of the four rules exists today.

### Target Architecture

| Obs | Site | Change |
| --- | ---- | ------ |
| #211, #230 | Step 3.5 classifier probe (`:814`) | A paragraph and table after the existing one: **for a rule whose two errors cost differently, test the costly side**. Population: staleness, invalidation and permission rules, and any classifier whose output advises an irreversible action (force-push, delete, drop, merge). Rows: list the inputs that read the restrictive outcome before the fix and assert each still does; name the direction that loses data or permits wrongly and test it whatever the finding named; ask whether the classifier can decide that boundary at all, and if not, take Step 2.6's **Scope the claim** (the advice names a check for the owner instead of certifying the action). Scope the claim is a narrowing, so task.375's rule applies: it needs approval (Step 2a), and without one the finding stays open rather than being tightened again. A low finding that already errs toward safe may be waived (Step 2.6 **Waive**) rather than changed. |
| #222 | Step 3 rules (beside `:702`) | A bullet: **a fix that adds an automatic recovery acting on shared state defaults to a HALT that prints both sides**. The automatic arm is allowed only when the fix names the evidence that rules out another actor. Each new arm goes in the fix summary. |
| #222 | Step 7 template (`:1156` slot) | The `🔎` slot also names a `Recovery arms:` block: one line per new arm, `{what it does} — HALT | automatic: {evidence that rules out another actor}`. |
| #255 | Step 3.5 identity probe (`:798`) | The population sentence names history-following lookups (`git log --follow`, `diff -M`/`-C`, blame and copy tracking), with a should-not-merge example: two documents that share a path, or a document filed from a template read as the rename of a deleted one. |
| #255 | Refute directive (`qa-task:636`, `qa-story:1148`) | The same clause added to the "Identity rules —" paragraph, byte-identical in both files. |

**How the new part relates to the classifier probe (obs #103).** It extends it, and does not sit beside it as a second mechanism. The existing probe asks "which direction did the last fix move? Test the other." On task 323 that question was satisfied: each fix moved stale to current, and a current-to-stale test passed. What was missing was the population of inputs that already read restrictive before the fix. The new part adds that population and a fixed costly direction. The existing rows stay as they are.

**Why #230 is not a third Step 2.6 trigger.** obs #230 says Step 2.6 "should apply up front". Adding a trigger (c) would make *"**Two triggers.**"* (`:633`) false. It would also break the trigger label in the fixed fix-summary shape and the test that holds both (`tests/qa-fix-structural-move.test.js:113`, `:120`). The task reaches the same point from Step 3.5: the costly-side probe runs on every fix to such a classifier, from cycle 1, and sends an undecidable boundary to the existing **Scope the claim** move. The seeded remedy is narrowed here to keep the two-trigger decision those tests hold. This is open question 1 in § Notes.

### Important Clarifications

- These are rules a fixer reads. The tests hold that each rule is **stated**, in its step, with its key rows, as `tests/identity-rule-probe.test.js` and `tests/qa-fix-structural-move.test.js` already do. They cannot hold that a fixer **applies** it. That evidence is a hand-applied control case, recorded in the QA report (§ 8, § 9).
- No engine changes behaviour. `skill-resolution.js`, `develop-next` and `bug-moved-since.js` are cited as evidence only, and are not touched.

---

## 4. Scope

### In Scope

- ✅ `skills/qa-fix/SKILL.md`: Step 3 bullet, Step 3.5 costly-side part and identity-probe widening, Step 7 `Recovery arms:` slot.
- ✅ `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md`: one clause in the shared "Identity rules —" paragraph, byte-identical.
- ✅ Tests in `tests/identity-rule-probe.test.js`, `tests/qa-fix-structural-move.test.js` and a new `tests/qa-fix-safe-direction.test.js`.
- ✅ `CHANGELOG.md` `[Unreleased]` entry.
- ✅ `shared/resources/code-review-prompt.md` and its bundled copies: the refute description names history lookups (added by the fix for bug 3).

### Out of Scope

- ❌ A third Step 2.6 trigger (see Target Architecture; open question 1).
- ❌ The QA loop and refute directive's other paragraphs. Only the identity clause changes.
- ❌ A mechanical check that a fix applied the probes. Prose rules plus a hand-run control are the evidence, as for obs #169 (task.146) and obs #167/#172 (task.148).

---

## 5. Breaking Changes

None. The changes add rules to a skill's prose. The Step 7 template gains one optional block, and nothing parses the fix summary (`git grep -n 'Recovery arms' -- ':!docs'` is empty today). The shared refute directive changes in both files in one edit, which keeps the parity test green.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.376.plan.qa-fix-fixes-in-the-safe-direction.md](task.376.plan.qa-fix-fixes-in-the-safe-direction.md)

### Phase 1: Costly-side probe in Step 3.5 (obs #211, #230)

**Risk**: Low. **Files**: `skills/qa-fix/SKILL.md`, `tests/qa-fix-safe-direction.test.js`.

- [x] Add the "rule whose two errors cost differently" paragraph and table directly after the classifier probe table (`:819-823`), before *"For a fix to a writer, a refusal or an input class"* (`:825`).
- [x] State that it extends the classifier probe (one sentence), and route an undecidable boundary to Step 2.6 **Scope the claim** and a safe-side low finding to **Waive**, by name, without restating the moves.
- [x] Cite obs #211 and #230, each with its one-line incident.
- [x] Add tests: the paragraph sits inside Step 3.5, after the classifier probe; its rows are present; it names Scope the claim and Waive.

### Phase 2: HALT on shared state (obs #222)

**Risk**: Low. **Files**: `skills/qa-fix/SKILL.md`, `tests/qa-fix-safe-direction.test.js`, `tests/qa-fix-structural-move.test.js`.

- [x] Add the Step 3 bullet after the importer-audit bullet (`:702`).
- [x] Add the `Recovery arms:` block to the `🔎` slot of `FIX_SUMMARY`, escaping every backtick and `$`.
- [x] Add `"Recovery arms:"` to the slot list in `tests/qa-fix-structural-move.test.js:235`.
- [x] Add tests: the bullet is in Step 3; it names HALT, both sides, and the evidence condition.
- [x] Add a test that runs the `FIX_SUMMARY` assignment in a shell and asserts the rendered text carries the `Recovery arms:` line with its literal backticks.

### Phase 3: History lookups are identity rules (obs #255)

**Risk**: Low. **Files**: `skills/qa-fix/SKILL.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `tests/identity-rule-probe.test.js`.

- [x] Widen the population sentence at `:798-800` and add the should-not-merge example under the table.
- [x] Add the same clause to the "Identity rules —" paragraph in `qa-task:636` and `qa-story:1148`, byte for byte, without adding a list item to the `REFUTE PASS.` block.
- [x] Extend `tests/identity-rule-probe.test.js`: qa-fix Step 3.5 and both refute blocks name `git log --follow`.

### Phase 4: Probe, control case, CHANGELOG and validation

**Risk**: Low. **Files**: `CHANGELOG.md`.

- [x] Run qa-fix's own Step 3.5 population command for each changed subject (`identity rule`, `Step 2.6`, `recovery`) and record every hit.
- [x] Mutation-prove each new test: remove the statement it holds and confirm it goes red.
- [x] Hand-apply the new rules to a control case that is none of tasks 323, 335, 345 or 372 (§ 8).
- [x] Add the `[Unreleased]` CHANGELOG entry citing task 376.
- [x] Run `npm run validate -- skills/qa-fix/`, `skills/qa-task/` and `skills/qa-story/`.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/qa-fix/SKILL.md`: Step 3 bullet, Step 3.5 costly-side part and identity widening, Step 7 slot.
2. ✅ `skills/qa-task/SKILL.md`: one clause in the refute directive's identity paragraph.
3. ✅ `skills/qa-story/SKILL.md`: the same clause, byte-identical.
- ✅ `shared/resources/code-review-prompt.md`: the refute description names history lookups (bug 3).

### Files to Modify (Tests)

4. ✅ `tests/identity-rule-probe.test.js`: history lookups named in qa-fix and both refute blocks.
5. ✅ `tests/qa-fix-structural-move.test.js`: `Recovery arms:` in the Step 7 slot list.
6. 🆕 `tests/qa-fix-safe-direction.test.js`: the costly-side probe and the shared-state HALT bullet. It is picked up by the existing `'tests/*.test.js'` glob in `package.json` `test:suite`.

### Files to Modify (Dependencies)

None.

### Files to Modify (Documentation)

7. ✅ `CHANGELOG.md`: `[Unreleased]` entry.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- **Scope**: each new statement is present, in the step it belongs to, with its key rows. Section slicing reuses the `stepSection` helper shape both existing tests use (`### ` heading to next `### `).
- **Keys** (obs #135): every new key phrase was grepped and has no other hit in the tree (`git grep -n -i 'history-following\|costly direction\|errors cost differently\|Recovery arms\?:' -- ':!docs'` is empty). A restatement that would not match: a paraphrase of the costly-side rule placed in Step 2.6 instead of Step 3.5. The placement assertion (inside Step 3.5, after the classifier probe) makes the test red there.
- **Mutation proofs**: for each new test, delete the statement or move it out of its step and confirm the test fails. For the refute clause, edit only `qa-story` and confirm the parity test (`identity-rule-probe.test.js:65`) fails.
- **Command**: `command node --test tests/qa-fix-safe-direction.test.js tests/qa-fix-structural-move.test.js tests/identity-rule-probe.test.js`, then the full suite via `npm run test:remote`.

### Integration Tests

- **Population probe**: run the Step 3.5 population command (`skills/qa-fix/SKILL.md:759-761`) for `identity rule`, `Step 2.6` and `recovery`. Measured at authoring on `7a6a97d2b`: `identity rule` → `skills/qa-fix/SKILL.md`, `skills/qa-story/SKILL.md`, `skills/qa-task/SKILL.md`; `Step 2.6` → `skills/qa-fix/SKILL.md`, `shared/resources/develop-pipeline-step-5-6-qa-loop.md` (its :1158 and :1163 cite Step 2.6 and restate nothing; still check them). Re-run at implementation; the figures are the definition, not the expected count.

### Performance Tests

Not applicable. Prose and test-only change.

### Consumer Tests

- **Control case (obs #176).** Hand-apply the three new rules to a QA loop that none of the rules mentions, and record the result in the QA report. Pick a merged task whose qa-fix changed an allow/deny or staleness decision, or added a recovery path, outside tasks 323, 335, 345 and 372. Read its rules and say whether each would have fired and what it would have asked. Include one correct instance the rules must leave alone: a fix that changes no shared state and no asymmetric rule, where none of them fires.

---

## 9. Success Criteria

### Functional

- [x] qa-fix Step 3.5 states, after the classifier probe, that a fix to a staleness, invalidation or permission rule, or to a classifier advising an irreversible action, lists the inputs that read restrictive before the fix and asserts each still does after it, except an input the finding itself shows was wrongly restricted, whose new outcome it asserts instead (Phase 1). *(Amended 2026-12-29, after finalise DoD 1: exception added — amendment approved by Lorien Gamaroff.)*
- [x] The same part says the fix's test asserts the data-loss or wrongly-permissive direction whatever direction the finding named, and sends a boundary the classifier cannot decide to Step 2.6 **Scope the claim**, which needs approval as any narrowing does (Phase 1).
- [x] qa-fix Step 3 states that a new automatic recovery acting on shared state defaults to a HALT that prints both sides, and is allowed only with named evidence that rules out another actor (Phase 2).
- [x] The Step 7 `FIX_SUMMARY` template names a `Recovery arms:` block, and the assignment still renders when a shell runs it (backticks and `$` escaped), held by a test in `tests/qa-fix-safe-direction.test.js` that runs the assignment and reads the result (Phase 2).
- [x] The qa-fix identity probe and both refute directives name `git log --follow` and rename/copy detection as identity rules, and qa-fix carries a should-not-merge example (Phase 3).
- [x] The control case is recorded in the QA report: each rule's verdict on the chosen task, and the leave-alone instance where none fires.

### Performance

- [x] Not applicable: no runtime code changes.

### Code Quality

- [x] Each new test is mutation-proven red, and the proof is recorded in the QA report.
- [x] `tests/identity-rule-probe.test.js:65` (refute parity) still passes.
- [x] CI on the PR head passes, including the skill validation job (`.github/workflows/validate.yml`, which runs `quick_validate.py` on `qa-fix`, `qa-task` and `qa-story`) and the full test suite.

### Migration

- [x] `CHANGELOG.md` `[Unreleased]` carries an entry citing task 376.
- [x] The Step 3.5 population probe's `Probe:` block, with each hit's disposition, is in the QA report.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **Concurrent edits to qa-fix from the same batch.**
   - Risk: sibling task T2 ("qa-fix keeps the contract it was given", obs 195, 216, 208, 252, 184) was cut on the same day and also edits `skills/qa-fix/SKILL.md`.
   - Probability: Medium. Impact: merge conflicts in Step 3/3.5.
   - Mitigation: keep each insertion a self-contained block at the anchors named in § 6. Rebase onto `develop` before the PR and re-run the population probe after.
2. **A rule that fires on every fix.**
   - Risk: a costly-side rule worded broadly adds work to fixes it does not concern.
   - Probability: Low. Impact: fixers skim the step.
   - Mitigation: the population is named (staleness, invalidation, permission, irreversible advice), and the control case includes a fix where nothing fires.

### Low Risk Areas

1. **Refute-directive drift**: the clause must be byte-identical in two files. The parity test catches a one-sided edit.
2. **Template escaping**: a backtick in the new `Recovery arms:` line runs as a command in the double-quoted string. `tests/qa-fix-structural-move.test.js:281` holds the escaping instruction. Review the new line by eye.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: the suite is red on `develop` after merge, or the Step 7 template no longer posts.
- **Steps**: `git revert` the merge commit; run `npm run test:remote`.
- **Validation**: suite green, and `skills/qa-fix/SKILL.md` matches its pre-merge content.

### Partial Rollback (1-2 hours)

- **When to use**: one rule misfires on real QA loops while the others hold.
- **Steps**: revert that phase's hunk in `SKILL.md` and its test together. Phases 1, 2 and 3 touch separate blocks, so each reverts alone.

### Forward Fix (< 4 hours)

- **When to use**: wording is unclear or a rule's population is too wide.
- **Approach**: narrow the wording in place and keep the test keys.

### Rollback Triggers

- **Critical**: red suite; Step 7 template broken; refute parity broken.
- **Non-critical**: a rule judged too broad in a later QA loop. Fix forward.

---

## Implementation Summary

**Completed**: 2026-12-29

### Approach

Each rule is a self-contained block beside the probe it extends, so each reverts alone. The plan
named every hunk, so it was implemented directly, with no separate `/develop` pass.

### Testing Results

- `ci:fast` on the LAN server: 10162 passed, 0 failed, 3 skipped. A first run hit the 30-minute
  limit on a busy server with no test failed; it was re-run with `--timeout-min 60`.
- `quick_validate.py` passes for `qa-fix`, `qa-task` and `qa-story`; `bundle:check` clean; catalog
  regenerated with no change.
- Mutation proofs, all reverted:

  | Mutation | Test that went red |
  | --- | --- |
  | Costly-side lead replaced | placement, rows, scope/waive |
  | Costly-side block moved below the writer probe lead | placement, rows, scope/waive |
  | Step 3 bullet lead replaced | shared-state HALT |
  | History clause removed from qa-fix's identity probe | qa-fix both-directions probe |
  | Refute clause removed from `qa-story` only | parity, qa-story identity entry |
  | `Recovery arms:` line removed from the template | render test, structural-move slot list |
  | Its backticks left unescaped | render test |

### Population probe

`Probe:` the Step 3.5 population command, run for each subject.

- `identity rule` (3 files): `qa-fix`, `qa-task`, `qa-story` `SKILL.md`, all updated.
- `Step 2.6` (2 files): `qa-fix/SKILL.md` updated;
  `shared/resources/develop-pipeline-step-5-6-qa-loop.md` unaffected (cites Step 2.6, restates
  nothing).
- `recovery` (40 files): `qa-fix/SKILL.md` updated; the rest use the word for resume, error or
  railway recovery and restate no qa-fix rule.

### Control case

| Case | Rule | Verdict | What it asked |
| --- | --- | --- | --- |
| task.375 `26c37a35e`: a killed run's staged files are unstaged automatically | HALT on shared state | Fires | What rules out another actor? Nothing does: a `git add` by the owner after the kill also reads "staged as new". Reproduced: the next run turns `A  f.txt` back into `?? f.txt`. Logged as observation #278; not fixed here. |
| task.357 `b6af62cb1`: refuse a merge commit that is not a hash | Costly side | Fires | Can the rule decide this boundary? A hex-shape check cannot tell a hash from a ref named in hex (a branch `deadbeef` resolves to its own tip). Contrived here, since the value comes from the forge. |
| task.352 `1591a4e5d`: remove `jq` from the engine, unset `CDPATH` | All three | None fires | Leave-alone instance: no asymmetric rule, no new recovery, no history lookup. |
| task.375 `26c37a35e` | History lookup | Does not fire | Added 2026-12-29. Its `git diff` calls pass `--no-renames`, so no two paths are read as one document. |
| task.357 `b6af62cb1` | History lookup | Does not fire | Added 2026-12-29. The change checks one commit hash and follows no history. |

### Deferred Work

The task.375 recovery gap (observation #278).

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-29
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.376.qa.3.qa-fix-fixes-in-the-safe-direction.md](./task.376.qa.3.qa-fix-fixes-in-the-safe-direction.md)
- **Gate File**: [task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml](./task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml)

### Test Coverage Summary
- **Tests Executed**: 25
- **Phases Verified**: 4/4
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
One low finding, waived: the restrictive-input exception covers only the input the finding shows.

## Deferred Work

- **TASK376-QA-7** (LOW) — carried to gate 3 `recommendations.future` (route 2b, cycle 3): the restrictive-input exception in `skills/qa-fix/SKILL.md` covers only the input the finding shows

## Definition of Done - Gaps Identified — run 1 (historical, superseded)

**Status at run 1:** IN PROGRESS

### QA Gate Status

**Gate File**: `task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml`, ✅ PASS (100/100).

### Missing Criteria:

- [ ] Success criterion 1: it says a fix asserts "each" previously restrictive input still is; the shipped rule (`skills/qa-fix/SKILL.md:893`) has one exception, for an input the finding shows was wrongly restricted. The criterion needs an amendment approved by a named person.
- [ ] Success criterion 6: the control-case record in `task.376.qa.1…md` has no verdict for the history-lookup rule on task.375 or task.357.
- [ ] Success criterion 10: CI on the PR head `8e51cea3e` had not finished when it was read.

### Next Steps:

- [ ] Approve or refuse this ending for criterion 1: "…asserts each still does after it, except an input the finding itself shows was wrongly restricted, whose new outcome it asserts instead (Phase 1)."
- [ ] Add the history-lookup verdict to the control-case record.
- [ ] Re-run `/finalise` (documentation-only fixes).

**Estimated Effort:** Small

**Detailed Verification Log:** `task.376.dod.1.qa-fix-fixes-in-the-safe-direction.md`

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

**Gate:** `task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml`, ✅ PASS (100/100).

- ✅ **Acceptance criteria:** 12 of 12 met
- ✅ **Tests:** 5 new tests, each mutation-proven
- ✅ **PR review:** PR #1106, review verdict APPROVE
- ✅ **Documentation:** CHANGELOG entry and skill text present
- ✅ **Security:** pass (prose and tests only; no boundary)
- ✅ **Compliance:** not applicable
- ✅ **CI:** read as success on `e679c7f90`, tree-equivalent to `28a61acdf`

**Task marked as ACCEPTED on:** 2026-12-29

**Detailed Verification Log:** `task.376.dod.2.qa-fix-fixes-in-the-safe-direction.md`
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #211, #222, #230, #255 | create-task |
| 2026-12-29 | 1.1     | Review passed (9/10): Scope the claim noted as needing approval (task.375); CI criteria merged; render test named | review-task |
| 2026-12-29 |         | Status → ready-for-development | review-task |
| 2026-12-29 |         | Implemented — 7 files, 5 tests added | develop |
| 2026-12-29 |         | QA gate FAIL (80/100) — 5 findings | qa-task |
| 2026-12-29 |         | QA findings fixed — 5 of 5, awaiting re-review (1 iteration) | qa-fix |
| 2026-12-29 |         | QA gate PASS (100/100) — 2 findings | qa-task |
| 2026-12-29 |         | QA findings fixed — 1 of 2, 1 waived, awaiting re-review (2 iterations) | qa-fix |
| 2026-12-29 |         | QA gate PASS (100/100) — 1 finding | qa-task |
| 2026-12-29 |         | DoD incomplete — 3 gaps identified | finalise |
| 2026-12-29 | 1.2     | Criterion 1 amended with the owner's approval; control case gains the history-lookup verdicts | develop-task |
| 2026-12-29 | 1.3 | DoD passed — accepted (PR #1106) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Costly-side probe in Step 3.5

- [x] Done

### Phase 2: HALT on shared state

- [x] Done

### Phase 3: History lookups are identity rules

- [x] Done

### Phase 4: Probe, control case, CHANGELOG and validation

- [x] Done

---

## References

- Observation #211 — qa-fix of a staleness rule loosens a safe outcome its own proof never checks
- Observation #222 — qa-fix added an automatic fast-forward recovery arm that could merge commits pushed by someone else
- Observation #230 — qa-fix tightened a heuristic marker three cycles running when the marker certified an irreversible action it cannot decide
- Observation #255 — qa-fix identity probe misses history-following lookups (git log --follow)
- Review 2026-12-15, group T3 (observation-log review)
- `tests/identity-rule-probe.test.js` (task.146, obs #169) and `tests/qa-fix-structural-move.test.js` (task.148): the pattern for holding qa-fix prose

---

## Notes

### Open questions for the author

1. **obs #230's "Step 2.6 up front".** This task routes it through Step 3.5 and Step 2.6's existing **Scope the claim** move, and does not add a third Step 2.6 trigger. A third trigger would make "**Two triggers.**" (`qa-fix/SKILL.md:633`) false and change the fix-summary shape that `tests/qa-fix-structural-move.test.js:113` and `:120` hold. Is the Step 3.5 route enough, or should Step 2.6 gain trigger (c), "the fix changes a classifier whose output advises an irreversible action"?

### QA artefacts

- QA report: `task.376.qa.{N}.qa-fix-fixes-in-the-safe-direction.md`
- Bug reports: `task.376.bug.{N}.{name}.md`
- Quality gate: `task.376.gate.{N}.qa-fix-fixes-in-the-safe-direction.yml`
