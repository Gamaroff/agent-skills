# Implementation Report: Headless Colab CLI test and agent offload route (test:colab)

**Task**: `task.363.colab-headless-test-and-agent-offload.md`
**Run Number**: 1
**Started**: 2026-12-10 20:05
**Status**: In Progress
**Report format**: 2

---

## Summary

Build `npm run test:colab`: a shared worktree sync helper, a Colab VM bootstrapper, a headless runner, offline guard tests and docs.

---

## Pipeline Configuration

| Setting             | Value                                                                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feature branch base | develop                                                                                                                                                           |
| PR target           | develop                                                                                                                                                           |
| qa-planning gate    | skipped (auto)                                                                                                                                                    |
| Task risk level     | medium                                                                                                                                                            |
| Pipeline mode       | standard                                                                                                                                                          |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md                      |
| Tracker Issue       | #1056 (GitHub)                                                                                                                                                    |
| Board status        | In Progress ✅                                                                                                                                                    |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.363.*` exists in git                              | Branch already existed at `fb24efedf` | —                    | 2026-12-10T20:06Z |
| 2. review-task             | ✅ Done    | `task.363.review.{N}.{name}.md` exists (or skip logged)                | Skipped — already reviewed | —                    | 2026-12-10T20:06Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline, one iteration, 22/22 boxes | —                    | 2026-12-11T05:56Z |
| 4. create-pr               | ⏳ Pending | PR URL; issue comment posted                                           |       | —                    |                 |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.363.qa.{N}.*.md`; `task.363.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.363.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-10

- Input `363` resolved as task.363 (a bare number is a task id first).
- Feature branch base: develop — source: asked
- PR target branch: develop — source: asked
- Pipeline mode: standard — source: detector (risk_level medium, 6 phases, several modules). Skips: none.
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 fan-out run inline, no subagents: the document, branch and issue were already resolved. Three lite-mode inputs read from the document.
- No earlier pipeline run: no implementation report and no lock. PR #1059 (merged) from the same branch name only filed the two task documents.
- Always-load files resolved: 3 files — coding-standards.md, tech-stack.md, source-tree.md (all present).

### Steps 1 and 2 — 2026-12-10

- Branch: `feature/task.363.colab-headless-test-and-agent-offload` was already checked out and contains `origin/develop`, so `/create-branch` and the stash were not needed.
- GitHub board: work-started → transitioned (Todo → In Progress). Priority already P2. Start comment posted.
- review-task skipped — task status is `Ready for Development` and a review report exists at `task.363.review.2.colab-headless-test-and-agent-offload.md`. Skip notice posted.
- Reviewed document committed: `stale-stamp` (see Issues Log).

### Step 3 — 2026-12-10

- Plan file found: `task.363.plan.colab-headless-test-and-agent-offload.md` — included as implementation context for /develop.
- Pre-develop surface map: 12 files identified in `scripts/`, `tests/` and `docs/contributing/`. Mapped inline, not by an Explore subagent: the plan names every file, and the originals (`scripts/remote-test/*`, `tests/test-remote-runner.test.js`, the installed `colab_cli` sources) had to be read in full anyway. No independent mapping pass ran.
- Step 3 inline — /develop not invoked: the plan names every file and function, and the surface map is recorded above.
- `tests/test-remote-runner.test.js`: the criterion said "passes unchanged". Its fixture repository now also copies `scripts/lib`, because `run.sh` sources a file from there. No assertion changed.
- `AGENTS.md` tells an agent to get the user's agreement before its first `test:colab` run, because the route spends the owner's compute units and sends all of `.git` to Google. The task did not ask for this rule.
- Mutation proofs on `scripts/colab/run.sh`, each edited in and back; the suite was 34/34 again afterwards:
  - `--run` name check removed → red: `bad arguments exit 2 before any colab, ssh or rsync call`.
  - final `exit "$STATUS"` replaced with `exit 0` → 5 red, among them `a plain run creates a VM, runs the suite, stops the VM and exits with the suite's status`.
  - an attached session always stopped → 2 red, among them `an existing session is not created, and is stopped only with --stop`.
- Fourth proof: the "still running" notice limited to a finished suite → red: `a run that ends early and leaves its VM running says how to stop it`. That notice was a defect found by an advisor read before the live runs: a `--keep` run that failed early left its VM running without saying so.
- LAN server: `npm run test:remote -- --run ci:fast --run eval:all --timeout-min 60` from this linked worktree → exit 0. It is also the live check of the extracted sync helper. It started before the notice fix; `run.sh`, its test and `testing-colab.md` changed after it and were re-run locally (35/35, ShellCheck clean, Prettier clean).
- Live Colab runs are asked for before Step 3 closes, not after QA: a defect they find changes code.
- The task reserves live Colab commands for the owner. On 2026-12-11 the owner told the agent to run the four acceptance runs itself ("Go ahead"), after being told that they use the owner's account and compute units and upload all of `.git`.
- Checked against real OpenSSH (LAN host, read-only commands), because the test stubs cannot show it: a client with `ControlMaster=no -o ProxyCommand=false` uses the open master, passes the remote status and stdin through, and exits 255 when there is no master.

- Loop audit run inline, not by a subagent (it is a count of checkboxes): status Ready for Review, 22 of 22, last commit `fb24efedf`. Nothing is committed before Step 4.
- Changelog placement checked by line number: the new entry is above the first release heading.
- Development completion comment posted to GitHub issue 1056.

---

## Acceptance Runs (live Colab, 2026-12-11)

Run from this linked worktree by the agent, with the owner's go-ahead, on the uncommitted Step 3 tree. Colab CPU VMs. Copy this section and the Phase 0 probe (in the plan) into the QA report.

| # | Command (`npm run test:colab -- …`) | Start → end (UTC) | Exit | Result |
| --- | --- | --- | --- | --- |
| 1 | `--run ci:fast` | 05:19:54 → 05:45:57 | 0 | 9777 tests: 9775 pass, 0 fail, 2 skipped. Temp-leak ratchet ok. VM stopped |
| 2 | `--run eval:develop-next`, with a temporary failing test added | 05:45:59 → 05:48:28 | 1 | 1 fail of 247: `1001 !== 0` (the test claimed the uid is 0). VM stopped |
| 3a | `--colab-config a.json --session t363-a --run validate:all` | 05:48:30 → 05:51:18 | 0 | 129 skills passed. VM stopped |
| 3b | `--colab-config b.json --session t363-b --run eval:all`, at the same time as 3a | 05:48:30 → 05:51:27 | 0 | All scenarios passed. VM stopped |
| 4a | `--keep --run validate:all` | 05:51:30 → 05:54:21 | 0 | VM left running; the run printed its stop command |
| 4b | `--keep --run eval:all`, same VM | 05:54:23 → 05:54:57 | 0 | `phase: bootstrap skipped (stamp valid)`, `phase: npm ci skipped (package-lock.json unchanged)` |

- **Toolchain (every cold run):** `bootstrap: ready (node v22.23.5, npm 11.21.3, git version 2.56.1, jq-1.7, shellcheck 0.11.0, Python 3.13.18, user colabrunner uid=1001 gid=1001)`.
- **Teardown:** `colab sessions` after runs 1, 2, 3b and 4 (once 4's VM was stopped by its printed command): "No active sessions found on server". After 3a it listed one `[?]` session, which was 3b's, still running under its own file. No SSH socket was left in `/tmp`.
- **Shells and awk:** the `[zsh]`, `[gawk]` and `[mawk]` cases ran. The 2 skips are the opt-in live-network test and the BSD-only `mktemp` test; neither is about a missing tool.
- **Laptop during run 1:** 53 samples, 30 seconds apart: no local `node --test` process in any. 1-minute load: average 1.4, peak 4.17.
- **Time limit:** the tests alone took 1239 s. With about 2.5 minutes of setup taken off (run 2's total), `ci:fast` used roughly 23 of its 30 minutes.
- **Not measured on its own:** the warm bootstrap phase (target under 2 s). The whole of run 4b, with its sync and all scenarios, took 34 s.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Review stamp is stale (Step 2).** The task document changed after review 2: commits `29c19a383` and `fb24efedf` record the Phase 0 probe. The document now hashes to `7989707c`, the report reviewed `2294d4f1`. The step continues by rule; a later criteria-drift check may fall back to the commit that added the report.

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
**Tracker debt**: {populated after Step 7}
