---
id: task.372
title: "review-bug stale pre-pass diffs the files a bug names"
type: task
description: "When a bug report names files, review-bug's stale scan first lists the commits that changed them since the report was filed, and reads those diffs before it answers `unknown`."
tags: [review-bug, observation]
category: other
status: accepted
priority: Medium
created: 2026-12-15
updated: 2026-12-15
completed_date: 2026-12-15
pr_number: 1083
assignee:
estimated_effort_hours: 4
github_issue: 1082
---

# review-bug stale pre-pass diffs the files a bug names

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.372.review.1.review-bug-stale-pre-pass-diffs-named-files.md` implemented 2026-12-15
**Priority:** Medium
**Category:** other
**Created:** 2026-12-15
**GitHub Issue**: [#1082](https://github.com/Gamaroff/agent-skills/issues/1082)

---

## 1. Overview

**Description**: Give `review-bug`'s already-fixed pre-pass (Agent B) a deterministic first look: the commits that changed the bug's named files since the bug was filed. Today Agent B reads the current code and guesses. When it cannot tell, it answers `reproduces: unknown`, and an already-fixed bug passes as READY TO FIX.

**Scope**: one new engine in `shared/resources/` that answers "has the code a bug names moved since the bug was filed?", a change to Agent B's prompt and to `review-bug` Phase 1.5 so the engine runs first and its output is an input to Agent B, and tests.

**Key Deliverables**:

- `shared/resources/bug-moved-since.js`: given a bug file, prints the baseline it used, the tracked files the bug names, and the commits that changed those files since the baseline, as JSON.
- `review-bug` Phase 1.5 runs it before dispatching the pre-pass and passes its output to Agent B as `{MOVED_SINCE}`.
- Agent B reads the listed commits' diffs first. A commit that changes the failing code is concrete `found_at` evidence.

**Expected Outcome**: a bug like bug.28, already fixed by a commit to the file it names, is reported as likely stale at Step 2, not found stale by a reproduction run at Step 3.

## 2. Motivation

### Current Problems

- **bug.28 (2026-12-15)**: the bug named `tests/test-colab-runner.test.js` and was filed in commit `62ac735db`. Commit `aa7fcba67` (task 369) fixed both failing tests before `/develop-next` picked the bug. Agent B returned `reproduces: unknown`, the review said READY TO FIX, and the pipeline opened issue #1080, pushed a branch and posted a work-started comment. It halted at Step 3, after a server-container run and a manual `git diff`, all for a bug that was already fixed (observation #254).
- **bug.16 (obs #220)**: the same outcome earlier. A STALE bug got an issue and a card move before anyone found it was fixed. Step 2b now defers tracker writes until the review passes, which limits the damage. It does nothing to make the review catch the stale bug.
- Agent B is told to do "static reading only" of the current code. Nothing tells it to ask whether the code changed since the report, and that is the cheapest question there is.

### Benefits of the change

- A one-command lookup replaces a reproduction run as the first stale check.
- The evidence is a commit sha and its diff, which a reader can check, not a model's judgement of the current code.
- Fewer issues, branches and comments created for bugs that are already fixed.

## 3. Technical Background

### Current Architecture

- `skills/review-bug/SKILL.md:56` (`## Phase 1.5: Pre-pass (2 Parallel Explore Subagents)`) dispatches Agent A (duplicate) and Agent B (stale) in parallel. Agent B is described at `skills/review-bug/SKILL.md:61` (`- **Agent B — Already-fixed / stale scan**`).
- The prompt lives at `skills/review-bug/references/review-bug-prepass-prompts.md` (§ `## Agent B — Already-fixed / stale scan`). It is a source file of the skill, not a bundled copy: there is no `shared/resources/review-bug-prepass-prompts.md` (`git ls-files shared/resources | grep -i prepass` lists only the story and task prompts and `prepass-axes.js`). Its inputs are `{BUG_FILE}`, `{SUMMARY}` and `{RELATED_FILES}`. It returns `reproduces: likely | unlikely | unknown` plus `found_at`, `evidence` and `confidence`.
- The verdict rules that consume Agent B are in the same file (§ `## Consumption (in review-bug)`): `unlikely` with confidence high or medium and a concrete `found_at` → Critical, likely already fixed → STALE. **This task does not change those rules.**
- `shared/resources/criteria-drift.js:291` (`function reportCommit(report, p)`) already finds a file's add commit with `git log --diff-filter=A --format=%H -- <file>`, taking the last line. It is not exported (`module.exports = { diffCriteria, run }`, `criteria-drift.js:428`) and serves review-report drift. The new engine uses the same git idiom for a different job and sits beside it. Exporting a 10-line helper from an unrelated engine would couple the two.
- `shared/resources/bug-doc.js` reads a bug's fields across both document shapes (`readBugFields`, `bug-doc.js:297`). The new engine reads `created` through it (`splitFrontmatter`, `parseBugHeaderBlock` and `readBugFields`, all exported at `bug-doc.js:664`), not with its own regex.

