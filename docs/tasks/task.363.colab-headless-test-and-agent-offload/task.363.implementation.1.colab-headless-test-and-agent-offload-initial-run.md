# Implementation Report: Headless Colab CLI test and agent offload route (test:colab)

**Task**: `task.363.colab-headless-test-and-agent-offload.md`
**Run Number**: 1
**Started**: 2026-12-10 20:05
**Status**: Completed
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
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1061: https://github.com/Gamaroff/agent-skills/pull/1061 | —                    | 2026-12-11T05:58Z |
| 5–6. qa-task / qa-fix loop | ✅ Done    | `task.363.qa.{N}.*.md`; `task.363.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 11 gates, the last PASS (100/100); PR review 3 APPROVE | —                    | 2026-12-11T17:24Z |
| 7. finalise                | ✅ Done    | `task.363.dod.{N}.*.md`; task `status: accepted`                       | DoD 1 ACCEPTED; issue #1056 closed | —                    | 2026-12-11T17:53Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | This report is the closing commit | —                    | 2026-12-11T17:55Z |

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

### Steps 4 and 5 — 2026-12-11

- Commit scope: the task directory, `AGENTS.md`, `CHANGELOG.md`, `package.json`, `docs/architecture/concepts`, `docs/contributing`, `scripts/colab`, `scripts/lib`, `scripts/remote-test`, `tests`. No out-of-scope file was committed or held.
- Two commits: `b7bb301d6` (sync helper) and `a7305f22d` (Colab route). PR #1061 opened to `develop`; state after creation: OPEN, mergeable. Read inline, not by a subagent. PR comment posted to the issue.
- PR body written inline from the known diff, not by the summariser subagent.
- GitHub board: in-review → stage-disabled (a correct outcome on this board).
- Traceability mapper skipped: the task has no Success Criteria table (they are checkboxes).

### Steps 7 and 8 — 2026-12-11

- Task completed. DoD summary: `task.363.dod.1.colab-headless-test-and-agent-offload.md`, 17 of 17 criteria pass. The security probe ran 142 cases; none got past a check and none wrote outside its sandbox.
- CI reading 1: SUCCESS @ `676ff32fc110` (5 checks). CI reading 2: SUCCESS @ `231237fe9ea3` over 5 checks after 180s.
- PR comments: canonical summary https://github.com/Gamaroff/agent-skills/pull/1061#issuecomment-7629589716; DoD body https://github.com/Gamaroff/agent-skills/pull/1061#issuecomment-7629590749.
- GitHub Issue #1056 — close: CLOSED ✅, read inline with `gh issue view`, not by a subagent. Done comment: posted. Board: done → already (the card was in Done).
- Document links in the issue already pointed at `develop`; nothing to re-point. Tracker journal: empty.
- `finalise` after a compaction: its Steps 6 to 8 were followed from the repository file, read from disk, because the loaded text was gone. The skill was loaded again at 17:54Z and is the repository's copy. Step 7 was already accepted, so it was not run a second time.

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

**Two pairs of runs on a shared session.** Made after QA cycle 1, on `be573dc61`. QA reports 2 to 9 call them runs 5 and 6, and hold their record: 06:23 → 06:26 and 06:28 → 06:31. Each pair was `--session t363-lock-check --run eval:all` and a second run on that session with `--stop`. The first run passed and stopped its VM. The second sent and stopped nothing, but Colab closed its connection before it reached the lock.

**Run 5, on the final scripts.** This is a different run from run 5 of QA reports 2 to 9. Added in QA cycle 10's fix, with the owner's go-ahead, from a clean tree at `fefa1e4e9`. Runs 1 to 4 stopped their VM by session name; since QA cycle 4 the runner stops it by endpoint.

| # | Command (`npm run test:colab -- …`) | Start → end (UTC) | Exit | Result |
| --- | --- | --- | --- | --- |
| 5 | `--run validate:all` | 16:58:03 → 17:00:56 | 0 | 129 skills passed, 0 failed. VM stopped by endpoint |

- **The stop call in run 5**, from the process list sampled five times a second: `timeout -k 10s 120 colab stop -s m-s-use1c12-2aad7hlalt4zd`. That is the endpoint, and no other stop call was seen. The run then printed `▶ stopped Colab session colab-as-feature-task-363-colab-headless-test-and-01d7cb1c-533286`, which it prints only when that call exits 0.
- **Sessions around run 5**: "No active sessions found on server" before the run, 3 seconds after it and again at 17:01:04.
- **Not covered by run 5**: `ci:fast` and the other paths that cycles 2 to 8 changed (a lost session, a replacement VM, the lock, an interrupt).

For runs 1 to 4:

- **Toolchain (every cold run):** `bootstrap: ready (node v22.23.5, npm 11.21.3, git version 2.56.1, jq-1.7, shellcheck 0.11.0, Python 3.13.18, user colabrunner uid=1001 gid=1001)`.
- **Teardown:** `colab sessions` after runs 1, 2, 3b and 4 (once 4's VM was stopped by its printed command): "No active sessions found on server". After 3a it listed one `[?]` session, which was 3b's, still running under its own file. No SSH socket was left in `/tmp`.
- **Shells and awk:** the `[zsh]`, `[gawk]` and `[mawk]` cases ran. The 2 skips are the opt-in live-network test and the BSD-only `mktemp` test; neither is about a missing tool.
- **Laptop during run 1:** 53 samples, 30 seconds apart: no local `node --test` process in any. 1-minute load: average 1.4, peak 4.17.
- **Time limit:** the tests alone took 1239 s. With about 2.5 minutes of setup taken off (run 2's total), `ci:fast` used roughly 23 of its 30 minutes.
- **Not measured on its own:** the warm bootstrap phase (target under 2 s). The whole of run 4b, with its sync and all scenarios, took 34 s. The script was timed later in a container (QA cycle 9, qa-fix).

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- **Review stamp is stale (Step 2).** The task document changed after review 2: commits `29c19a383` and `fb24efedf` record the Phase 0 probe. The document now hashes to `7989707c`, the report reviewed `2294d4f1`. The step continues by rule; a later criteria-drift check may fall back to the commit that added the report.

### QA Loop Limit Reached — 2026-12-11

The pipeline ran 5 qa-task gates and 4 qa-fix cycles without a clean PASS; the last gate's findings are unfixed.

**Final gate status**: CONCERNS
**HIGH findings per cycle**: 0, 0, 0, 0, 0
**Remaining issues** (from final gate file):

- T363-C5-1 (medium, `scripts/colab/run.sh`): when the session name points at another VM after the connection, the run gives up its claim even on a VM it made itself. That VM is neither stopped nor named.
- T363-C5-2 (low, `scripts/colab/run.sh`): the "is still running" notice prints a stop command by name, which can stop another run's VM.

**What was attempted per cycle**:

- Cycle 1: the VM lock is held for the whole run; a name lock; a claim on a replacement VM only from this run's own log.
- Cycle 2: one lock per store file; `--rm` only for plain runs; ignored files are listed safely, and nothing is sent when git fails.
- Cycle 3: nested repositories are not sent; a replacement VM without a name is listed.
- Cycle 4: the final stop goes by endpoint; `.git` is left out at any depth; the guides claim only what holds.

**Likely root cause**: the Colab CLI addresses a VM by a session name that any run can take over, so each place that stops, names or claims a VM must ask who owns it now. Cycle 4 moved the stop to the endpoint, but not the claim at line 384 and the notice at line 248.

**Third-strike files**: none

**Recommended next steps**:

1. Grant one more cycle. The stop now goes by endpoint, so the claim on a VM this run made can simply be kept, and one stop target can serve the stop, the failure message and the notice.
2. Or accept the residual. Both faults need a second creator of the same session name at the wrong moment.
3. Either way, list every use of `STOP_CMD` and `SHOULD_STOP` before the run is closed, so that no fourth site is missed.

### QA Loop Limit Reached (after the grant) — 2026-12-11

The pipeline ran 6 qa-task gates and 5 qa-fix cycles without a clean PASS; the last gate's findings are unfixed.

**Final gate status**: CONCERNS
**HIGH findings per cycle**: 0, 0, 0, 0, 0 | 0 — grant at cycle 5
**Remaining issues** (from final gate file):

- T363-C6-1 (medium, `scripts/colab/run.sh`): after a refused create under a shared name, the run stops that name, which can be another's VM by then.
- T363-C6-2 (low, `scripts/colab/run.sh`): a kept VM that lost its name while the run connected is left running with no message.
- T363-C6-3 (low, `scripts/colab/run.sh`): a run that came to own two VMs stops only one.

**What was attempted per cycle**: cycles 1 to 4 as in the entry above.

- Cycle 5: a run keeps its claim on a VM it made; one function names the stop target.

**Likely root cause**: the session name is not an identity, and the script still falls back to it. The cycle 5 sweep listed the stop and claim sites, but it took "stop by name when no endpoint is known" as given. That fallback is C6-1, and C6-2 and C6-3 are the same habit of reading a name as a VM.

**Third-strike files**: none

**Recommended next steps**:

1. Accept the residual. Each case needs a second creator of the same session name at one moment. On Linux that is only a manual `colab new` with the name of a running command.
2. File a follow-up task to replace the mechanism: under a shared name, stop only endpoints this run has recorded as its own, never a name.
3. Or grant 2 more cycles and make that change here.

### QA Loop Limit Reached (after the second grant) — 2026-12-11

The pipeline ran 8 qa-task gates and 7 qa-fix cycles without a clean PASS; the last gate's findings are unfixed.

**Final gate status**: CONCERNS
**HIGH findings per cycle**: 0, 0, 0, 0, 0, 0 | 0, 0 — last grant at cycle 6
**Remaining issues** (from final gate file):

- T363-C8-1 (medium, `scripts/colab/run.sh`): a Ctrl-C ends the `ssh` that holds the VM lock, so a second run on the same session name can be let in while the first still stops the VM.
- T363-CI-1 (medium, `tests/test-colab-runner.test.js`): one test fails on CI, where `timeout` is the uutils version. Green on the laptop and the LAN server.

**What was attempted per cycle**: cycles 1 to 5 as in the entries above.

- Cycle 6: the run keeps one list of the VMs it may stop, by endpoint.
- Cycle 7: the cleanup ignores signals; a VM that Colab does not list is never called stopped; an empty session file holds no sessions.

**Likely root cause**: the offline tests replace `ssh`, `colab` and `timeout` with stand-ins, or run them in one version only. Each of the last gates found a place where the real tool acts differently. T363-CI-1 is a side effect of cycle 7. T363-C8-1 is older and was hidden by the `ssh` stub.

**Third-strike files**: none

**Recommended next steps**:

1. Grant 2 more cycles. Both fixes are small: start the lock's `ssh` in its own process group, and make the stop independent of which `timeout` is installed. Test both with stand-ins that act like the real client and like uutils.
2. Accepting the residual as it stands does not finish the task: the red `test` job stops the final check.
3. Or fix the CI test only, and record T363-C8-1 as a known limit. It needs two runs on one session name and a Ctrl-C before the suite starts.

### QA Loop Limit Reached (after the third grant) — 2026-12-11

The pipeline completed 10 cycles. The final gate read PASS, but Step 5c returned CONCERNS with an open coverage finding on cycles 9 and 10, so the run never cleared the loop's exit gate.

**Final gate status**: PASS
**HIGH findings per cycle**: 0, 0, 0, 0, 0, 0, 0, 0 | 0, 0 — last grant at cycle 8
**Remaining issues** (from PR review 2; gate 10 has no open entry):

- PC-1 (medium, coverage, task document line 418): the criterion that a plain run stops its VM rests on live runs that stopped it by session name. Since cycle 4 the runner stops it by endpoint, and that call has no record against real Colab.
- PC-2 (low, consistency, task document line 158): the lifecycle section still describes the stop by name.
- PC-3 (low, scope, `docs/contributing/testing-remote.md`): the task document does not list this file.

Also carried, all low and about wording: T363-C10-1 to T363-C10-4.

**What was attempted per cycle**: cycles 1 to 7 as in the entries above.

- Cycle 8: the VM lock outlives a Ctrl-C; the runner tests pass with both kinds of `timeout`.
- Cycle 9: the gate read PASS; the cycle was used by PR review 1, whose five findings were fixed in the documents.

**Likely root cause**: the last live run is of cycle 1. Each later fix was tested with stand-ins for the Colab CLI, so no document edit can supply the missing evidence. Cycle 9 recorded the limit in general terms and did not check which criteria it touches.

**Third-strike files**: none

**Recommended next steps**:

1. Approve one short live plain run on this head (about 3 minutes, one CPU VM) and one more cycle. Record that the VM was stopped, and fix PC-2, PC-3 and the four wording faults in the same commit.
2. Or grant one more cycle without a live run, and write beside the criterion that the stop by endpoint has not been tried on Colab. The final check may still refuse the criterion.
3. "Accept the residual" is not available here: gate 10 has no open finding to waive, so its script would refuse.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-11

**Gate Result**: CONCERNS (80/100) — `task.363.gate.1.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 5 medium, 2 low; 1 advisory cleanup
**HIGH findings**: 0
**MEDIUM findings**: 5
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached this cycle
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- **CR-1, CR-3**: one lock on the VM from before the bootstrap until the run ends; `--stop` is armed under it.
- **CR-2**: a local lock on the session name until the run has the VM; a VM is claimed only on the run's own connection log.
- **CR-4**: the suite no longer uses exit 75, so a script's own 75 comes back unchanged.
- **CR-5**: the sync runs through `bounded`, so a signal ends it at once.
- **QA-1**: the owner approved the new wording of criterion 8 (asked 2026-12-11); the approval is in the criterion.
- **QA-2**: process list sampled each second in two live runs: `ssh`, `rsync`, `colab`, `timeout` and `bash` only, no `node`. For the QA report of cycle 2.
- **Mutations**: seven reverted in two rounds, then one more; each turned its named test red.
- **Found while fixing**: the run that made a VM could lose it to a second run and then stop it (fixed before any live run); a late `locked` answer read as success; a refused run printed the stop command of a VM in use (found live).
- **Live runs**: the owner approved two, then two more; all four are used. Colab closed the second connection both times, so the lock's refusal is proven offline only.
- **Fast gate**: `ci:fast` on the LAN server, on the committed tree: 9781 tests, 9778 pass, 0 fail, 3 skipped. An earlier green run (9780 tests) predates the last two fixes.
- **Commit**: `be573dc61`, pushed (push policy `qa-cycle`: push).
- **fix_cycle**: not supplied, derived from the gate.
- **Independent review of the fixes**: none in this step; the findings were read in-line, without an ingester subagent. Cycle 2 reviews the full diff.

