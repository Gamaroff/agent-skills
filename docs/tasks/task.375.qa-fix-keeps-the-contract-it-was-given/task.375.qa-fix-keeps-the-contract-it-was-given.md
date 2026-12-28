---
id: task.375
title: "qa-fix keeps the contract it was given"
type: task
description: "qa-fix checks each finding against the success criteria before it fixes, builds an approved option as worded or reports what it did not build, carries an approved narrowing to the places it may edit and lists the others it finds, writes criterion evidence below the criterion's last indented line, and makes the work item's untracked files visible to its own fast gate, returning them unless the run is killed or the reset fails."
tags: [qa-fix, observation, qa-loop, criteria-drift]
category: refactoring
status: accepted
priority: Medium
created: 2026-12-15
updated: 2026-12-28
completed_date: 2026-12-28
pr_number: 1103
assignee:
estimated_effort_hours: 16
risk_level: Medium
github_issue: 1092
---

# Technical Task: qa-fix keeps the contract it was given

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.375.review.1.qa-fix-keeps-the-contract-it-was-given.md` implemented 2026-12-27
**GitHub Issue**: [#1092](https://github.com/Gamaroff/agent-skills/issues/1092)

---

## 1. Overview

> This document records the plan for the change. Where it differs from the shipped `skills/qa-fix/SKILL.md` or its scripts, the skill and the scripts win.

`/qa-fix` applies what a reviewer, a QA gate or the user asks for, but it does not check the result against the contract the work item promised. Five observations show five ways the fix and the contract part company: a finding is applied that breaks a success criterion's wording (obs #195), an option the user approved is built narrower than it was worded (obs #208), a narrowed claim is updated in some sections and not in the Expected outcome (obs #216), criterion evidence is written on the criterion's own line so `criteria-drift.js` reads it as a rewording (obs #252), and qa-fix's own fast gate reads the cycle's untracked QA artifacts as dead links (obs #184).

This task changes `skills/qa-fix/SKILL.md` at Steps 2a, 2b, 2.6, 3, 4, 5, 5a and 7, adds two small scripts (one runs a command with the work item's untracked files visible to the index and then restores them (a killed run or failed reset excepted), one checks criterion evidence), bundles `criteria-drift.js` into qa-fix for a self-check, and adds one paragraph to the QA loop's qa-fix invocation so an approved escalation option reaches qa-fix word for word.

**Key deliverables**

1. A criteria check in qa-fix Step 2: each finding whose suggested action would change or ban wording a criterion names, or remove or change behaviour it describes, is a **criterion conflict**, unless the user approved it or it makes a failing criterion true. It stays open and is reported, and is not fixed. After the fix, every criterion the diff touches is re-read.
2. An `Approved option:` block in the fix plan, holding the user's approved option word for word, and a diff check against it before Step 4.
3. A narrowing edit list: when a narrowing is approved, the work item, `CHANGELOG.md` and named runbooks are searched for fragments of the old promise, and the Expected outcome is read; each place found that qa-fix may edit is updated in the same cycle, and the others found are listed as `not edited — outside Step 5`.
4. A Step 5 rule and a block: tick a criterion and put its evidence on an indented line after the criterion's last indented line. `criteria-drift.js` against `HEAD` must then report no unapproved `reworded`, `added` or `removed` criterion before qa-fix returns.
5. `shared/resources/run-with-untracked-visible.sh`: stages the work item directory's untracked (not ignored) and intent-to-add files, runs the gate, and returns each to what it was (an intent-to-add file the gate deleted stays unstaged; a killed run or a failed reset excepted). qa-fix Step 4 runs its gate through it.

**Expected outcome**: A qa-fix cycle that meets a reviewer finding conflicting with a success criterion reports `Criterion conflict:` and leaves the finding open, rather than changing the criterion's subject. A cycle that ticks a criterion leaves `criteria-drift.js --base HEAD` reporting the criterion as unchanged, `appended` or approved. qa-fix's fast gate passes the doc-links corpus check on a cycle whose QA report links untracked bug reports. A run whose files are returned leaves nothing staged that was not staged before it, so it adds nothing to what the QA loop's step 0 sees. A killed run leaves files staged until the next run returns them, and a run that cannot return its files leaves them staged, or untracked if only the intent-to-add re-mark failed.

---

## 2. Motivation

### Current Problems

1. **A finding is applied without being read against the criteria (obs #195).** On task 328, QA cycle 3's reviewer flagged the "re-measure" wording as overbroad (CR3-1). qa-fix removed the word and added a test that bans it. Success criterion 4 names that exact wording. Three cycles later QA found the criterion unmet. On task 335 the direction was reversed: the fix for criterion #12 changed behaviour that criterion #11 describes ("exactly one" became "at most one"), and the criterion went stale. Only `/finalise` noticed it, as an advisory. qa-fix's Step 2 ladder has one criterion rule, for pr-review `coverage` findings (`skills/qa-fix/SKILL.md:475`, `4. **pr-review \`coverage\` findings, at any severity**`). No step reads an ordinary finding's suggested action against the criteria.
2. **An approved option is rebuilt from memory (obs #208).** At task 322's gate-5 escalation the user approved "always take names from the head's own tree". The agent first built a narrower rule keyed on `failureType`, which a probe showed under-lists. Step 2a says only "Update fix plan based on user decisions" (`skills/qa-fix/SKILL.md:561`). It does not say to copy the approved wording, and nothing checks the diff against it. The QA loop's qa-fix invocation (`shared/resources/develop-pipeline-step-5-6-qa-loop.md:966`, `#### Invoke qa-fix`) passes the gate file and has no slot for an approved option.
3. **A narrowed claim stays wide in the Expected outcome (obs #216).** Task 324's claim was narrowed at cycle 7, after the user approved recommendation 1 at escalation (`docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.implementation.1.ci-skip-exclusions-and-guard-initial-run.md:331`). § Scope, LIMITS and the runbook were updated. The Expected outcome was not, and PR review 1 flagged it (PC-1, same file `:387`), which cost one more fix cycle and one more gate. qa-fix's Step 5 lists the work-item sections it may edit (`skills/qa-fix/SKILL.md:1003`, `**CRITICAL - Story File Authorization**`). Overview and Scope are not on that list, so there is no rule for carrying an approved narrowing to every place that states the promise.
4. **Evidence on the criterion's line reads as a rewording (obs #252).** On task 369, qa-fix cycle 4 wrote two evidence notes as parentheticals on the criterion lines. `criteria-drift.js` classifies a change as `appended` only when the criterion line is unchanged and the new text is on a continuation line (`shared/resources/criteria-drift.js:160`, `else if (a.line === b.line && extendsAtBoundary(b.cont, a.cont))`). QA cycle 5 therefore raised two MEDIUM unapproved-rewording findings and used the last gate of the budget. The 5c carry already states and enforces the shape (`shared/resources/develop-pipeline-step-5-6-qa-loop.md:1857`, `Evidence goes on an indented line under`, enforced by the block that sets `CRITERIA_DRIFT` at `:1887`). qa-fix's Step 5 says nothing about where evidence goes.
5. **qa-fix's fast gate reads the cycle's QA artifacts as dead links (obs #184).** On task 320, QA cycle 5, the first fast gate failed 1 of 8898 tests: the doc-links corpus test (`shared/resources/tests/doc-links.test.mjs:450`) reported two links from the QA report to bug reports that were on disk but untracked. The test lists its documents with `git ls-files` (`:433`, in `artifactDocs()`) and resolves links against `trackedSet(REPO_ROOT)` (`:466`), and staging both files turned it green (`docs/tasks/task.320.task-319-leftover-findings/task.320.implementation.1.task-319-leftover-findings-initial-run.md:120`). The QA loop stages the cycle's evidence before *its* gate (`develop-pipeline-step-5-6-qa-loop.md:1286`, `0-stage.`). qa-fix's Step 4 intent-adds only the new files the fix itself touched (`skills/qa-fix/SKILL.md:850`, `**Make new files visible to the gate before running it (obs #56).**`). It does not cover the gate, QA report, bug reports and probe files QA created.

### Benefits

1. A conflict between a reviewer's suggestion and the work item's contract is reported by the fix pass itself, rather than being found by `/finalise` after the loop. A criterion conflict is not fixed. It stays open and is listed in the fix summary on the PR. Only a HIGH one counts towards the convergence check. A lower one does not escalate on its own: a person sees it when the loop halts, or, when a loop exit carries it, under Deferred Work.
2. The fix is checked clause by clause against the approved wording, and any clause not built is reported.
3. A narrowing reaches, in one cycle, each place found that qa-fix may edit, and names the others found. Task 324 spent a fix cycle and a gate on documents alone.
4. Criterion evidence has one shape, the one `criteria-drift.js` accepts, and qa-fix checks it before QA does. Task 369 spent its last gate on two lines of formatting.
5. qa-fix's gate sees the work item's untracked (not ignored) files, and the wrapper adds nothing to what the QA loop's no-change HALT reads (a killed run or failed reset excepted).

---

## 3. Technical Background

### Current Architecture

Every name below was grepped on `develop` at `7a6a97d2b`. Later tasks moved the QA loop document by about 19 lines (re-measured 2026-12-27 at `4274a4a6f`): § Invoke qa-fix is at `:985`, step 0 at `:1294`, step 0-stage at `:1305`, its ordering sentence at `:1325`, and the 5c carry starts at `:1875` with `CRITERIA_DRIFT` at `:1906`. Where a number below differs, find the site by its name.

- **qa-fix Step 2** builds the fix plan from a priority ladder (`skills/qa-fix/SKILL.md:470`). Step 2a asks the user when findings are ambiguous and ends with "Update fix plan based on user decisions" (`:561`). Step 2.6 offers structural moves, including **Scope the claim** (`:662`) and **Narrow the contract** (`:663`). Both narrow what the work item promises.
- **qa-fix Step 4** runs `git add -N` on new files the fix touched, then a refusal block over `{changed-paths}` (`:850`, block at `:917`). `tests/qa-fix-step4-guard.test.js:23` runs that block as `fence:skills/qa-fix/SKILL.md#Step 4: Validate`. The probe engine takes "the first ```bash" block under the heading (`shared/resources/security-probe.mjs:34`).
- **qa-fix Step 5** lists the sections it may edit (`:1003`). It states that a criterion bound qa-fix cannot meet stays an open finding and is never an edit to the criterion (`:1023`, obs #139). An amendment needs `approved by <name>` from a person.
- **criteria-drift.js** classifies each changed criterion as `reworded`, `appended`, `added` or `removed`, with `approved` true when the changed text adds `approved by <name>` (`shared/resources/criteria-drift.js:16`–`:29`). Its suite pins that a note on the checkbox line is `reworded` (`shared/resources/tests/criteria-drift.test.mjs:79`, `control: an amendment written on the checkbox line itself is reworded`). It is bundled into develop-task, develop-story, qa-task and qa-story. It is not bundled into qa-fix: `ls skills/qa-fix/references` lists 28 files and no `criteria-drift.js`.
- **QA loop §5b** runs qa-fix, then step 0 checks `git diff --stat HEAD` for changes (`develop-pipeline-step-5-6-qa-loop.md:1275`), then step 0-stage runs `git add` on the gate, QA report and untracked bug reports (`:1286`), then step 0a runs the fast gate. Staging after step 0 is deliberate: "A staged new file shows in `git diff --stat HEAD`, so staging first would make step 0's no-change HALT unreachable" (`:1306`). `shared/resources/tests/qa-loop-stage-before-gate.test.mjs:54` holds that order.
- **5c carry** ticks criteria and enforces evidence placement with `criteria-drift.js` against `HEAD` (`:1856`–`:1887`; obs #147). `shared/resources/tests/acceptance-commit-carries-5c.test.mjs:477` tests it.

**Measured properties (obs #161).** All were run in a scratch repository on git 2.56.1.
- A staged or intent-to-add file appears in `git diff --stat HEAD`: after `git add -N a` and a write to `a`, it printed `a | 1 +`. This is why the QA loop stages after step 0.
- `git reset -q -- <path>` returns a newly added file to untracked: `git status --short` printed `?? a` after both `git add -N a` and `git add a`.
- **Intent-to-add is not enough for doc-links.** An intent-to-add file is listed by `git ls-files`, but its index blob is empty: `git show :a` printed nothing for a file holding `# Head`. `doc-links.js` reads a tracked target's headings with `git show :<path>` (`shared/resources/doc-links.js:526`, `let body = isTracked ? git(["show", \`:${relPath}\`], base) : null;`). A fragment link into an intent-to-add file (`task.N.bug.3.x.md#steps`) would therefore read as `no-anchor`. A real `git add` gives `git show :a` the file's text. The script stages with a real `git add` for that reason.

### Target Architecture

- **Step 2b, Criteria check (obs #195).** Before a finding enters the fix plan, its suggested action is read against `## Success Criteria` (or Acceptance Criteria for a story). The check fires when the action would change or ban wording that a criterion quotes or names, or would remove or change behaviour a criterion describes, unless the user approved it or it makes a failing criterion true. The finding is then marked `criterion conflict`, stays `open`, and is reported in the fix summary as `Criterion conflict: {finding id} vs criterion {n} — {one sentence}`; an interactive run also asks the user then. This is the same disposition as obs #139's unmet bound (`:1023`). A criterion conflict is not fixed. It stays open and is listed in the fix summary on the PR. Only a HIGH one counts towards the convergence check. A lower one does not escalate on its own: a person sees it when the loop halts, or, when a loop exit carries it, under Deferred Work. Before leaving Step 3, every criterion whose subject the diff touches is re-read, and a fix that has made one stale is either reverted or recorded as a criterion conflict.
- **Approved option (obs #208).** When the fix comes from an option the user approved, whether in Step 2a or at a Loop Escalation, the fix plan holds an `Approved option:` block holding the option's text word for word. Before Step 4, each clause of that text is set against the diff and marked `built` or `not built — {why}`. A clause marked `not built` is reported. The QA loop's § Invoke qa-fix gets one paragraph: on a re-entry after an escalation the user resolved by choosing a recommended step, pass that step's text, as recorded in the Decisions Log, in the invocation verbatim.
- **Narrowing edit list (obs #216).** When an approved narrowing is applied (an `Approved option:` that narrows a claim, or a Step 2.6 **Scope the claim** / **Narrow the contract** move that the user approved), qa-fix greps the work item, `CHANGELOG.md` and any runbook the work item names for two or three short fragments of the old promise, and reads the Expected outcome whether or not one hits it. It updates each place found that it may edit in the same cycle, lists each `path:line` in the fix summary under `Narrowed claim:`, and lists any other hit there as `not edited — outside Step 5`. Step 5's authorised-sections list gains Overview's Expected outcome and § Scope, **for this purpose only**. A criterion's own text is still changed only with `approved by <name>`, so obs #139's rule holds.
- **Evidence shape (obs #252).** Step 5 states the tick-and-evidence shape: tick the checkbox, and put the evidence on an indented line after the criterion's last indented line, never on the criterion's line. A new `#### Step 5a: Criterion evidence shape` block runs the new script `shared/resources/criterion-evidence-shape.sh --base HEAD "$STORY_FILE"` (a script so that the guard can be probed, bug 7), which runs the bundled `criteria-drift.js --doc "$STORY_FILE" --base HEAD --json` and, on a `no-criteria` answer, reads the `HEAD` copy's section with `criteria-section.js`. It refuses (exit 1, naming each criterion) on any changed criterion whose kind is `reworded`, `added` or `removed` and whose `approved` is false. qa-fix moves the text after the criterion's last indented line, or restores the criterion, and re-runs the block. Exit 2 from the engine is a refusal, never clean. The engine's exit 0 covers `clean`, `drift` and `new-document`; its exit 1 passes only when it answers `no-criteria` and the document had no criteria section at `HEAD` either.
- **Index-visible gate (obs #184).** `shared/resources/run-with-untracked-visible.sh <dir> -- <command…>` lists `git --literal-pathspecs ls-files --others --exclude-standard -z -- <dir>`, stages exactly those paths with `git add --` (not `-N`, see the measured properties above), runs the command, and on every exit a trap can catch runs `git reset -q --` on exactly those paths, matched literally (`git --literal-pathspecs`) and never with an empty list. It also handles three cases. **Intent-to-add:** a `git add -N` file under `<dir>` is staged the same way, because its index blob is empty, and is put back as intent-to-add; one the command deleted stays unstaged. **A killed run:** the names are recorded in the git directory before they are staged, so the next run returns what a dead run left (only a recorded file still staged as new) and names each one. **Exit:** the command's own status; 2 for usage, or when the repository, directory, record or `git add` fails, and the command did not run; 3 when the command succeeded but its files could not be returned (still staged, or untracked if only the intent-to-add re-mark failed). qa-fix Step 4 runs its fast gate through it with `<dir>` set to the work item directory (`dirname "$STORY_FILE"`), passing the gate as `bash -c "<gate>"` so that a compound gate (`a && b`) runs whole inside the wrapper. The script's new block sits **after** the existing guard block, so `fence:…#Step 4: Validate` still selects the guard.

**Second mechanism check (obs #103).** The script sits beside step 0-stage (`:1286`) and does not replace it. 0-stage stages the evidence for the `fix(...)` commit and runs after step 0. The script makes every untracked (not ignored) and intent-to-add file in the directory visible only while qa-fix's gate runs, and puts them back before qa-fix returns (a killed run or a failed reset excepted), so it adds nothing to what step 0 sees. Step 5a sits beside the 5c carry's drift check (`:1887`) and QA's Step 5 drift report (`skills/qa-task/SKILL.md:1144`). The 5c check judges 5c's edits, QA's check reports at the next gate (too late for task 369), and Step 5a judges qa-fix's edits before they reach a gate.

`qa-read-back.js` also stages QA's artifacts: at QA Step 12b it adds the document, the gate, the report and untracked link targets in the work item directory, and does not reset them (`shared/resources/qa-read-back.js`, "Staging"). The wrapper sits beside it and covers what is still untracked when qa-fix runs; it neither unstages nor relies on that staging. Whether that earlier staging already shows in step 0's `git diff --stat HEAD` is outside this task.

The narrowing edit list sits beside qa-fix Step 3.5's population check (obs #254), which already reads the work item and `CHANGELOG.md` for a restated rule. The new rule covers an approved narrowing of a promise, not a rule restated by a fix.

**Seeded remedies narrowed (obs #156).**
- Obs #195 asked qa-fix to "escalate" a criterion conflict. qa-fix has no escalation path of its own. The remedy is narrowed to "leave open and report" (an interactive run also asks the user), the path obs #139 already uses. A criterion conflict is not fixed. It stays open and is listed in the fix summary on the PR. Only a HIGH one counts towards the convergence check. A lower one does not escalate on its own: a person sees it when the loop halts, or, when a loop exit carries it, under Deferred Work. Its second idea, giving the code-review prompt the criteria list, is out of scope.
- Obs #216 asked for every promise-stating section to be edited. That is narrowed to approved narrowings only, and to the places found that qa-fix may edit; the others found are listed. A criterion edit still needs `approved by <name>`, because `criteria-drift.js` reports an unapproved `reworded` (`criteria-drift.test.mjs:53`, `task.234: an amendment inserted above an existing evidence note is reworded`).
- Obs #184 asked qa-fix to stage the artifacts. A real `git add` left in place would show in step 0's `git diff --stat HEAD` and make the no-change HALT unreachable, which `qa-loop-stage-before-gate.test.mjs:54` holds against. The remedy is narrowed to staging for the gate's duration only, then resetting (a killed run or failed reset excepted).
- Obs #252's 5c-carry half is already shipped (`:1857`, obs #147) and is dropped. Its helper that writes the tick and the note together is out of scope: Step 5a's check makes the shape mechanical at the point of failure.

### Important Clarifications

- Obs #184 says the qa-fix SKILL.md is silent. It is not entirely: Step 4 already intent-adds new files the fix touched (obs #56). The gap is the QA-created artifacts, which are not in `{changed-paths}`.
- That existing obs #56 step uses `git add -N`, which has the empty-blob limit measured above: a fragment link into a new file the fix created outside the work item directory reads as `no-anchor`. This task does not change obs #56's step (see Notes › Future Improvements).
- No change to `criteria-drift.js` itself. qa-fix bundles and calls it.

---

## 4. Scope

### In Scope

- ✅ `skills/qa-fix/SKILL.md`: Step 2a (approved option, narrowing edit list), new Step 2b (criteria check), Step 2.6, Step 3 exit (re-read touched criteria), Step 4 (gate through the new script), Step 5 (authorised sections for an approved narrowing, evidence shape) and new Step 5a (drift self-check), and the Step 7 fix-summary template (`Criterion conflict:`, `Approved option:`, `Narrowed claim:` slots).
- ✅ `shared/resources/run-with-untracked-visible.sh` and its test, `shared/resources/criterion-evidence-shape.sh`, `tests/qa-fix-criteria-evidence.test.js` and `tests/qa-fix-contract.test.js`.
- ✅ `shared/resources/develop-pipeline-step-5-6-qa-loop.md` § Invoke qa-fix: one paragraph passing an approved escalation option verbatim.
- ✅ Bundling `criteria-drift.js` (and what it reaches) into `skills/qa-fix/references/`.
- ✅ `CHANGELOG.md` entry.

### Out of Scope

- ❌ Giving `/review-pr` or the code-review prompt the criteria list (obs #195's second idea). That is a reviewer-prompt change with its own evaluation.
- ❌ A helper that writes the tick and the evidence note together (obs #252's second idea). Step 5a's check covers the failure.
- ❌ develop-task or develop-story narrowing outside qa-fix (obs #216 names develop-task). In the incident the narrowing was applied by qa-fix after an approved escalation, and no develop-task step narrows a claim.
- ❌ Changing the 5c carry (already enforces obs #252's shape) or step 0-stage (already stages for the commit).
- ❌ The QA loop escalation's own flow, beyond recording the chosen step's text (sibling task T9 in the 2026-12-15 review covers escalation).

---

## 5. Breaking Changes

None. The API is stable. qa-fix gains steps and new refusals: Step 4's gate block (an unfilled input, or the wrapper cannot stage or return files) and Step 5a (an unapproved rewording, addition or removal of a criterion, a lost criteria section, or criteria it cannot read). No existing script, flag or file format changes.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.375.plan.qa-fix-keeps-the-contract-it-was-given.md](task.375.plan.qa-fix-keeps-the-contract-it-was-given.md)

### Phase 1: Index-visible gate script (obs #184)

**Risk**: Medium (touches the staging order the QA loop depends on)
**Files**: `shared/resources/run-with-untracked-visible.sh`, `shared/resources/tests/run-with-untracked-visible.test.mjs`, `skills/qa-fix/SKILL.md` (Step 4)
**Dependencies**: none

- [x] Write the script: NUL-delimited listing of untracked and intent-to-add files under `<dir>`, `git add --` (not `-N`) on them, a `trap` on EXIT, INT and TERM that returns each to what it was (a deleted intent-to-add file stays unstaged), and exit with the command's status (the script's own failures use 2 and 3, which the command can also return)
- [x] Refuse a `<dir>` outside the repository or not on disk (exit 2), and a missing `--` or empty command (exit 2)
- [x] Write the test (Testing Strategy § Unit Tests)
- [x] Add the Step 4 paragraph and a block **after** the existing guard block that runs the project gate through the script with `dirname "$STORY_FILE"`

### Phase 2: Criteria check and re-read (obs #195)

**Risk**: Low
**Files**: `skills/qa-fix/SKILL.md` (new Step 2b, Step 3 exit, Step 7 template)
**Dependencies**: none

- [x] Add Step 2b with the two conflict triggers (wording a criterion names; behaviour a criterion describes), the disposition (`open`, reported, not fixed) and the task.328 incident (task.335 is cited at the Step 3 exit)
- [x] Add the post-fix re-read: list every criterion whose subject the diff touches, and either revert or record a stale one as a criterion conflict
- [x] Add the `Criterion conflict:` line to the Step 7 fix-summary template

### Phase 3: Approved option word for word (obs #208)

**Risk**: Low
**Files**: `skills/qa-fix/SKILL.md` (Step 2a), `shared/resources/develop-pipeline-step-5-6-qa-loop.md` (§ Invoke qa-fix)
**Dependencies**: none

- [x] Step 2a: copy the approved option's text into an `Approved option:` block in the fix plan, unedited
- [x] Before Step 4: mark each clause `built` or `not built — {why}` against the diff, and report every `not built`
- [x] QA loop § Invoke qa-fix: on a re-entry after an escalation resolved by choosing an option, pass the option's text verbatim
- [x] Add the `Approved option:` slot to the Step 7 template

### Phase 4: Narrowing edit list (obs #216)

**Risk**: Medium (widens Step 5's authorised sections)
**Files**: `skills/qa-fix/SKILL.md` (Step 2a, Step 2.6 and Step 5)
**Dependencies**: Phase 3 (an approved narrowing is an `Approved option:`)

- [x] Add the edit-list rule: grep the work item, `CHANGELOG.md` and any named runbook for short fragments of the old promise (and read the Expected outcome), update each place found that qa-fix may edit in the same cycle, and list each `path:line` under `Narrowed claim:`, marking the rest `not edited — outside Step 5`
- [x] Add Overview's Expected outcome and § Scope to Step 5's authorised list, limited to carrying an approved narrowing, and restate that a criterion edit needs `approved by <name>`
- [x] Point Step 2.6's **Scope the claim** and **Narrow the contract** rows at the rule once the move is approved

### Phase 5: Evidence shape and drift self-check (obs #252)

**Risk**: Medium (a new refusal in qa-fix)
**Files**: `skills/qa-fix/SKILL.md` (Step 5, new Step 5a), `shared/resources/criterion-evidence-shape.sh`, `skills/qa-fix/references/criteria-drift.js` (bundled), `tests/qa-fix-criteria-evidence.test.js`
**Dependencies**: Phase 4 (an approved rewording must pass the check)

- [x] Step 5: state the tick-and-evidence shape (evidence after the criterion's last indented line), citing obs #252 and the 5c carry's rule
- [x] Add `#### Step 5a: Criterion evidence shape` with the drift block against `HEAD`, refusing an unapproved `reworded`, `added` or `removed`, and treating exit 2 as a refusal
- [x] Run `npm run bundle` (all skills: the QA loop document is also bundled into the develop skills) and commit the generated `references/` copies
- [x] Write the test (Testing Strategy § Unit Tests)

### Phase 6: Records and validation

**Risk**: Low
**Files**: `CHANGELOG.md`
**Dependencies**: Phases 1–5

- [x] Add the `CHANGELOG.md` entry under `[Unreleased]`
- [x] Run `npm run validate -- skills/qa-fix/`, `npm run bundle:check`, ShellCheck on the new script, `npm run format:check` and the suite on the LAN server (`npm run test:remote`)

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/qa-fix/SKILL.md`: Steps 2a, 2b (new), 2.6, 3, 4, 5, 5a (new), 7 template
2. ✅ `shared/resources/develop-pipeline-step-5-6-qa-loop.md`: § Invoke qa-fix, one paragraph

### Files to Create

3. ✅ `shared/resources/run-with-untracked-visible.sh`: the index-visible gate wrapper; `shared/resources/criterion-evidence-shape.sh`: the Step 5a check
4. ✅ `skills/qa-fix/references/run-with-untracked-visible.sh`, `criterion-evidence-shape.sh`, `criteria-drift.js`, `criteria-section.js`: bundled copies (generated by `npm run bundle:skill skills/qa-fix`; the exact set is whatever the bundler's closure prints), and the refreshed `references/develop-pipeline-step-5-6-qa-loop.md` copies in the develop skills

### Files to Modify (Tests)

5. ✅ `shared/resources/tests/run-with-untracked-visible.test.mjs` (new)
6. ✅ `tests/qa-fix-criteria-evidence.test.js` (new)
7. ✅ `tests/qa-fix-contract.test.js` (new): text checks for Steps 2a, 2b, 3, 4, 5, 7 and the QA loop paragraph, and a run of Step 4's block (see Testing Strategy for their limits)

### Files to Modify (Documentation)

8. ✅ `CHANGELOG.md`

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

**`run-with-untracked-visible.test.mjs`** (behavioural, in a fixture repository from `shared/resources/tests/lib/executed-prose.mjs` `fixtureRepo()`, removed with `cleanup()` in a `finally`):

- **Calibration (known failure first):** without the script, `git ls-files` does not list an untracked QA report under the work item directory.
- With the script and a command of `git ls-files`, the QA report, a bug report and a probe file are listed during the run.
- After the run, `git diff --stat HEAD` prints nothing, and `git status --short` shows each file as `??`. This is the property step 0's no-change HALT depends on.
- A file already staged before the run is still staged after it. The script resets only paths it or a killed run staged, so a file a killed run's record names is not kept.
- The command's exit status is the script's (a command exiting 3 gives 3). A wrapper sent `TERM` still leaves the files reset.
- A path holding a space is staged and reset.
- A fragment link from the QA report into an untracked bug report's heading resolves under `doc-links.js` during the run. This is the test that tells a real `git add` from `git add -N`.
- An untracked file outside `<dir>` is not touched.
- With no untracked file under `<dir>` and a file staged elsewhere, that file is still staged after the run. A `git reset -q --` with an empty path list resets the whole index.

**`qa-fix-criteria-evidence.test.js`** (behavioural, runs the Step 5a block found by its script invocation with `blockBy`, in a fixture repository with a committed task document):

- Evidence appended as a parenthetical on the criterion line → exit 1, reporting `reworded` (the task.369 shape).
- The same evidence on an indented continuation line → exit 0.
- A reworded criterion carrying `approved by <name>` → exit 0.
- **Control, not named by the rule's text:** an edit inside an existing continuation line that changes a bound (`within 5` → `within 50 ms`) → exit 1 (`criteria-drift.test.mjs:101`'s case, reached through the block).
- Tick only → exit 0. A document with no criteria section at `HEAD` either (a bug report) → the block's no-criteria message, exit 0.
- A criteria section that `HEAD` has and the working tree has not (its heading renamed) → exit 1. `criteria-drift.js` answers `no-criteria` (exit 1) for both this and the bug report, so the block reads `HEAD` to tell them apart.

**Mutation list (each must turn at least the named test red):**

| Mutation | Test that goes red |
| --- | --- |
| Drop the `trap … git reset` from the script | "`git diff --stat HEAD` prints nothing after the run" |
| Drop the `git add` | "listed during the run" |
| Stage with `git add -N` in place of `git add` | "a fragment link into an untracked bug report resolves" |
| Reset every path, not only those added | "a file already staged stays staged" |
| Exit 0 regardless of the command | "the command's exit status is the script's" |
| Step 5a script treats `reworded` as allowed | "evidence on the criterion line → exit 1" |
| Step 5a script ignores `approved` | "approved rewording → exit 0" |
| Step 5a script passes every `no-criteria` answer | "a removed criteria section → exit 1" |
| Drop the empty-list guard before the reset | "with nothing untracked, a staged file stays staged" |

### Integration Tests

- `tests/qa-fix-step4-guard.test.js` still passes unchanged. That shows the new Step 4 block did not displace the guard as the first ```bash block under `Step 4: Validate`.
- `shared/resources/tests/qa-loop-stage-before-gate.test.mjs` still passes. The loop's order is unchanged.
- `npm run bundle:check` reports no `UNREACHED` or untracked copy in `skills/qa-fix/references/`.

### Behavioural evidence for the prose rules (Steps 2a, 2b, 3, 5)

`tests/qa-fix-contract.test.js` holds the prose rules, except the Step 2.6 pointer rows, by text checks (and also runs Step 4's block). A text check proves presence, not behaviour. The behavioural evidence is one replay per rule, run by a subagent that is given the revised step text and recorded in the QA report:

- **Criteria check:** the task.328 finding CR3-1 against criterion 4 must give `Criterion conflict`. **Control:** a finding that touches no criterion (any LOW style finding from a recent gate) must enter the fix plan. **Second instance, varied in direction:** task.335's criterion #11/#12 pair, where the fix makes the criterion stale and the finding does not quote it, must be caught by the post-fix re-read.
- **Approved option:** task.322's approved text ("always take names from the head's own tree") against a diff keyed on `failureType` must give a clause marked `not built`. **Control:** a diff that matches the text gives every clause `built`.
- **Narrowing:** task.324's narrowing against its cycle-7 document must list the Expected outcome line (`:42` of that task document at the cycle-7 commit) among the hits.

### Performance Tests

None needed. The wrapper adds a few `git` reads and index writes per gate run, and Step 5a reads one document against `HEAD`. Neither adds a fast-gate run.

### Consumer Tests

Consumer repositories get qa-fix through the bundled skill. The scripts use `git`, bash and `node`, run under bash, and are tested called from bash and zsh (`SHELLS` from `executed-prose.mjs`).

---

## 9. Success Criteria

### Functional

- [ ] `skills/qa-fix/SKILL.md` Step 2b states the two criterion-conflict triggers (wording a criterion names, behaviour a criterion describes) and the disposition: left `open`, reported as `Criterion conflict:`, not fixed (`tests/qa-fix-contract.test.js`).
- [ ] The task.328 replay and its control give the results the Testing Strategy states, each recorded in the QA report.
- [ ] qa-fix Step 3 ends by re-reading every criterion the diff touches, and reverts or records a stale one (`tests/qa-fix-contract.test.js`).
- [ ] The task.335 replay is caught by that re-read, recorded in the QA report.
- [ ] Step 2a states the `Approved option:` block (the text word for word) and a `built` / `not built` mark per clause, and the QA loop's § Invoke qa-fix passes the approved text on a re-entry after an escalation (`tests/qa-fix-contract.test.js`).
- [ ] The task.322 replay and its control give the results the Testing Strategy states, each recorded in the QA report.
- [ ] qa-fix states the narrowing edit list, reported under `Narrowed claim:`, and Step 5 authorises Overview's Expected outcome and § Scope for that purpose only (`tests/qa-fix-contract.test.js`).
- [ ] The task.324 replay lists the Expected outcome line, recorded in the QA report.
- [ ] Step 5a refuses an unapproved `reworded`, `added` or `removed` criterion, and a criteria section that `HEAD` has and the working tree has not. It accepts a note added after the criterion's last indented line, an approved rewording and a tick (`tests/qa-fix-criteria-evidence.test.js`); approved by Lorien Gamaroff.
- [ ] `run-with-untracked-visible.sh` makes the work item directory's untracked files visible to `git ls-files` during the command and leaves `git diff --stat HEAD` empty after it, on bash and zsh. With nothing untracked, what was staged before stays staged (`shared/resources/tests/run-with-untracked-visible.test.mjs`).
- [ ] Every mutation in the Testing Strategy table turns its named test red, recorded in the QA report.

### Performance

- [ ] qa-fix Step 4 runs the project gate through the wrapper in place of a bare run, not in addition to one (`tests/qa-fix-contract.test.js`).
- [ ] Step 5a's block compares against `HEAD`, never a remote ref (`tests/qa-fix-criteria-evidence.test.js`).

### Code Quality

- [ ] The PR's CI run passes, with `tests/qa-fix-step4-guard.test.js` and `shared/resources/tests/qa-loop-stage-before-gate.test.mjs` unchanged.
- [ ] The PR's CI run passes the skill validation, the bundle freshness check and shellcheck, with the new `references/` copies committed.
- [ ] The new script carries a header comment naming obs #184 and the step-0 ordering it protects.

### Migration

- [ ] `CHANGELOG.md` has an `[Unreleased]` entry naming the five rules and the script, and saying that no consumer action is needed.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

**1. Staged files left behind**
- **Risk**: An interrupted gate leaves the QA artifacts staged. The loop's step 0 then sees changes, and the no-change HALT can no longer fire.
- **Probability**: Low
- **Impact**: Major
- **Mitigation**: The reset is in a `trap` on EXIT, INT and TERM. The test sends `TERM` to the wrapper and checks `git status`.
- **Rollback**: Revert Phase 1. Step 4 falls back to the obs #56 intent-add only.

**2. Step 4's block order**
- **Risk**: The new block placed before the guard makes `fence:skills/qa-fix/SKILL.md#Step 4: Validate` run the wrong block (`security-probe.mjs:34`), and `qa-fix-step4-guard.test.js` fails or, worse, passes against the wrong code.
- **Probability**: Medium
- **Impact**: Major
- **Mitigation**: Place the block after the guard. The guard test's legitimate case would fail if the selected block changed.
- **Rollback**: Move the block.

**3. Widened authorised sections**
- **Risk**: Adding Overview and Scope to Step 5's list invites qa-fix to rewrite the promise without approval.
- **Probability**: Low
- **Impact**: Major
- **Mitigation**: The entry is limited to carrying an approved narrowing, with `Narrowed claim:` listing each edit. A criterion edit still needs `approved by <name>`, and Step 5a refuses an unapproved rewording, addition or removal (an appended line passes, for QA to judge).
- **Rollback**: Revert Phase 4.

**4. Conflicting edits with sibling tasks**
- **Risk**: Sibling tasks from the same review (T3 "qa-fix fixes in the safe direction", T9 "QA loop escalation") edit `skills/qa-fix/SKILL.md` and the QA loop's escalation flow.
- **Probability**: High
- **Impact**: Minor
- **Mitigation**: Rebase on `develop` before the PR. Re-read Step 2's and § Invoke qa-fix's current text before editing.
- **Rollback**: Resolve the merge conflict.

### Low Risk Areas

**1. Criteria check over-fires**
- **Risk**: Step 2b marks too many findings as conflicts, and they stay open.
- **Probability**: Low
- **Impact**: Minor
- **Mitigation**: The control replay must pass a finding that touches no criterion. A conflict needs the criterion's words or described behaviour, not its topic.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**:
- A QA loop run in which qa-fix changed nothing but step 0 saw changes (the no-change HALT did not fire).
- Step 5a refuses a tick-only edit, or a line added after a criterion's last indented line.

**Steps**:
1. `git revert` the task's merge commit on `develop`.
2. `git rm` any generated copy the revert left behind (the bundler never deletes one), run `npm run bundle` and `npm run bundle:check`, and commit.
3. Re-run `npm run bundle:check`.

**Verification**: `tests/qa-fix-step4-guard.test.js` and `qa-loop-stage-before-gate.test.mjs` pass, and `skills/qa-fix/references/` has none of `criteria-drift.js`, `criteria-section.js`, `criterion-evidence-shape.sh` or `run-with-untracked-visible.sh`.

---

### Partial Rollback (1-2 hours)

**When to Use**: One rule misbehaves and the others hold.

**Steps**:
1. Revert the phase's hunks: Phase 1 (script and Step 4), Phase 5 (Step 5 rule, Step 5a, its script and bundle) or Phase 4 (Step 2a rule, Step 2.6 pointers, Step 5 entry). Phases 3 and 4 share Step 2a, and Phases 2 to 4 share the Step 7 section.
2. Run the phase's test file and `npm run bundle:check`.

---

### Forward Fix (< 4 hours)

**When to Use**: A prose rule reads ambiguously in a real run, or Step 2b over-fires on one finding shape.

**Approach**: Tighten the wording, and add the run as a replay case in the QA report.

---

### Rollback Triggers

**Critical (Immediate Rollback)**:
- Step 0's no-change HALT unreachable after a qa-fix run.
- qa-fix leaves the work item's QA artifacts staged after a gate run that was not killed and whose reset did not fail.

**Non-Critical (Forward Fix)**:
- A criterion conflict reported for a finding that touches no criterion.
- A `Narrowed claim:` list that misses a hit.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-28
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.375.qa.8.qa-fix-keeps-the-contract-it-was-given.md](./task.375.qa.8.qa-fix-keeps-the-contract-it-was-given.md)
- **Gate File**: [task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml](./task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml)

### Test Coverage Summary
- **Tests Executed**: 10,145
- **Phases Verified**: 6/6
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
One low finding: a clause on line 243 about killed runs is wider than the wrapper. The medium finding from gate 7 is fixed.

## Deferred Work

- **T375-CR4-1** (LOW) — carried to gate 4 `recommendations.future` (route 2b, cycle 4): the wrapper's message and record are wrong when re-marking fails after the reset
- **T375-CR4-2** (LOW) — carried to gate 4 `recommendations.future` (route 2b, cycle 4): after a killed run, a file staged again by hand is unstaged by the next run
- **T375-CR5-1** (LOW) — carried to gate 5 `recommendations.future` (route 2b, cycle 5): the rollback check does not name the second new script (fixed in qa-fix cycle 5)
- **T375-CR8-1** (LOW) — carried to gate 8 `recommendations.future` (route 2b, cycle 8): the killed-run clause in the Testing Strategy is wider than the wrapper

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

- ✅ Acceptance criteria: 17 of 17
- ✅ QA gate 8: PASS (100/100), `task.375.qa.8.qa-fix-keeps-the-contract-it-was-given.md`
- ✅ PR review: APPROVE, `task.375.pr-review.3.qa-fix-keeps-the-contract-it-was-given.md`
- ✅ CI on PR #1103: all 6 checks green
- ✅ Security: 70 probes, none reproduced
- ✅ Docs and CHANGELOG updated

**Accepted on:** 2026-12-28. Full evidence: `task.375.dod.1.qa-fix-keeps-the-contract-it-was-given.md`.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #184, #195, #208, #216, #252 | create-task |
| 2026-12-27 | 1.1     | Review passed (9/10): Step 5a no longer passes a removed criteria section; criteria split into text and record kinds; unprovable criteria rescoped; empty-list reset test added; bundle step widened | review-task |
| 2026-12-27 |         | Status → ready-for-development | review-task |
| 2026-12-27 |         | Implemented: five qa-fix rules, the gate wrapper and the Step 5a check; status → ready-for-review | develop |
| 2026-12-27 |         | QA gate CONCERNS (80/100) — 7 medium and 4 low findings | qa-task |
| 2026-12-27 |         | QA findings fixed — cycle 1, all 11 gate findings and 2 advisory ones, 1 iteration | qa-fix |
| 2026-12-27 |         | QA gate CONCERNS (80/100) — 3 medium and 2 low findings | qa-task |
| 2026-12-27 |         | QA findings fixed — cycle 2, all 5 gate findings and 2 advisory ones, 1 iteration | qa-fix |
| 2026-12-28 |  | QA gate CONCERNS (90/100) — 1 medium and 1 low finding | qa-task |
| 2026-12-28 |  | QA findings fixed — cycle 3, both gate findings, 1 iteration | qa-fix |
| 2026-12-28 |  | QA gate PASS (100/100) — 2 low findings | qa-task |
| 2026-12-28 |  | PR review 1 findings fixed — cycle 4: the owner's approved conflict wording applied, and the plan now names both scripts; 1 iteration | qa-fix |
| 2026-12-28 |  | QA gate PASS (100/100) — 1 low finding | qa-task |
| 2026-12-28 |  | PR review 2 findings fixed — cycle 5: the 14 owner-approved edits to the work item; 1 iteration | qa-fix |
| 2026-12-28 |  | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-28 |  | QA findings fixed — cycle 6: the owner-approved corrections to the work item and criterion 9, and the wrapper reads its directory literally; 1 iteration | qa-fix |
| 2026-12-28 |  | QA gate CONCERNS (90/100) — 1 finding, partly fixed | qa-task |
| 2026-12-28 |  | QA findings fixed — cycle 7: the remaining lines that overstated or misstated what shipped, found by phrase search and a full read-only audit; 1 iteration | qa-fix |
| 2026-12-28 |  | QA gate PASS (100/100) — 1 low finding | qa-task |
| 2026-12-28 | 1.2 | DoD passed — accepted (PR #1103) | finalise |
<!-- change-log-end -->

---

## Progress Tracking

### Phase 1: Index-visible gate script
- [x] Script, test, Step 4 block

### Phase 2: Criteria check and re-read
- [x] Step 2b, post-fix re-read, template slot

### Phase 3: Approved option word for word
- [x] Step 2a, diff check, QA loop paragraph, template slot

### Phase 4: Narrowing edit list
- [x] Edit-list rule, authorised sections, Step 2.6 pointers

### Phase 5: Evidence shape and drift self-check
- [x] Step 5 rule, Step 5a block, bundle, test

### Phase 6: Records and validation
- [x] CHANGELOG, validate, bundle:check, test:remote

### Implementation Summary

Completed 2026-12-27.

**Approach.** Two rules are mechanical and have behavioural tests: the gate wrapper (`shared/resources/run-with-untracked-visible.sh`) and the Step 5a criterion check. Three are prose in `skills/qa-fix/SKILL.md` (Steps 2a, 2b and 3), held by text checks and by the replays the QA report records.

**Departures from the plan.** Step 5a's `no-criteria` answer is checked against `HEAD` with the engine's own section reader, `criteria-section.js`, not a heading pattern. Step 4's block takes the story file and the gate command as substituted inputs and refuses them unfilled. Step 5a sits at the end of Step 5, and its guard is a script, `criterion-evidence-shape.sh`, so that it can be probed (bug 7).

**Testing results.** `npm run test:remote`: 10,110 tests, 10,107 pass, 0 fail. ShellCheck, `format:check`, `bundle:check` and skill validation pass. All nine mutations in the Testing Strategy turn their test red.

**Deferred work.** The open low findings are listed under Deferred Work above. The three items under Future Improvements were out of scope from the start.

---

## References

- Observation #184 — The fast gate's link check reads the index: stage new artifacts first
- Observation #195 — qa-fix applies a reviewer finding without checking it against the success criteria; evidence drifts from a criterion
- Observation #208 — A fix approved at escalation was built as a different, narrower fix
- Observation #216 — Narrowing a claim mid-loop leaves the Expected outcome stale
- Observation #252 — qa-fix writes criterion evidence on the criterion line, which criteria-drift reads as an unapproved rewording
- **Related Skill**: `.agents/skills/qa-fix/`
- **Related Documentation**: `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, `shared/resources/criteria-drift.js`
- Observation review 2026-12-15, group T2

---

## Notes

### Important Reminders

- Edit `shared/resources/` sources, never the bundled `references/` copies. `npm run bundle` reverts a fix made only to a copy.
- `run-with-untracked-visible.sh` resets only paths it or a killed run staged, and marks intent-to-add files again. A broader reset would unstage the fix's own `git add -N` files from Step 4 (obs #56).
- QA artifacts for this task land in this directory: `task.375.qa.{n}.qa-fix-keeps-the-contract-it-was-given.md`, `task.375.bug.{n}.{name}.md` and `task.375.gate.{n}.qa-fix-keeps-the-contract-it-was-given.yml`.

### Future Improvements

- qa-fix Step 4's obs #56 `git add -N` leaves a new file's index blob empty, so a fragment link into such a file outside the work item directory reads as `no-anchor` under `doc-links.js:526`. Measured here and not changed by this task.
- Give the code-review and `/review-pr` prompts the criteria list, so a reviewer reports a suggestion that would break one (obs #195).
- A helper that writes a criterion tick and its evidence note together (obs #252).

---

**Status:** Accepted

**Next Steps**:
1. Implement according to implementation plan (`/develop-task`)
2. Mark checkboxes as completed
3. Hand off to QA when complete