### Population measured (obs #122)

Over `git ls-files 'docs/bugs/bug.*/bug.[0-9]*.md' 'docs/tasks/*/task.*.bug.*.md'`, excluding implementation, review and DoD files (573 files, measured 2026-12-15):

- 27 have a `**Related Files**` line.
- 102 contain a backticked 7–40-character hex string (a commit sha, or something that looks like one).
- 81 have a `created:` frontmatter field.
- 6 use the word "baseline".

A baseline read from a named sha or the word "baseline" would cover a handful of reports and misread the rest, because a sha in a bug report is as likely to be the fix or a reference as a baseline. So the engine does **not** parse named shas. It takes the baseline from the bug file's own history, which every committed bug has: the commit that added the file. For an uncommitted bug, where `review-bug` runs on a freshly written report, it falls back to the `created` date (`git log --since=<date>T00:00:00`). The files are every backticked token in the report that, with any `:N` line anchor removed, equals a tracked file. That reads `**Related Files**`, Evidence and the Reproduction Steps alike, with no heading-specific parser.

### Calibration on the known case

Run by hand on 2026-12-15 against `develop` at `4d27cac3f`:

```
$ git log --diff-filter=A --format=%h -- docs/bugs/bug.28.*/bug.28.colab-runner-tests-red-on-lan-server.md | tail -1
62ac735db
$ git log --oneline 62ac735db..4d27cac3f -- tests/test-colab-runner.test.js
aa7fcba67 fix(task.369): qa-fix cycle 4 — PR review findings (#1074)
```

The lookup returns exactly the fixing commit. The test suite (§ 8) carries this as a fixture, and a negative control: a bug whose files did not change since filing returns no commits.

### Target Architecture

```
review-bug Phase 1.5
  ├─ command node references/bug-moved-since.js --file {BUG_FILE} --json   → MOVED_SINCE
  ├─ Agent A (duplicate)         unchanged
  └─ Agent B (stale)             reads {MOVED_SINCE} first:
        commits listed → read each diff at the lines the bug names
            a commit that changes the failing code → reproduces: unlikely, found_at = <sha> <file:line>
            commits that touch other lines        → continue the static read as today
        no commits / engine failed → static read as today
```

The engine never decides the verdict. It supplies evidence, and Agent B and the unchanged Consumption rules decide.

### Important Clarifications

- "Moved" means "a commit changed a named file since the baseline". It does not mean "fixed". A commit that touched other lines of the file is not evidence, which is why Agent B reads the diffs.
- `git log <baseline>..HEAD` lists commits reachable from HEAD and not from the baseline. A fix merged on another branch that HEAD has not taken is invisible. That is correct: the review judges the branch it runs on.

## 4. Scope

### In Scope

- ✅ New engine `shared/resources/bug-moved-since.js` and its test `shared/resources/tests/bug-moved-since.test.mjs`.
- ✅ `skills/review-bug/references/review-bug-prepass-prompts.md`: a `{MOVED_SINCE}` variable and the Agent B instructions to read it first.
- ✅ `skills/review-bug/SKILL.md` Phase 1.5: run the engine before the dispatch, and how to treat a failure.
- ✅ The bundled copy `skills/review-bug/references/bug-moved-since.js` (and any closure it pulls in), regenerated by `npm run bundle`.
- ✅ `CHANGELOG.md` `[Unreleased]` entry.

### Out of Scope

