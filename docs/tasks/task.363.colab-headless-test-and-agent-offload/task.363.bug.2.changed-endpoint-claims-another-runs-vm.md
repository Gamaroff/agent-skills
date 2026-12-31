# Bug Report: Task 363 - A changed endpoint claims another run's VM

**Task**: [Link](./task.363.colab-headless-test-and-agent-offload.md)
**Bug ID**: TASK-363-BUG-2
**Severity**: MEDIUM
**Priority**: P2
**Status**: Closed
**Found By**: QA Engineer (code review CR-2)
**Date Found**: 2026-12-11

## Description

After it connects, a run on a kept or attached session compares the session's endpoint with the one it read before. A difference is taken to mean that the CLI made a new VM for this connection, and the run stops that VM. A second cause gives the same difference: another run created its own VM under the same name.

## Steps to Reproduce

1. With no session running, start two `--keep` runs on one branch at nearly the same time.
2. Both find no session and both call `colab new` with the same name. The second entry replaces the first in the CLI's store.
3. The first run connects and then reads the second run's endpoint.

## Expected Behavior

A run stops only a VM that it created.

## Actual Behavior

The first run stops the second run's VM. Its own VM is left running with no name, listed as `[?]`.

## Impact

One run is killed and one VM keeps using compute units with no printed stop command.

## Recommendation

Let one run at a time find or create a shared session, and claim a new VM only when this run's own connection log shows that it was created.

## Developer Fix Cycle

### Iteration 1 (2026-12-11)

**Root cause**: a changed endpoint has two causes, and the run acted as if there were one. Nothing stopped two runs from creating the same name at once.

**Fix** (`scripts/colab/run.sh`):

- `lock_session_name` lets one run at a time find or create a session with a fixed name. It is held until the run has the VM, so the run that made a VM cannot lose it to the next one.
- After a changed endpoint, the run stops the VM only when its own connection log holds the CLI's `Creating runtime` line. Otherwise it leaves the VM running and prints the stop command.

**Known limit**: the name lock needs `flock` on the local machine. macOS has none, and there the runs are not serialised (said in `docs/contributing/testing-colab.md`).

**Tests** (`tests/test-colab-runner.test.js`, each red with its fix reverted):

- `two runs that start together on one new name make one VM, and the run that made it keeps it`
- `a VM another run made in place of an expired session is left running, and named`

**To verify**: run those tests.

### Iteration 2 (2026-12-11)

**Reopened because**: the name lock was keyed on the text of `--colab-config`, so one file spelled two ways had two locks. A run that made a named VM also connected with `--rm`, so when it was refused the VM its own disconnect stopped the session under the other run.

**Fix** (`scripts/colab/run.sh`), by narrowing what a run may do to a shared name:

- The lock is named after the resolved path of the store file, with the CLI's default file when the option is absent.
- `--rm` is passed only for a plain run, whose session name no other run can use. A VM made with `--session` is stopped by the run's own cleanup instead.
- Whether this run's connection made a replacement VM is now asked in one place, the cleanup. A signal during the connection, or a failed session listing after it, no longer leaves that VM running (T363-C2-4).

**Known limits**: after `kill -9` a VM made with `--session` stays up (said in the guide). A `realpath` without `-m` leaves the path as typed.

**Tests** (each red with its fix reverted):

- `a session name has one lock per store file, however the file is given, and one for each file`
- `two runs that start together on one new name make one VM, …`, which now spells the file two ways
- `a run that made a named VM and is then refused it leaves it to the run that has it`
- `a VM the CLI made in place of an expired session is stopped, however the run ends after that`

### Iteration 3 (2026-12-11)

**Reopened because**: the final stop went by name. When the VM expired during the suite and another run made one under that name, this run stopped the other run's VM (T363-C4-1).

**Fix** (`scripts/colab/run.sh`): `stop_session` stops the endpoint this run recorded. It goes by name only when there is no recorded endpoint (a plain run, whose name nobody shares, or a create that was cut off) or when this run's own connection made a replacement, which has only the name. The command printed after a failed stop names the same target.

**Tests** (each red with its fix reverted):

- `a run stops the VM it used, not one another run made under that name since`
- `a failed colab stop is reported with the command to run, and keeps the run's status`, extended to a shared name
- The other direction: with the endpoint always used, `a VM the CLI made in place of an expired session is stopped, however the run ends after that` goes red

**Known limit**: tested offline only. The expiry was played by a stub.

### Iteration 4 (2026-12-11)

**Reopened because**: a run whose session name was taken over while it connected gave up its claim on every VM, also on one it had made itself, which then ran on unnamed (T363-C5-1). The "is still running" notice printed a stop command by name, which could end another run's VM (T363-C5-2).

**Root cause**: the claim was dropped because the stop used to go by name. Iteration 3 made the stop go by endpoint, so the reason was gone, but the claim and the notice were not revisited.

**Fix** (`scripts/colab/run.sh`):

- `stop_target` is the one place that decides what this run's VM is called. The stop, the command printed after a failed stop, and the "is still running" notice all use it.
- After a changed endpoint, a run gives up its claim only when it attached to the VM, or when it never learned the endpoint of the VM it made. Otherwise its own VM is stopped, or with `--keep` named by its endpoint.
- A kept VM that ended while the run connected is no longer reported as running.

