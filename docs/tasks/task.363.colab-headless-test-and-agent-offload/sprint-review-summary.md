# Sprint Review Summary - Headless Colab CLI test and agent offload route (test:colab)

**Story/Task ID:** task.363
**Completed Date:** 2026-12-11
**Completed By:** Lorien Gamaroff, with the develop-task pipeline
**Pull Request:** [#1061](https://github.com/Gamaroff/agent-skills/pull/1061)

---

## Summary

`npm run test:colab` runs this repository's test suites on a throwaway Google Colab VM. It is for when the LAN test server is down or out of reach: the laptop only sends the files and shows the output.

---

## What Was Delivered

### Acceptance Criteria Met

All 17 success criteria are met. In short:

- [x] A plain run creates a VM, sets up the same tools as CI, runs the suite as a normal user, stops the VM and passes on the exit status
- [x] A failing suite stays a failure, and the VM is still stopped
- [x] Parallel runs do not disturb each other, and a session in use is refused
- [x] No VM is left without an owner after a signal during its creation, and an expired session is refused
- [x] The LAN route (`npm run test:remote`) still passes every one of its tests
- [x] A warm session skips the set-up and `npm ci`

### Key Features Implemented

- **Runner** (`scripts/colab/run.sh`): options for the script, a GPU, a time limit, a named session, and keeping the VM
- **VM set-up** (`scripts/colab/bootstrap.sh`): pinned tools, checked by SHA-256, skipped when already done; task.364 will use it too
- **Shared file sync** (`scripts/lib/sync-worktree.sh`): one set of rules for both remote routes about what is sent

---

## Technical Details

### Files Modified/Created

- `scripts/colab/run.sh`, `scripts/colab/colab-lib.sh`, `scripts/colab/bootstrap.sh` - new runner, helpers and VM set-up
- `scripts/lib/sync-worktree.sh` - sync rules taken out of the LAN runner
- `scripts/remote-test/run.sh` - uses the shared sync
- `tests/test-colab-runner.test.js` - new tests that need no Colab
- `docs/contributing/testing-colab.md` - new guide

### Architecture/Design Decisions

- The VM is stopped by its endpoint, not by its name, so that a run does not stop a VM that someone else made later under the same name. One small gap is known: a VM made under that name in the moment right after the create is taken for the run's own.
- `AGENTS.md` tells agents to get the user's agreement before the first run. A run uses the owner's account and compute units, and it sends the whole `.git` folder.

### Dependencies

- **New Dependencies Added:** none in `package.json`. The route needs Google's `colab` CLI on the machine that starts it.
- **Breaking Changes:** none. `npm run test:remote` now refuses a tree in which git does not work, and no longer sends the files of nested clones.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** `tests/test-colab-runner.test.js`, run on every pull request. With the LAN runner's tests, 111 pass
- **Fast gate on the LAN server:** 9804 tests, 9801 pass, 0 fail, 3 skipped
- **Live runs on Colab:** four acceptance runs, two pairs on a shared session, and one plain run on the final scripts

### Code Review

- **Reviewers:** 11 QA cycles and 3 PR reviews by the pipeline
- **Approval Status:** ✅ Last gate PASS, last PR review APPROVE
- **Review Comments Addressed:** all; 7 bugs found and closed

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] Input validation implemented and probed: 142 runs, 0 reproduced
- [x] Account email and session tokens are never printed
- [x] Downloads are pinned and checked
- [x] No new packages

### Compliance Review

Not applicable: no personal data store, payments, UI or health data.

---

## Documentation

### Updated Documentation

- [x] New guide, linked from the contributing index and `AGENTS.md`
- [x] LAN guide, tech stack page and changelog updated

### Documentation Links

- [Running the tests on Google Colab](../../contributing/testing-colab.md)
- [Running the tests on the LAN server](../../contributing/testing-remote.md)

---

## Demo Notes

### How to Verify

1. Sign in to the `colab` CLI, as the guide describes.
2. Run `npm run test:colab -- --run validate:all`. It takes about three minutes and uses the owner's compute units.
3. Expect "129 skills passed", exit status 0, and a line that says the VM was stopped.

---

## Impact & Value

### User Impact

Contributors and agents can run the heavy suites when the LAN server is not available, without loading the laptop.

### Technical Impact

Both remote routes now share one tested set of rules for what leaves the machine.

---

## Known Limitations & Future Work

### Current Limitations

- A lost session, a replacement VM, the VM lock and an interrupt were tested without Colab only.
- `ci:fast` takes about 23 of the default 30 minutes on Colab.
- A run ended with `kill -9` can leave its VM up, when the run used `--session` or `--keep`.
- A `.env` in a subfolder that git does not ignore is sent to the VM.

### Suggested Follow-Up Stories

- Task 364, which uses the same VM set-up
- The 7 non-blocking follow-ups in gate 11

---

**Status:** ✅ **ACCEPTED**

_This story/task has been verified against the Definition of Done and is ready for Sprint Review presentation._