- ❌ Changing the Consumption rules or the STALE threshold. The engine adds evidence, the verdict rules stay.
- ❌ `review-story` / `review-task` pre-passes: they have no already-fixed axis (obs #254 `siblings_checked`).
- ❌ Running tests or reproducing the bug inside the review: Agent B stays read-only.
- ❌ Parsing shas named in the bug body as a baseline (see § 3, population).

## 5. Breaking Changes

None — API stable. The prompt gains an input. A run without it (the engine failed or is missing) behaves as today.

## 6. Implementation Plan

> Detailed implementation guide: [task.372.plan.review-bug-stale-pre-pass-diffs-named-files.md](task.372.plan.review-bug-stale-pre-pass-diffs-named-files.md)

### Phase 1: The engine (Risk: Low)

**Files**: `shared/resources/bug-moved-since.js`, `shared/resources/tests/bug-moved-since.test.mjs`

- [x] CLI `--file <bug> [--head <ref>] --json`. Exit codes and `reason` follow the `tracker-comment.js` contract: 0 for `moved`, `unmoved` and `no-files`; 1 for `no-baseline`, `shallow` and `git-failed`; 2 for usage.
- [x] Shallow guard, first: when `git rev-parse --is-shallow-repository` prints `true`, answer `shallow` (exit 1). In a shallow clone `git log --diff-filter=A` names the shallow boundary as the file's add commit and exits 0, so the baseline would be wrong and look right (review 1, C3: a depth-2 clone named boundary `c03` as the add commit of a file added in `c01`).
- [x] Baseline: the file's add commit on `<head>` (`git log <head> --diff-filter=A --format=%H -- <file>`, last line), source `add-commit`. When the file is untracked or has no add commit, use `created` from `bug-doc.js`, source `created-date`. With neither, the answer is `no-baseline`.
- [x] Files: one `git ls-files` call builds the set of tracked files. Take every backticked token in the bug body, strip a trailing `:N` or `:N-M` line anchor, and keep it only when it **equals** a tracked file. De-duplicate in document order. Directories, globs and `.` never match: `git ls-files --error-unmatch` accepts all three, which is why it is not used (review 1, C1: it accepted `shared/resources` (609 files) and `.` (the whole repository)). The bug file itself and its own directory are excluded. None found → `no-files`.
- [x] Commits: `git log --format=%H%x09%s <baseline>..<head> -- <files>`, or for the date fallback `git log --format=%H%x09%s --since=<date>T00:00:00 <head> -- <files>`. Each commit carries the named files it touched. A non-empty list → `moved`; an empty one → `unmoved`. The `T00:00:00` is required: git reads a bare `--since=<date>` as that date at the current clock time, so it drops commits made earlier that day (review 1, C2).

### Phase 2: Wire it into review-bug (Risk: Low)

**Files**: `skills/review-bug/SKILL.md`, `skills/review-bug/references/review-bug-prepass-prompts.md`

- [x] Phase 1.5 runs `command node .agents/skills/review-bug/references/bug-moved-since.js --file "{BUG_FILE}" --json` before the dispatch, and binds the JSON to `{MOVED_SINCE}`. A non-zero exit is logged, and `{MOVED_SINCE}` is `unavailable: <reason>`. The pre-pass still runs.
- [x] Agent B's prompt: a `{MOVED_SINCE}` variable, and a first step: for each listed commit, `git show <sha> -- <file>`, and decide whether it changes the code path where Expected and Actual diverge. One that does → `reproduces: unlikely`, `found_at: "<sha> <file:line>"`, confidence high or medium. Commits that touch other lines are noted in `evidence` and the static read continues.
- [x] The Consumption section is unchanged.

### Phase 3: Bundle, docs, gate (Risk: Low)

- [x] `npm run bundle`, then `npm run bundle:check` clean.
- [x] `npm run validate -- skills/review-bug/` (required when a skill is touched, `coding-standards.md`).
- [x] `CHANGELOG.md` `[Unreleased]` entry.
- [x] `CI=true npm run test:remote` green on the LAN server.

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `shared/resources/bug-moved-since.js` (new): the lookup engine.
2. ✅ `skills/review-bug/SKILL.md`: Phase 1.5 runs the engine.
3. ✅ `skills/review-bug/references/review-bug-prepass-prompts.md`: the Agent B input and first step.

### Files to Modify (Tests)

4. ✅ `shared/resources/tests/bug-moved-since.test.mjs` (new): already run by the `shared/resources/tests` glob in `package.json`.
5. ✅ `skills/review-bug/tests/review-bug.test.js`: the prompt names `{MOVED_SINCE}` and SKILL.md names the engine (wiring only; the behaviour is held by item 4).

### Files to Modify (Dependencies)

6. ✅ `skills/review-bug/references/bug-moved-since.js` and any `bug-doc.js` closure: generated by `npm run bundle`, committed.

### Files to Modify (Documentation)

7. ✅ `CHANGELOG.md`.

### Files to Delete

None.

## 8. Testing Strategy

### Unit Tests

- **Scope**: the engine, against throwaway git repositories made with `mkdtemp` and removed in `t.after` (the `scripts/test-tmpdir.mjs` rule).
- **Cases**:
  - `moved`: a bug file names `src/a.js` and is committed. A later commit changes `src/a.js`. The answer is `moved` and lists exactly that commit.
  - Control, `unmoved`: same, but the later commit changes `src/b.js`, which the bug does not name. The answer is `unmoved` with no commits.
  - Control, before the baseline: a commit to `src/a.js` before the bug was filed is not listed.
  - `created-date` fallback: the bug file is untracked with `created:` set. A commit after that date is listed, and the baseline source is `created-date`.
  - `created-date`, same day: a commit dated 00:30 on the `created` date itself is listed, whatever the time the test runs (holds the `T00:00:00`).
  - `no-baseline`: untracked with no `created` → exit 1.
  - `shallow`: a `git clone --depth 1` of the fixture repository → `shallow`, exit 1.
  - `no-files`: backticked tokens that are not tracked paths (`npm test`, `aa7fcba67`) → `no-files`, exit 0.
  - Directory, glob and `.` tokens (`src`, `src/*.js`, `.`) are not named files: with only those, the answer is `no-files`.
  - A line-anchored token `src/a.js:3` (and `src/a.js:3-5`) counts as `src/a.js`.
  - The bug file's own path in backticks is not counted as a named file.
  - Header-only bug (no YAML frontmatter, `**Created**:` line): the date fallback reads it through `bug-doc.js`.
- **Command**: `command node --test shared/resources/tests/bug-moved-since.test.mjs`
- **Mutation proof**: replace the `<baseline>..<head>` range with `<head>` alone, and the before-the-baseline control goes red. Drop the path filter, and the `unmoved` control goes red. Remove the `T00:00:00`, and the same-day case goes red when the suite runs after 00:30. Record all three in the QA report.

### Integration Tests

- The bug.28 calibration in § 3, run on the real repository at a pinned ref (`--head 4d27cac3f`), lists `aa7fcba67`. CI checks out full history (`.github/workflows/test.yml:18`, `fetch-depth: 0`), so the pinned ref is reachable there. The test skips, saying so, when `git cat-file -e 4d27cac3f` fails (a shallow local clone).

### Performance Tests

- Not applicable: a handful of git calls per review (shallow check, file list, add commit, range, one `diff-tree` per listed commit).

### Consumer Tests

- `npm run bundle:check` confirms the bundled copy matches its source.

## 9. Success Criteria

### Functional

- [ ] `bug-moved-since.js` answers `moved` with exactly the changing commit, `unmoved` for a change to an unnamed file, and never lists a commit from before the baseline (the unit tests in § 8).
- [ ] An uncommitted bug uses its `created` date from local midnight, and the output names the baseline source.
- [ ] Only exact tracked files count as named files: directories, globs and `.` are ignored, and a `file:N` token counts as `file` (the unit tests in § 8).
- [ ] A shallow clone answers `shallow` with exit 1 (the unit test in § 8).
- [ ] `review-bug` Phase 1.5 runs the engine before the dispatch, and Agent B's prompt takes `{MOVED_SINCE}` and reads the listed diffs first.
- [ ] An engine failure leaves the pre-pass running as it does today.
- [ ] The Consumption rules are unchanged (`git diff` on that section is empty).

### Performance

- [ ] Not applicable: no performance bound is set (see § 8 Performance Tests).

### Code Quality

- [ ] All three mutations in § 8 turn a test red, recorded in the QA report.
- [ ] `npm run bundle:check` clean; `npm run validate -- skills/review-bug/` clean; `prettier --check` on the changed `.js` and `.mjs` files (`.prettierignore` excludes `*.md`).
- [ ] `CI=true npm run test:remote` green on the LAN server, counts recorded in the QA report.

### Migration

- [ ] `CHANGELOG.md` `[Unreleased]` entry.
- [ ] No consumer action needed.

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **Agent B over-trusts a listed commit**
   - Risk: a commit that touched the named file elsewhere is read as the fix, and a live bug is called STALE.
   - Probability: Medium. Impact: a real bug is closed unfixed.
   - Mitigation: the prompt requires the diff to change the code path where Expected and Actual diverge, and to name it in `found_at`. A STALE verdict halts the pipeline for a human, never closes the bug.

### Low Risk Areas

1. **Add commit is not the real baseline**: a report written hours after the failing runs has a later baseline, and a fix in between is missed. The engine answers `unmoved`, which is today's behaviour.
2. **Shallow clones**: in a shallow checkout, git names the shallow boundary as the add commit and exits 0, which would give a wrong baseline. The engine checks `git rev-parse --is-shallow-repository` first and answers `shallow` (exit 1), and review-bug proceeds as today.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: review-bug errors on every run, or the engine marks live bugs STALE.
- **Steps**: revert the merge commit on `develop`; `npm run bundle`; push.
- **Validation**: `npm run bundle:check` clean; `skills/review-bug/tests` pass.

### Partial Rollback (1-2 hours)

- Revert Phase 2 alone (the SKILL.md and prompt edits). The engine stays, unused.

### Forward Fix (< 4 hours)

- Prompt wording problems are fixed forward in the prompt file.

### Rollback Triggers

- Critical: a live bug halted as STALE because of a commit that did not touch the failing code.
- Non-critical: noisy commit lists on frequently edited files (fixed forward).

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-15
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.372.qa.3.review-bug-stale-pre-pass-diffs-named-files.md](./task.372.qa.3.review-bug-stale-pre-pass-diffs-named-files.md)
- **Gate File**: [task.372.gate.3.review-bug-stale-pre-pass-diffs-named-files.yml](./task.372.gate.3.review-bug-stale-pre-pass-diffs-named-files.yml)