### QA Cycle 2 — 2026-12-11

**Gate Result**: CONCERNS (80/100) — `task.363.gate.2.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 3 medium, 2 low; 1 advisory
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached this cycle
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

#### qa-fix (5b)

- **T363-C2-1**: the name lock is keyed on the resolved path of the session store, with the CLI's default file when no option is given.
- **T363-C2-2, T363-C2-5**: the sync refuses when git cannot list the ignored files, and escapes names that hold wildcards or line ends.
- **T363-C2-3**: `--rm` is passed only for a plain run, whose session name no other run can use.
- **T363-C2-4**: the cleanup alone decides whether this run's connection made a replacement VM, so no early exit misses it.
- **Structural move** (repeat subjects `scripts/colab/run.sh` and `scripts/lib/sync-worktree.sh`): narrow the contract for the first (`--rm` never under a shared name, one ownership check), patch for the second (two separate defects in one new helper).
- **Mutations**: seven in two rounds; each turned its named test red.
- **Behaviour change on the LAN runner**: a tree in which git does not work is now refused. Before, it was sent with every ignored file.
- **Tested offline only**: no live Colab run in this cycle; the approved ones are used.
- **Fast gate**: `ci:fast` on the LAN server: 9785 tests, 9782 pass, 0 fail, 3 skipped. The first run failed one guard (a `git` call in a new test without `maxBuffer`), fixed before the commit.
- **Commit**: `7721a852c`, pushed (push policy `qa-cycle`: push). It was first made with cycle 1's message file by mistake and amended before the push.
- **fix_cycle**: not supplied, derived from the gate.
- **Independent review of the fixes**: none in this step. Cycle 3 reviews the diff since gate 2's head.

### QA Cycle 3 — 2026-12-11

**Gate Result**: CONCERNS (90/100) — `task.363.gate.3.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 1 medium, 1 low; 1 advisory cleanup
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached this cycle
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