Every use of a stop, a claim or a printed stop command in the script was listed and checked. Two go on by name on purpose: the hint about the VM that now has the name, which is that other VM, and a plain run, whose name nobody shares. A run that is refused a busy VM still gives up its claim, because another run is using it.

**Tests** (each red with its fix reverted):

- `a run keeps its claim on the VM it made when another VM takes the name while it connects`
- `the stop command a run prints names the VM it used, whoever has the session name by then`
- `a run that could not tell which VM it made does not stop another by the name`
- `a kept VM that ended while the run connected is not reported as running`

**Known limits**: a run reads the endpoint of its new VM just after the create. If another creator took the name in that moment, the run would take that VM for its own. The name lock prevents it between runs of this script where `flock` exists; a manual `colab new` with the same name, or macOS, is not covered. Tested offline only.

### Iteration 5 (2026-12-11)

**Reopened because**: a refused create was followed by a stop by name, which could end another run's VM (T363-C6-1). In two rare cases a run could leave its own VM running without naming it (T363-C6-2, T363-C6-3).

**Root cause**: the script kept one target and several flags, and each fix adjusted them for one more case. No single place said which VMs are this run's.

**Fix**: the contract is narrowed and written down once, above the code that keeps it (`scripts/colab/run.sh`, "which VMs are this run's").

- `VMS` is the one list of VMs this run may stop. An endpoint gets there only when the CLI said that it made the VM for this run, or when this run holds the lock of the VM it attached to.
- Under a name that others can use, the stop and every printed stop command use an endpoint, never the name. A plain run also goes by endpoint. It uses its name, which holds its process id, only when it knows no endpoint.
- A VM that this run may have made and cannot identify is not stopped. The run lists the sessions and says how to stop one and how to look again.
- A second signal, or a message to a closed pipe, no longer cuts the cleanup short.

Two reviews before the commit found ten more defects in the first drafts and in the older code. The last two rested on test stubs that were kinder than the real tools:

- With `ControlPersist`, `ssh` gives the ProxyCommand `/dev/null` for its stderr (measured with OpenSSH 10.6p2). The run looked for the CLI's "Creating runtime" in the output of `ssh`, so it had never recognised a VM that its own connection made. The ProxyCommand now writes to a log of its own.
- `colab sessions` removes from the CLI's store every name whose VM the server does not list. One wrong list just after a create therefore lost the new VM's name for good. The run now reads the endpoint from the CLI's session file (`colab_stored_endpoint`), and reads no list between a create and its claim.

**Tests** (each red with its fix reverted):

- `a run stops only VMs it made or holds, names every VM of its own that it leaves, and keeps its status`: a matrix of creates, connections and ways to end, for created, attached and plain runs
- `no list is read between a create and its claim, so a wrong one cannot lose the new VM`
- `the real ssh client puts what the CLI says under the connection into the proxy log`: runs the real `ssh`, not a stub
- `a stored endpoint is read by the exact name, a store that is being written is read again, and no token is shown`
- `signals during the cleanup, and a reader that is gone, do not keep it from stopping the VM`
- `a session name must match exactly: another one that contains it is not used`
- `a run that could not tell which VM it made does not stop another by the name`

**Known limits**: a run reads the endpoint of its new VM from the CLI's session file as soon as the create ends. Another creator of the same name in that moment would be taken for its own VM; the name lock prevents it between runs of this script where `flock` exists. Tested without Colab only.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-11 | New | qa-task | Found in QA cycle 1 |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Name lock, and a claim only on this run's own log; tests added |
| 2026-12-11 | Reopened | qa-task | Not fixed by task.363.qa.2.colab-headless-test-and-agent-offload.md: the name lock misses a second spelling of the store path (T363-C2-1), and a refused run's --rm connection stops the session (T363-C2-3) |
| 2026-12-11 | In Progress | qa-fix | Root cause found |
| 2026-12-11 | Ready for QA | qa-fix | Fixed, tests added and mutation-proven |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.3.colab-headless-test-and-agent-offload.md |
| 2026-12-11 | Reopened | qa-task | task.363.qa.4: the final stop goes by name and can end another run's VM (T363-C4-1) |
| 2026-12-11 | In Progress | qa-fix | The final stop went by name |
| 2026-12-11 | Ready for QA | qa-fix | The stop goes by the recorded endpoint; tests added and mutation-proven |
| 2026-12-11 | Reopened | qa-task | task.363.qa.5: a run leaves its own VM running when the name is taken over while it connects (T363-C5-1), and a printed stop command goes by name (T363-C5-2) |
| 2026-12-11 | In Progress | qa-fix | The claim and the notice were not revisited when the stop moved to the endpoint |
| 2026-12-11 | Ready for QA | qa-fix | A run keeps its claim on the VM it made; one stop target; tests added and mutation-proven |
| 2026-12-11 | Reopened | qa-task | task.363.qa.6: a refused create is followed by a stop by name (T363-C6-1), and a run can leave its own VM running unnamed in two rare cases (T363-C6-2, T363-C6-3) |
| 2026-12-11 | In Progress | qa-fix | No single place said which VMs are this run's |
| 2026-12-11 | Ready for QA | qa-fix | Contract narrowed: one list of owned endpoints; tests added and mutation-proven |
| 2026-12-11 | Closed | qa-task | Verified by task.363.qa.7.colab-headless-test-and-agent-offload.md |
