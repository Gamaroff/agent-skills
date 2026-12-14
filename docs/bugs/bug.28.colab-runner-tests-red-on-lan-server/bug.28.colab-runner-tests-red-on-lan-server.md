---
type: bug
status: new
severity: 'Major'
priority: 'Medium'
created: '2026-12-14'
related: 'none — cross-cutting (no single owner)'
description: 'Two tests in tests/test-colab-runner.test.js fail on a clean origin/develop in the LAN server CI-parity container, and pass on the laptop'
---

**Bug ID**: bug.28.colab-runner-tests-red-on-lan-server
**Related**: None — cross-cutting bug (no single owner)
**Status**: 🆕 New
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

[This section will be filled by developer during fix process]

---

## Status History

| Date       | Status | Changed By | Notes                                         |
| ---------- | ------ | ---------- | --------------------------------------------- |
| 2026-12-14 | New    | qa-fix     | Filed from task 365 QA cycle 1 (owner agreed) |

---

## Resolution Summary

[Will be completed when bug is closed]
