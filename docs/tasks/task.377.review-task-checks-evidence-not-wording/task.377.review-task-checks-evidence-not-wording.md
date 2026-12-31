---
id: task.377
title: "review-task checks evidence, not wording"
type: task
description: "When a task proposes to loosen or remove a validation, `review-task` check 15 should search the test directories for assertions on the behaviour (the exit code, the reason value, the flag name), not only for the message literal, and list the tests that would turn red; check 31 runs every command a plan or criterion names, one verdict per command; the review measures its own runtime claims; Step 10 reports open criticals, not found ones; and a new check compares a dependent task with its prerequisite's latest review."
tags: [review-task, create-task, observation]
category: refactoring
status: planned
priority: Medium
created: 2026-12-15
updated: 2026-12-15
assignee: unassigned
estimated_effort_hours: 16
github_issue: 1089
---

# Technical Task: review-task checks evidence, not wording

**Status:** Planned
**GitHub Issue**: [#1089](https://github.com/Gamaroff/agent-skills/issues/1089)

---

## 1. Overview

`review-task` passes documents on the strength of what they say rather than what can be measured. Six observations (#173, #220, #243, #244, #245, #246) found the same shape at five places: a check that greps a message instead of the tests that pin a behaviour, a command check that one unsafe command waives for a whole plan, a runtime claim the review itself never ran, a tracker lead that counts criticals already fixed as blocking, and no comparison of a dependent task with what its prerequisite's latest review changed.

**Scope**: five edits to `review-task` (checks 11, 15 and 31, a new check 33, and Step 10), the matching sibling edits in `review-story` and `review-bug` where the same text or the same slot exists, one authoring item in `create-task` § 3.5, one wording fix in the shared develop-pipeline Step 2 reference, and one presence test file.

**Key deliverables**:

1. Check 15 searches tests for behaviour pins (exit code, `reason` value, flag name) when a plan loosens or removes a validation.
2. Check 31 keeps a per-command ledger, covers every `npm run <script>` a criterion names, runs stubbed snippets, and reads an installed tool's source for failure behaviour.
3. Check 11 requires the review's own runtime claims to be run, and every test the review specifies to name the mutation that turns it red.
4. Step 10 binds critical issues **found** and still **open**, shows both, and passes the open count to the `blocking` slot (review-task, review-story, review-bug, develop-pipeline Step 2).
5. New check 33 compares a dependent task with its prerequisite's newest review; Step 8's Next Steps lists the dependents of a reviewed prerequisite.

**Expected outcome**: the six failures that motivated this task would each have been caught at review.

---

## 2. Motivation

### Current Problems

1. **Check 15 searches the message, not the pin (obs #173).** On task 281, decision D2 relaxed `--expect-status` to any literal. `shared/resources/tests/observation-log.test.mjs` already pinned an unknown `--expect-status` as a usage error. Check 15 (`skills/review-task/SKILL.md:1056`, `15. **Removed-literal test sweep**`) searches "the **literal** being removed (the command string, the path, the message)". A loosened validation removes no literal, and a test that asserts exit 2 or `reason: usage` is invisible to a message search. The reversal cost three document corrections.
2. **Check 31 does not fire on a bare script invocation (obs #220).** Its trigger is "a command that moves or builds something" (`skills/review-task/SKILL.md:1281`). `npm run validate` neither moves nor builds. Run bare it exits 1 with `Usage: python quick_validate.py <skill_directory>`, measured on 2026-12-15 with `npm run validate; echo $?` (exit 1) against `npm run validate -- skills/review-task` (exit 0). task.342's criterion "`npm run validate` passes" could never pass, and task.358's "`npm run lint` clean" named a script `package.json` does not define (`npm run lint` exits 1; `package.json:64-65` define only `lint:secrets` and `lint:shell`).
3. **One unsafe command waives the plan (obs #244).** Review 1 of task 363 recorded check 31 as `unrun — no safe form` because the `colab` commands start paid VMs. Four local mechanics in the same plan had a safe form and none was run. Review 2 ran them: three failed as written and the fourth never offered its key. Review 1 had scored 8/10 and promoted the task. The same review read the external CLI's `--help`, which did not show two failure behaviours its installed source did.
4. **The review's own runtime claim went unmeasured (obs #243).** task.358's review said a spread copying `maxBuffer: undefined` makes Node "apply its 1 MiB default". On Node 26.14.0 an explicit `undefined` means no limit. The test the review specified ("the oversized child succeeds") passed with or without the fix, and a mutation that dropped the `??` stayed green.
5. **Step 10 counts fixed criticals as blocking (obs #245).** Both arms pass `--slot blocking="${CRITICAL}"` (`skills/review-task/SKILL.md:2361`, `:2435`), and `CRITICAL` is "issue counts from Step 8" (`:2290`), taken before Step 8.5 fixes anything. Run on 2026-12-15: `renderLead("review-task", {outcome: "ready to build", blocking: "3"})` renders "the result was ready to build. Some things need answering before work can start" — the contradiction task.364 review 1 posted (3 found, 0 open, promoted). `review-story` (`skills/review-story/SKILL.md:2668`) and `review-bug` (`skills/review-bug/SKILL.md:224`) pass the same value.
6. **No check reads a prerequisite's latest review (obs #246).** task.364 depended on task.363. 363's review 2 added four rules about the shared code. The 364 review found 364 broke all four. `review-task` has no check that asks for this comparison (`grep -n -i prerequisite skills/review-task/SKILL.md` returns nothing).

### Benefits

1. A loosened validation is reviewed against the tests that forbid it, before the plan is built on it.
2. Every command and script a plan or criterion names has a recorded verdict, so a waiver covers only the command it names.
3. A test the review specifies is known to fail on the defect it targets.
4. The tracker lead says what is still blocking after the review, matching the status the review sets.
5. A dependent task is checked against the changed foundation, not against what somebody remembers.

---

## 3. Technical Background

### Current Architecture

All current-state names below were grepped on `develop` at 7a6a97d2b.

- **Check 11** `Invariant verification` (`skills/review-task/SKILL.md:953`; twin `skills/review-story/SKILL.md:1007`, check 8) runs a property of an **existing function** on the document's new inputs. Its obs #28 sub-bullet already requires the plan's named mutation to be run against planned inputs. Nothing covers a claim the **review itself** makes, or a test the review specifies.
- **Check 15** `Removed-literal test sweep` (`skills/review-task/SKILL.md:1056`; twin `skills/review-story/SKILL.md:1076`, check 11) is triggered by removing or inverting a behaviour and searches for the literal (message, path, command). It has sub-bullets for obs #25 (every removed sentence) and obs #144 (pins by file name). Detection Rule 9 `Removed-Literal Verification` restates it.
- **Check 31** `A plan's own command is run once, in a safe form` (`skills/review-task/SKILL.md:1280`) fires on a command that "moves or builds something", runs it once with a **dry-run** flag or a **scratch** target, and otherwise records `unrun — no safe form`. Detection Rule 15 `Command Verification` (`:2539`) restates it. There is no review-story or review-bug twin (`grep -n "own command is run once" skills/*/SKILL.md` hits only review-task).
- **create-task** § 3.5 Should Add (`skills/create-task/SKILL.md:579`) pairs authoring items with review-task checks; its check-31 twin is `CI scripts run in a new environment` (`:589`). Section 9's template already shows the argued form `npm run validate -- skills/<skill>/` (`:1014`, added in PR #479), but nothing tells the author to take an invocation from `package.json`. `validate` is `python3 skills/create-skill/scripts/quick_validate.py` (`package.json:57`), which needs a skill directory.
- **Step 10** binds `CRITICAL` as the Step 8 count (`skills/review-task/SKILL.md:2290`), shows it in a one-column table (`:2339`, `:2416`) and passes it to `blocking` (`:2361`, `:2435`). The note at `:2457-2459` calls `${CRITICAL}` "safe" because `"0"` reads as absent. Step 8.5 already reports `Fixes applied: [N] / Skipped (needs your input): [M]` (`:2099`). The engine's `blocking` slot is boolean (`shared/resources/stakeholder-summary.js:227`, `BOOLEAN_SLOTS`) and `"0"` is in `BOOLEAN_FALSE_WORDS` (`:245-247`).
- **Call-site population**: `command node .agents/skills/create-task/references/call-sites.js --engine tracker-comment --json` returns 24 sites; the 6 that pass a `blocking` slot are `skills/review-task/SKILL.md:2357` and `:2432`, `skills/review-story/SKILL.md:2664`, `skills/review-bug/SKILL.md:220`, `shared/resources/develop-pipeline-step-2-review.md:545` and `:569`. All 6 are in scope. The last two pass a placeholder `"{blocking issue count, or omit the flag when there are none}"` (`:549`, `:573`), not `${CRITICAL}`.
- **Prerequisites**: 44 of 372 main task documents carry a `depends_on:` frontmatter key (measured by iterating `git ls-files 'docs/tasks/task.*/*.md'`, keeping files named after their directory, `grep -q '^depends_on:'`). task.364 has none; it names its prerequisite in its registry `Depends on` cell (`docs/tasks/task-registry.md:408`, `task.363 — …`) and in its body (18 mentions of `task.363`). The cell grammar is defined once in `parseDepCell` (`skills/develop-next/scripts/select-next.mjs:1297`): dependencies come first, and ` — ` or ` · ` starts a note. Run on 2026-12-15, `parseDepCell("task.363 — Remote-SSH …", "task")` returns `[{"kind":"task","n":363}]`. Review reports are `task.{N}.review.{K}.{name}.md` (task.363 has `review.1` and `review.2`).

### Target Architecture

- **Check 11** gains a sub-bullet: a claim about runtime or library behaviour that a recommendation of **this review** rests on is run with the smallest command that shows it, and the output is quoted; every test the review specifies names the mutation it must turn red. Mirrored into review-story check 8.
- **Check 15** gains a trigger and a sub-bullet: a plan that loosens or removes a validation (accepts a value it refused, drops a guard) also searches the test tree for behaviour pins (the exit code, the `reason` value, the flag name) and lists each test that would turn red. Mirrored into review-story check 11; Detection Rule 9 names behaviour pins.
- **Check 31** keeps its heading and every token its test pins. Its trigger widens to every command and snippet the plan **or a success criterion** names. It records a per-command ledger (`run` + output, or `unrun — no safe form`) so one waiver covers one command. An `npm run <script>` is resolved against `package.json` `scripts` first: a missing script, or one run without the argument its command requires, is **Important**. A snippet that wraps an unsafe command is run with that command stubbed. When the plan relies on how an installed external tool fails or reconnects, the reviewer reads its source, not `--help`.
- **create-task** § 3.5 Should Add gains `A criterion that names a repository script` (obs #220; review-task check 31): take the invocation from `package.json`, with any required argument (`npm run validate -- skills/<name>`, once per skill touched).
- **Step 10** binds `CRITICAL_FOUND` (Step 8) and `CRITICAL_OPEN` (found minus criticals fixed in Step 8.5), shows both in a `Found | Open` table and passes `CRITICAL_OPEN` to `blocking`. The same change lands in review-story (fix step 9.5) and review-bug (fix step 6.5). The develop-pipeline Step 2 placeholder becomes "the count of blocking issues still open after the review's fixes".
- **New check 33** `A prerequisite's latest review is compared` (obs #246): when the document names a prerequisite task (frontmatter `depends_on:`, its registry `Depends on` cell read with the `parseDepCell` grammar, or a body sentence that builds on `task.N`), read that task's newest `review.{K}` report and its Change Log rows dated after this document's `created:`; list each rule or interface they changed; require the document to keep each or say why not. **Important** when a listed change is broken or unaddressed. Step 8's Next Steps gains the reverse direction: when this review changed a document that other tasks name as a prerequisite, list those dependents.

No existing mechanism is replaced. Check 33 sits beside check 23 (`A parity claim enumerates the sibling's guards`), which compares a sibling *mechanism*, not a prerequisite's *review*.

---

## 4. Scope

### In Scope

✅ `skills/review-task/SKILL.md`: checks 11, 15, 31, new check 33, the ❌ pattern lines, Issues to Flag, Detection Rules 9, 15 and a new 17, Step 8 Next Steps, Step 10 both arms.
✅ `skills/review-story/SKILL.md`: check 8 and check 11 sub-bullets (twins of 11 and 15), Step 10 `blocking` slot.
✅ `skills/review-bug/SKILL.md`: Step 7 comment `blocking` slot and body counts.
✅ `skills/create-task/SKILL.md`: one § 3.5 Should Add item.
✅ `shared/resources/develop-pipeline-step-2-review.md`: the `blocking` placeholder wording, then `npm run bundle`.
✅ `tests/review-evidence-checks.test.js` (new).
✅ `CHANGELOG.md`.

### Out of Scope

❌ A check-31 or check-33 twin in review-story or review-bug: neither has a check-31 counterpart today, and story dependencies are read through epics, a different population. File separately if a story review repeats obs #246.
❌ Changing `stakeholder-summary.js` or its templates: the engine renders the value it is given correctly; the call sites pass the wrong value.
❌ Making review skills import `select-next.mjs`: a skill script is not bundled into another skill, so check 33 states the grammar and cites `parseDepCell` as its definition.
❌ Behavioural evals of reviewer judgement: like its four sibling tests, the new test holds presence.

---

## 5. Breaking Changes

None to any API. One visible change: Step 10 tracker comments in review-task, review-story and review-bug change their count table from one column to `Found | Open`, and the lead's blocking sentence follows the open count. Old comments are not rewritten; the per-review marker keys each comment, so a re-run review posts a new comment in the new shape.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.377.plan.review-task-checks-evidence-not-wording.md](task.377.plan.review-task-checks-evidence-not-wording.md)

### Phase 1: Check 15 reads behaviour pins (obs #173)

**Risk**: Low. **Files**: `skills/review-task/SKILL.md`, `skills/review-story/SKILL.md`.

- [ ] Widen check 15's trigger to a plan that loosens or removes a validation, keeping the heading text.
- [ ] Add the behaviour-pin sub-bullet (exit code, `reason` value, flag name; list each test that turns red) with task 281 as the worked example.
- [ ] Mirror both into review-story check 11; extend Detection Rule 9 in each file.

### Phase 2: Check 31 per command, scripts and stubs (obs #220, #244)

**Risk**: Medium (the pinned tokens must survive). **Files**: `skills/review-task/SKILL.md`, `skills/create-task/SKILL.md`.

- [ ] Widen the trigger to every command and snippet the plan or a success criterion names.
- [ ] Add the per-command ledger rule, the `npm run <script>` resolution against `package.json`, the stubbed-snippet rule and the installed-source rule, with task 363 review 1 and task.342 as worked examples.
- [ ] Update Detection Rule 15 and the Important and Optional Issues to Flag lines.
- [ ] Add the create-task § 3.5 Should Add item citing review-task check 31.

### Phase 3: The review's own claims are run (obs #243)

**Risk**: Low. **Files**: `skills/review-task/SKILL.md`, `skills/review-story/SKILL.md`.

- [ ] Add the check 11 sub-bullet (smallest command, quoted output; every specified test names its mutation), task.358 as the worked example.
- [ ] Mirror into review-story check 8.

### Phase 4: Step 10 reports open criticals (obs #245)

**Risk**: Medium (six call sites). **Files**: `skills/review-task/SKILL.md`, `skills/review-story/SKILL.md`, `skills/review-bug/SKILL.md`, `shared/resources/develop-pipeline-step-2-review.md`.

- [ ] Bind `CRITICAL_FOUND` and `CRITICAL_OPEN` in each arm; show both in the body; pass `CRITICAL_OPEN` to `blocking`.
- [ ] Rewrite the "`${CRITICAL}` is safe" notes to explain the open count.
- [ ] Reword the develop-pipeline Step 2 placeholder; run `npm run bundle`.

### Phase 5: Check 33 and dependents in Next Steps (obs #246)

**Risk**: Low. **Files**: `skills/review-task/SKILL.md`.

- [ ] Add check 33 after check 32 with trigger, the three prerequisite sources, the read, the list, severity and task.364 as the worked example.
- [ ] Add its ❌ pattern line, Issues to Flag Important entry and Detection Rule 17.
- [ ] Add the dependents line to Step 8's Next Steps template.

### Phase 6: Test, bundle, changelog

**Risk**: Low. **Files**: `tests/review-evidence-checks.test.js`, `CHANGELOG.md`, bundled `references/` copies.

- [ ] Write the presence test (Section 8) and mutation-prove each element.
- [ ] `npm run bundle`, `CHANGELOG.md` entry citing task 377 and the six observations.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `skills/review-task/SKILL.md` — checks 11, 15, 31, new 33, pattern lines, Issues to Flag, Detection Rules, Step 8 Next Steps, Step 10.
2. `skills/review-story/SKILL.md` — check 8 and 11 sub-bullets, Detection Rule 8, Step 10 slot and table.
3. `skills/review-bug/SKILL.md` — Step 7 comment slot and counts.
4. `skills/create-task/SKILL.md` — § 3.5 Should Add item.
5. `shared/resources/develop-pipeline-step-2-review.md` — `blocking` placeholder at both develop arms.

Call-site population for item 5 and the Step 10 edits: `call-sites.js --engine tracker-comment` → 24 sites, 6 passing `blocking`, all 6 in scope (Section 3).

### Files to Create (Tests)

6. `tests/review-evidence-checks.test.js` — reached by the `tests/*.test.js` glob in `package.json` `test:suite`.

### Files to Modify (Documentation and generated)

7. `CHANGELOG.md`.
8. `skills/develop-story/references/develop-pipeline-step-2-review.md` and `skills/develop-task/references/develop-pipeline-step-2-review.md` — the only two bundled copies (`ls skills/*/references/develop-pipeline-step-2-review.md`), regenerated by `npm run bundle`, never hand-edited.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

`tests/review-evidence-checks.test.js`, section-scoped and item-scoped like `tests/review-run-and-parity-checks.test.js`:

- Check 15 (both files): the behaviour-pin sub-bullet names exit code, `reason` and flag, and the loosened-validation trigger.
- Check 31: the per-command ledger, `package.json` resolution, stubbed snippet and installed-source rules; plus every token `tests/review-run-and-parity-checks.test.js` already pins still matches (that test stays unmodified).
- Check 11 (both files): the review's-own-claim rule and the named-mutation rule.
- Check 33: present after check 32, with trigger, the three sources, Important severity, task.364 example; and its number cited by the ❌ line, Issues to Flag and Detection Rule 17. Next Steps names dependents.
- Step 10: at each of the 6 `blocking` sites the slot value is the open count (`${CRITICAL_OPEN}` or the reworded placeholder) and never `${CRITICAL}` or `${CRITICAL_FOUND}`; a non-vacuity floor asserts exactly 6 sites are found by `--slot blocking=` across the four source files.
- Behaviour: `renderLead("review-task", {blocking: "0", outcome: "ready to build"})` renders "Nothing is blocking", and `{blocking: "3"}` renders the blocking sentence, so the open count drives the lead.

### Mutation proofs

For each element above, remove it in a scratch copy (the `REVIEW_SHAPE_ROOT` pattern of `tests/review-plan-shape-checks.test.js`) and name the test that turns red. Revert one Step 10 site to `${CRITICAL}` and confirm the slot test fails naming that file and line.

### Consumer Tests

`tests/review-run-and-parity-checks.test.js`, `tests/review-plan-shape-checks.test.js`, `tests/review-property-checks.test.js`, `tests/review-allow-list-timing-checks.test.js` and `shared/resources/tests/comment-slot-coverage.test.mjs` must pass unmodified. The first pins check 31's `Trigger:` line, **dry-run**, **scratch**, `unrun — no safe form`, `Never improvise a flag`, the task.295 example and both severities, and asserts check 31's text does not contain `guard list`.

### Performance Tests

None. Prose and a presence test only.

---

## 9. Success Criteria

### Functional

- [ ] Check 15 in review-task and review-story triggers on a loosened or removed validation and requires a search for behaviour pins (exit code, `reason` value, flag name) with each test that would turn red listed; held by `tests/review-evidence-checks.test.js`, and removing the sub-bullet turns it red (mutation and red test recorded in the QA report's Findings table).
- [ ] Check 31 records one verdict per command, resolves every `npm run <script>` named in the plan or Success Criteria against `package.json` (a missing script or a missing required argument is Important), runs a snippet with its unsafe command stubbed, and reads an installed tool's source for failure behaviour; held by the new test, mutation recorded in the QA report.
- [ ] create-task § 3.5 Should Add carries the repository-script item citing review-task check 31 by its number.
- [ ] Check 11 in review-task and review-story requires the review's own runtime claims to be run with quoted output, and every test the review specifies to name its mutation; held by the new test.
- [ ] All 6 `blocking` call sites pass the open count, review-task, review-story and review-bug bodies show found and open, and the new test fails when any one site passes `${CRITICAL}` (mutation recorded in the QA report).
- [ ] Check 33 exists after check 32 with its trigger, the three prerequisite sources, Important severity and the task.364 example, cited by number in the ❌ line, Issues to Flag and Detection Rule 17; Step 8 Next Steps lists dependents. Held by the new test.

### Performance

None. No runtime path changes.

### Code Quality

- [ ] `npm run validate -- skills/review-task`, `npm run validate -- skills/review-story`, `npm run validate -- skills/review-bug`, `npm run validate -- skills/create-task`, `npm run validate -- skills/develop-story` and `npm run validate -- skills/develop-task` each exit 0.
- [ ] `npm run bundle:check` and `npm run format:check` exit 0, and `ci:fast` passes under `CI=true` via `npm run test:remote`.
- [ ] The four sibling presence tests and `comment-slot-coverage.test.mjs` pass unmodified.

### Migration

- [ ] `CHANGELOG.md` entry citing task 377 and observations #173, #220, #243, #244, #245, #246.
- [ ] Bundled `references/` copies of `develop-pipeline-step-2-review.md` regenerated by `npm run bundle`.

---

## 10. Risk Assessment

### HIGH RISK

None.

### MEDIUM RISK

1. **Check 31 rewrite breaks its existing pins.**
   - Probability: Medium. Impact: Medium (red `ci:fast`).
   - Mitigation: keep the heading, `Trigger:` line, **dry-run**, **scratch**, `never the real target`, `unrun — no safe form`, `Never improvise a flag`, the task.295 example and both severities; never write `guard list` into check 31. Run `tests/review-run-and-parity-checks.test.js` alone after Phase 2.
2. **A Step 10 site missed or mis-bound.** Six sites in four files; review-story and review-bug fix in differently numbered steps.
   - Probability: Medium. Impact: Medium (the wrong lead posts on one tracker).
   - Mitigation: the slot test reads all six with a floor of 6, and the mutation proof reverts one.

### LOW RISK

1. **Check 31 grows expensive on long plans.** A per-command ledger on a 20-command plan is real work.
   - Mitigation: `unrun — no safe form` stays a valid per-command verdict; only blanket waivers are removed.
2. **Check 33 over-fires on provenance mentions.** A body that names a task as history is not a dependency.
   - Mitigation: the registry grammar treats text after ` — ` as a note; the body source requires a sentence that builds on the task.

---

## 11. Rollback Plan

**Immediate (under 1 hour)**: revert the merge commit and re-run `npm run bundle`. Prose and one test file only; no data or state changes.

**Partial**: each phase is a separate region. Revert Phase 4 alone if the tracker lead misreads; revert Phase 2 alone if check 31 over-fires.

**Forward fix**: narrow a trigger's wording when a check over-fires on real reviews.

**Triggers**: Critical: a review skill fails `quick_validate.py` or a tracker comment fails to post after Phase 4. Non-critical: an over-firing check, fixed forward.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0 | Initial draft — cut from observations #173, #220, #243, #244, #245, #246 | create-task |
<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: Check 15 reads behaviour pins
- [ ] Phase 2: Check 31 per command, scripts and stubs
- [ ] Phase 3: The review's own claims are run
- [ ] Phase 4: Step 10 reports open criticals
- [ ] Phase 5: Check 33 and dependents in Next Steps
- [ ] Phase 6: Test, bundle, changelog

---

## References

- Observation #173 — review-task check 15 searches the refusal's message, not the tests that pin its behaviour
- Observation #220 — create-task quotes npm run validate bare in a success criterion; it exits 1 without a skill argument
- Observation #243 — review-task states runtime behaviour unmeasured; the test it specifies cannot fail on the defect
- Observation #244 — review-task check 31 waived a whole plan because one of its commands had no safe form
- Observation #245 — review-task Step 10 reports found criticals as blocking after they are fixed
- Observation #246 — A dependent task's review is not compared with its prerequisite's latest review changes
- Observation review 2026-12-15, group T4

---

## Notes

- QA report: `task.377.qa.{N}.review-task-checks-evidence-not-wording.md`; bugs: `task.377.bug.{N}.{name}.md`; gate: `task.377.gate.{N}.review-task-checks-evidence-not-wording.yml`, all in this directory.
- Cut from the 2026-12-15 observation review as T4; independent of the other twelve tasks in that batch.
