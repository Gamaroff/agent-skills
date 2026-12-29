---
id: task.392
title: "Small fixes: bug template, overflow stop, lint scope, commit message"
type: task
description: "Fix four independent small defects, one phase and one commit each: the QA skills' bug report template, the finalise re-run's overflow kill, the relationship lint's rule D window, and commit-changes reusing a stale message file."
tags: [qa-task, qa-story, finalise, relationship-lint, develop, commit-changes, observation]
category: refactoring
status: planned
priority: Medium
created: 2026-12-29
updated: 2026-12-29
assignee:
estimated_effort_hours: 8
github_issue: 1113
---

# Technical Task: Small fixes: bug template, overflow stop, lint scope, commit message

**Status:** Planned
**GitHub Issue**: [#1113](https://github.com/Gamaroff/agent-skills/issues/1113)

## 1. Overview

Four small defects, each seen in a real run or found in the code and logged as an observation (260, 268, 269 and 271). They share no code. They are one task because each is too small to carry a pipeline run of its own. Each phase is one commit, so any one fix can be reverted alone.

**Scope**:

- **Phase 1:** `qa-task` and `qa-story` use the `create-bug-report` template instead of their own copies.
- **Phase 2:** the finalise re-run stops an over-long output with SIGTERM, a grace period, then SIGKILL, as a timeout does.
- **Phase 3:** the relationship lint's rule D pairs a floor only with a loop in the same `test()` block.
- **Phase 4:** `commit-changes` cannot commit from a message file left by an earlier commit.

The Phase 3 lint answers **honest mistakes** in test files, not an author working against it.

## 2. Motivation

### Current Problems

1. **QA bug reports cannot be closed** (obs #260). On task 373, seven bug reports had a 3-column Status History. `status-history.js` refused all seven at finalise (`width-mismatch`), and each was edited by hand. `qa-task`'s inline bug block has no Status History section, so the agent made one up.
2. **A stopped re-run can leave a test suite running** (obs #268). When a command's output passes the size limit, the finalise re-run sends SIGKILL at once. A suite in its own process group is not reached. Reproduced on 2026-12-29 (§ 3).
3. **The lint pairs unrelated tests** (obs #269). On task 387, rule D paired a floor in one test with a loop in the next, and the fast gate failed on correct code.
4. **A commit repeated the previous message** (obs #271). The message file's write was refused, the commit ran in the same parallel batch on the old file, and `f5cb7e4a5` repeats the subject and body of `ee523958e`. It was already pushed.

### Benefits

1. Bug reports written during QA close at finalise without hand edits.
2. A re-run stopped for size leaves no suite and no per-run directory behind.
3. Authors no longer move tests around to satisfy the lint.
4. A failed message write stops the commit instead of repeating the last one.

## 3. Technical Background

Current-state names were grepped on `develop` at `40207b9c7` (2026-12-29). Where line numbers have moved, search for the identifier.

### Phase 1: the bug report template (obs #260)

- The canonical template is `skills/create-bug-report/assets/bug-report-template.md`. Its Status History has 4 columns, which match `COLUMNS` in `shared/resources/status-history.js:39` (`Date`, `Status`, `Changed By`, `Notes`).
- `skills/qa-task/SKILL.md:1294` (*"Bug Report Structure:"*, under Step 9) holds its own block with **no** Status History section. The skill never names the template.
- `skills/qa-story/SKILL.md:2884` (*"Template Location"*) names `docs/templates/bug-report-template.md`, **which does not exist** (`docs/templates/` holds only `epic-template.md`). The block after it (`:2888`, *"Required Bug Report Sections"*) is a second copy. Its table has the right 4 columns.

**Target.** Both skills cite `.agents/skills/create-bug-report/assets/bug-report-template.md` and drop their inline blocks. Each states the 4-column header in one line, as a fallback where `create-bug-report` is not installed. Restating the block would keep three copies of one shape.

### Phase 2: the overflow stop (obs #268)

- `spawnCheck` (`shared/resources/ci-tree-equivalence.js:1334`) stops a timed-out check with `stopProcessGroup` (`:1286`): SIGTERM, up to `STOP_GRACE_MS` (`:1277`), then SIGKILL.
- `shared/resources/finalise-rerun-at-head.js:663` (`onSpawn`) watches the output size and calls `killProcessGroup(child.pid)` (`:667`), an immediate SIGKILL. It is the only caller of `onSpawn`.
- `:685` sets `const stopped = Boolean(overBound && r.signal)`, and `exit_code` is `r.status` whenever it is a number.

**Reproduced** (2026-12-29): a check running `scripts/test-tmpdir.mjs -- sh suite.sh`, where the suite wrote 200 000 bytes and then slept, under `--max-output-bytes 1000`. The record read `stopped_for_size: true`. The suite's leader was still running after the engine returned, and its `agent-skills-test-*` directory was left behind.

**A trap in the obvious fix.** With SIGTERM, a check that traps it can exit 0. Run on 2026-12-29: `sh -c 'exec sh trap.sh'` with `trap 'exit 0' TERM`, sent SIGTERM, gives `status 0, signal null`. Line `:685` would then record a stopped command as a **pass**. The fix must record that the engine stopped a running command, not infer it from the signal.

**Existing mechanisms:** `stopProcessGroup` and `killProcessGroup`. The new stop **replaces** the watch's use of the second with the first. The sweep `killProcessGroup(r.pid)` after the command returns stays.

### Phase 3: rule D's window (obs #269)

- `ruleD` (`tests/lib/relationship-assertion-lint.js:427`) reads `src.slice(g.index, g.index + 4000)` (`:440`) after a floor `assert.ok(x.length >= N, …)`. It takes the first `for (const … of [` there, whatever block it is in.
- Confirmed on 2026-12-29: a floor in one `test()` and a loop in the next gives one rule D finding.
- The same pairing exists in the tree now: `evals/shared/tests/probes-executed-population.test.mjs:164` carries an `allow` comment for a floor whose loop is two tests later. With the window bounded, that finding is gone and the comment is stale.

**Target.** End the window at the end of the `test()` or `it()` call that holds the floor. A floor outside any test keeps the 4000-character window. The end of the innermost `{}` block is not used: a floor inside an `if` would lose a loop in the same test.

**Tried in a scratch copy:** `lint.analyze` over `git ls-files "*.test.js" "*.test.mjs"` differed from today on that one file only. The six historical fixtures and two survivors gave the same rules, and `instance-4` stayed rule D.

### Phase 4: the message file (obs #271)

- `skills/commit-changes/SKILL.md:123` (step 6, *"Write the commit message"*) says nothing about message files. Its only multi-line advice is `git commit -v` (`:131`), which an agent cannot drive.
- `git grep -n "commit -F" -- 'skills/*/SKILL.md' 'shared/resources/*.md'` finds no canonical rule.

**Target.** Step 6 gives one block that commits from a message file and removes it on success, plus two rules: a new path for every message, and the commit in a later call than the write.

## 4. Scope

### In Scope

✅ Phase 1: both QA skills cite the template; a test holds the citation.
✅ Phase 2: `spawnCheck` hands its stop to `onSpawn`; the re-run uses it and records the stop.
✅ Phase 3: rule D bounded by the enclosing test; the stale `allow` comment removed.
✅ Phase 4: the message-file block and rules in `commit-changes`.

### Out of Scope

❌ **Making `status-history.js` accept 3 columns.** Its refusal is deliberate (obs #99).
❌ **Changing the grace period**, or what `stopProcessGroup` cannot reach (a `setsid` descendant).
❌ **The docs-only check in `ci-tree-equivalence.js`** (`run`). It has no stop on a condition of its own.
❌ **Pairing a floor at module level with a loop by scope.** It keeps the 4000-character window. A floor in one test with its loop in another is no longer flagged: an accepted limit of the lint.
❌ **A hook that blocks `git commit -F` in a parallel batch.** No skill can see how calls are batched.

## 5. Breaking Changes

No API breaks. `onSpawn` gains a second argument, which its one caller takes. Behaviour a consumer can see:

- **Phase 2.** A check stopped for size can now take up to 5 s longer to return. A check that handles SIGTERM and exits is still recorded as stopped, with no exit code. Nothing to change.

## 6. Implementation Plan

> Detailed implementation guide: [task.392.plan.small-fixes-from-the-12-29-review.md](task.392.plan.small-fixes-from-the-12-29-review.md)

### Phase 1: QA skills use the bug report template (obs #260)

**Risk Level**: Low. **Dependencies**: none.

**Files**: `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `tests/qa-bug-report-template.test.js` (new)

- [ ] In `qa-task` Step 9, replace the "Bug Report Structure" block with a citation of the template and the 4-column header line.
- [ ] In `qa-story` Step 3, fix the template path and replace the inline block the same way.
- [ ] Add the test: each skill cites a template that exists and whose table matches `COLUMNS`, and holds no inline bug block.

### Phase 2: The overflow stop uses the timeout's sequence (obs #268)

**Risk Level**: Medium. A wrong record could read as a pass. **Dependencies**: none.

**Files**: `shared/resources/ci-tree-equivalence.js`, `shared/resources/finalise-rerun-at-head.js`, `shared/resources/tests/finalise-rerun-at-head.test.mjs`, bundled copies (regenerated)

- [ ] Pass `onSpawn` a `stop()` that clears the timeout timer and starts `stopProcessGroup` once.
- [ ] Call `stop()` from the size watch, and record whether the command was still running at that moment.
- [ ] Record such a run as `stopped_for_size: true` with `exit_code: null`, whatever status it exits with.
- [ ] Add the two tests (wrapper suite; a check that traps SIGTERM and exits 0).
- [ ] Run `npm run bundle`.

### Phase 3: Rule D stops at the end of the test block (obs #269)

**Risk Level**: Low. **Dependencies**: none.

**Files**: `tests/lib/relationship-assertion-lint.js`, `tests/relationship-assertion-lint.test.js`, `evals/shared/tests/probes-executed-population.test.mjs`

- [ ] Bound rule D's window, and the loop body it reads, by the enclosing `test()`/`it()` call.
- [ ] Add cases: two tests give no finding; a floor inside an `if` in the same test still gives one.
- [ ] Remove the stale `allow` comment at `probes-executed-population.test.mjs:164`.

### Phase 4: commit-changes consumes its message file (obs #271)

**Risk Level**: Low. **Dependencies**: none.

**Files**: `skills/commit-changes/SKILL.md`, `shared/resources/tests/commit-changes-message-file.test.mjs` (new)

- [ ] Add the `commit-message-file` block and the two rules to step 6.
- [ ] Add the test that runs the shipped block twice, with the second write missing.

## 7. Files Summary

### Core Implementation

1. ✅ `skills/qa-task/SKILL.md` - Phase 1
2. ✅ `skills/qa-story/SKILL.md` - Phase 1
3. ✅ `shared/resources/ci-tree-equivalence.js` - Phase 2: the stop handed to `onSpawn`
4. ✅ `shared/resources/finalise-rerun-at-head.js` - Phase 2: the watch and the record
5. ✅ `tests/lib/relationship-assertion-lint.js` - Phase 3
6. ✅ `skills/commit-changes/SKILL.md` - Phase 4
7. ✅ `skills/*/references/` copies of the two engines - regenerated by `npm run bundle`, never hand-edited

### Tests

8. ✅ `tests/qa-bug-report-template.test.js` (new, `tests/*.test.js` glob)
9. ✅ `shared/resources/tests/finalise-rerun-at-head.test.mjs` (`shared/resources/tests/*.test.mjs` glob)
10. ✅ `tests/relationship-assertion-lint.test.js`
11. ✅ `evals/shared/tests/probes-executed-population.test.mjs` - comment removal only
12. ✅ `shared/resources/tests/commit-changes-message-file.test.mjs` (new, same glob as 9)

### Documentation

13. ✅ `CHANGELOG.md` - one entry per phase, under Unreleased

## 8. Testing Strategy

### Unit Tests

- [ ] **Phase 1**: red today for `qa-task` (no citation) and `qa-story` (dead path).
- [ ] **Phase 2, wrapper suite**: red today. After the run, the suite's leader is dead and no `agent-skills-test-*` directory is left.
- [ ] **Phase 2, trap**: a check that traps SIGTERM and exits 0 is recorded `stopped_for_size: true`, `exit_code: null`. It passes today (SIGKILL) and goes red if the stop changes without the record.
- [ ] **Phase 3**: the two-test case is red today. The existing rule D cases and `instance-4` stay green.
- [ ] **Phase 4**: the first run commits message A and removes the file. The second run, with nothing written, exits non-zero and `HEAD` does not move. Runs under bash, and zsh where present.

**Command**: `npm run test:remote`. Single file: `node --test <file>`.

### Integration Tests

None needed. `npm run bundle:check` covers the bundled copies.

### Mutation proof

Revert each core line alone and confirm its test goes red. Record the results in the QA report:

- the template citation (Phase 1);
- `stop()` back to `killProcessGroup`, and separately the still-running record (Phase 2);
- the block-end bound (Phase 3);
- `&& rm` (Phase 4).

## 9. Success Criteria

### Functional

- [ ] A bug report written from the template that `qa-task` or `qa-story` cites is accepted by `status-history.js --set-status`.
- [ ] A re-run stopped for size leaves no suite running that the TMPDIR wrapper started.
- [ ] A command stopped for size is never recorded with an exit code, including one that traps SIGTERM and exits 0.
- [ ] Rule D does not pair a floor with a loop in a different `test()` block.
- [ ] The `commit-message-file` block does not commit when its message file was not written since the last commit through it.

### Performance

- [ ] A stopped check returns as soon as its group is empty; it waits the full grace only for a member that ignores SIGTERM.
- [ ] A command within its output limit is run and recorded as today.

### Code Quality

- [ ] `npm run test:remote` passes with `CI=true`.
- [ ] Each mutation above turns its test red (QA report).
- [ ] `npm run bundle:check` is clean.
- [ ] `npm run validate -- skills/qa-task/`, `npm run validate -- skills/qa-story/` and `npm run validate -- skills/commit-changes/` pass.

### Documentation

- [ ] `CHANGELOG.md` has one entry per phase.
- [ ] The `spawnCheck` comment names the caller's stop beside the timeout and the forwarded signal.

## 10. Risk Assessment

| Level | Risk (phase) | Probability / impact | Mitigation |
| --- | --- | --- | --- |
| High | A stopped command reads as passed (2) | Medium without the record / finalise accepts a command it cut off | Record the stop when it is issued; the trap test. A command that ends by itself inside the 20 ms poll reads as stopped, the safe side. |
| Medium | A check that ignores SIGTERM keeps writing during the grace (2) | Low / up to 5 s of extra bytes in an unnamed temporary file | The saved output is still cut at the limit. |
| Medium | The bounded window misses a real under-enumeration (3) | Low / minor | The fixtures, the in-`if` case, the fallback outside a test. |
| Low | An agent commits another way and skips the block (4) | Medium / minor | The rule sits in step 6, where the message is written. |
| Low | A dropped inline field had a reader (1) | Low / minor | `git grep` finds no parser for `Found By` or `Date Found`. |

## 11. Rollback Plan

- **Immediate (< 1 hour).** Trigger: a re-run records an exit code for a command it stopped, or does not return. `git revert` the phase commit; for Phase 2 also run `npm run bundle`. Verify with the phase's test file and `npm run bundle:check`.
- **Partial.** Revert only the failing phase (none depends on another) and reopen its observation with `observation-log.js set-status --id <n> --status open`.
- **Forward fix.** For a missed case, such as another test-call spelling in Phase 3, add it to the test and widen the fix.

<!-- change-log-start -->
## Change Log

| Date       | Version | Description                                              | Author      |
| ---------- | ------- | -------------------------------------------------------- | ----------- |
| 2026-12-29 | 1.0     | Initial draft — cut from observations #260, #268, #269, #271 | create-task |
<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1: bug report template
- [ ] Phase 2: overflow stop
- [ ] Phase 3: rule D window
- [ ] Phase 4: message file

## References

- Observation #260 — qa-task bug reports get a Status History table that status-history.js cannot close
- Observation #268 — finalise re-run's output-overflow kill still uses an immediate SIGKILL
- Observation #269 — relationship-assertion lint rule D pairs a floor with a loop in another test
- Observation #271 — Commit ran on a stale message file because its write failed in the same parallel batch

## Notes

- **Ordering.** No phase depends on an unmerged task. Tasks 378, 381, 388–391 and 393 (planned) also name `qa-task/SKILL.md` or `qa-story/SKILL.md`; none replaces the bug block. Task 393 adds a rule under `qa-story`'s "When to Create Bug Reports", just above it, and cites `qa-task`'s obs #215 paragraph, which Phase 1 keeps. Either order works; the later one merges `develop` first.
- QA will create `task.392.qa.{N}.small-fixes-from-the-12-29-review.md`, any `task.392.bug.{N}.{name}.md`, and `task.392.gate.{N}.small-fixes-from-the-12-29-review.yml`.