#### qa-fix (5b)

- **T363-C3-1**: a git repository inside this one is no longer sent at all, untracked or submodule. git cannot say what it ignores there.
- **T363-C3-2**: when the connection began to replace an expired session and the VM never got its name, the run now prints the same warning and session list as a cut-off `colab new`.
- **CR-3**: the missing space in the comment is back.
- **Structural move** (repeat subjects `scripts/lib/sync-worktree.sh` and `scripts/colab/run.sh`): narrow the contract for the first (nested repositories are out, rather than one more way to list what is in them), patch for the second (one condition on an existing warning).
- **Mutations**: three in two rounds; each turned its named test red.
- **Behaviour change on the LAN runner**: nested repositories are not sent there either.
- **Tested offline only**: no live Colab run in this cycle.
- **Fast gate**: `ci:fast` on the LAN server: 9786 tests, 9783 pass, 0 fail, 3 skipped.
- **Commit**: `ccb9f55bb`, pushed (push policy `qa-cycle`: push).
- **fix_cycle**: not supplied, derived from the gate.
- **Independent review of the fixes**: none in this step. Cycle 4 reviews the diff since gate 3's head.

### QA Cycle 4 — 2026-12-11

**Gate Result**: CONCERNS (80/100) — `task.363.gate.4.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 2 medium, 1 low; 1 advisory cleanup
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached this cycle
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 4 of 5)

#### qa-fix (5b)

- **T363-C4-1**: the final stop goes by the endpoint this run recorded, not by the session name. The name is used only for a plain run, a cut-off create, and a replacement this run's own connection made.
- **T363-C4-2**: `.git` is left out of the sync at any depth, and the guides claim only what the rule holds.
- **T363-C4-3**: the guide now says that a submodule's history is sent. Leaving it out would change a LAN runner assertion, which criterion 8 forbids; that was tried and undone.
- **Not changed**: the advisory about "already stopped" before the warning.
- **Structural move** (repeat subjects `scripts/colab/run.sh` and `scripts/lib/sync-worktree.sh`): narrow the contract for the first, scope the claim for the second.
- **Design review**: the advisor was asked before the edits, because this is the last fix the budget allows.
- **Mutations**: three in two rounds; each turned its named test red, and the stop target was tested in both directions.
- **Tested offline only**: no live Colab run in this cycle.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9787 tests, 9784 pass, 0 fail, 3 skipped.
- **Commit**: `2f73a63cc`, pushed (push policy `qa-cycle`: push).
- **Independent review of the fixes**: none in this step. Cycle 5 reviews the diff since gate 4's head.

### QA Cycle 5 — 2026-12-11

**Gate Result**: CONCERNS (90/100) — `task.363.gate.5.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 1 medium, 1 low
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached

