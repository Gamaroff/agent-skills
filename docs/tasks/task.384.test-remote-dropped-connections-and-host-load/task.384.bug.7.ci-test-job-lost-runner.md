# Bug Report: Task 384 - CI test job lost its runner

**Task**: [Link](./task.384.test-remote-dropped-connections-and-host-load.md)
**Bug ID**: TASK-384-BUG-7
**Severity**: MEDIUM
**Priority**: P2
**Status**: ✅ Closed
**Found By**: QA Engineer
**Date Found**: 2026-12-30

## Description

The `test` job on `bf5c7dbba` failed with "The hosted runner lost communication with the server".
The log ends about three minutes into the suite and names no failing test.

## Steps to Reproduce

Run: https://github.com/Gamaroff/agent-skills/actions/runs/52641162450/job/162903039435

## Expected Behavior

The job passes, as it did on `dc1af10a1` (16 minutes) and on `develop`.

## Actual Behavior

The runner was lost. The cause is not known: a GitHub fault, or a test that starves the runner.

## Impact

The PR cannot be merged.

## Recommendation

Check the new runner tests for unbounded processes, and read the CI result on the next head.

## Developer Fix Cycle

### Iteration 1 — 2026-12-30

**Investigation**: the tests added in cycle 1 are bounded. Every loop in their fake `docker` and in
`remote-run.sh` has a count or a timeout (200 × 0.1 s, 600 × 1 s), and their output is under 1 MB.
The runner test file ran to completion here (107 pass). No cause was found in the change.

**Fix**: none. Cycle 2's commit is held back (the local gate was red on a load budget), so the second
run of the job comes with the next push, and its result decides this bug.

## Status History

| Date | Status | Changed By | Notes |
| --- | --- | --- | --- |
| 2026-12-30 | Ready for QA | qa-fix | No code change; QA reads CI on the new head |
| 2026-12-30 | Closed | qa-task | Verified by task.384.qa.4.test-remote-dropped-connections-and-host-load.md |
