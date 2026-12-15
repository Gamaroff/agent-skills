---
id: task.383
title: "finalise 6c reads current CI on the right host"
type: task
description: "Make /finalise 6c clear its state files before any step can exit, tell an unreadable PR head from a mismatch, and check the recorded head against the PR; keep the docs-only check off machines that do not run suites; capture gate exit codes by name; and route gate future items out of the gate file at acceptance."
tags: [finalise, develop-next, observation]
category: other
status: planned
priority: Medium
created: 2026-12-15
updated: 2026-12-15
assignee:
estimated_effort_hours: 16
github_issue: 1091
---

# finalise 6c reads current CI on the right host

**Status:** Planned
**Priority:** Medium
**Category:** other
**Created:** 2026-12-15
**GitHub Issue**: [#1091](https://github.com/Gamaroff/agent-skills/issues/1091)

---

## 1. Overview

**Description**: `/finalise` Step 7 item 6c (CI reading 2) can leave a previous run's CI result on disk when it halts, prints an unreadable PR head as a head mismatch, and its later-turn reader never checks the recorded head against the PR. The docs-only check it and reading 1 start can run a full test suite on a machine the project keeps suites off. Two gates in the pipeline print no exit code of their own, so a timeout reads as a pass. And a gate's `recommendations.future` items are never moved anywhere when the work item is accepted.

**Scope**: `skills/finalise/SKILL.md` (Step 6 reading 1, Step 7 items 6 and 6c, Step 7 item 7, Step 8a), `skills/develop-next/SKILL.md` (Step 3 docs-only block and merge gate), `skills/finalise/assets/sprint-review-summary-template.md`, one new engine in `shared/resources/` that lists a gate's future items, this repository's `skills-config.yaml` comment, `docs/reference/configuration.md`, and tests.

**Key Deliverables**:

- 6c clears its result, pid and head files as its first action, retries the PR head read, and halts with "head unreadable" when the read fails. The later-turn reader checks the recorded head against the PR before it reports a result.
- Reading 1, 6c and `develop-next` Step 3 take a bound `CI_LOCAL_CHECK` input. With `no`, the docs-only engine is not run and the reading waits for CI.
- `/finalise` Step 8a and `develop-next` Step 3 run their gate with the exit code captured by name (`GATE_EXIT=`), and judge the gate by that line.
- `/finalise` lists the newest gate's `recommendations.future` items in the sprint review summary and counts them on the PR canonical comment.

**Expected Outcome**: no 6c exit leaves a result a later turn can read as this run's. An unreadable head is reported as unreadable. A project that sends suites to another machine never starts one on the laptop from a CI wait. A timed-out gate is never read as green. Every deferred gate finding is listed in a committed file when the work item is accepted.

## 2. Motivation

### Current Problems

- **Stale CI result after a halt (obs #210).** On 2026-11-29 (tinker-city, bug.178, PR #1374) `gh pr view` returned HTTP 504. `PR_HEAD` was empty, 6c halted at the head comparison, and the `rm -f` that clears the state files never ran. `.claude/state/finalise-ci-result.txt` still read `SUCCESS 710ad2a9f1cc… 8 210s TREE_EQ=`, another work item's head. The later-turn reader takes the head from `finalise-ci-head-2.txt`. When both files survive from the same earlier run they agree, and the reader would print `CI reading 2: SUCCESS` for a head this run never pushed.
- **An unreadable head reads as a mismatch (obs #210).** With `PR_HEAD` empty, 6c prints `HALT: PR head  ≠ pushed acceptance head …`. A transient forge error then looks like a real mismatch.
- **A CI wait starts a full suite locally (obs #247).** On 2026-12-10 (task 360) the 6c poll was started with `ci-tree-equivalence.js` as its last argument. That engine runs `ci.docsOnly.checkCommand` on the machine it runs on. Here that is `npm run ci:fast && npm run eval:all`, while the project's instructions send suites to the LAN server. The agent noticed after launch and stopped the poll.
- **A timeout masked as exit 0 (obs #192).** In task 329's Step 8a fast gate, `npm run test:remote` hit its 30-minute limit (exit 124). The background command ended with a trailing `echo`, so the task reported exit 0. The timeout was caught only by reading the output.
- **Deferred findings are lost at acceptance (obs #205).** Task 337's CR-6 was a gate `recommendations.future` item at gate 2 and was copied forward through gates 3, 4 and 5. `/finalise` accepted the task and nothing filed the item. It surfaced only because a user asked, and it turned out bigger than the gate said.

### Benefits of the change

- A later turn can no longer report another run's CI result as this run's.
- A transient forge error gets a retry and an accurate message instead of a false mismatch.
- The project's rule on where suites run holds for CI waits too.
- A gate's verdict comes from the gate's own exit code, never from a compound command's last step.
- Every deferred finding has a committed home that names it, and the PR comment says how many there are.

## 3. Technical Background

### Current Architecture

Every name below was grepped on `develop` at `7a6a97d2b`.

**6c, the writer block** (`skills/finalise/SKILL.md`, § `6c. **Second CI reading`):

- `skills/finalise/SKILL.md:2566` (`: "${CI_HEAD_2:?HALT: bind CI_HEAD_2 …}" "${PR_NUMBER:?…}"`) is the input guard, the block's first command.
- `skills/finalise/SKILL.md:2574` (`pr_read --pr "$PR_NUMBER" && { PR_HEAD="$PR_READ_HEAD"; … }`) reads the head once. `pr_read` (`shared/resources/pr-read.sh:81`) makes one `gh pr view` call (`pr-read.sh:108`) and has no retry. On failure it sets `PR_READ_ERROR` and returns 1.
- The merged arm can halt at `skills/finalise/SKILL.md:2585` and `:2589`. The open arm halts at `skills/finalise/SKILL.md:2595` (`|| { echo "HALT: PR head ${PR_HEAD:0:12} ≠ pushed acceptance head ${CI_HEAD_2:0:12}"; exit 1; }`), which also fires on an empty `PR_HEAD`. The missing-poll check halts at `:2620`.
- `RESULT=` and `PIDFILE=` are bound at `skills/finalise/SKILL.md:2621`–`2622`. The clear is `skills/finalise/SKILL.md:2623` (`rm -f "$RESULT" "$PIDFILE" .claude/state/finalise-ci-head-2.txt .claude/state/finalise-ci-merged.txt`). Every halt above comes before it, so every halt leaves the previous run's four files in place.
- The open arm passes the engine at `skills/finalise/SKILL.md:2598` (`POLL_ARGS=("${CI_CHECKS_1:-0}" .agents/skills/finalise/references/ci-tree-equivalence.js)`). `shared/resources/finalise-ci-poll.sh:12` documents that an absent ENGINE argument turns the docs-only rule off for that poll, and `:52` reads it as `ENGINE=${6:-}`.

**6c, the later-turn reader** (`skills/finalise/SKILL.md:2651`–`2698`): it takes `CI_HEAD_2` from `finalise-ci-head-2.txt` (`:2658`), reads the result line (`:2682`) and compares the result's sampled head with that file (`:2688`). It makes no forge read, so nothing ties the head file to the current PR.

**Reading 1** (`skills/finalise/SKILL.md:1689`–`1709`): on a `PENDING`/`NONE` rollup it runs the engine (`:1701`, `command node .agents/skills/finalise/references/ci-tree-equivalence.js`) with no opt-out.

**The engine runs the check locally.** `shared/resources/ci-tree-equivalence.js:1491` (`spawn("sh", ["-c", cfg.checkCommand], { cwd: root, … timeout: cfg.checkTimeoutSeconds * 1000, killSignal: "SIGKILL", detached: true })`), followed by `killProcessGroup` at `:1498`. This repository sets `checkCommand: "npm run ci:fast && npm run eval:all"` at `skills-config.yaml:64` and `checkTimeoutSeconds: 570` at `skills-config.yaml:67`. `docs/reference/configuration.md:467` repeats the value.

**`develop-next` Step 3** runs the same engine at `skills/develop-next/SKILL.md:629` (`if TE=$(command node .agents/skills/develop-next/references/ci-tree-equivalence.js`). Its merge gate is prose: `skills/develop-next/SKILL.md:671` (`run <qualityGateCommand> on the PR branch`) and the worktree example at `:696` (`# …run <qualityGateCommand> inside "$QG", note its exit status, then:`). No exit code is captured by name.

**Step 8a fast gate**: `skills/finalise/SKILL.md:3822` (`- Run the fast gate (develop.fastGateCommand, default npm run ci:fast) to a file; it must be green.`), under `### Step 8a: Fix-and-recheck` (`:3724`). It shows no command and no exit-code capture.

**The pattern already exists, in two places.** The QA loop's step 0a captures `GATE_EXIT=$?` and, for the background form, appends `echo "GATE_EXIT=$?" >> "$FIX_LOG"` (`shared/resources/develop-pipeline-step-5-6-qa-loop.md:1341`–`1360`). The develop loop does the same with `TEST_EXIT` (`shared/resources/develop-pipeline-step-3-develop-loop.md:292`–`299`). Both predate obs #192 (`git log -S 'echo "GATE_EXIT=$?" >> "$FIX_LOG"'` → `bdb1b5274`, 2026-10-07). `shared/resources/fast-gate-outcome.sh` classifies 124, 137 and 143 as `not-measured`. `shared/resources/tick-pr.sh:259`–`261` already captures its gate's `GATE_EXIT`, so the tick-PR merge is not in scope.

**Future items.** `skills/finalise/SKILL.md:404` lists `recommendations.future[]` as "Non-blocking improvements" among the gate fields Step 2 reads, and nothing in `/finalise` reads it again (`grep -n 'future' skills/finalise/SKILL.md` → that line only). The newest gate is already resolved in 7.6b: `skills/finalise/SKILL.md:2963` (`GATE_PATH=$(newest_numbered "{document-directory}" gate -name "${STEM}.gate.*.yml")`). The sprint review template has a free-form `## Known Limitations & Future Work` section (`skills/finalise/assets/sprint-review-summary-template.md:135`) that nothing fills from the gate. `shared/resources/gate-open-count.js` reads a gate's `top_issues:` block and refuses rather than guesses on a shape it does not read. It is the model for the new reader and is not extended: it counts a different block for a different caller.

### Population measured (obs #117, #122)

The newest gate of each task, from `git ls-files 'docs/tasks/*/task.*.gate.*.yml'`, highest gate number per task, scanned for a `  future:` key followed by at least one `    - ` item (measured 2026-12-15): **328 of 357** newest gates carry future items, and none uses a non-empty flow-style list. So the routing in Phase 4 fires on most acceptances, and the reader must handle the block style. Task 337's gate 5 (`docs/tasks/task.337.roadmap-tick-engine/task.337.gate.5.roadmap-tick-engine.yml:50`–`62`) holds four items, CR-6 among them. It is the calibration fixture.

### Decisions the tests hold (obs #156)

The seeded remedies change outcomes that existing tests pin. Each is named here and changed on purpose:

- `evals/shared/tests/finalise-6c-head-read.test.mjs:207` asserts `HALT: PR head {2}≠ pushed acceptance head` for a failed read. That literal is the defect obs #210 reports. Phase 1 changes it to the "head unreadable" message. The mismatch assertion at `:174` (`HALT: PR head 0123456789ab ≠ pushed acceptance head abcdef123456`) is kept unchanged: a real mismatch still reads as one.
- `evals/shared/tests/finalise-publish-boundary.test.mjs:669` asserts the order guard < clear < record < launch (task.309, task.310). Phase 1 moves the clear above the guard, because a guard exit with unbound inputs leaves stale files too. The assertion becomes clear < guard < record < launch. The record-before-launch property task.309 protects is kept.
- `evals/shared/tests/finalise-6c-head-read.test.mjs:41`–`43` cuts the head check from the guard to `# Bounded poll`. Once the clear moves above the guard, the new tests cut from the start of the fenced block instead. The existing cut keeps working for the tests that use it.

### A seeded remedy the evidence contradicts (obs #247)

Obs #247 offers two remedies. The first, pointing this repository's `checkCommand` at `npm run test:remote`, is **not taken**:

- The check is bounded by `checkTimeoutSeconds: 570` (`skills-config.yaml:67`), held under the 600 s tool timeout (the comment at `skills-config.yaml:65`–`66` gives the reason). A remote run syncs the tree and builds an image before the suite. Its default limit is 30 minutes (`scripts/remote-test/run.sh:103`, `TIMEOUT_MIN=30`), and the remote fast gate in obs #192 ran past 30 minutes under load. The remote `ci:fast && eval:all` time was not measured for this task (the brief forbids running suites). Even a typical run that fits in 570 s leaves no margin for the sync and image build, so the check would time out often and the docs-only rule would buy little.
- The engine kills the check with SIGKILL on its process group (`ci-tree-equivalence.js:1495`–`1498`). `scripts/remote-test/run.sh` releases its server lock from a `trap cleanup EXIT` (`run.sh:314`), which SIGKILL skips. `docs/contributing/testing-remote.md:45` says that a kill which skips the cleanup leaves the lock behind. Every timed-out check would leave a stale lock on the shared server.

The second remedy is taken, made mechanical: a bound `CI_LOCAL_CHECK` input decides whether the engine runs.

### Target Architecture

```
6c writer block
  RESULT=…; PIDFILE=…
  rm -f result pid head-2 merged          ← first, before any exit
  guard CI_HEAD_2 / PR_NUMBER
  pr_read, up to 3 attempts, 5 s apart
    read failed  → HALT "PR head unreadable after 3 attempts: <error>"
    head ≠ pushed → HALT "PR head X ≠ pushed acceptance head Y"   (unchanged)
  CI_LOCAL_CHECK=no → POLL_ARGS without the engine
  record head, launch poll

6c later-turn reader
  … result present →
    pr_read (same retry) → open: PR head must equal the recorded head
                           merged: PR merge commit must equal the recorded head
    read failed → HALT "PR head unreadable — re-run the reader"; mismatch → HALT naming both

Gate runs (8a, develop-next Step 3)
  <cmd> > LOG 2>&1; echo "GATE_EXIT=$?" >> LOG   → judge by the GATE_EXIT line
  no line / 124 / 137 / 143 → not measured: re-run, never green

Acceptance (7.6, 7.7)
  gate-future.js <newest gate> → items as JSON, or exit 1 (unreadable)
  sprint-review-summary.md § Deferred gate findings ← every item, verbatim
  PR canonical comment ← "Deferred gate findings: N — listed in sprint-review-summary.md"
```

### Important Clarifications

- `CI_LOCAL_CHECK` matters only when `ci.docsOnly.checkCommand` is set. Without a check command the engine is a cheap read and `yes` is the right value.
- With `CI_LOCAL_CHECK=no` the reading waits for real CI. In this repository that means every acceptance waits for full CI (450 s on the obs #247 run). That is the price of the rule, and it is the outcome the obs #247 run reached by hand.
- The routing in Phase 4 lists items. It does not decide whether an item needs work, and it does not create tasks or observations (see Out of Scope).
- `develop-next` has its own merge-step CI poll with its own result file (obs #210 `siblings_checked`). Whether it shares the stale-file defect is not checked here. Phase 1 changes `/finalise` only.

## 4. Scope

### In Scope

- ✅ `skills/finalise/SKILL.md`: 6c writer block and later-turn reader (Phase 1), reading 1 and 6c `CI_LOCAL_CHECK` (Phase 2), Step 8a gate capture (Phase 3), Step 7 items 6 and 7 future-item routing (Phase 4).
- ✅ `skills/develop-next/SKILL.md`: Step 3 `CI_LOCAL_CHECK` (Phase 2) and merge-gate capture (Phase 3).
- ✅ `shared/resources/gate-future.js` (new) and its test.
- ✅ `skills/finalise/assets/sprint-review-summary-template.md`: a `### Deferred gate findings` sub-section.
- ✅ `skills-config.yaml` comment at `checkCommand`, `docs/reference/configuration.md` § docs-only, `CHANGELOG.md` `[Unreleased]`.
- ✅ Tests in `evals/shared/tests/` and `shared/resources/tests/`; bundled copies regenerated by `npm run bundle`.

### Out of Scope

- ❌ Pointing `checkCommand` at `npm run test:remote` (contradicted, § 3).
- ❌ Writing an observation or a task stub per future item. The sprint review section is the queue this task builds; whether to add another is a question for the author.
- ❌ `develop-next`'s own merge-step CI poll and result file.
- ❌ Changing `pr-read.sh` itself: the retry lives at the 6c call sites, so other callers keep their one-shot read.
- ❌ The QA loop and develop loop gates: they already capture the exit code (§ 3).

## 5. Breaking Changes

None to an interface. Two behaviour changes a reader of a halt will see:

- **6c's failed-read message.** Before: `HALT: PR head  ≠ pushed acceptance head abcdef123456`. After: `HALT: PR head unreadable after 3 attempts (<PR_READ_ERROR>) — re-run 6c`. Migration: none needed. Nothing parses the message outside the test named in § 3.
- **The later-turn reader makes a forge read.** A reader run with no network now halts "unreadable" instead of reporting the file. Migration: re-run the reader when the forge answers. The halt names that step.

## 6. Implementation Plan

> Detailed implementation guide: [task.383.plan.finalise-6c-current-ci-right-host.md](task.383.plan.finalise-6c-current-ci-right-host.md)

### Phase 1: 6c clears first, retries the read, and checks the PR in the reader (Risk: Medium)

**Files**: `skills/finalise/SKILL.md`, `evals/shared/tests/finalise-6c-head-read.test.mjs`, `evals/shared/tests/finalise-publish-boundary.test.mjs`

- [ ] Move `RESULT=`, `PIDFILE=` and the `rm -f` line to the top of the 6c writer block, above the input guard.
- [ ] Read the head through `pr_read` up to 3 times, 5 s apart. When every attempt fails, halt with `HALT: PR head unreadable after 3 attempts (${PR_READ_ERROR}) — re-run 6c`. Keep the `≠` halt for a head that was read and differs.
- [ ] Record the PR number beside the head (`.claude/state/finalise-ci-pr.txt`, written with the head file and cleared with the others), because the reader is a fresh shell with no `PR_NUMBER`.
- [ ] In the later-turn reader, once `$RESULT` exists, read the PR the same way and compare. Open PR: `PR_READ_HEAD` (12-character prefix) must equal the recorded head. Merged PR: `PR_READ_MERGE_COMMIT` must equal the recorded head. Halt "unreadable" on a failed read and name both values on a mismatch.
- [ ] Update the order assertion and the failed-read assertion named in § 3; add the executed tests in § 8.

**Dependencies**: none.

### Phase 2: `CI_LOCAL_CHECK` at the three engine sites (Risk: Low)

**Files**: `skills/finalise/SKILL.md`, `skills/develop-next/SKILL.md`, `skills-config.yaml`, `docs/reference/configuration.md`

- [ ] Reading 1 (`finalise/SKILL.md:1689`) and `develop-next` Step 3 (`develop-next/SKILL.md:621`): bind `CI_LOCAL_CHECK="{yes|no}"`, refuse an unsubstituted value, and run the engine only on `yes`.
- [ ] 6c: on `no`, `POLL_ARGS=("${CI_CHECKS_1:-0}")`, with no engine argument.
- [ ] One sentence at each site: the engine runs `ci.docsOnly.checkCommand` on this machine; set `no` when the project's instructions send test suites to another machine.
- [ ] `skills-config.yaml:64` comment and `docs/reference/configuration.md:467`: say the check runs on the machine that runs the pipeline, and that this repository's agents set `CI_LOCAL_CHECK=no`.

**Dependencies**: Phase 1 (both edit the 6c block; do Phase 1 first to avoid a conflicting edit).

### Phase 3: Gate exit codes captured by name (Risk: Low)

**Files**: `skills/finalise/SKILL.md`, `skills/develop-next/SKILL.md`

- [ ] Step 8a: replace the prose at `finalise/SKILL.md:3822` with a fenced block that runs `<fastGateCommand>` to a log under `.claude/state/` with `echo "GATE_EXIT=$?" >> "$LOG"`, and a reader block that prints `GATE_EXIT=` from the log. Green is `GATE_EXIT=0` only. No line, or 124, 137 or 143, is "not measured": re-run once, never green.
- [ ] `develop-next` Step 3 merge gate (`develop-next/SKILL.md:671`, `:696`): the same two blocks for `<qualityGateCommand>`, and the HALT at `:702` reads the `GATE_EXIT` line.
- [ ] Each site states that a background task's exit code belongs to the whole compound and is not the gate's.

**Dependencies**: none.

### Phase 4: Future items routed at acceptance (Risk: Medium)

**Files**: `shared/resources/gate-future.js` (new), `shared/resources/tests/gate-future.test.mjs` (new), `skills/finalise/SKILL.md`, `skills/finalise/assets/sprint-review-summary-template.md`

- [ ] `gate-future.js <gate.yml> [--json]`: prints the `recommendations.future` items (`action`, `refs`, `remedy`) in file order. Exit 0 with `[]` when the key holds `[]` or no items. Exit 1 with nothing on stdout when the gate has no `recommendations:` block or holds a shape it does not read (a non-empty flow list). Exit 2 on a usage error.
- [ ] Step 7 item 6: run it on `GATE_PATH` and write every item, verbatim, under `### Deferred gate findings` in the sprint review summary. With no items, write `None.` On exit 1, halt naming the gate: an unread list is never written as empty.
- [ ] Step 7 item 7: add `**Deferred gate findings**: N — listed in sprint-review-summary.md § Deferred gate findings` to the canonical comment (`None` when N is 0).
- [ ] Template: add the `### Deferred gate findings` heading under `## Known Limitations & Future Work`.
- [ ] Bug mode: skip, as item 6 already does (no sprint review on a bug run).

**Dependencies**: none.

### Phase 5: Bundle, docs, gate (Risk: Low)

- [ ] `npm run bundle`; commit the regenerated `references/` copies.
- [ ] `CHANGELOG.md` `[Unreleased]` entry citing (task 383).
- [ ] `npm run validate -- skills/finalise/` and `skills/develop-next/`; fast gate through `npm run test:remote`.

**Dependencies**: Phases 1–4.

## 7. Files Summary

### Files to Modify (Core Implementation)

1. ✅ `skills/finalise/SKILL.md` — 6c writer and reader, reading 1, Step 8a, Step 7 items 6 and 7
2. ✅ `skills/develop-next/SKILL.md` — Step 3 engine block and merge gate
3. ✅ `skills/finalise/assets/sprint-review-summary-template.md` — `### Deferred gate findings`
4. ✅ `shared/resources/gate-future.js` — new reader

### Files to Modify (Tests)

5. ✅ `evals/shared/tests/finalise-6c-head-read.test.mjs` — failed-read message, stale-file tests, reader check
6. ✅ `evals/shared/tests/finalise-publish-boundary.test.mjs` — clear-first order assertion
7. ✅ `shared/resources/tests/gate-future.test.mjs` — new
8. ✅ A new `evals/shared/tests/gate-exit-capture.test.mjs` — executes the 8a and `develop-next` gate blocks

### Files to Modify (Dependencies)

9. ✅ Bundled copies under `skills/finalise/references/` and `skills/develop-next/references/`, regenerated by `npm run bundle` (never edited by hand)

### Files to Modify (Documentation)

10. ✅ `skills-config.yaml` — comment at `checkCommand`
11. ✅ `docs/reference/configuration.md` — § docs-only, where the check runs
12. ✅ `CHANGELOG.md` — `[Unreleased]`

### Files to Delete

None.

## 8. Testing Strategy

### Unit Tests

- **Scope**: `gate-future.js`, and the 6c, reading 1, 8a and `develop-next` blocks cut from the shipped `SKILL.md` and executed with stubs (the `finalise-6c-head-read.test.mjs` pattern: `ghStub`, `makeConsumerRoot`).
- **6c stale files (obs #210 item 4)**: seed `finalise-ci-result.txt`, `finalise-ci-head-2.txt`, `finalise-ci-poll.pid`, `finalise-ci-merged.txt` and `finalise-ci-pr.txt` with another run's values; make the `gh` stub fail every `pr view`; run the writer block. Assert a non-zero exit, the "unreadable" message, and that all five files are gone. Run the reader block after it and assert it halts "not recorded".
- **Guard exit clears too**: the same seed with `CI_HEAD_2` unset. Assert the guard halts and the five files are gone.
- **Retry**: a stub that fails the first `pr view` and answers the second. Assert the block passes the head check and the stub log shows two calls.
- **Reader check (control and case)**: a surviving result file and head file from another run, a PR stub whose head differs → the reader halts naming both. A PR stub whose head equals the recorded head → the reader prints `CI reading 2:` as today. A merged PR whose merge commit equals the recorded head → reader prints the merged record.
- **`CI_LOCAL_CHECK`**: with `no`, assert 6c's poll is launched with five arguments and no engine (stub `nohup`/poll), and reading 1 calls no `node`. With an unsubstituted `{yes|no}`, assert a halt.
- **Gate capture (obs #192)**: run the 8a and `develop-next` gate blocks with the command `sh -c 'exit 124'`, backgrounded the way the block says, followed by a trailing `echo`. Assert the compound exits 0 (the premise) and the reader prints `GATE_EXIT=124` and "not measured". Control: `true` → `GATE_EXIT=0`. A log with no `GATE_EXIT=` line → "not measured".
- **`gate-future.js`**: task 337 gate 5 as a fixture → four items, CR-6 among them, in file order. `future: []` → `[]`, exit 0. A gate with no `recommendations:` → exit 1, empty stdout. A non-empty flow list → exit 1. A gate whose `future:` sits under another key (not `recommendations:`) is not read as the list.
- **Step 7 item 6 routing**: run the routing block over a fixture gate with two items; assert both actions appear verbatim under `### Deferred gate findings`. Over `[]`, assert `None.`.
- **Temp directories**: every test removes its own with `t.after` (obs #137).
- **Mutations** (each must turn a named test red): move the `rm -f` back below the head check → the stale-file test; drop the retry loop → the retry test; delete the reader's PR read → the reader-check test; drop `>> "$LOG"` from the gate block → the gate-capture test; make `gate-future.js` print `[]` on an unread shape → the flow-list test.

### Integration Tests

- None beyond the executed blocks. The 6c path is exercised end-to-end the next time `/finalise` runs in this repository; record the reading-2 line there.

### Performance Tests

- None. The retry adds at most 10 s, and only on a failed read.

### Consumer Tests

- **Risk area**: consumers that never set `checkCommand`. Their `CI_LOCAL_CHECK` is `yes` and behaviour is unchanged; the `CI_LOCAL_CHECK` control test runs that path.

## 9. Success Criteria

### Functional

- [ ] 1. With stale result, head, pid, merged and PR files present and every PR read failing, the 6c writer block exits non-zero with `HALT: PR head unreadable after 3 attempts` and leaves none of the five files (Phase 1; § 8 stale-file test).
- [ ] 2. With `CI_HEAD_2` unset, the 6c block halts at the guard and leaves none of the five files (Phase 1).
- [ ] 3. A PR head that is read and differs from `CI_HEAD_2` still halts with `HALT: PR head <x> ≠ pushed acceptance head <y>` (`finalise-6c-head-read.test.mjs:174` unchanged).
- [ ] 4. One failed read followed by a good one passes the head check (Phase 1 retry).
- [ ] 5. The later-turn reader halts, naming both heads, when the recorded head differs from the PR's current head (open) or merge commit (merged), and halts "unreadable" when the PR cannot be read (Phase 1).
- [ ] 6. With `CI_LOCAL_CHECK=no`, reading 1, 6c and `develop-next` Step 3 never start `ci-tree-equivalence.js`; with `yes` they behave as today (Phase 2).
- [ ] 7. The 8a and `develop-next` gate blocks, run backgrounded on a command that exits 124 with a trailing `echo`, report `GATE_EXIT=124` and "not measured", never green (Phase 3).
- [ ] 8. `gate-future.js` on task 337 gate 5 lists four items with CR-6 among them; on an unreadable shape it exits 1 with empty stdout (Phase 4).
- [ ] 9. An accepted task's `sprint-review-summary.md` carries every `recommendations.future` action of its newest gate under `### Deferred gate findings`, and the PR canonical comment carries the count (Phase 4).

### Performance

- [ ] 10. The 6c head read takes no longer than today when the first attempt succeeds: one `pr view` call in the stub log.

### Code Quality

- [ ] 11. Each mutation in § 8 turns its named test red; the runs are recorded in the QA report.
- [ ] 12. `npm run validate -- skills/finalise/` and `npm run validate -- skills/develop-next/` pass.
- [ ] 13. `npm run bundle:check` passes and `npm run ci:fast` (through `npm run test:remote`) is green.

### Migration

- [ ] 14. `docs/reference/configuration.md` and the `skills-config.yaml` comment say where the check runs and when to set `CI_LOCAL_CHECK=no`.
- [ ] 15. `CHANGELOG.md` `[Unreleased]` cites (task 383).

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **The reader's forge read halts a healthy run.**
   - Risk: a transient error on the later turn now halts where it used to pass.
   - Probability: Low. Impact: a re-run of the reader.
   - Mitigation: the same 3-attempt retry as the writer, and a halt message that names the re-run.
2. **Moving the clear above the guard breaks the task.309/310 tests.**
   - Risk: the order assertion goes red, and a quick fix restores the old order.
   - Probability: certain on the first run. Impact: low if expected.
   - Mitigation: § 3 names the assertion and the new order; Phase 1 changes it in the same commit.
3. **The routing halts acceptance on a gate the reader cannot parse.**
   - Risk: a hand-edited gate with a flow list blocks `/finalise`.
   - Probability: Low (0 of 357 newest gates use one). Impact: a halt naming the gate.
   - Mitigation: the halt names the file and the shape; fixing the gate is a one-line edit.

### Low Risk Areas

1. **Slower acceptances in this repository** with `CI_LOCAL_CHECK=no` — every acceptance waits for CI. Accepted, see § 3.
2. **Sprint review summaries grow** with deferred items. That is the purpose.

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: 6c halts on a healthy run; the routing halts acceptance on valid gates.
- **Steps**: revert the task's merge commit on `develop`; re-run `npm run bundle`; push.
- **Validation**: the 6c tests from before this task pass.

### Partial Rollback (1-2 hours)

- **When to use**: one phase misbehaves and the others are sound.
- **Steps**: revert that phase's commits (one commit per phase), re-bundle.

### Forward Fix (< 4 hours)

- **When to use**: a message or a retry count needs tuning; a gate shape the reader refuses needs reading.
- **Approach**: fix in place with a test for the new shape.

### Rollback Triggers

- **Critical**: any 6c path reports SUCCESS for a head it did not poll; acceptance blocked on a gate that has no future items.
- **Non-critical**: wording, retry delay, a refused gate shape.

## Change Log

<!-- change-log-start -->
| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #192, #205, #210, #247 | create-task |
<!-- change-log-end -->

## Progress Tracking

- [ ] Phase 1: 6c clears first, retries the read, and checks the PR in the reader
- [ ] Phase 2: `CI_LOCAL_CHECK` at the three engine sites
- [ ] Phase 3: Gate exit codes captured by name
- [ ] Phase 4: Future items routed at acceptance
- [ ] Phase 5: Bundle, docs, gate

## References

- Observation #192 — A trailing echo masked a fast-gate timeout as exit 0
- Observation #205 — Gate future items have no route out of the gate file after acceptance
- Observation #210 — finalise 6c leaves a stale CI result when the head check halts before cleanup
- Observation #247 — finalise 6c CI poll can start a local full suite where the project sends suites to a remote server
- Observation review 2026-12-15, row T11
- Related state-file family: observations #183 and #191

## Notes

- QA report: `task.383.qa.{N}.finalise-6c-current-ci-right-host.md`
- Bug reports: `task.383.bug.{N}.{name}.md`
- Quality gate: `task.383.gate.{N}.finalise-6c-current-ci-right-host.yml` (co-located)