#### qa-fix (5b), after the grant

- **Grant**: the owner chose one more cycle after the escalation. QA loop re-entry: 1 extra cycle granted, budget now 6 gates; 0 cycles run outside the loop. Re-entered at 5b.
- **T363-C5-1**: after a changed endpoint, a run gives up its claim only on a VM it attached to, or when it never learned the endpoint of the VM it made. A kept VM that ended in between is no longer reported as running.
- **T363-C5-2**: `stop_target` is the one place that names this run's VM, for the stop, its failure message and the "is still running" notice.
- **Sites checked**: every use of `STOP_CMD`, `SHOULD_STOP`, `VM_UP` and `ENDPOINT` in the script. Two uses stay by name on purpose; bug 2, iteration 4, says which.
- **Assertions moved**: three existing tests expected the name in the notice. They now expect the exact endpoint.
- **Structural move** (repeat subject `scripts/colab/run.sh`): consolidate — one function owns the stop target.
- **Design review**: the advisor was asked before the edits.
- **Mutations**: four in two rounds; each turned its named test red.
- **Known limit, written down and not fixed**: a run reads its new VM's endpoint just after the create. A second creator of the name in that moment would be taken for its own VM.
- **Tested offline only**: no live Colab run in this cycle.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9791 tests, 9788 pass, 0 fail, 3 skipped.
- **Commit**: `b6ef86c16`, pushed (push policy `qa-cycle`: push).

