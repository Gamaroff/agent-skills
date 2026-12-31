---
type: bug
status: closed
severity: 'Major'
priority: 'Medium'
created: '2026-12-14'
related: 'none — cross-cutting (no single owner)'
description: 'Two tests in tests/test-colab-runner.test.js fail on a clean origin/develop in the LAN server CI-parity container, and pass on the laptop'
github_issue: 1080
---

**Bug ID**: bug.28.colab-runner-tests-red-on-lan-server
**Related**: None — cross-cutting bug (no single owner)
**GitHub**: [#1080](https://github.com/Gamaroff/agent-skills/issues/1080)
**Status**: ✅ Closed
**Priority**: Medium
**Severity**: Major
**Created**: 2026-12-14
**Assigned To**: Unassigned
**QA Engineer**: qa-task (found in task 365 QA cycle 1)

---

## Bug Description

**Summary**: Two tests in `tests/test-colab-runner.test.js` fail when the suite runs through `npm run test:remote` on the LAN server. They pass on the laptop. They fail the same way on a clean `origin/develop`, so no open branch caused them.

**Expected Behavior**: the full suite is green on the server, so the server run can serve as the merge gate.

**Actual Behavior**: 2 failures, both in this file:

- `a session name has one lock per store file, however the file is given, and one for each file` (line 1286). It fails with an ENOENT `scandir` on a path ending `…/.cache/colab-workstation-agent-skills`.
- `the suite script runs npm in the synced tree as colabrunner, bounds its workers, and returns npm's status` (line 1646).

**Impact**: every server run of the full suite ends red for a reason unrelated to the change under test. A reader has to compare against `develop` to know the failures are old, and `npm run ci` used as a merge gate may refuse a green change.

---

## Reproduction Steps

**Environment**: LAN server `ci@192.168.1.249`, the CI-parity container, `CI=true`.

**Steps to Reproduce**:

1. From a checkout of `origin/develop`, run `CI=true npm run test:remote`.
2. Read the failures at the end of the run.

**Frequency**: Always (seen in 4 server runs on 2026-12-14).
**Reproducible**: Yes. Not reproduced on the laptop, where both pass.

---

## Evidence

**Test Output**: the full suite on the server from a clean `origin/develop` gave 9,911 tests, 9,906 passed, 2 failed. The task 365 branch gave 9,917 tests, 9,912 passed, the same 2 failed. The counts are in the Step 3 Decisions Log of `docs/tasks/task.365.bug-27-and-task-360-follow-ups/task.365.implementation.1.bug-27-and-task-360-follow-ups-initial-run.md`.

**Related Files**: `tests/test-colab-runner.test.js`; the Colab runner scripts it exercises.

**Not yet known**: the root cause. The first failure points at a cache directory the container does not have. Whether the second shares that cause is not established.

---

## Scope & Impact

**Reference**: the server test route (`npm run test:remote`) and the Colab runner tests. The bug has no single owner: it was found while testing task 365, which does not touch these files.

**How It Failed**: the tests assume a state the laptop has (a Colab cache directory, a `colabrunner` user environment) and the CI-parity container lacks.

---

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-15

**Reproduction**: not reproduced. `node --test tests/test-colab-runner.test.js` in the server's CI-parity container (`agent-skills-test:1faa1e88a8b6`, tree mounted at `/work`, `HOME=/home/node`, `CI=true`), from this branch (= `develop` at `ca3a87a44` plus docs): 62 pass, 0 fail. task 371's full server gate after the fix landed (`CI=true npm run test:remote`, recorded in its implementation report): 9,934 pass, 0 fail.

**Root Cause Analysis**: both tests spelled the project slug as the literal `agent-skills`. The runner names its lock directory (`~/.cache/colab-workstation-<slug>`) and run directory (`/content/<slug>-test-*`) after the checkout's basename, and the server container mounts the tree at `/work`, so the slug there is `work`. The first test then read a directory that did not exist (the ENOENT `scandir` on `…/colab-workstation-agent-skills`). The second test's regex did not match the run directory. Commit `aa7fcba67` (task 369 qa-fix cycle 4, PR #1074, merged to `develop` as `a8d31a3de` on 2026-12-14 22:14 +0200) derives `PROJECT_SLUG` from the runner's own sanitiser and uses it in both places. The four failing server runs predate that merge: the failing baseline was `06263d2a9`, and task 365 merged at 14:09.

**Proposed Fix**: none. The defect is already fixed on `develop`. This bug should be closed as fixed by task 369.

---

## Status History

| Date       | Status | Changed By | Notes                                         |
| ---------- | ------ | ---------- | --------------------------------------------- |
| 2026-12-14 | New    | qa-fix     | Filed from task 365 QA cycle 1 (owner agreed) |
| 2026-12-15 | New | ensure-bug-github-issue | GitHub issue created (#1080) |
| 2026-12-15 | In Progress | develop-bug | Not reproduced: already fixed by aa7fcba67 (task 369); pipeline halted at Step 3 |
| 2026-12-15 | Closed | owner (via develop-next) | Closed as fixed by task 369 (`aa7fcba67`, PR #1074); no code change on this branch |

---

## Resolution Summary

**Final Status**: ✅ Closed — fixed elsewhere (task 369), not by this bug's pipeline.

**Total Iterations**: 1 (investigation only; no fix written).

**Time to Resolution**: filed 2026-12-14, closed 2026-12-15.

**Final Fix Details**: commit `aa7fcba67` (task 369 qa-fix cycle 4, PR #1074, merged as `a8d31a3de` on 2026-12-14 22:14 +0200) replaced the hard-coded `agent-skills` slug in both tests with `PROJECT_SLUG`, derived from the runner's own sanitiser. Verified on 2026-12-15: `tests/test-colab-runner.test.js` 62/62 in the server's CI-parity container; task 371's full server gate 9,934 pass, 0 fail.

**Lessons Learned**: a bug filed from a QA run can be fixed by a parallel branch before anyone picks it up. Before working a bug, diff its named files from the commit it was filed against to `develop` (observation #254).
