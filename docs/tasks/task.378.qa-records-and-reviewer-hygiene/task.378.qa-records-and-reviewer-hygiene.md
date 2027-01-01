---
id: task.378
title: "QA records and reviewer hygiene"
type: task
description: "Six rules for what a QA record, a waiver and a reviewer subagent may contain or do: a reviewer deletes only the directory it made, a forbidden-content scan record holds counts not samples, a waiver's mitigating claim is run first, invisible characters are written in a form the edit tool keeps, every new test has a named red test, and every stub behaviour has evidence."
tags: [qa-task, qa-story, accept-qa-residual, develop, observation]
category: refactoring
status: planned
priority: Medium
risk_level: low
created: 2026-12-15
updated: 2027-01-01
assignee:
estimated_effort_hours: 16
github_issue: 1093
---

# QA records and reviewer hygiene

**Status:** Planned
**GitHub Issue**: [#1093](https://github.com/Gamaroff/agent-skills/issues/1093)

---

## 1. Overview

**Description**: Six observations from six different runs share one shape: a record, a waiver or a reviewer did something its instructions never bounded, and the result looked fine until a later step read it closely. This task adds each missing bound where the work happens, and adds a test to the one rule that a population test can hold.

**Scope**: prose in three reviewer prompts, `mutation-proving.md`, `file-write-rules.md`, the resume contract's acceptance step, and the `develop`, `qa-fix`, `qa-task`, `qa-story` and `qa-gate` skills; one extended test file and one new test file; the regenerated bundled copies; a CHANGELOG entry.

**Key deliverables**:

- **Reviewer write boundary (obs #229).** Every reviewer prompt that allows execution says the reviewer removes only the exact directory `mktemp -d` gave it, and never passes `rm` a glob. `tests/explore-prompts-no-write.test.js` fails on a prompt that allows execution without the rule.
- **Forbidden-content scan records (obs #217).** QA records a banned-content scan's calibration as counts and a sample location, never the samples, and runs the scan over its own report before committing it.
- **Waiver claims are run (obs #225).** A waiver whose reason asserts a mitigating behaviour runs that behaviour once on a varied input first, and the reason carries the command.
- **Invisible characters (obs #232).** One recipe in `file-write-rules.md` says which escape form survives the edit tool in which file type, and how to check the bytes. `develop`, `qa-fix`, `qa-task` and `qa-story` cite it.
- **Per-test mutation records in develop (obs #233, remainder).** `develop` records one proof per new test, naming the test that went red, and a fail-closed control gets a permissive mutant.
- **Stub evidence (obs #250).** A test that stubs an external command names the evidence for each stub behaviour its assertion depends on. Unevidenced behaviours are listed as assumptions in the first QA report.

**Expected outcome**: a reviewer cannot read its prompt as permission to delete other sessions' files, and each of the five record types above carries the evidence the next reader needs, written down when the record is made.

---

## 2. Motivation

### Current Problems

1. **A reviewer deleted every `/tmp/tmp.*` entry on the machine (obs #229).** On task.336 QA cycle 2 the code reviewer, dispatched with `code-review-prompt.md`, cleaned up a reproduction with `rm -rf` over a `$(dirname $(mktemp -u))/tmp.*` glob. The prompt confines writes to a `mktemp -d` directory (`shared/resources/code-review-prompt.md:103-107`, *"If you EXECUTE anything to verify a candidate"*) but says nothing about what may be removed. `qa-docs-only-review-prompt.md:66-67` has the same gap. `pr-conformance-prompt.md` has no execution boundary at all (its § Discipline, `:107-127`, never mentions execution).
2. **A banned-content scan record quoted the banned content (obs #217).** Task 324's criterion 8 forbade consumer names in added lines. QA report 1 recorded the scan's calibration by quoting the samples, which put the names into the diff. `/finalise` found it by re-scanning the head; the guard that would have caught it (`tests/no-consumer-names.test.js`) excludes `docs/` by design (its header, *"Out of scope: `CHANGELOG.md` and `docs/`"*).
3. **A waiver's mitigating claim was never run, and was half true (obs #225).** Task 326 gate 7 waived T326-CR-701 because *"the ci path already refuses the shape"* (`docs/tasks/task.326.task-320-accepted-residual/task.326.gate.7.task-320-accepted-residual.yml:21`). A later probe showed that holds only when the row is the file's only content. The same claim first appeared in QA's own finding text (`:5`, `:14`).
4. **The edit tool decodes a backslash-u escape (obs #232).** On task.356 a test meant to hold invisible-character inputs as JS escapes got the raw bytes instead. The suite stayed green because the raw character tests the same behaviour. Only the 5c review's `od -c` caught it.
5. **Mutation proofs were recorded by the revert, not by the red test (obs #233).** On task 351, `develop` recorded each proof by what it changed. Several fail-closed controls had no mutant at all. QA scored 100 and `/finalise` failed "every new test is mutation-proved" at medium severity, which halted a `develop-next` run.
6. **Stubs that did not behave like the real tool hid defects (obs #250).** On task.363 stubs of `colab`, `ssh` and `timeout` each differed from the real program in a way the assertions depended on. Defects surfaced only in late QA cycles and on CI.

### Benefits

- No reviewer prompt that allows execution can be read as allowing a glob delete, and the population test keeps it so for prompts added later.
- A forbidden-content check cannot leak through its own record.
- A waiver's reason is a checked claim, so it closes a question only when the question is answered.
- An invisible-character test says on disk what its author meant.
- A `develop` run hands QA a proof list it can check per test, so the gap shows in the QA loop rather than at `/finalise`.
- A stub's behaviour is either evidenced or listed as an assumption in cycle 1.

---

## 3. Technical Background

### Current Architecture

Every name below was grepped on `develop` at `7a6a97d2b`.

**Reviewer prompts.**

- `shared/resources/code-review-prompt.md:103` *(`- If you EXECUTE anything to verify a candidate`)* confines writes to a `mktemp -d` directory. `:108` *(`- A process you start (a server, a watcher, a \`sleep\`) is shared state too.`)* bounds process ends. Nothing bounds deletion.
- `shared/resources/qa-docs-only-review-prompt.md:66` *(`- If you EXECUTE anything to verify a claim`)* and `:68` carry the same two rules and the same gap.
- `shared/resources/pr-conformance-prompt.md:107` *(`## Discipline (mandatory)`)* has no execution rule. Its working-tree input says *"read files to VERIFY a candidate finding"* (`:46`).
- `tests/explore-prompts-no-write.test.js:296` *(`const EXECUTES = "If you EXECUTE anything";`)* defines the population: every `shared/resources/*prompt*.md` that holds that phrase. Two files match today. `:297` *(`const PROCESS_RULE`)* lists the process rule's two phrases. `:324`, `:340` and `:363` hold it with a population check (floor of 2), a mutation, and a control. Commit `f69373a13` (2026-11-29, obs #176) added that rule and its test. This task copies that shape for deletion.

**Forbidden-content scans.** No skill states how to record a banned-content scan: `git grep -n -i 'calibrat' -- skills/qa-task/SKILL.md skills/qa-story/SKILL.md` is empty. QA reports are written in `skills/qa-task/SKILL.md:1505` *(`### Step 11: Write QA Report`)* and `skills/qa-story/SKILL.md:1766` *(`**QA Report Location and Naming:**`)*.

**Waivers.**

- `accept-qa-residual` is a script pair, not a skill: `shared/resources/accept-qa-residual.sh` and `shared/resources/accept-qa-residual.js`.
- The owner's reason is drafted at the Phase 0b call sites `skills/develop-task/SKILL.md:343` and `skills/develop-story/SKILL.md:357`, and specified in `shared/resources/develop-pipeline-resume-contract.md:719` *(`3b. **Offer the acceptance — loop limit only (task.251).**`)*.
- The gate's waiver block has exactly three fields: `reason`, `approved_by`, `approved_at` (`develop-pipeline-resume-contract.md:735`). `skills/qa-gate/SKILL.md:124` *(`### Schema with Waiver`)* and `:421` *(`**Waiver Decisions**:`)* are the gate skill's waiver guidance.
- The engine's `--reason` is free text. `accept-qa-residual.sh:60` refuses only an empty reason.

**Invisible characters.**

- `shared/resources/file-write-rules.md` holds file-write recipes (`## Recipes`, `:24`; `### Mutation revert`, `:26`), and 25 skills bundle it. Nothing in shipped prose names the escape hazard: `git grep -n -i -e 'u{200B}' -e 'code-point form' -- 'skills/*/SKILL.md' 'shared/resources/*.md'` is empty.
- Measured at authoring with the Write and Edit tools on a scratch file (`od -c`):
  - A backslash-u escape lands as the raw character (bytes `342 200 213` for U+200B, `342 200 214` for U+200C).
  - The braced form `\u{200B}` lands unchanged.
  - A doubled backslash lands as two literal backslashes, which is not an escape of the character.
- The braced form is not valid everywhere (`command node -e`, Node on this host):
  - A string literal holding it has length 3 for `x…y`, so it is valid there.
  - `new RegExp("\\u{200B}")` does **not** match the character; with the `u` flag it does.
  - `JSON.parse` rejects it (`Bad Unicode escape in JSON`).
  - So the rule must be stated per file type. The braced form is right for JS string literals and `u`/`v`-flag regexes. JSON, YAML and non-`u` regexes need the character built at runtime (`String.fromCodePoint(0x200B)`) or a byte check after the write.
- A tree-wide byte guard is out of scope. Of the 134 tracked files holding a format character (`git grep -l -P '[\x{200B}-\x{200F}\x{2028}-\x{202E}\x{2060}-\x{2064}\x{FEFF}]' | wc -l`), 39 are outside `docs/`, and several are deliberate (for example `shared/resources/tests/fixtures/access-config-bom.yaml`).

**Mutation records.**

- Already on `develop`; this task leaves it alone:
  - `shared/resources/mutation-proving.md:684` *(`## Recording it`)* already says to name the red test, with the grammar `<what you reverted> → <the test that went red> → <outcome>` (`:668`).
  - The QA side already checks a per-test mapping: `red-first.js check` (task 322, commit `b9777128b`, 2026-11-29) and `skills/qa-task/SKILL.md:50` (*"A mutation-proof record names the **test that went red**"*).
  - Obs #233's request that QA demand the mapping is therefore met. It is dropped from this task.
- What is missing:
  - `skills/develop/SKILL.md:659` *(`**And a passing test is not yet evidence.**`)* tells the developer to confirm red, but not to record which test went red.
  - The completion checklists at `:704` *(`**Story Completion Checklist`)* and `:804` *(`**Task Completion Checklist`)* have no mutation-record item.
  - No file names a fail-closed control's permissive mutant: `git grep -n -i -e 'fail-closed' -e 'permissive mutant' -- shared/resources/mutation-proving.md` is empty.

**Stubs.** `shared/resources/mutation-proving.md:446` *(`**2. A stub too permissive to see the change.**`)* covers a stub that ignores its input, which makes a test vacuous. Obs #250 is a different failure: a stub that observes its input but behaves unlike the real program, so the test is meaningful but proves the code against the wrong contract. The new rule sits **beside** shape 2, not inside it: shape 2 is found by a mutation, and obs #250's defect survives every mutation, because the mutant and the original both run against the same wrong stub.

### Target Architecture

- **Reviewer prompts.** All three prompts carry one execution block: the `mktemp -d` scope, a new deletion rule, and the existing process rule. Proposed deletion rule: *"Remove only what you created: delete the scratch directory by the exact path `mktemp -d` printed, held in a variable (`rm -rf -- "$scratch"`). Never give `rm` a glob, a `$(dirname …)` or any path you did not create: other sessions keep their files beside yours."* `pr-conformance-prompt.md` gains the block, so it joins the test's population (floor raised from 2 to 3).
- **Forbidden-content scans.** `qa-task` Step 11 and `qa-story`'s report section say: record the calibration as counts (*"caught 3 of 4 planted samples"*) and where the samples live (a gitignored scratch file or the test's own fixture), never the samples; run the same scan over the QA report before committing it, and record that run.
- **Waivers.**
  - Resume-contract step 3b and the `qa-gate` waiver guidance say that a reason asserting a mitigating behaviour (*"path X already refuses this"*) must be checked before the waiver is written: run that behaviour once on an input varied from the finding's own example.
  - The reason text carries the command, and its output goes in the QA report.
  - The same rule applies when QA writes a mitigating claim into a finding.
  - No new waiver field (see Notes, question 2).
- **Invisible characters.** A new recipe, `### Invisible characters`, in `file-write-rules.md`, with three parts:
  - the per-file-type spelling table above;
  - the byte check: `grep -cP` for literal format characters expects 0, and `grep -cF` for the escape expects at least 1;
  - an instruction to run `od -c` on one line by eye when the subject is an invisible character.
  - `develop` (beside its test-writing paragraph) and `qa-fix` Step 3 cite the recipe by fragment. `qa-task` Step 3c and `qa-story`'s spot check add the byte check for tests whose subject is an invisible character.
- **Mutation records.**
  - The `develop` paragraph at `:659` adds: record one proof per new `test()`, in the proof grammar, naming the test that went red.
  - Both completion checklists gain that item.
  - `mutation-proving.md` gains a subsection: a fail-closed control (a test asserting a refusal or an `unresolved`) needs a mutant that makes the guard permissive. Disabling the feature never turns such a control red.
- **Stub evidence.** A `mutation-proving.md` subsection beside shape 2 says the following, and `develop`, `qa-task` Step 3c and `qa-story`'s spot check cite it:
  - For each stub behaviour an assertion depends on, name the evidence: the tool's source file or one recorded run of the real tool.
  - Check these first: signal handling, side effects on local state, what a lookup reads, and which implementation CI installs.
  - List an unevidenced behaviour as an assumption in the cycle-1 QA report.

### Clarifications

- No engine, schema or exit code changes. Every phase is prose plus tests, so no Breaking Changes.
- Shared sources are edited under `shared/resources/` and bundled with `npm run bundle`; bundled `references/` copies are never edited by hand.

---

## 4. Scope

### In Scope

- ✅ The deletion rule in three reviewer prompts, and the execution block for `pr-conformance-prompt.md`.
- ✅ Extending `tests/explore-prompts-no-write.test.js` with the deletion rule (population, mutation, control).
- ✅ Prose rules for forbidden-content scan records, waiver claims, invisible characters, per-test mutation records, fail-closed mutants and stub evidence.
- ✅ A new test file holding each prose rule in its section.
- ✅ Regenerated bundled copies, CHANGELOG entry.

### Out of Scope

- ❌ A new waiver field or any `accept-qa-residual.js` change: the reason is free text and carries the command (Notes, question 2).
- ❌ A tree-wide byte guard for invisible characters: 39 tracked files outside `docs/` hold them, some deliberately. Triage is its own task.
- ❌ Extending `tests/no-consumer-names.test.js` to `docs/`: it excludes `docs/` by design, and history there is kept.
- ❌ QA's per-test mutation mapping: already on `develop` (task 322).
- ❌ Repairing past records (task 324 is already redacted; task.356's raw characters stay as history).

---

## 5. Breaking Changes

None — API stable. All changes are instructions to agents, plus tests. No script, engine output or schema changes.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.378.plan.qa-records-and-reviewer-hygiene.md](task.378.plan.qa-records-and-reviewer-hygiene.md)

### Phase 1: Reviewer write boundary (obs #229)

**Risk**: Low. **Depends on**: none.

- [ ] Add the deletion rule after the `mktemp -d` bullet in `shared/resources/code-review-prompt.md` (`:103-107`) and `shared/resources/qa-docs-only-review-prompt.md` (`:66-67`).
- [ ] Add the full execution block (scope, deletion rule, process rule) to `shared/resources/pr-conformance-prompt.md` § Discipline, so the file joins the `EXECUTES` population.
- [ ] Extend `tests/explore-prompts-no-write.test.js` to cover the deletion rule:
  - a `DELETION_RULE` phrase list;
  - every executing prompt carries it, with the floor raised to 3;
  - a mutation that cuts the rule from a copy of each prompt;
  - a control: a made-up prompt with `rm -rf` over a glob is red, and one carrying the rule is green.

### Phase 2: Forbidden-content scan records (obs #217)

**Risk**: Low. **Depends on**: none.

- [ ] Add the counts-not-samples rule and the self-scan step to `skills/qa-task/SKILL.md` Step 11 (`:1505`), before the report structure.
- [ ] Add the same rule to `skills/qa-story/SKILL.md` at `:1766` (`**QA Report Location and Naming:**`).

### Phase 3: Waiver claims are run (obs #225)

**Risk**: Low. **Depends on**: none.

- [ ] Add the varied-input rule to resume-contract step 3b (`shared/resources/develop-pipeline-resume-contract.md:719`), before the `accept-qa-residual.sh` call.
- [ ] Add it to `skills/qa-gate/SKILL.md` beside `### Schema with Waiver` (`:124`) and in `**Waiver Decisions**` (`:421`).
- [ ] Add one sentence to the finding-writing guidance in `qa-task` and `qa-story`: a finding that states a mitigation records the probe that showed it.

### Phase 4: Invisible characters (obs #232)

**Risk**: Low. **Depends on**: none.

- [ ] Add `### Invisible characters` to `shared/resources/file-write-rules.md` § Recipes, with the per-type spelling table, the byte check and the `od -c` look.
- [ ] Cite it by fragment from `skills/develop/SKILL.md` (beside `:659`) and `skills/qa-fix/SKILL.md` Step 3 (`:680`).
- [ ] Add the byte check to `skills/qa-task/SKILL.md` Step 3c (`:907`) and `skills/qa-story/SKILL.md` § Mutation-Proof Spot Check (`:456`).

### Phase 5: Per-test mutation records and fail-closed mutants (obs #233, remainder)

**Risk**: Low. **Depends on**: none.

- [ ] Extend `skills/develop/SKILL.md:659` to require one recorded proof per new test, in the proof grammar of `mutation-proving.md` § Recording it, in the work item's testing-results section.
- [ ] Add that item to both completion checklists (`:704`, `:804`).
- [ ] Add a fail-closed subsection to `shared/resources/mutation-proving.md`: a refusal or `unresolved` control needs a mutant that makes the guard permissive.

### Phase 6: Stub evidence (obs #250)

**Risk**: Low. **Depends on**: none.

- [ ] Add a stub-evidence subsection to `shared/resources/mutation-proving.md`, beside shape 2 (`:446`), and say how the two differ.
- [ ] Cite it from `skills/develop/SKILL.md:659`, `skills/qa-task/SKILL.md` Step 3c and `skills/qa-story/SKILL.md` § Mutation-Proof Spot Check, with the cycle-1 assumption list.

### Phase 7: Guard tests, bundle, CHANGELOG, validation

**Risk**: Low. **Depends on**: Phases 1–6.

- [ ] Write `tests/qa-records-hygiene.test.js`. It holds each rule from Phases 2–6 inside its section, with a mutation per test.
- [ ] Confirm the new file runs: `package.json` `test:suite` already globs `tests/*.test.js`, so it is reached. Check it appears in the `npm run test:remote` output rather than assuming.
- [ ] Run `npm run bundle` and commit every regenerated `references/` copy. Then run `npm run bundle:check`.
- [ ] Add a CHANGELOG `[Unreleased]` entry citing task 378.
- [ ] Run `npm run validate` on each touched skill, then the suite via `npm run test:remote`.

---

## 7. Files Summary

### Core Implementation

1. ✅ `shared/resources/code-review-prompt.md` — deletion rule.
2. ✅ `shared/resources/qa-docs-only-review-prompt.md` — deletion rule.
3. ✅ `shared/resources/pr-conformance-prompt.md` — execution block.
4. ✅ `shared/resources/develop-pipeline-resume-contract.md` — waiver-claim rule in step 3b.
5. ✅ `shared/resources/file-write-rules.md` — `### Invisible characters` recipe.
6. ✅ `shared/resources/mutation-proving.md` — fail-closed and stub-evidence subsections.
7. ✅ `skills/develop/SKILL.md` — per-test record, checklist items, citations.
8. ✅ `skills/qa-fix/SKILL.md` — invisible-characters citation in Step 3.
9. ✅ `skills/qa-task/SKILL.md` — scan records, finding mitigations, byte check, stub assumptions.
10. ✅ `skills/qa-story/SKILL.md` — the same four.
11. ✅ `skills/qa-gate/SKILL.md` — waiver-claim rule.

### Tests

12. ✅ `tests/explore-prompts-no-write.test.js` — deletion rule, population floor 3.
13. 🆕 `tests/qa-records-hygiene.test.js` — placement tests for Phases 2–6.

### Generated (by `npm run bundle`, never hand-edited)

- `code-review-prompt.md` copies: `skills/{develop-story,develop-task,qa-story,qa-task,review-code,review-pr}/references/`.
- `qa-docs-only-review-prompt.md` copies: `skills/{qa-story,qa-task}/references/`.
- `pr-conformance-prompt.md` copies: `skills/{review-code,review-pr}/references/`.
- `develop-pipeline-resume-contract.md` copies: `skills/{develop-bug,develop-story,develop-task,qa-story,qa-task,review-pr}/references/`.
- `mutation-proving.md` copies: `skills/{develop,double-check,finalise,qa-story,qa-task,review-security}/references/`.
- `file-write-rules.md` copies: 25 skills (`git ls-files 'skills/*/references/file-write-rules.md'`).
- A new citation may add a copy to a skill that does not have one yet. `develop` already has both `mutation-proving.md` and `file-write-rules.md`. The bundler's `closure` line reports any change.

### Documentation

14. ✅ `CHANGELOG.md` — `[Unreleased]` entry.

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- **Deletion rule (Phase 1).** Mirror `f69373a13`'s three tests in `tests/explore-prompts-no-write.test.js`:
  - population: every executing prompt carries `DELETION_RULE`, and at least 3 prompts execute;
  - mutation: a copy of each prompt with the rule's bullet cut is red;
  - control: a made-up executing prompt that cleans up with `rm -rf "$(dirname "$x")"/tmp.*` is red, the same prompt with the rule is green, and a prompt that does not execute is green.
- **Keys (obs #135).** At authoring, `git grep -n -i -e 'Remove only what you created' -e 'give \`rm\` a glob' -- ':!docs'` is empty, so the keys are not shared with another rule. A restatement that would not match is a deletion bound in other words, for example "clean up only your scratch directory". The population test then reports the prompt as missing the rule. That is a visible red, not a silent pass.
- **Placement (Phases 2–6).** `tests/qa-records-hygiene.test.js` slices each target section (heading to next heading of the same level) and asserts that the rule's key phrase is inside it. Each test's mutation moves the statement out of its section or deletes it, and that test alone goes red.
- **Command**: `command node --test tests/explore-prompts-no-write.test.js tests/qa-records-hygiene.test.js`, then the full suite via `npm run test:remote`.

### Integration Tests

- **Bundle**: `npm run bundle:check` is clean, and no bundled copy is `UNREACHED`.
- **Byte check on this task's own files**: run the Phase 4 byte check on every file the branch changes. It expects 0 literal format characters outside the files whose subject is one.

### Performance Tests

Not applicable. Prose and test-only change.

### Consumer Tests

- **Control case (obs #176).** Apply each prose rule by hand to one merged task that the observations do not mention, and record the verdicts in the QA report.
  - Phase 2: a task with a forbidden-content criterion.
  - Phase 3: a gate with an active `waiver:`.
  - Phase 5: a task whose tests include a refusal control.
  - Phase 6: a suite that stubs an external command.
  - Include one instance each rule must leave alone. Example: a waiver whose reason asserts no mitigation ("deferred to the next sprint") needs no probe.

---

## 9. Success Criteria

### Functional

- [x] Every `shared/resources/*prompt*.md` that holds `If you EXECUTE anything` also carries the deletion rule, and `pr-conformance-prompt.md` is one of them (Phase 1).
- [x] The extended test fails on a prompt that allows execution without the deletion rule, and the control prompt with a glob `rm` is red (Phase 1).
- [ ] `qa-task` Step 11 and `qa-story`'s report section say to record a forbidden-content scan's calibration as counts plus the sample location, never the samples, and to scan the QA report itself before committing it (Phase 2).
- [ ] Resume-contract step 3b and `qa-gate`'s waiver guidance say that a reason asserting a mitigating behaviour is run once on a varied input before the waiver is written, with the command in the reason (Phase 3).
- [ ] `file-write-rules.md` § Invisible characters gives the spelling for each file type and the byte check, and `develop` and `qa-fix` Step 3 cite it by fragment (Phase 4).
- [ ] `develop` requires one recorded proof per new test, naming the red test, in both completion checklists. `mutation-proving.md` states the permissive mutant for a fail-closed control (Phase 5).
- [ ] `mutation-proving.md` states the stub-evidence rule beside shape 2, and `develop`, `qa-task` Step 3c and `qa-story`'s spot check cite it (Phase 6).
- [ ] The control case's verdicts, including the leave-alone instances, are recorded in the QA report.

### Performance

- [ ] Not applicable: no runtime code changes.

### Code Quality

- [ ] Each new test is mutation-proved, and the proof, naming the test that went red, is recorded in the QA report.
- [ ] `npm run validate -- skills/<skill>/` passes for `develop`, `qa-fix`, `qa-task`, `qa-story` and `qa-gate`.
- [ ] `npm run bundle:check` is clean.
- [ ] The full suite passes through `npm run test:remote` (`CI=true` parity).
- [ ] No file this branch changes gains a literal format character unless its subject is one. The Phase 4 byte check is run and recorded in the QA report.

### Migration

- [ ] `CHANGELOG.md` `[Unreleased]` carries an entry citing task 378.
- [ ] No file this branch adds names a consumer: the `CONSUMER_NAMES` patterns of `tests/no-consumer-names.test.js` are run over the branch's added lines, `docs/` included. The count is recorded in the QA report, not the matched text.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **Concurrent edits from the same batch.**
   - Risk: sibling tasks cut on 2026-12-15 name the same files. task.376 edits `qa-fix` Step 3 and 3.5 and names `code-review-prompt.md`. task.381 names `accept-qa-residual.{sh,js}` and `develop-pipeline-resume-contract.md`. task.382 names the resume contract, `file-write-rules.md` and `mutation-proving.md`. task.385 names `file-write-rules.md`.
   - Probability: Medium. Impact: merge conflicts.
   - Mitigation: each insertion is a self-contained block at a named anchor. Rebase onto `develop` before the PR, then re-run `npm run bundle`.
2. **Granting execution to the conformance reviewer.**
   - Risk: adding the execution block to `pr-conformance-prompt.md` could read as an invitation to run things a conformance lens does not need.
   - Probability: Low. Impact: more reviewer side effects.
   - Mitigation: the block bounds execution rather than inviting it. The alternative ("run nothing") is Notes, question 1.

### Low Risk Areas

1. **Bundle churn**: `file-write-rules.md` has 25 copies. The diff is large but generated. Review the source, then confirm with `bundle:check`.
2. **The spelling table goes stale**: the edit tool's decoding is a tool property, not repository code. The recipe states that it was measured, and gives the `od -c` command so a reader can re-measure.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: the suite is red on `develop` after merge, or `bundle:check` fails.
- **Steps**: `git revert` the merge commit; run `npm run bundle:check` and `npm run test:remote`.
- **Validation**: suite green; `git diff <merge>^1 -- shared/resources skills tests` is empty.

### Partial Rollback (1-2 hours)

- **When to use**: one rule misfires in real QA loops while the others hold.
- **Steps**: revert that phase's prose hunk and its test together, then `npm run bundle`. Each phase touches its own blocks, so each reverts alone.

### Forward Fix (< 4 hours)

- **When to use**: wording is unclear or a rule's reach is too wide.
- **Approach**: narrow the wording in place, keep the test key phrases, and re-bundle.

### Rollback Triggers

- **Critical**: red suite; `bundle:check` failure; a reviewer prompt left without the deletion rule.
- **Non-critical**: a rule judged too broad in a later QA loop. Fix forward.

---

## Change Log

<!-- change-log-start -->

| Date       | Version | Description                                                              | Author      |
| ---------- | ------- | ------------------------------------------------------------------------ | ----------- |
| 2026-12-15 | 1.0     | Initial draft — cut from observations #217, #225, #229, #232, #233, #250 | create-task |
| 2027-01-01 |         | Phase 1 done ahead of the rest, with the phase 34 batch                  | Claude Code |

<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Reviewer write boundary

- [x] Done 2027-01-01

### Phase 2: Forbidden-content scan records

- [ ] Not started

### Phase 3: Waiver claims are run

- [ ] Not started

### Phase 4: Invisible characters

- [ ] Not started

### Phase 5: Per-test mutation records and fail-closed mutants

- [ ] Not started

### Phase 6: Stub evidence

- [ ] Not started

### Phase 7: Guard tests, bundle, CHANGELOG, validation

- [ ] Not started

---

## References

- Observation #217 — A banned-content scan record quoted the banned content
- Observation #225 — A waiver's mitigating claim went unrun and was half true
- Observation #229 — Code-review subagent reproduction ran rm -rf over every /tmp/tmp.* entry
- Observation #232 — Edit-tool decodes \\u escapes in parameters; invisible-character test inputs land as raw bytes
- Observation #233 — Mutation proofs recorded by the revert, not the red test, fail finalise at medium
- Observation #250 — A test that stubs an external command needs evidence that the real tool behaves like the stub
- Review 2026-12-15, group T6 (observation-log review)
- Commit `f69373a13` — the process rule and its population test, the pattern Phase 1 copies

---

## Notes

### Dropped from the observations

- **Obs #233, QA side**: "QA's check of a mutation-proved criterion should demand the same mapping" is already on `develop`: `red-first.js check` (task 322) and `skills/qa-task/SKILL.md:50`. The "mutation-proving reference should require naming the red test" part is also present (`mutation-proving.md` § Recording it). Only the `develop` side and the fail-closed mutant remain.

### Open questions for the author

1. **Conformance reviewer: bound execution, or forbid it?** This task gives `pr-conformance-prompt.md` the full execution block (scope, deletion, process), so it joins the population test. The alternative is an explicit "run nothing; read only", which keeps it out of the population but leaves a Bash-capable subagent with no write boundary if it runs something anyway.
2. **Where the waiver's command lives.** This task puts the command in the free-text `reason`, and its output in the QA report, with no schema change. The alternative is a `verified_by:` field in the `waiver:` block, written by `accept-qa-residual.js`. That changes the engine, `tests/accept-qa-residual.test.mjs`, and the `/finalise` reader that renders the `**Waiver**` line.

### QA artefacts

- QA report: `task.378.qa.{N}.qa-records-and-reviewer-hygiene.md`
- Bug reports: `task.378.bug.{N}.{name}.md`
- Quality gate: `task.378.gate.{N}.qa-records-and-reviewer-hygiene.yml`