### QA Cycle 6 — 2026-12-11

**Gate Result**: CONCERNS (90/100) — `task.363.gate.6.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 1 medium, 2 low
**HIGH findings**: 0
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached

#### qa-fix (5b), after the second grant

- **Grant**: the owner chose "two more cycles and the lasting fix in this PR". QA loop re-entry: 2 extra cycles granted, budget now 8 gates; 0 cycles run outside the loop. Re-entered at 5b.
- **T363-C6-1, C6-2, C6-3**: the script now keeps one list of the VMs it may stop, by endpoint. The rule is written once, above the code that keeps it.
- **Structural move** (repeat subject `scripts/colab/run.sh`): narrow the contract — a VM the run cannot identify is listed for the user, never stopped by a shared name.
- **Review before the commit**: two independent read-only reviews of the uncommitted fix. The first found 8 problems, two of them new in the rewrite. The second found 2.
- **The two of the second review**: the real `ssh` never showed the run the CLI's "Creating runtime" message, so a VM made by the run's own connection was never recognised. And `colab sessions` deletes a name that one wrong list misses, so reading the list again could not bring it back. Both were hidden by test stubs that did not act like the real tools; the stubs do now, and one test runs the real `ssh` client.
- **Decision**: no third review before the commit. Gate 7 is the independent review.
- **Assertions moved**: a plain run is stopped by endpoint, not by name; a failed stop of a plain run prints the endpoint; a list that is empty just after the create no longer ends a run as "could not find", because no list is read there; a kept VM that Colab no longer lists is named with its stop command.
- **Mutations**: fourteen in the last two rounds; each turned at least one test red.
- **Known limit, written down and not fixed**: a run reads its new VM's endpoint from the CLI's session file as soon as the create ends. A second creator of the name in that moment would be taken for its own VM.
- **Tested without Colab only**: no live run in this cycle.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9797 tests, 9794 pass, 0 fail, 3 skipped.
- **Commit**: `ee8122308`, pushed (push policy `qa-cycle`: push).

### QA Cycle 7 — 2026-12-11

**Gate Result**: CONCERNS (90/100) — `task.363.gate.7.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 3 medium
**HIGH findings**: 0
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 7 of 8)