### Test Coverage Summary
- **Tests Executed**: 35 (unit + wiring); LAN gate 9962 (9959 pass, 0 fail, 3 skipped)
- **Phases Verified**: 12/12
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Cycle 2's fixes (T372-QA-4 literal pathspecs, T372-QA-5 add commit by bug identity) hold, and each guard is mutation-proven (4/4 covered). The scoped re-review found one low cleanup (the N+1 diff-tree, already carried) and no bugs.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.372.qa.3.review-bug-stale-pre-pass-diffs-named-files.md`
**Gate File**: `task.372.gate.3.review-bug-stale-pre-pass-diffs-named-files.yml`
**Gate Status**: ✅ PASS
**Quality Score**: 100/100 (3 QA cycles)
**PR Review**: `task.372.pr-review.1.review-bug-stale-pre-pass-diffs-named-files.md` — APPROVE

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 13/13 met (engine behaviour by `bug-moved-since.test.mjs`, review-bug wiring by `review-bug.test.js`, both in the per-PR `npm test` lane)
✅ **PR:** #1083, CI green on `220c94469` (6 checks)
✅ **Documentation:** CHANGELOG `[Unreleased]` cites `(task 372)`, and the review-bug SKILL.md Phase 1.5 and pre-pass prompt describe `{MOVED_SINCE}`
✅ **Security Review:** ✅ PASS. The `--head` ref guard was probed with 27 cases: 0 reproduced, 0 escaped
✅ **Compliance Review:** NOT_APPLICABLE (internal tooling)

