# Sprint Review Summary - develop-next ticks inside the item's own PR

**Story/Task ID:** task.335
**Completed Date:** 2026-11-30
**Completed By:** Claude (develop-task pipeline)
**Pull Request:** [#983](https://github.com/Gamaroff/agent-skills/pull/983)

---

## Summary

`developNext.tickVia: in-task-pr` is a new opt-in mode. It writes the roadmap or registry tick as the last commit of the item's own PR, so one item now needs one PR and one quality-gate run, instead of a second tick PR after the merge.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] An in-task-pr item merges as one PR, with the tick as the last commit and no docs branch (#1, #9, #10)
- [x] The task-registry tick reads `PR #N accepted`, and the selector passes the item over once it is on the base (#2)
- [x] The accepted wording has no `merged`. Both wordings count as a complete tick, and the push/pr output is byte-identical (#3, #4, #8)
- [x] Every resume state and two concurrent item PRs each end with exactly one tick (#5, #6)
- [x] Epic-integration PRs, develop-batch runs and merged-without-tick items fall back to the pr route, and the reason is named (#7)
- [x] A merge refused as BLOCKED waits. DIRTY/BEHIND drops and re-ticks at most once, and only when the base changed the tick file (#11, #12)
- [x] Full suite, bundle check and quick_validate are green in CI (#13, #14). Every code fix is mutation-proved (#15)
- [x] The configuration reference, CHANGELOG and runbook docs are updated (#16, #17, #18)

### Key Features Implemented

- **`tick-in-pr.js` engine**: the `route`, `probe`, `needs-rebase`, `drop` and `refusal` subcommands decide where the tick goes, detect an existing tick, and handle a refused merge.
- **`--wording accepted` mode**: `roadmap-tick.js` and `registry-tick.js` write "accepted, PR #N" before the merge. The default stays byte-identical.
- **develop-next Step 3/4 blocks**: the in-PR tick, the divergence HALT, the stale-only pre-tick rebase, and the refusal handling.

---

## Technical Details

### Files Modified/Created

- `shared/resources/tick-in-pr.js`: new engine (bundled into develop-next and develop-batch)
- `shared/resources/roadmap-tick.js`, `shared/resources/registry-tick.js`: the `--wording` mode
- `skills/develop-next/SKILL.md`, `skills/develop-batch/SKILL.md`: the in-task-pr route
- `shared/resources/push-policy.sh`: the `tick-in-pr` site
- `shared/resources/tests/tick-in-pr.test.mjs`, `tick-in-pr-blocks.test.mjs`: unit tests, plus block tests that run the SKILL.md blocks as written

### Architecture/Design Decisions

The tick is made before the merge, so the merge gate checks the tick head. The branch is rebased only when `needs-rebase` reports that the base changed the tick file. If origin carries commits that local lacks, the run HALTs; it never fast-forwards onto them, so outside commits cannot reach the merge unreviewed (CR-601).

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None. The mode is opt-in, and the default remains `push`.

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** the tick-in-pr engine suite (23) and the block suite (22), plus wording tests in roadmap-tick and registry-tick
- **Full suite:** 9342 tests, 0 failures (CI=true, LAN server). CI green on the head.

### Code Review

- **Reviewers:** the QA code reviewer in every cycle (7 gates; the loop limit was reached at gate 6 and the owner granted one cycle), and the `/review-pr` conformance lens
- **Approval Status:** ✅ Gate 7 PASS 100/100; pr-review.2 APPROVE
- **Review Comments Addressed:** all HIGH and MEDIUM findings fixed. Low cleanups were deferred to `recommendations.future`.

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] `--file` is confined to the repository (`repoRelative`). The boundary probe ran 10 cases: 0 reproduced, 0 escapes.
- [x] No shell: git and gh are called through `spawnSync` with argument arrays
- [x] No secrets and no new dependencies

### Compliance Review

Not applicable: internal developer tooling.

---

## Documentation

### Updated Documentation

- [x] `docs/reference/configuration.md` (the `developNext.tickVia` row)
- [x] `CHANGELOG.md` [Unreleased]
- [x] `docs/operations/workflows.md`, `docs/runbooks/unattended-overnight-runs.md`

---

## Demo Notes

### How to Verify

1. Set `developNext.tickVia: in-task-pr` in `skills-config.yaml`.
2. Run `/develop-next` on a roadmap item.
3. The item's PR has the roadmap tick ("accepted, PR #N") as its last commit, and no `docs/` tick branch appears after the merge.

---

## Impact & Value

### User Impact

Each roadmap item needs one PR and one gate run instead of two, so an unattended run reaches its next item sooner.

### Technical Impact

Tick logic is now in one tested engine. Both tick wordings are recognised everywhere, so mixed histories still resolve.

---

## Known Limitations & Future Work

### Current Limitations

- develop-batch always takes the pr route until task 336
- Criterion #11's wording ("exactly one" drop/rebase) predates the #12 fix. Its behaviour is now at most one, and only on `stale`.

### Suggested Follow-Up Stories

- Gate 7's `recommendations.future`: CR-701 (`--cherry-mark` divergence listing), CR-401, CR-305, CR-302, CR-204, a committed test for the develop-batch block, and ref-name validation for `--base`/`--branch`

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
