---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2026-12-11'
related: 'none — cross-cutting (no single owner)'
description: 'lockctl.sh takes the test:remote run lock with mkdir, which lets more than one process win under uutils coreutils, so two runs can hold one lock and CI Test goes red at random'
github_issue: 1062
---

**Bug ID**: bug.27.lockctl-mkdir-not-atomic
**GitHub**: [#1062](https://github.com/Gamaroff/agent-skills/issues/1062)
**Related**: None — cross-cutting bug (no single owner)
**Status**: ✅ Closed
**Priority**: High
**Severity**: Major
**Created**: 2026-12-11
**Assigned To**: Unassigned
**QA Engineer**: Unassigned

---

## Bug Description

**Summary**: `scripts/remote-test/lockctl.sh` takes the `test:remote` run lock with `if mkdir "$d"` (line 67), on the premise that only one of several simultaneous `mkdir` calls can succeed. Under uutils coreutils 0.10.0, the `mkdir` that Ubuntu 26.04 ships, more than one can. Every winner writes the owner file and exits 0.

**Expected Behavior**: of N simultaneous `lockctl.sh take` calls for one run directory, exactly one exits 0 and the rest exit 10.

**Actual Behavior**: two or more exit 0. The last one to write `owner` replaces the others' token.

**Impact**:

- **CI**: `lockctl take is atomic: of eight simultaneous takes exactly one wins` fails at random on the `ubuntu-latest` runner, on PRs that do not touch the lock. Each failure costs a re-run, and `/finalise` allows one per DoD run.
- **The real lock**: it is taken on the LAN server, where the fault was reproduced. Two runs on one branch that start together can both pass the lock and sync into the same directory. The container-name check is the second layer, but it runs before the sync, so it does not stop two runs that start together. The losing run's release then exits 20 and only warns. This has not been seen in real use; it needs two starts at nearly the same moment.

---

## Reproduction Steps

**Environment**: LAN server `ci@192.168.1.249`, Ubuntu 26.04.1 LTS, uutils coreutils 0.10.0, WSL2 kernel 6.18.33.2. GitHub's `ubuntu-latest` runner shows the same test failure.

**Steps to Reproduce**:

1. On a host where `mkdir --version` prints `uutils coreutils`, make an empty directory to use as `HOME`.
2. Start eight `HOME=<that directory> bash scripts/remote-test/lockctl.sh take agent-skills-test-race tok<i> 30 d<i>` at once, with a stand-in `docker` on `PATH` that exits 0.
3. Count the exit codes that are 0. Repeat 300 times with a new `HOME` each time.

**Frequency**: Sometimes (40 of 300 rounds on the LAN server, 126 of 300 in an `ubuntu:26.04` container on it).
**Reproducible**: Yes with uutils `mkdir`; no with GNU `mkdir`.

---

## Evidence

**Measured 2026-12-11**: 300 rounds of eight simultaneous claims. Each cell is the number of rounds with more than one winner.

| Where | `mkdir` on `PATH` | Kernel | `mkdir` | `gnumkdir` | `ln` | noclobber create | `lockctl.sh take` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LAN server (tmpfs) | uutils 0.10.0 | 6.18.33.2 WSL2 | 83 | 0 | 0 | 0 | 40 |
| `ubuntu:26.04` container on the server (overlayfs) | uutils 0.10.0 | 6.18.33.2 WSL2 | 257 | 0 | 0 | 0 | 126 |
| `node:22-trixie` container on the server (overlayfs) | GNU 9.7 | 6.18.33.2 WSL2 | 0 | not present | 0 | 0 | 0 |
| Laptop (tmpfs) | GNU 9.12 | 7.3.6 | 0 | not present | 0 | 0 | 0 |

No round had zero winners.

**The cause is the `mkdir` program, not the kernel.** On one host and one kernel, uutils `mkdir` gives more than one winner and GNU `mkdir` (installed there as `gnumkdir`) gives none. Bug 21 blamed the kernel for the same fault in the PreCompact hook. Its fix (`ln`) still holds, but the comments that name the kernel are wrong (see Scope & Impact). Why uutils `mkdir` behaves this way was not investigated.

**CI failures of this test on changes that did not touch the lock**:

| Run or record | Work item | Outcome |
| --- | --- | --- |
| `task.320.qa.1` § CI, head `6011348109d8` | task 320 | Recorded as pre-existing; 259 of 300 measured for uutils `mkdir` in `ubuntu:26.04`, 0 for GNU |
| `task.328.dod.1`, head `aee5f9efdd3a` | task 328 | Recorded as a flake; green on re-run |
| Run 46719900449, attempt 1 (2026-12-01) | task 326, PR #996 | Green on re-run (observation #223) |
| Run 48652738858, attempt 1 (2026-12-10) | task 360, PR #1060 | Green on re-run |

**Failing assertion** (`tests/test-remote-runner.test.js:1084`): expected statuses `["0","10","10","10","10","10","10","10"]`; two `"0"` were returned.

**Related Files**:

- `scripts/remote-test/lockctl.sh` — the take, line 67
- `scripts/remote-test/run.sh` — sends `lockctl.sh` to the server and reads its exit code
- `tests/test-remote-runner.test.js` — the atomicity test, line 1073
- `docs/contributing/testing-remote.md` — line 43 calls the lock "an atomic `mkdir`"

---

## Scope & Impact

**Reference**: the `test:remote` runner (task 296) and the CI Test workflow. Task 296 is accepted, and the fault shows up on unrelated PRs, so no open work item owns it.

**How It Failed**: the same wrong premise as [bug 21](../bug.21.precompact-claim-mkdir-not-exclusive/bug.21.precompact-claim-mkdir-not-exclusive.md), in a script added one day after that bug was filed. Bug 21's search for other `mkdir` locks ran before `lockctl.sh` existed.

**Other affected sites**: none found. `git grep -nE '(^|[^[:alnum:]_.-])mkdir +("|\$|[^-" ])' origin/develop` over tracked shell, `shared/resources/*.md`, `SKILL.md` files, `package.json` and workflows, with tests excluded, finds one `mkdir` whose exit status decides ownership: `lockctl.sh:67`. The search does not cover `fs.mkdirSync` in Node, which does not use the `mkdir` program.

**Suggested fix** (not decided; `review-bug` and `develop-bug` own the design):

- Write the owner data to a per-token temporary file, `mkdir -p` the lock directory, then `ln` the file to `$d/owner`. Only the process whose `ln` succeeds holds the lock. This is bug 21's fix, and it also publishes the owner data in the same step, so a held lock always has a readable owner.
- Decide what a lock directory with no `owner` file means. Today it is held and never stale. With `ln` it would become takeable, so the tests and the text in `testing-remote.md` that cover that case need a decision. Release and unlock delete the directory, so check them against a take that lands at the same moment.
- Add a regression test that does not depend on the host's `mkdir`: put a stand-in `mkdir` that succeeds on an existing directory on `PATH`, as bug 21's scenario 12a does, and prove it red against the current code. The existing test passes every time under GNU coreutils, including in the LAN test container.
- Correct the "kernel" wording in `shared/resources/develop-pipeline-on-precompact.sh` (lines 159 and 181) and its test (line 454).

---

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-11

**Reproduction**: the real `lockctl.sh take`, raced 300 times by eight processes on the LAN server: 40 rounds had more than one winner (Evidence). Made certain on any host by a stand-in `mkdir` that succeeds on an existing directory: a second take then exits 0.

**Root Cause Analysis**: `scripts/remote-test/lockctl.sh:67` decided ownership by `mkdir`'s exit status. uutils `mkdir` can return 0 to several callers, so each wrote `owner` and exited 0.

**Proposed Fix**: take the lock with `ln` of a finished owner file, as bug 21's fix does, and make release and unlock safe against a take that lands while they clean up.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Root Cause**: the lock's exclusivity came from the `mkdir` program, which does not promise it.

**Fix Description**:

- `take` writes the owner data to a temporary file in `$HOME`, makes the lock directory with `mkdir -p`, then links the file to `<lock>/owner`. The process whose `ln` succeeds holds the lock. It tries up to five times, because a release can remove the empty directory between the two commands.
- `release` and `unlock` remove `owner`, then the directory only if it is empty. `rm -rf` would have deleted a lock taken in between.
- A lock directory with no `owner` file is now held by nobody. The next take gets it, `unlock` and `release` remove it, and `prune` does not count it. Before, it had to be removed by hand. An `owner` that cannot be read is still never stale, and one that is a directory counts as held: `ln` would link inside it and succeed.
- Exit 11 now means nothing was taken. `run.sh`'s messages for 11, 12 and 32 say what is true now.
- The comments that blamed the kernel for bug 21 name the `mkdir` program.

**Files Modified**:

- `scripts/remote-test/lockctl.sh` — the lock is the linked `owner` file; `drop_lock` added
- `scripts/remote-test/run.sh` — three messages and one comment
- `tests/test-remote-runner.test.js` — eight tests added, two adjusted (`unlock` with an unreadable owner, where it used a missing one; `prune` with and without an owner)
- `docs/contributing/testing-remote.md`, `CHANGELOG.md` — the new rule
- `shared/resources/develop-pipeline-on-precompact.sh` and its test — comments only; three bundled copies regenerated

**Testing**:

- Red first: every new or adjusted test failed before the change it covers, except the one for no temporary file left behind, which guards the new code only.
- Mutations: `rm -rf` in `drop_lock`, a single try, no empty-directory check in `unlock` or in `release`, no cleanup trap, `ln -f`, no check for an `owner` that is a directory, and `prune` counting every lock directory each turned at least one test red.
- LAN server, uutils `mkdir`, final script: 300 races of `take`, none with more than one winner. Eight workers taking and releasing one lock: 212 takes, never two holders. The old script under the same kind of load had two holders twice in 99 takes.
- `ci:fast` on the LAN server: 9,760 passed, 0 failed, 3 skipped. It ran before the changes to `release`, `prune` and the directory-shaped `owner`; those were checked with the runner test file (57 of 57) and are covered by the verify cycle's full run.
- The shared-parser audit does not apply: no parser's accepted input changed.

**Not covered**: `unlock` can remove a lock taken after it judged the old one stale. That is older than this fix (recorded as advisory in `task.296.qa.1`). Iteration 2 closes all but the last moment of it.

**Verification Steps for QA**:

1. Run `node --test tests/test-remote-runner.test.js`.
2. On a uutils host, race eight `take` calls 300 times: exactly one exits 0 each time.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. The reported failure is gone, but the code review of the diff found two blocking problems (Iteration 2).

### Iteration 2

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

**CR-1** (`scripts/remote-test/lockctl.sh:118`): `unlock` deletes whatever owner file is there, without checking that it is still the one it judged stale. If the expired owner releases and a new run takes the lock after the judgement, one `unlock` removes the live lock. The reviewer reproduced it by swapping the owner while `unlock` ran: it printed `token=new` and `state=live`, removed the lock and exited 0. The old script did the same, but the CHANGELOG said otherwise, and "Not covered" above said it takes two `unlock` calls.

**CR-2** (`CHANGELOG.md:16`): it says the PreCompact hook's comments now name the `mkdir` program. The hook's header comment and `develop-pipeline-hooks.md` still blame the kernel. A search for the claim found a third site, `develop-pipeline-pause.md`.

**CR-3** (cleanup, not blocking): a take that is killed leaves its temporary file in the server's home, and nothing removes it.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR-1**: `unlock` reads the owner file before it judges, and compares it again just before it removes it. If it changed, `unlock` removes nothing and exits 32.
- **CR-2**: the hook's header, `develop-pipeline-hooks.md` and `develop-pipeline-pause.md` no longer blame the kernel. A search for the claim over `skills/` and `shared/` now finds none.
- **CR-3**: `--reap` also removes a take's temporary file once it is older than the given number of days.

**Files Modified**:

- `scripts/remote-test/lockctl.sh`, `scripts/remote-test/run.sh`
- `tests/test-remote-runner.test.js` — one test added, one extended
- `shared/resources/develop-pipeline-{hooks,pause}.md`, `shared/resources/develop-pipeline-on-precompact.sh` — wording; bundled copies regenerated
- `docs/contributing/testing-remote.md`, `CHANGELOG.md`

**Testing**: the new `unlock` test and the extended `--reap` test both failed on the code before this iteration and pass now (58 of 58 in the runner test file). `ci:fast` on the LAN server with every change in this bug: 9,763 passed, 0 failed, 3 skipped.

**Not covered**: a lock that changes hands between the last read of the owner and the removal, a few commands apart. No portable shell command removes a file only if its content is unchanged. Before this iteration the window was as long as two `docker` calls.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. CR-1 to CR-3 are fixed, but the second code review found a defect that the CR-3 fix introduced (Iteration 3).

### Iteration 3

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

**CR2-1** (`scripts/remote-test/run.sh:173`, blocking): the command added for CR-3 became the last one in the reap script, so its exit status replaced the directory loop's. `--reap` then exited 0 after it failed to remove a directory. The reviewer reproduced it: the script before `66d65ba7b` exits 1 there.

**CR2-2** (`scripts/remote-test/lockctl.sh:121`, not blocking): when the owner simply released while `unlock` was judging, `unlock` said the lock had changed hands and exited 32, so the caller was told to wait for a run that had ended.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR2-1**: the reap script remembers a failure from any directory and from the temporary files, and exits with it. Before `66d65ba7b` only the last directory's failure counted.
- **CR2-2**: `unlock` answers 30 (nothing to unlock) when the owner is gone, whether it released before or after its data was read, and clears the empty directory.

**Files Modified**: `scripts/remote-test/run.sh`, `scripts/remote-test/lockctl.sh`, `tests/test-remote-runner.test.js` (two tests added), `CHANGELOG.md`

**Testing**: both new tests failed before the change and pass now (60 of 60 in the runner test file).

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. The third code review found that the Iteration 3 fixes read two different states as one (Iteration 4).

### Iteration 4

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

**CR3-1** (`lockctl.sh`, blocking): `unlock` took "I see no owner file" as proof that the lock was released. A lock directory that cannot be searched looks the same, so `unlock` said "released" with the lock still there.

**CR3-2** (`run.sh`, blocking): when the search for directories failed, `--reap` exited 0, as if there were none.

**CR3-3** (`lockctl.sh`, not blocking): a release between the existence check and the comparison was still called "changed hands".

**CR3-4** (cleanup): the header did not list exit 21 for `unlock`.

Three rounds in a row found a problem in how `unlock` decides that nobody holds the lock, so this round replaced the way it decides instead of adding a check.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR3-1, CR3-3**: one function, `unheld`, answers "does nobody hold this lock?" by removing the empty directory or finding none. Both are proof; a missing owner file is not. `release` and `unlock` use it. `unlock` reads the owner for its comparison first and then asks `unheld`, so a release at any moment answers 30.
- `prune` counts every lock directory that is not empty, including one it cannot read. It had the same fault as CR3-1; the review did not name it.
- **CR3-2**: the reap script sets `pipefail`.
- **CR3-4**: the header lists 21.

**Files Modified**: `scripts/remote-test/lockctl.sh`, `scripts/remote-test/run.sh`, `tests/test-remote-runner.test.js` (two tests added), `docs/contributing/testing-remote.md`, `CHANGELOG.md`

**Testing**: the runner test file passes (62 of 62). Five changes to the new code in `lockctl.sh`, made one at a time, each turned a test red. The reviewer's case, a lock directory with mode 000, now gives 32 from `unlock` and 40 from `prune`. `ci:fast` on the LAN server: 9,767 passed, 0 failed, 3 skipped. On the same server, the script at this point had no double winner in 300 races. `take` has not changed since.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. The fourth code review found one more place that read a failure as "none" (Iteration 5).

### Iteration 5

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

**CR4-1** (`lockctl.sh`, blocking, low severity): `prune` ignored the exit status of its search for locks. With an unreadable home directory it found no locks, went on, and exited 0, although a run could hold one.

Both scripts were then read from end to end for the same fault. Three messages in `lockctl.sh` named one cause where there can be two: `release` said "held by another owner", and `take` and `unlock` said "no owner file", when the file may only be unreadable; `unlock` said "changed hands" for any change.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR4-1**: `prune` exits 43 and removes nothing when the locks cannot be listed.
- The three messages now name both causes. No exit code changed for them.
- The header lists every exit code, including 43 and 2 (bad arguments).

**Files Modified**: `scripts/remote-test/lockctl.sh`, `tests/test-remote-runner.test.js` (one test added, two extended), `docs/contributing/testing-remote.md`, `CHANGELOG.md`

**Testing**: the three tests failed before the change and pass now (63 of 63 in the runner test file). The reviewer's case, an unreadable home directory, now gives 43. `ci:fast` on the LAN server: 9,768 passed, 0 failed, 3 skipped.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. The fifth code review found a wrong status and message in `take` (Iteration 6). This was the last verify in the loop's limit; the user approved one more round.

### Iteration 6

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

**CR5-1** (`lockctl.sh`, blocking, low severity): when the lock directory exists but cannot be searched, `take` exited 12, "could not create". Before this bug's fix it exited 10 with the state unknown. The run was refused either way, so two runs could not share the lock.

**CR5-2** (cleanup): one paragraph of `testing-remote.md` left out the case where the locks cannot be listed.

While fixing CR5-1: for a lock in the unknown state, `run.sh` said that another run holds it and that it will become stale. An unreadable lock never does.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR5-1**: `take` exits 10 with the state unknown for a lock directory that cannot be searched. 12 is kept for one that could not be created or written.
- `run.sh` says "could not tell whether a run holds the lock" for the unknown state, and points to `--unlock`.
- **CR5-2**: the paragraph names the case, and the troubleshooting table has a row for the new message.

**Files Modified**: `scripts/remote-test/lockctl.sh`, `scripts/remote-test/run.sh`, `tests/test-remote-runner.test.js` (two tests added), `docs/contributing/testing-remote.md`, `CHANGELOG.md`

**Testing**: both new tests failed before the change and pass now (65 of 65 in the runner test file). `take` was also run against a lock directory with six permission modes, held and empty; each gave the right status. `ci:fast` on the LAN server: 9,770 passed, 0 failed, 3 skipped.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. The review of Iteration 6 found two low-severity problems (Iteration 7). The user chose to fix both. For the review after that, the user decided that only a finding that could let two runs share a lock, or remove a live run's lock, blocks the close.

### Iteration 7

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

**CR6-1** (`lockctl.sh`, blocking, low severity): the CR5-1 check ran inside `take`'s tries. A directory that a release was just removing could pass as one that cannot be searched, so `take` refused a free lock with "state unknown".

**CR6-2** (not blocking): the command that `--unlock` prints for removing a lock by hand fails on a directory that cannot be opened, which is one of the cases it is for.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR6-1**: `take` asks whether the directory can be searched only after every try has failed.
- **CR6-2**: the printed command, and the one in `testing-remote.md`, restore the directory's permissions before removing it.

**Files Modified**: `scripts/remote-test/lockctl.sh`, `scripts/remote-test/run.sh`, `tests/test-remote-runner.test.js` (one test added, one extended to run the printed command), `docs/contributing/testing-remote.md`

**Testing**: both tests failed before the change and pass now (66 of 66 in the runner test file). On the LAN server, the final script had no double winner in 300 races, and no double holder in 315 takes under load. `ci:fast` on the LAN server: 9,771 passed, 0 failed, 3 skipped.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ⚠️ Reopened. The last review found no path in the code by which two runs hold one lock or a live lock is removed. It had five low-severity findings (Iteration 8), and the user chose to fix all five and close without another review.

### Iteration 8

#### Re-Investigation (Reopened → In Progress)

**Date**: 2026-12-11

- **CR7-1** (`run.sh`): `--unlock` printed a command for removing the lock by hand whenever it refused, also when it had just judged the lock live.
- **CR7-2** (`run.sh`, docs): an owner file that is empty or garbled was described as one that could not be read.
- **CR7-3** (`run.sh`): after a failed release with status 20, the warning said the lock goes stale. One with an unreadable owner never does.
- **CR7-4** (`lockctl.sh`): `prune` said a run holds a lock when a lock could only not be read.
- **CR7-5** (tests): two tests would prove nothing as root.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-11

**Fix Description**:

- **CR7-1**: `unlock` exits 33, not 32, for a lock it can never judge: the owner file cannot be read or is not valid, and docker answers that the run has no container. `run.sh` prints the by-hand command only for 33, and says that a run still syncing or building has no container.
- **CR7-2 to CR7-4**: the messages, the header and the docs name each case.
- **CR7-5**: both tests skip as root.

How a lock is taken, released or removed did not change.

**Files Modified**: `scripts/remote-test/lockctl.sh`, `scripts/remote-test/run.sh`, `tests/test-remote-runner.test.js` (three tests added), `docs/contributing/testing-remote.md`, `CHANGELOG.md`

**Testing**: the new and changed tests failed before the change, or fail when a condition of it is undone, and pass now (69 of 69 in the runner test file).

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-11
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: The regression tests pass, and `ci:fast` on the LAN server passes with every change (9,774 passed, 0 failed, 3 skipped). Two runs can no longer hold one lock: no double winner in 300 races on the server, where the old script had 40. By the user's decision, Iteration 8's changes had no code review of their own.

**Decision**: Closed (finalised in Step 7)

---

## Status History

| Date       | Status | Changed By        | Notes                                                       |
| ---------- | ------ | ----------------- | ----------------------------------------------------------- |
| 2026-12-11 | New    | create-bug-report | Bug created from the red CI on PR #1060 and observation #223 |
| 2026-12-11 | New | ensure-bug-github-issue | GitHub issue created (#1062) |
| 2026-12-11 | In Progress | develop-bug | Reproduced; investigation started |
| 2026-12-11 | Ready for QA | develop-bug | Fix implemented + regression tests |
| 2026-12-11 | Reopened | develop-bug | Verify cycle 1: code review found CR-1 and CR-2 |
| 2026-12-11 | In Progress | qa-fix | Iteration 2 started |
| 2026-12-11 | Ready for QA | qa-fix | CR-1, CR-2 and CR-3 fixed |
| 2026-12-11 | Reopened | develop-bug | Verify cycle 2: the CR-3 fix hid a failed reap |
| 2026-12-11 | In Progress | qa-fix | Iteration 3 started |
| 2026-12-11 | Ready for QA | qa-fix | CR2-1 and CR2-2 fixed |
| 2026-12-11 | Reopened | develop-bug | Verify cycle 3: a missing owner file is not proof of release |
| 2026-12-11 | In Progress | qa-fix | Iteration 4 started |
| 2026-12-11 | Ready for QA | qa-fix | CR3-1 to CR3-4 fixed |
| 2026-12-11 | Reopened | develop-bug | Verify cycle 4: `prune` read a failed search as "no locks" |
| 2026-12-11 | In Progress | qa-fix | Iteration 5 started |
| 2026-12-11 | Ready for QA | qa-fix | CR4-1 fixed |
| 2026-12-11 | Reopened | develop-bug | Verify cycle 5: wrong status from `take`; loop limit reached, the user approved one more round |
| 2026-12-11 | In Progress | qa-fix | Iteration 6 started |
| 2026-12-11 | Ready for QA | qa-fix | CR5-1 and CR5-2 fixed |
| 2026-12-11 | Reopened | develop-bug | Review of Iteration 6: two low-severity findings; the user chose to fix both |
| 2026-12-11 | In Progress | qa-fix | Iteration 7 started |
| 2026-12-11 | Ready for QA | qa-fix | CR6-1 and CR6-2 fixed |
| 2026-12-11 | Reopened | develop-bug | Last review: five low-severity findings; the user chose to fix them and close without another review |
| 2026-12-11 | In Progress | qa-fix | Iteration 8 started |
| 2026-12-11 | Ready for QA | qa-fix | CR7-1 to CR7-5 fixed |
| 2026-12-11 | Ready for QA | develop-bug | Fix verified — bug scenario gone |
| 2026-12-11 | Ready for QA | finalise | DoD verified — bug.27.dod.1.lockctl-mkdir-not-atomic.md |
| 2026-12-11 | Closed | develop-bug | Fix verified and accepted |

---

## Resolution Summary

**Final Status**: Closed — Fixed
**Total Iterations**: 8
**Time to Resolution**: same day (2026-12-11)
**Final Fix Details**: The run lock was taken with `mkdir`, and the `mkdir` program in uutils coreutils can report success to more than one of several simultaneous callers. The lock is now taken by hard-linking a prepared owner file with `ln`, which had one winner in every race measured, so one run holds it. `release`, `--unlock`, `--reap` and `--prune-images` no longer read a check that failed as "no lock" or "nothing to remove".
**Known gap**: a lock that changes hands between `unlock`'s last read of the owner and its removal can still be removed. The window is a few commands long.
**Lessons Learned**: Measure a lock's exclusivity on the host that uses it: the fault was in the `mkdir` program, and bug 21 had blamed the kernel. Several of the fix rounds came from one pattern, a failed look treated as "nothing there", so a check that can fail needs its own answer, with a test for it.