**Task marked as ACCEPTED on:** 2026-12-15

**Detailed Verification Log:** See `task.372.dod.1.review-bug-stale-pre-pass-diffs-named-files.md` for complete verification evidence and timestamps.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observation #254 | create-task |
| 2026-12-15 | 1.1     | Review 1 (6/10 → fixed): exact tracked-file match with `:N` stripped, `--since` from local midnight, `shallow` refusal, add commit on `<head>`, validate step, criteria corrected | review-task |
| 2026-12-15 |         | Status → ready-for-development | review-task |
| 2026-12-15 |         | Implemented — 9 files (2 new engine/test, 2 bundled copies), 18 tests; status → ready-for-review | develop |
| 2026-12-15 |         | QA gate PASS (100/100) — 3 open LOW findings | qa-task |
| 2026-12-15 |         | QA findings fixed (T372-QA-1..3: diff-tree `-z`, add commit with `--follow`, `--head` refuses `@{`) — 3 tests added, 1 iteration | qa-fix |
| 2026-12-15 |         | QA gate CONCERNS (80/100) — 2 MEDIUM findings | qa-task |
| 2026-12-15 |         | QA findings fixed (T372-QA-4: literal pathspecs; T372-QA-5: add commit by bug identity, not `--follow`) — 4 tests added, 1 iteration | qa-fix |
| 2026-12-15 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-15 | 1.2 | DoD passed — accepted (PR #1083) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: The engine
- [x] Phase 2: Wire it into review-bug
- [x] Phase 3: Bundle, docs, gate

## References

- Observation #254 — review-bug stale pre-pass should diff named files since the bug's baseline commit
- `docs/bugs/bug.28.colab-runner-tests-red-on-lan-server/` — the motivating run
- Observation #220 — bug.16, an earlier stale bug that reached the tracker

## Notes

- QA report: `task.372.qa.{N}.review-bug-stale-pre-pass-diffs-named-files.md`
- Bug reports: `task.372.bug.{N}.{name}.md`
- Quality gate: `task.372.gate.{N}.review-bug-stale-pre-pass-diffs-named-files.yml` (co-located)
