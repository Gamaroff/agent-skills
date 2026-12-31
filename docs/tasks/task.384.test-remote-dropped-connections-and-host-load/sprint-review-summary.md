# Sprint Review Summary - test:remote survives dropped connections and host load

**Story/Task ID:** task.384
**Completed Date:** 2026-12-30
**Completed By:** Lorien Gamaroff
**Pull Request:** [#1115](https://github.com/Gamaroff/agent-skills/pull/1115)

---

## Summary

A dropped ssh connection no longer leaves an orphan container and a live lock on the LAN test server, and a busy server is reported as busy instead of as a failed test run.

---

## What Was Delivered

### Acceptance Criteria Met

All 20 criteria are met. The list and its evidence are in [the DoD log](./task.384.dod.1.test-remote-dropped-connections-and-host-load.md).

### Key Features Implemented

- **Host load threshold:** a busy server ends the run with exit 75 (`host-busy`) before any lock or sync; a failed run prints the load at start and end.
- **Server-side watchdog:** `remote-run.sh` stops the container when the laptop's connection or heartbeat stops.
- **`--reclaim`:** removes a dead run's container and lock, only for a run this machine owns.
- **Load-sensitive tests:** SEC-1 and SEC-1b pass under load.
- **Cleared-red observation:** `/finalise` logs a CI failure that a re-run clears.

---

## Technical Details

### Files Modified/Created

- `scripts/remote-test/run.sh` - load threshold, heartbeat, `--reclaim`, refusal messages
- `scripts/remote-test/remote-run.sh` - new: the server-side watchdog
- `scripts/remote-test/lockctl.sh` - lock description for `--reclaim`
- `shared/resources/ci-tree-equivalence.js` - signal handlers installed before the check starts
- `skills/finalise/SKILL.md` - cleared-red observation step
- `tests/test-remote-runner.test.js` - runner coverage

### Architecture/Design Decisions

The watchdog follows the container, not the `docker run` client, and lives on the server, so it works when the laptop is gone.

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none. A busy server now ends with exit 75 where the run used to start.

---

## Testing & Quality Assurance

### Test Coverage

- Runner, tree-equivalence and finalise suites extended; CI green on the pull request.

### Code Review

- **Reviewers:** pipeline QA (7 gates) and PR review 2
- **Approval Status:** ✅ APPROVE

---

## Security & Compliance

### Security Review

✅ 84 boundary probes, none reproduced, none escaped.

### Compliance Review

Not applicable.

---

## Documentation

- `docs/contributing/testing-remote.md`
- `docs/contributing/traps.md`
- `CHANGELOG.md`

---

## Demo Notes

### How to Verify

1. Run `npm run test:remote`.
2. Stop the ssh client with `kill -STOP`.
3. Within about two minutes the container and lock on the server are gone.

---

## Impact & Value

### User Impact

Developers stop clearing orphan containers and locks by hand, and stop reading a busy server as broken code.

### Technical Impact

Fewer false red results from load.

---

## Known Limitations & Future Work

### Current Limitations

- After a slow container check, a load that cannot be read is waited for (C6-CR-1).
- `--reclaim` identifies a machine by its short hostname (C2-CR-3).
- The 30-minute default limit is close to the suite's duration on the server.
- Criterion #12's "0.3–0.4 s" matches SEC-1b only; SEC-1 takes about 1.06 s on `develop` and on the branch.

### Suggested Follow-Up Stories

- Treat exit 75 in `develop-next`'s quality gate as wait or ask.

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
