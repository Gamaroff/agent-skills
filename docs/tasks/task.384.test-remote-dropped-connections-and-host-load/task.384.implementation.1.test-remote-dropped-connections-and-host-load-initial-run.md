# Implementation Report: test:remote survives dropped connections and host load

**Task**: `task.384.test-remote-dropped-connections-and-host-load.md`
**Run Number**: 1
**Started**: 2026-12-29 17:18
**Status**: In Progress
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
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.384.qa.{N}.*.md`; `task.384.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.384.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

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

---

## Completion

**Finished**: {populated at end}
**Final Status**: {Completed / Failed / Escalated}
**Branch**: {populated after Step 1}
**PR**: {populated after Step 4}
**QA Iterations**: {populated at end}
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
