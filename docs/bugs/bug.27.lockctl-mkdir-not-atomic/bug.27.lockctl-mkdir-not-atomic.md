---
type: bug
status: new # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Major'
priority: 'High'
created: '2026-12-11'
related: 'none — cross-cutting (no single owner)'
description: 'lockctl.sh takes the test:remote run lock with mkdir, which lets more than one process win under uutils coreutils, so two runs can hold one lock and CI Test goes red at random'
---

**Bug ID**: bug.27.lockctl-mkdir-not-atomic
**Related**: None — cross-cutting bug (no single owner)
**Status**: 🆕 New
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

[This section will be filled by developer during fix process]

---

## Status History

| Date       | Status | Changed By        | Notes                                                       |
| ---------- | ------ | ----------------- | ----------------------------------------------------------- |
| 2026-12-11 | New    | create-bug-report | Bug created from the red CI on PR #1060 and observation #223 |

---

## Resolution Summary

[Will be completed when bug is closed]
