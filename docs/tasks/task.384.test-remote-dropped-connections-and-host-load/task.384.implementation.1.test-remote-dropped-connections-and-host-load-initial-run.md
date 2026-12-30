# Implementation Report: test:remote survives dropped connections and host load

**Task**: `task.384.test-remote-dropped-connections-and-host-load.md`
**Run Number**: 1
**Started**: 2026-12-29 17:18
**Status**: Completed
**Report format**: 2

---

## Summary

First pipeline run for task 384: make `npm run test:remote` survive a dropped ssh connection and a busy host, and fix three load-sensitive tests.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | not set                                                                    |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | In Progress ✅ (issue #1090; `gh-stage.js` answered `transitioned`)        |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.384.*` exists in git                              | Branch created at `c506ec1bf`, pushed | — | 2026-12-29T17:18Z |
| 2. review-task             | ✅ Done    | `task.384.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT, 9/10 after 2 critical and 8 important fixes; committed `79a8f34b3` | — | 2026-12-29T17:25Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Built inline; `ci:fast` 10204 pass, 0 fail, five runs in a row; `push-held` not reproduced | — | 2026-12-29T23:15Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1115: https://github.com/Gamaroff/agent-skills/pull/1115 | — | 2026-12-29T23:16Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.384.qa.{N}.*.md`; `task.384.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 7 QA cycles (2 granted); gate 7 PASS; PR review APPROVE | — | 2026-12-30T15:22Z |
| 7. finalise                | ✅ Done    | `task.384.dod.{N}.*.md`; task `status: accepted`                       | DoD 1 accepted, AC 20/20; `d7f800847`; #1090 closed, card Done | — | 2026-12-30T16:23Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | This report | — | 2026-12-30T16:23Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent.
>
> `Completed (UTC)` is the moment the step's row went `✅`.

---

## Decisions Log

### Pipeline Startup — 2026-12-29

- Run started by `/develop-next` (unattended) with `--defaults`; roadmap row T384, Phase 33.
- Feature branch base: develop — source: recommended
- PR target branch: develop — source: recommended
- Mode: standard — source: detector (risk_level absent, 6 phases, more than one module)
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline: no resolver, tracker-poller or lite-mode subagents were dispatched; the inputs were read from the document and `skills-config.yaml`.
- Always-load files resolved: 3 files — from `devLoadAlwaysFiles`.
- Branch `feature/task.384.test-remote-dropped-connections-and-host-load` created from develop and pushed.
- work-started: comment posted to #1090; board moved; Priority already `P2 Medium`.

### Step 2 — review-task

- Report: `task.384.review.1.test-remote-dropped-connections-and-host-load.md`. Output format, "apply all critical + important fixes" and "Yes, fixes complete" were auto-answered.
- Pre-pass: two Explore agents (architecture `aligned`, codebase `not-implemented`).
- Tracker key unchanged (#1090). Review outcome comment skipped — review-task reported `posted`.
- `commit-reviewed-doc.sh`: `committed` (`79a8f34b3`). The plan fixes are uncommitted and go with the implementation.

### Step 3 — develop

- Plan file found: `task.384.plan.test-remote-dropped-connections-and-host-load.md` — included as implementation context for /develop.
- Pre-develop surface map: built inline, no Explore subagent: `run.sh`, `lockctl.sh`, the runner suite, `ci-tree-equivalence.js` and its test, `push-held.sh` and its tests, `skills/finalise/SKILL.md` Step 6, `observation-log.js`, the remote guide.
- Step 3 inline — /develop not invoked: the reviewed plan states the changes file by file, and the same session had just read every file it touches.
- This entry was written after implementation had started, not before it.
- `shared/resources/tests/finalise-gaps-path.test.mjs` picked the lock block by `--skill finalise`, which the new observation block also carries. Its needle now names `advance-pipeline-lock.sh`.
- Loop audit counted inline (one pass, no Explore subagent): 6 of 6 phases checked, status Ready for Review.
- Two boxes stay unchecked, both for the `push-held` flake: the failure could not be reproduced, so no fix or mutation exists.
- Development completion comment posted to github issue 1090.

### Step 4 — create-pr

- PR #1115 to `develop`, head `dc1af10a1`, state OPEN (read with `gh pr view`; no poller subagent).
- The PR body was written inline, not by the summariser subagent: this session wrote the diff.
- Commit first taken with a stale message file; amended before the first push.
- GitHub board: in-review → stage-disabled.
- `SCOPE_PATHS`: the task directory, `CHANGELOG.md`, `docs/contributing`, `evals/shared/tests`, `scripts/remote-test`, `shared/resources/tests`, `skills/finalise`, `skills/finalise/references`, `tests`. No file held, no leak.

### Steps 5–6 — QA loop

- 2026-12-30: the owner approved amending criterion #8 to "not reproducible; guard kept". Key deliverable 4 and § 4 Scope narrowed to match; `description`, the Overview paragraph and Motivation were not edited.
- Cycle 2 push deferred: red fast gate (2 attempts used).
- 2026-12-30: QA loop re-entry: 2 extra cycles granted by the owner ("grant and fix") at the loop-limit escalation; 0 cycles run outside the loop. Re-entering at 5b: fix first.

### Step 7 — finalise

- DoD summary: `task.384.dod.1.test-remote-dropped-connections-and-host-load.md` — accepted.
- The first AC pass failed criteria #3, #10 and #12: their wall-clock figures dated from `780bc1209`, before a later non-docs change. They were retaken on `9c8fa5bed`, committed (`3581a245e`) and re-judged by a fresh agent: all pass.
- CI reading 1: SUCCESS @ `9c8fa5bed427`; CI reading 2: SUCCESS (tree-equivalent to `9c8fa5bed427`) @ `d7f800847ba7`. The acceptance commit's own CI finished later: 6/6 SUCCESS (read 2026-12-30T16:23Z).
- PR canonical summary: https://github.com/Gamaroff/agent-skills/pull/1115#issuecomment-8227178855
- DoD body posted to PR: https://github.com/Gamaroff/agent-skills/pull/1115#issuecomment-8227194882
- Issue close: #1090 CLOSED. Board: already Done. Document link already pointed to `develop`.
- Bug-registry stage: `not-a-general-bug` (run after the acceptance commit; it writes nothing for a task).
- Task completed. Tracker debt: none.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

### Step 3 — problems found while building (2026-12-29)

- First `ci:fast` run: 10197 pass, 1 fail. A wall-clock assertion in the new runner test lacked the load-sensitive marker. Marked and listed in `traps.md`.
- A runner killed alone left its heartbeat writer alive, which kept the server run going. The writer now exits with its parent.
- Live kill check: with the host saturated (load 14–23, another repository's tests), the container outlived the killed client by about 5.5 minutes and `--reclaim` exited 21. Docker was too busy to finish the kill; the cause is not proven. On the same host a small probe container was gone 5–8 s after its client was killed. Fixed one weakness the check pointed at: the watchdog gave up when the `docker run` client had died with the container still there.
- Live load gate: after a busy reading, one unanswered sample ran anyway. It now keeps waiting.

### Step 3 — measurements on the server (to copy into the QA report)

- Frozen client (`kill -STOP` of the ssh process, 2026-12-29 20:15): container gone after 105 s with the 120 s default, watchdog line on the server's output, lock released, exit 137, load lines printed.
- `--reclaim` live (20:59): removed a dead run's lock on this laptop, exit 0.
- Load gate live: waited from load 14–23 down, with the other containers listed.
- `push-held says what is the remote`: 20/20 pass at load 13.6–21.1 (20 `yes` processes), 26.3 s inside today's full suite against 25.6 s alone. Not reproduced, so `push-held.sh` is unchanged.
- SEC-1 and SEC-1b: 20/20 pass at load about 21.5. Mutation (no group kill on a signal): both SEC-1b cases fail at the 15 s deadline.
- Kill and reclaim, repeated on an idle host (2026-12-29 21:42): container gone 1 s after `kill -9` of ssh and runner, `watchdog.log` line written, `--reclaim` exit 0, no lock or container left; the next run took the same lock and reached its sync.
- Pre-sync overhead, five interleaved pairs old/new in seconds: 2.12/2.37, 2.59/2.73, 2.56/2.56, 2.96/608.74, 2.12/2.06; median 2.56/2.56. Pair 4's new run waited at the load gate; kept, not dropped. 1-minute load beside the pairs: 7.66, 7.77, 7.87, 5.41, 5.38.
- Five consecutive `ci:fast` runs (runs 4–8, one tree): each exit 0, 10204 pass, 3 skipped; load before 22.10, 1.18, 0.75, 1.25, 0.95. Runs 1 and 3 ended 124 at the 30-minute limit, with no failing test in their logs, as load rose from 3.7 to 18.6 and from 5.7 to 22.1. The old runner has the same limit and CPU priority.
- `push-held` beside run 3: 20/20 pass, load 3.8–35.2.
- SEC test times on an idle laptop, three runs each way: SEC-1 1.06–1.07 s on both `develop` and the branch; SEC-1b 0.19–0.28 s.
- Mutations, each red on its named test: watchdog's `docker kill`; watcher reading stdin; `reclaim`'s second token check; `--reclaim`'s host comparison; at-threshold treated as below; the Phase 5 open-entry check; the writer's parent check; the run waiting on the writer; the end-of-run container check; the watcher's retry; busy-then-silent.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-30
**Gate Result**: FAIL
**Issues Found**: 5 — watchdog stops the next run's container (CR-1); secret scan red (false positive); criteria #8, #11, #12 reworded
**HIGH findings**: 1
**MEDIUM findings**: 4
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

Fixed 5 of 5 in `bf5c7dbba` (pushed). Watchdog: `--cidfile`, kill only while this run's container exists (kill stays by name, criterion #4). `gitleaks:allow` on `run.sh:263`. Criteria #8/#11/#12 restored. Server suite 10206 pass, 0 fail, 3 skipped; frozen client gone after 114 s. Changes-requested signal: stage-disabled. The findings ingester and codebase-mapping subagents were not dispatched: this session wrote the findings and had read the file. Cycle 1's "runner exit 0" was a check-script error; corrected to 137 in QA report 1.

### QA Cycle 2 — 2026-12-30
**Gate Result**: CONCERNS
**Issues Found**: 7 — left container not retried (C2-CR-1); container check stale after load wait (C2-CR-2); kill waits behind load read (C2-CR-4); finalise test fails with TMPDIR under home (C2-CR-6); CI test job lost its runner; criterion #8 not met; measurements and mutations not at this head
**HIGH findings**: 0
**MEDIUM findings**: 6
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)

Fixed the three runner faults (C2-CR-1, CR-2, CR-4) and the finalise eval test (CR-6), each mutation-proven. No code change for the lost CI runner. Criterion #8 amended by the owner. Narrowing residue: `remote-run.sh`, `run.sh` (repeat subject). Move: consolidate for `remote-run.sh` (one bounded stop routine); patch for `run.sh` (two separate ordering faults). The findings ingester and codebase-mapping subagents were not dispatched: this session wrote the findings and had read the files.

Fast gate: red twice on the server, so the commit is held, not pushed. Run 1: 10209 pass, 1 fail — a wall-clock assertion in a new test, then removed. Run 2: 10210 pass, 1 fail — `tests/test-clean-checkout.test.js` took 31.5 s against its own 20 s budget (load-sensitive; the file is not in this diff; 13/13 pass alone in 3.7 s here).

### QA Cycle 3 — 2026-12-30
**Gate Result**: CONCERNS
**Issues Found**: 5 — runner tests inherit TEST_REMOTE settings (C3-CR-1); load poll's docker ps unbounded (C3-CR-2); read-timeout guard never true (C3-CR-3); CI not run on this head; measurements open
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

#### qa-fix (5b)

Fixed C3-CR-1, C3-CR-2, C3-CR-3; commit `12876ecd3`, pushed with cycle 2's `829229533`. Server fast gate green: 10213 pass, 0 fail, 3 skipped, after four load-wait checks (18.21, 16.29, 36.20, 18.57 on 8 cores) and a run at 7.86. Route: repeat-subject check named `run.sh` and the task document; `run.sh` consolidated to one bounded load read, the document finding is missing measurements (patch). Behaviour change: a load read with no answer in 20 s counts as busy. Findings read inline from the gate, no ingester subagent (already in context). Open for cycle 4: T384-CI-2, T384-MEAS-1, bugs 7 and 9.

### QA Cycle 4 — 2026-12-30
**Gate Result**: CONCERNS
**Issues Found**: 2 — a server too slow to finish the SSH handshake is run on, not waited for (C4-CR-1); criteria #3, #7, #11, #12 not measured on this head
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5)

#### qa-fix (5b)

Fixed C4-CR-1 (bug 10), and gave the container check the same bound; commit `b587b043c`, pushed. Server fast gate green: 10215 pass, 0 fail, 3 skipped. Route: repeat-subject check named `run.sh` and the task document; `run.sh` consolidated to one bounded read for both callers, the document finding is missing measurements (patch). Findings read inline from the gate, no ingester subagent. Open for cycle 5: T384-MEAS-1.

### QA Cycle 5 — 2026-12-30
**Gate Result**: CONCERNS
**Issues Found**: 2 — a docker daemon slower than 20 s ends the run before the load wait (C5-CR-1, introduced by cycle 4); a signal right after the check starts leaves it running (T384-SEC1B-1, same engine code on `develop`)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached

---

### QA Loop Limit Reached — 2026-12-30

The pipeline ran 5 qa-task gates and 4 qa-fix cycles without a clean PASS; the last gate's findings are unfixed.

**Final gate status**: CONCERNS (90/100)
**HIGH findings per cycle**: 1, 0, 0, 0, 0 — flat from cycle 2 onward
**Remaining issues** (from `task.384.gate.5.…yml`):

- A docker daemon slower than 20 s ends the run with exit 1 before the load wait; medium; `scripts/remote-test/run.sh` (bug 11). Criterion #1 fails.
- A signal between the check's spawn and the handlers leaves the check running; medium; `shared/resources/ci-tree-equivalence.js` (bug 12). Criterion #7 fails, 18 of 20.

**What was attempted per cycle**:

- Cycle 1: the watchdog stops only its own container; 5 of 5 fixed.
- Cycle 2: left container retried, check repeated, load read bounded, criterion #8 amended; 5 of 7 fixed.
- Cycle 3: load reads bounded, runner tests ignore the caller's settings; 3 of 5 fixed.
- Cycle 4: a slow handshake is waited for, the container check bounded; 1 of 2 fixed. That bound introduced C5-CR-1.
- Cycle 5: review only. Every measured criterion taken on `b587b043c`.

**Likely root cause**: each server read got its own bound and its own handling of a timeout, so each fix left one caller treating a timeout differently. The signal race is separate and older; the loaded runs found it.

**Third-strike files**: none

**Recommended next steps**:

1. Grant 2 cycles. Treat a timed-out container check as a busy server sharing the load wait, and install the engine's signal handlers before the spawn with a delayed-spawn test.
2. Then take every measured criterion again (#3, #7, #10, #11, #12): both fixes change code, so today's figures stop counting. Today they took about 3 hours of server time.
3. Accepting the residual instead waives the gate only. Criteria #1 and #7 still fail at finalise unless the owner amends them.

#### qa-fix after the grant (cycle 5) — 2026-12-30

**Fixes Applied**: a container check the bound ends is a busy host that shares the load wait and ends 75, with at most three waits under the lock (bug 11); the CI-equivalence check installs its signal handlers before the spawn, held by `SEC-1c` (bug 12). Narrowing residue: `run.sh` (repeat subject), move: consolidate.
**Commit**: `780bc1209`, pushed.
**Gate**: full `ci:fast` on the server, 10222 pass, 0 fail, 3 skipped. The run before it failed on the new test's hardcoded timeout (fixed) and once on `runProbeSpec … background write` (load, untouched here, 3 of 3 alone). One earlier run was stopped by Claude Code for low laptop memory; its lock was cleared with `--reclaim`, the first real use of that option.

### QA Cycle 6 — 2026-12-30

**Gate Result**: PASS
**Issues Found**: 2 low — after one container-check wait, a load that fails for a reason other than the time bound ends 75 instead of running anyway (C6-CR-1, introduced by cycle 5); one stale sentence in `testing-remote.md` (C6-CR-2)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: CONCERNS — 13 findings, 1 of them coverage (`task.384.pr-review.1`)
**Loop exit**: n/a — this exit not taken
**Action**: gate 6 committed (`5b6507ecc`), handed to 5c with its two low findings open; the open coverage finding returns the run to qa-fix. The user directed: fix the sentence, leave C6-CR-1 recorded.

Two background measurement runs were stopped by Claude Code for low laptop memory and carried on from the last finished step. The user asked for the other session's Android emulator to be closed once; it was.

#### qa-fix after the PR review (cycle 6) — 2026-12-30

**Fixes Applied**: all 13 review findings. PC-1 by amending criterion #6 (user chose "Amend the criterion"); PC-2 to PC-13 by document edits, one of them a citation in `skills/finalise/SKILL.md`.
**Narrowing residue**: `scripts/remote-test/run.sh` (repeat subject). **Move**: waive — C6-CR-1 stays recorded, as the user directed; it errs on the side of not running.
**Gate**: full `ci:fast` on the server, 10222 pass, 0 fail, 3 skipped.

### QA Cycle 7 — 2026-12-30

**Gate**: PASS (100/100) — `task.384.gate.7`, head `8428f24b7`, 0 open. C6-CR-1 moved to future work, as the user directed.
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — 1 low documentation finding, fixed at 5c (`task.384.pr-review.2`)
**Loop exit**: n/a — this exit not taken
**Action**: Proceeding to 5c

---

## Completion

**Finished**: 2026-12-30T16:23Z
**Final Status**: Completed
**Branch**: `feature/task.384.test-remote-dropped-connections-and-host-load`
**PR**: https://github.com/Gamaroff/agent-skills/pull/1115
**QA Iterations**: 7
**DoD Summary**: `task.384.dod.1.test-remote-dropped-connections-and-host-load.md` — accepted
**Tracker debt**: none

### Completion Summary

Implemented: the remote runner now survives a dropped ssh connection (a server-side watchdog stops the orphaned container, `--reclaim` removes a dead run's lock), waits for a busy host before it starts, and three load-sensitive tests are fixed or marked. QA took 7 cycles, two of them granted by the owner after the loop limit. Notable decisions: criterion #8 amended to "not reproducible; guard kept" (the `push-held` flake never reproduced), criterion #6 amended after the PR review, and C6-CR-1 left as a recorded known limit.
