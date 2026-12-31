---
id: task.391
title: "Rules for what an unattended run may decide"
type: task
description: "Name the conditions under which develop-bug may skip its diff review in lite mode, and under which a develop-next or develop-batch merge gate may re-run one failed CI test instead of halting."
tags: [develop-bug, develop-next, develop-batch, finalise-delta, observation]
category: refactoring
status: planned
priority: Medium
risk_level: medium
created: 2026-12-29
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1112
---

# Technical Task: Rules for what an unattended run may decide

**Status:** Planned
**GitHub Issue**: [#1112](https://github.com/Gamaroff/agent-skills/issues/1112)

---

## 1. Overview

Two places leave a judgement to an unattended agent with no rule, or with a rule that asks the wrong question. This task states both rules.

**Scope**: two independent phases, one commit each.

- **Phase 1 (obs #282):** in `develop-bug` lite mode, a fix that changes what a user is told to run, or a safety behaviour, gets the diff code review. Step 3 also searches for sentences that still describe the removed behaviour.
- **Phase 2 (obs #283):** a `develop-next` or `develop-batch` merge gate gets one re-run of one failed CI job, only when named conditions hold. An engine decides.

The threat the Phase 2 engine answers is **honest mistakes**, not an agent working to get past it: the agent writes some of what the engine reads.

---

## 2. Motivation

### Current Problems

1. **Lite mode rests on the bug's labels.** On bug.29 (Minor, Low), verify cycle 1 ran no code review and passed. `/finalise` then found three defects in the same head: a printed `git reset` command that fails in zsh, and two sentences describing the removed behaviour. The run halted at Step 7 (obs #282).
2. **A flaky CI test has no rule at the merge gate.** On PR #1108, `SEC-1b` failed in a file the PR did not change. Step 3 says to halt. The agent decided by itself to re-run the job (obs #283).
3. **The same test had been re-run past before** (obs #197, PR #983), and nothing required the run report to say so.

### Benefits

1. A fix that can hurt a user is reviewed, whatever its severity.
2. The merge gate's re-run is allowed or refused by the same conditions every time.
3. Every re-run is on the run report, with the record that justified it.

---

## 3. Technical Background

Names below were grepped on `develop` at `40207b9c7` (2026-12-29).

### Current Architecture

**develop-bug lite mode** (the step documents are skill-native, not bundled copies):

- `skills/develop-bug/references/develop-bug-step-0-resolve-bug.md:82` (`**Lite-mode detection**`): severity `Minor`/`Trivial` AND priority `Low`/`Medium`. The fix does not exist yet at this point.
- `develop-bug-step-5-6-verify-loop.md:65` (`Standard vs lite`): lite runs signals 1 and 2 and skips signal 3, `/review-code` (`:59`).
- `develop-bug-step-3-investigate-fix.md` has no step that searches for stale sentences (`git grep -niE "removed behaviou?r|doc sweep"` over the `develop-bug` step documents returns nothing).

**The merge gate:**

- `skills/develop-next/SKILL.md:584` (`**CI checks**`) reads CI first. `:672` then runs `<qualityGateCommand>`. `:703`: "Any failure other than the tolerated 403 → **HALT**".
- `skills/develop-batch/SKILL.md:738` requires green CI in its own merge lane and cites `develop-next` for most of the gate.
- **One re-run arm already exists**, in `/finalise` Step 6: `skills/finalise/SKILL.md:1772` runs `finalise-delta.js rerun-eligible` (`shared/resources/finalise-delta.js`). It also requires a documentation-only delta from the last green head. The new arm sits **beside** it in the same engine and reuses its path checks. `/finalise`'s arm does not change.

### Owner decision (made 2026-12-29)

A failed CI test in a `develop-next` or `develop-batch` merge gate gets **one** re-run of the failed job, only when **all** of these hold:

1. the failing test file is outside the PR's diff;
2. the same head commit passed the full quality gate;
3. the flake is already on record (an observation-log entry, or a filed bug or task, naming that test), and **the fix for that record has not merged**. A failure after its fix merged means the fix did not work, or something new is wrong, so the run halts.

The re-run is always recorded in the run report. Otherwise, or if the re-run fails, HALT.

### Target Architecture

**Phase 1.** Step 0c's rule makes a run *eligible* for lite. At each verify cycle, before signal 3 is skipped, the whole PR diff is checked against two triggers:

- **Tells a user what to run:** it adds, changes or removes a command that a person runs or pastes (a printed message, or a command in a skill, step document, README or runbook).
- **Safety behaviour:** it changes when something is refused, halted, locked, validated, deleted, reset, unstaged, pushed or merged, or how a secret or permission is handled.

Either trigger, or doubt, runs `/review-code`. The cycle entry records `Diff review: run ({trigger}, {file})` or `skipped (neither trigger)`.

**Phase 2: the order of work.** `develop-next` reads CI before it runs the quality gate, so a red CI is held, not halted on:

1. CI reads `FAILURE`. Exactly one check failed, and it is a GitHub Actions job. Otherwise HALT.
2. Ask the engine **without** a gate result. Any refusal HALTs now, so no gate run is wasted. `gate-not-run` means every other condition holds.
3. Run the quality gate on the same head, as Step 3 already does. A red gate HALTs.
4. Ask the engine again with the gate log. `eligible` → record the spend in the run state, then re-run that job.
5. Green on the second attempt → merge, recorded as `SUCCESS after one re-run`, never plain `SUCCESS`. Anything else → HALT.

**What "on record" means.** The agent cites one record per failing test, and the engine checks it:

| Record | Where the test must be named | Counts while |
| --- | --- | --- |
| observation-log entry | anywhere in the entry | `open` or `parked`, outside `archive/`; a `parked_until` that names a task counts only while that task is not `accepted` on the base |
| bug report (general, story or task) | anywhere in it, as it is on the PR's base branch | not `closed` or `cancelled` on the base |
| task document | its title, description, Overview or Motivation, as on the base branch | not `accepted`, `cancelled` or `superseded` on the base |

"Names the test" means the full test title, or the title's leading label (`SEC-1b`) together with the test file's name. A record that this run wrote does not count.

The file name alone is not a key: `git grep -l "<name>" -- 'docs/tasks/*.md' 'docs/bugs/*.md'` returns 75 to 80 files for each of four test files tried. `SEC-1b` appears in two task documents. Task 384 names it in Overview and Motivation and counts. Task 387 names it only in a success criterion and does not.

**Gate evidence.** Task 383 (planned) makes the merge gate write its output and a `GATE_EXIT=` line to a log. This task adds a `GATE_HEAD=` line there, so the engine reads both head and result from the run.

---

## 4. Scope

### In Scope

✅ **Phase 1**: the two triggers in `develop-bug` Steps 0c and 5a, the cycle record, and the Step 3 stale-sentence search.
✅ **Phase 2**: a `merge-rerun-eligible` arm in `finalise-delta.js`, one re-run block in `develop-next` Step 3, its citation in `develop-batch` Step 3, the run-state field and the run-report line. The threat is honest mistakes.

### Out of Scope

❌ **Fixing `SEC-1b`** and **the cleared-red observation after `/finalise`'s re-run**: both are task 384.
❌ **The lock check before merge**: task 382.
❌ **`/finalise`'s re-run conditions.**
❌ **A re-run on Bitbucket**, where a red halts as today, and **re-running the quality gate**.
❌ **`develop-story` / `develop-task` lite mode.** It is decided from `risk_level`, and `qa-story`/`qa-task` still run the diff review in lite (`skills/qa-task/SKILL.md:27`).
❌ **A code classifier for the Phase 1 triggers.** They are a judgement, recorded with its reason.

---

## 5. Breaking Changes

No API breaks. `finalise-delta.js` gains a command; the two existing ones are unchanged. Two behaviours change:

- `develop-bug` in lite mode runs the diff review on more bugs. No consumer action.
- A merge gate may re-run one CI job where it halted before. No consumer action; with no record on file it still halts.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.391.plan.unattended-run-decision-rules.md](task.391.plan.unattended-run-decision-rules.md)

### Phase 1: develop-bug reviews a risky fix in lite mode (obs #282)

**Risk Level**: Low. **Dependencies**: none.

**Files**: the three `develop-bug` step documents, `skills/develop-bug/SKILL.md`, `skills/develop-bug/tests/develop-bug.test.js`

- [ ] Step 0c: severity and priority make a run eligible only; Step 5a decides from the diff.
- [ ] Step 5a: replace the "Standard vs lite" note with the two triggers, the doubt rule and the `Diff review:` line, and add that line to the cycle record templates.
- [ ] Step 3: before the hand-off to Step 4, search the changed module, skill and their documents for sentences describing the removed behaviour; fix or explain each hit; record the search.
- [ ] `SKILL.md`: add the rule to the skill-specific defaults table.
- [ ] Add the tests, and check `docs/runbooks/bug-fix.md` and the skill's `README.md` for a sentence the rule makes false.

### Phase 2: one recorded re-run at the merge gate (obs #283)

**Risk Level**: Medium. It changes when a red CI can be merged past. **Dependencies**: task 383 merged.

**Files**: `shared/resources/finalise-delta.js`, `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`, two test files

- [ ] `merge-rerun-eligible` decides in this order, with exit 0 only for `eligible`: `already-rerun`, `no-failed-file`, `bad-failed-file`, `unverifiable`, `in-diff`, `not-on-record`, `record-closed`, `gate-not-run`, `gate-not-passed`, `eligible`. `ci.docsOnly` settings do not apply to it.
- [ ] `develop-next` Step 3: one fenced block for the five steps of § 3; point the `**CI checks**` bullet and the HALT line at it.
- [ ] Gate block (from task 383): add the `GATE_HEAD=` line, in the checkout and the scratch-worktree form.
- [ ] Add `ciRerun` to both run-state schemas and a `CI re-run:` line to both run reports, on a merge and on a HALT.
- [ ] `develop-batch` Step 3: cite the `develop-next` block, naming only the batch state file, item id and references directory. Do not copy it.
- [ ] `npm run bundle`, `git add` the new copies, add a CHANGELOG entry.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/develop-bug/references/develop-bug-step-0-resolve-bug.md` - lite eligibility
2. ✅ `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md` - triggers and record
3. ✅ `skills/develop-bug/references/develop-bug-step-3-investigate-fix.md` - stale-sentence search
4. ✅ `skills/develop-bug/SKILL.md` - defaults table row
5. ✅ `shared/resources/finalise-delta.js` - new arm
6. ✅ `skills/develop-next/SKILL.md` - Step 3 rule, state, report
7. ✅ `skills/develop-batch/SKILL.md` - citation, state, report

### Files to Modify (Tests and Documentation)

8. ✅ `skills/develop-bug/tests/develop-bug.test.js`
9. ✅ `shared/resources/tests/finalise-delta.test.mjs`
10. ✅ `evals/shared/tests/develop-next-ci-rerun.test.mjs` (new)
11. ✅ `CHANGELOG.md`

Generated: `skills/{develop-next,develop-batch,finalise}/references/` copies, by `npm run bundle`.

---

## 8. Testing Strategy

### Unit Tests

`shared/resources/tests/finalise-delta.test.mjs` (glob `'shared/resources/tests/*.test.mjs'`), against throwaway repositories:

- [ ] One `eligible` case, and one unmatched control for every refusal reason.
- [ ] `SEC-1` is not named by a record that holds only `SEC-1b`.
- [ ] A task document naming the test only in Success Criteria, and a bug report the PR itself adds, are both `not-on-record`.
- [ ] An actioned or archived entry, a `parked` entry whose task is `accepted`, a `closed` bug and an `accepted` task are each `record-closed`.
- [ ] A gate log with another head, a non-zero `GATE_EXIT` or no `GATE_EXIT` line is `gate-not-passed`.

### Integration Tests

`evals/shared/tests/develop-next-ci-rerun.test.mjs` (glob `'evals/shared/tests/*.test.mjs'`) cuts the block out of `skills/develop-next/SKILL.md` and runs it with a stub `gh` and the real engine:

- [ ] Eligible: the job is re-run once, and the state holds `ciRerun` before the stub is called.
- [ ] A second call, two failed checks, or a test file in the PR diff: no re-run, HALT.
- [ ] Batch form: the field is written to the named item only.

The new block must not contain `pipeline-completeness.js`: `pipeline-completeness.test.mjs` takes the first block that does.

`skills/develop-bug/tests/develop-bug.test.js` (glob `'skills/develop-bug/tests/*.test.js'`) asserts both triggers, the doubt rule, the record line and the Step 3 search.

### Behavioural Check and Mutation Proof

A fresh reviewer gets only the new Phase 1 rule and three diffs: bug.29's fix (must review), a guard removed with no printed command (must review), and a typo fix in a comment (stays lite). Removing any engine condition or trigger sentence turns a test red.

---

## 9. Success Criteria

### Functional

- [ ] A lite-mode verify cycle whose diff hits either trigger runs `/review-code` and records why.
- [ ] A lite-mode cycle whose diff hits neither records `skipped (neither trigger)`.
- [ ] `develop-bug` Step 3 records the stale-sentence search.
- [ ] `merge-rerun-eligible` exits 0 only when the file is outside the diff, the test is on a record whose fix has not merged, the gate log shows exit 0 on the same head and no re-run is spent (branches: Phase 2).
- [ ] An item gets at most one re-run, including after a crash and resume.
- [ ] A refused or failed re-run halts with the engine's reason.

### Performance

- [ ] A refusal other than the gate condition is answered before the quality gate runs (Phase 2).
- [ ] The gate runs once per head; the re-run adds no second gate run.

### Code Quality

- [ ] `npm run ci:fast` passes and `npm run bundle:check` is clean.
- [ ] `npm run validate -- skills/develop-bug/`, `skills/develop-next/` and `skills/develop-batch/` pass.

### Migration

- [ ] The run report of both orchestrators names every re-run and its record.
- [ ] CHANGELOG describes both behaviour changes.
- [ ] The QA report holds the three-diff classification.
- [ ] Observations #282 and #283 are marked actioned once this merges.

---

## 10. Risk Assessment

### High Risk Areas

**A real regression is re-run past.** The PR breaks the code under a known-flaky test, which then passes on the second try. Probability low, impact major. Mitigation: the full gate passed on the same head, one re-run only, and the run report names it. Rollback: revert the merged PR and Phase 2.

### Medium Risk Areas

**The arm never fires.** A record quoting only part of a title with no label does not match. It halts, as today; the HALT message says what a record must contain.

**Lite triggers are read too narrowly.** Doubt runs the review, and the reason is recorded.

### Low Risk Areas

**More review time on small bugs.** One read-only review per cycle.

---

## 11. Rollback Plan

**Immediate (< 1 hour).** Trigger: a merge lands on a CI failure the re-run should not have cleared. Revert the Phase 2 commit, run `npm run bundle`, `git rm` the copies it reports `UNREACHED`, merge. Verify that Step 3 halts on any CI failure.

**Partial.** The phases share no file; revert either commit alone.

**Forward fix.** A record refused that should count: widen the name match, with a test.

**Triggers.** Critical: a second re-run, or a re-run without a green gate on that head. Non-critical: a trigger sentence needs clearer words.

---

<!-- change-log-start -->
## Change Log

| Date       | Version | Description                                      | Author      |
| ---------- | ------- | ------------------------------------------------ | ----------- |
| 2026-12-29 | 1.0     | Initial draft — cut from observations #282, #283 | create-task |
| 2026-12-29 | 1.1     | Owner decision: a record whose fix has merged does not count | create-task |
<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: develop-bug lite review
- [ ] Phase 2: merge-gate re-run

---

## References

- Observation #282 — Lite bug verify skipped review and a paste-command defect reached finalise
- Observation #283 — Merge gate has no rule for a flaky CI test outside the PR diff

---

## Notes

### Ordering against planned tasks

- **Task 383 lands before Phase 2.** It rewrites the same `develop-next` gate lines and adds the log this rule reads. Phase 1 can land at any time.
- **Task 382** adds a different bullet to Step 3 in both orchestrators. Either order; the second one rebases.
- **Task 384** fixes `SEC-1b` and writes an observation when `/finalise` clears a red. Such an entry counts as a record here. No shared file.

### Owner decision on merged fixes (2026-12-29)

A record whose fix has merged does not count (§ 3). So once task 384 merges, obs #197 no longer allows a re-run of `SEC-1b`.

### Choices made in drafting, open to change

- A task document counts only when it names the test in its title, description, Overview or Motivation.
- Two or more failed checks halt, because the decision allows a re-run of "the failed job".

---

**Status:** Planned