#### qa-fix (5b)

- **T363-C7-1**: the cleanup ignores signals instead of catching them, so everything it starts inherits that.
- **T363-C7-2**: after "not found" the run asks three times, then says that Colab does not list the VM and prints the stop command. It no longer says "already stopped".
- **T363-C7-3**: a session file that stays empty holds no sessions. One that is cut off is still an error.
- **Structural move** (repeat subject `scripts/colab/run.sh`): scope the claim "already stopped"; the other findings are distinct defects and were patched.
- **Review before the commit**: one independent read-only review. It found no fault in the three fixes, and two older timing defects that left a VM running with nothing printed: a first signal in the moment the run ended skipped the cleanup, and a signal during the lock handshake could hang the run. Both are fixed.
- **Decision**: its third point is recorded in bug 4 and not fixed. A plain run could also try its session name when Colab does not list the endpoint. That needs a list that lags for seconds, which nobody has seen, and the run prints the stop command.
- **Mutations**: nine; each turned a named test red. The old handshake hung in 4 of 120 timed runs, the new one in 0 of 120.
- **Assertions moved**: an empty session file is "no sessions" after three reads; a kept VM that ended is reported with "does not list".
- **Tested without Colab only**: no live run in this cycle.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9802 tests, 9799 pass, 0 fail, 3 skipped.
- **Commit**: `520d6bcd8`, pushed (push policy `qa-cycle`: push).

### QA Cycle 8 — 2026-12-11

**Gate Result**: CONCERNS (80/100) — `task.363.gate.8.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 2 medium
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — loop limit reached

#### qa-fix (5b), after the third grant

- **Grant**: the owner chose two more cycles and both fixes. QA loop re-entry: 2 extra cycles granted, budget now 10 gates; 0 cycles run outside the loop. Re-entered at 5b.
- **T363-C8-1**: the lock's `ssh` starts under `timeout 0`, which gives it a process group of its own, so a Ctrl-C no longer frees the VM.
- **T363-CI-1**: the test asserted how GNU `timeout` treats its command. It now asserts the result: each of the four commands in the cleanup that can hang is ended by `-k`.
- **Structural move** (repeat subject `scripts/colab/run.sh`): patch. The finding is a distinct defect with a one-line fix. The pattern behind the last gates is in the stand-ins, and those changed: the `ssh` stub ends on a signal as the real client does, and a `timeout` stand-in acts like uutils.
- **Checked with real tools**: the real `ssh` client over a local `sshd`, old code and new, with INT, TERM and HUP. The lock was free at the stop in all three old runs and held in all three new ones. The test file passes with GNU `timeout` and with the uutils binary of Ubuntu 26.04, 62 of 62 each.
- **Mutations**: six; each turned a named test red.
- **Assertions moved**: `stop-ignores-term` is gone; the new test for a hanging command replaces it.
- **Tested without Colab only**: no live run in this cycle.
- **Independence**: no separate review before the commit, and the findings were read inline, without the ingester. Gate 9 is the independent review.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9804 tests, 9801 pass, 0 fail, 3 skipped.
- **Commit**: `2a102882f`, pushed (push policy `qa-cycle`: push).

### QA Cycle 9 — 2026-12-11

**Gate Result**: PASS (100/100) — `task.363.gate.9.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 2 low
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: CONCERNS with an open coverage finding — `task.363.pr-review.1.colab-headless-test-and-agent-offload.md` (5 findings: 2 medium, 3 low)
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 9 with HIGH 0 for cycles 8 and 9; all 2 open findings are LOW and are carried to the gate's recommendations.future by id (T363-C9-1, T363-C9-2). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review); the review sent the work back, so Running qa-fix

#### qa-fix (5b), from the PR review

- **PC-1** (coverage): the warm bootstrap is now timed. `scripts/colab/bootstrap.sh` ran on stdin, as `run.sh` sends it, as root in a throwaway container on the LAN server: first run 1872 ms, then five repeat runs of 17, 16, 17, 18 and 23 ms, each `phase: bootstrap skipped (stamp valid)`. Control: with the stamp removed it did the full run again (577 ms). This times the script, not a Colab VM; no live run was made.
- **PC-2**: the summary now says that the last live check used `be573dc61` and that the fixes of cycles 2 to 8 were tested without Colab only.
- **PC-3**: the test count is 62, in the summary and in the PR body.
- **PC-4, PC-5**: the two changes to what `npm run test:remote` sends are named in sections 5 and 7, `CHANGELOG.md`, `docs/contributing/testing-remote.md` and the PR body.
- **Structural move**: not owed; the changes are to documents only.
- **Independence**: the findings were read inline, without the ingester. Gate 10 is the independent review.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9804 tests, 9801 pass, 0 fail, 3 skipped. The first call did not start (a mistake in the command line, exit 127); the second is this result.
- **Commit**: `30d707561`, not pushed yet (push policy `qa-review-fix`: defer). Gate 10's push carries it.

### QA Cycle 10 — 2026-12-11

**Gate Result**: PASS (100/100) — `task.363.gate.10.colab-headless-test-and-agent-offload.yml`
**Issues Found**: 4 low, all about the wording of the documents
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: CONCERNS with an open coverage finding — `task.363.pr-review.2.colab-headless-test-and-agent-offload.md` (3 findings: 1 medium, 2 low)
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 10 with HIGH 0 for cycles 9 and 10; all 4 open findings are LOW and are carried to the gate's recommendations.future by id (T363-C10-1, T363-C10-2, T363-C10-3, T363-C10-4). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Escalating — loop limit reached; the owner then granted 1 more cycle, so Running qa-fix

#### qa-fix (5b), after the fourth grant, from PR review 2 and gate 10

- **Grant**: the owner chose one live plain run and one more cycle. QA loop re-entry: 1 extra cycle granted, budget now 11 gates; 0 cycles run outside the loop. Re-entered at 5b.
- **PC-1** (coverage): one live plain run on this head. The VM was stopped by its endpoint and no session was left. Record: "Acceptance Runs", run 5. The summary of the task document now says what that run covers and what it does not.
- **PC-2**: the diagram, the lifecycle section and two test items now say that the VM is stopped by endpoint, and the Approach list names the change.
- **PC-3**: section 7 lists `docs/contributing/testing-remote.md`.
- **T363-C10-1, T363-C10-2**: section 5 names the files that were always left out, and cycles 2 to 4.
- **T363-C10-3**: the changelog names the files that are no longer sent, not whole repositories.
- **T363-C10-4**: the repeated paragraph of the LAN guide is gone; its one extra fact (nested `.git`) moved into step 2.
- **Structural move**: not owed; the changes are to documents only.
- **Independence**: the findings were read inline, without the ingester. Gate 11 is the independent review.
- **fix_cycle**: not supplied, derived from the gate.
- **Fast gate**: `ci:fast` on the LAN server: 9804 tests, 9801 pass, 0 fail, 3 skipped.
- **Commit**: `b8e3f89d8`, pushed with gate 11 (push policy `qa-review-fix`: defer).

### QA Cycle 11 — 2026-12-11

**Gate Result**: PASS (100/100) — `task.363.gate.11.colab-headless-test-and-agent-offload.yml`
**Issues Found**: none open
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (no Success Criteria table)
**PR Review**: APPROVE — `task.363.pr-review.3.colab-headless-test-and-agent-offload.md` (2 low findings, no open coverage finding). Both are fixed: PC-2 in the task document, PC-1 in "Acceptance Runs" of this report
**Loop exit**: Clean PASS gate, no open finding
**Action**: Proceeding to 5c
**Carried to 6a**: `task.363.pr-review.3.colab-headless-test-and-agent-offload.md`, `task.363.colab-headless-test-and-agent-offload.md`

---

## Completion

**Finished**: 2026-12-11 17:55
**Final Status**: Completed
**Branch**: `feature/task.363.colab-headless-test-and-agent-offload`
**PR**: https://github.com/Gamaroff/agent-skills/pull/1061
**QA Iterations**: 11
**DoD Summary**: `task.363.dod.1.colab-headless-test-and-agent-offload.md`
**Tracker debt**: none

**Completion Summary**: Implemented `npm run test:colab`, which runs a repository script on a throwaway Colab VM and exits with that script's status. It comes with a VM bootstrap script, offline tests and a guide. The worktree sync moved out of the LAN runner into `scripts/lib`, and both routes now use it. QA took 11 gates, with the owner extending the loop four times; the last gate is PASS (100/100) and PR review 3 is APPROVE. Most later cycles were about stopping the right VM and never stopping someone else's. The runner now stops a VM by its endpoint, not its name.

**Not tried on live Colab since those fixes**: a lost session, a replacement VM, the lock between two runs, and an interrupt. The last live run used `validate:all`; `ci:fast` last ran there on the Step 3 scripts.
