---
id: task.350
title: "develop-next pins every force-push lease to the SHA it checked"
type: task
description: "Pin develop-next Step 3's force-pushes and the recovery commands its HALTs print to the SHA origin is expected to hold, as develop-batch does since task 336, so a push made after the fetch is refused rather than overwritten."
tags: [develop-next, tick-in-pr, force-push, qa-residual]
category: infrastructure
status: accepted
priority: Low
risk_level: low
created: 2026-12-03
updated: 2026-12-04
completed_date: 2026-12-04
pr_number: 1024
assignee: Claude
estimated_effort_hours: 8
github_issue: 1007
---

# Technical Task: develop-next pins every force-push lease to the SHA it checked

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.350.review.1.develop-next-pinned-lease.md` implemented 2026-12-04
**GitHub Issue**: [#1007](https://github.com/Gamaroff/agent-skills/issues/1007)

---

## 1. Overview

Task 336's QA (cycle 3) found that a bare `git push --force-with-lease=<branch>` lets develop-batch
delete a commit it never read. After a fetch, a bare lease matches whatever origin holds, and a
recovery command pasted from a HALT message would delete a commit pushed in between. develop-batch
now pins every force-push, and every recovery command it prints, to the SHA it checked
(`--force-with-lease=<branch>:<sha>`).

develop-next's in-PR tick (task 335) has the same three pushes and still uses the bare form. Task
336's gates 4 to 7 carried "apply the same lease pinning to develop-next Step 3's stale arm and
refusal recovery" as a future recommendation, marked `remedy: unverified`.

**Scope:** the three force-push sites, and the HALT messages that print a recovery command, in
`skills/develop-next/SKILL.md` Step 3, plus their tests in
`shared/resources/tests/tick-in-pr-blocks.test.mjs`.

**Key deliverables:**
- The divergence guard reads `origin/$BRANCH` once into `LEASE`, and the stale arm's push and its
  HALT message are pinned to `$LEASE`.
- The refusal block's push and HALT message are pinned to `$SHA`, the refused tick commit.
- The divergence HALT names the pinned recovery command.

**Expected outcome:** a push to the item branch made between the probe and develop-next's
force-push is refused, not overwritten, and a recovery command copied from a HALT is refused the
same way.

## 2. Motivation

### Current Problems

- **The stale arm can overwrite an unread commit.** `skills/develop-next/SKILL.md:518`
  *(`|| git push -q --force-with-lease="$BRANCH" origin "HEAD:$BRANCH" \`)* leases against the
  remote-tracking ref. The ancestry guard above it checked `origin/$BRANCH` at one moment. A later
  fetch that updated the ref would let the push replace a commit nobody reviewed.
- **The refusal recovery has the same shape.** `SKILL.md:815`
  *(`… || git push -q --force-with-lease="$BRANCH" origin "HEAD:$BRANCH" \`)*.
- **Each HALT prints a bare recovery command.** `SKILL.md:519` and `:816` print
  `git push --force-with-lease origin HEAD:$BRANCH`. With no ref named, git leases against the
  remote-tracking ref, and the owner has just fetched.
- **The two orchestrators disagree.** develop-batch's prose says "every force-push in this skill …
  names the SHA" (`skills/develop-batch/SKILL.md:526–528`). develop-next is the skill it was copied
  from, and it does not.

### Benefits

- Both orchestrators refuse to overwrite an unread push, with one rule stated the same way in each.
- A recovery command pasted from a HALT cannot delete someone else's commit.

## 3. Technical Background

### Current Architecture

All citations are against `develop` `80807f783` (re-measured after task 345 merged, at review 1;
the original draft cited `69cbbaa0c`). Population: every `force-with-lease` in the file, from
`git grep -n 'force-with-lease' skills/develop-next/SKILL.md`, which returns five hits on five
lines.

| Site | What | Today |
| --- | --- | --- |
| `:503` | divergence HALT (tick block, `none` arm) | prose: "force-push local with --force-with-lease to origin/$BRANCH" |
| `:518` | stale arm push | `--force-with-lease="$BRANCH"` |
| `:519` | stale arm HALT | `git push --force-with-lease origin HEAD:$BRANCH` |
| `:815` | refusal block push | `--force-with-lease="$BRANCH"` |
| `:816` | refusal block HALT | `git push --force-with-lease origin HEAD:$BRANCH` |

- **The guard:** `SKILL.md:487` *(`if ! git merge-base --is-ancestor "origin/$BRANCH" HEAD; then`)*
  reads the ref, but never records the SHA it checked. Task 345's two `--cherry-mark` listings
  (`:497–498`, `"origin/$BRANCH...HEAD" "^origin/$BASE"`) read the ref again.
- **The pattern to copy:** `skills/develop-batch/SKILL.md:632`
  *(`LEASE=$(git rev-parse "origin/$BRANCH") || { echo "HALT: origin/$BRANCH could not be read — nothing ticked"; exit 1; }`)*
  then `git merge-base --is-ancestor "$LEASE" HEAD`, then the push
  `--force-with-lease="$BRANCH:$LEASE"` at `:646`. The refusal push is pinned to the refused tick
  commit at `:871` (`--force-with-lease="$BRANCH:$SHA"`).
- **Tests:** `shared/resources/tests/tick-in-pr-blocks.test.mjs`. Found by
  `grep -n 'force-with-lease\|owner pushes it\|could not be pushed' shared/resources/tests/tick-in-pr-blocks.test.mjs`
  and the literal sweep `git grep -n 'owner pushes it\|force-with-lease to origin' -- '*.test.*' 'tests/**' 'evals/**'`
  (no hit outside this file and the develop-batch file).
  - `:374` asserts the divergence HALT text, including `--force-with-lease to origin/…`.
  - `:391` and `:773` replay the owner's recovery with a bare `--force-with-lease=${BRANCH}`.
  - `:761` pins the refusal HALT's literal `the owner pushes it`, which the new wording removes.
  - `:585` and `:607` assert the empty-listing HALTs print no `--force-with-lease` at all; they must
    stay green.
  - The stale arm is covered at `:308`, and the refusal at `:656`.
- **The race-test prior art:** `shared/resources/tests/tick-in-pr-batch-blocks.test.mjs`
  `raceOnPush` (`:674`) rewrites the `push-policy.sh` stub so that, just before the block's push, a
  second clone pushes a commit and the item checkout fetches it. `runRecovery` (`:705`) parses the
  pinned SHA from the HALT and runs the owner's command. Both are the pattern this task copies.

### Overlap with task 345

Task 345 rewrote the same divergence listings and HALT message (now `:488–503`) and the comments
above the refusal push (now `:810–814`). It has merged (PR #993), so this task builds on its text:
it edits the message at `:503`, the listings at `:497–498`, and the push lines after `:814`.

### Remedy verification

Gate 7 marked the remedy `unverified`. The develop-batch form it copies is held by tests that went
red when each push site was reverted to a bare lease (task 336 gate 5 `status_reason`). The same
proof is this task's success criterion Q1, so the remedy is verified by the work, not assumed.

### Target Architecture

- The `none` arm reads `LEASE=$(git rev-parse "origin/$BRANCH")` (HALT if unreadable), guards with
  `git merge-base --is-ancestor "$LEASE" HEAD`, and task 345's two `--cherry-mark` listings read
  `"$LEASE...HEAD" "^origin/$BASE"`: the same listing format, naming the SHA that was checked.
- The stale arm pushes with `--force-with-lease="$BRANCH:$LEASE"`. Its HALT reads: "If
  origin/$BRANCH still holds $LEASE (a network or auth failure), the owner runs
  `git push --force-with-lease=$BRANCH:$LEASE origin HEAD:$BRANCH` and re-runs; if that is refused
  too, someone pushed, and their commits need review first". The wording is develop-batch's.
- The refusal block pushes with `--force-with-lease="$BRANCH:$SHA"`, and its HALT names the same
  pinned command.
- The divergence HALT names `--force-with-lease=$BRANCH:$LEASE` in place of task 345's
  "--force-with-lease to origin/$BRANCH"; the rest of task 345's wording stays.
- One sentence in the Step 3 prose states the rule, worded as develop-batch's is.

## 4. Scope

### In Scope

- ✅ The five sites in the table, and the Step 3 prose sentence.
- ✅ `tick-in-pr-blocks.test.mjs`: the updated HALT assertions, the pinned recovery replay, and a
  new race test per push site.
- ✅ CHANGELOG entry.

### Out of Scope

- ❌ develop-batch, which is already pinned (task 336).
- ❌ The divergence listing format, which is task 345.
- ❌ `tick-pr.sh` and Step 4's `pr` route. They push a fresh tick branch and do not force-push.

## 5. Breaking Changes

None in behaviour when nobody else pushes to the item branch. When someone does push between the
probe and the force-push, the run now HALTs instead of overwriting the push. That is the fix. The
HALT text changes, so anyone matching it by regex must update their pattern. Only
`tick-in-pr-blocks.test.mjs` does.

## 6. Implementation Plan

> Detailed implementation guide: [task.350.plan.develop-next-pinned-lease.md](task.350.plan.develop-next-pinned-lease.md)

### Phase 1: Pin the tick block (Low risk; after T345 merges)

- [x] Record `LEASE` at the divergence guard, and use it in the guard and the listing.
- [x] Pin the stale arm's push and HALT to `$LEASE`. Name the pinned command in the divergence HALT.

### Phase 2: Pin the refusal block (Low risk)

- [x] Pin the push at `:815` and the HALT at `:816` to `$SHA`.

### Phase 3: Tests and docs (Low risk)

- [x] Update `:374`, `:391`, `:761` and `:773` to the pinned form.
- [x] Add a race test for each push: an outside commit pushed to origin after the guard and before
  the push makes the push fail, the run HALT, and the outside commit stay on origin.
- [x] Mutation: revert each push to the bare lease, and exactly that site's race test goes red.
- [x] One Step 3 prose sentence, and the CHANGELOG `[Unreleased]` entry citing `(task 350)`.

## 7. Files Summary

**Core implementation:**
1. ✅ `skills/develop-next/SKILL.md`: Step 3 tick block and refusal block.

**Tests:**
2. ✅ `shared/resources/tests/tick-in-pr-blocks.test.mjs`

**Documentation:**
3. ✅ `CHANGELOG.md`

## 8. Testing Strategy

- **Block tests:** the shipped blocks, run as written against a fixture repository, as in the
  existing file.
- **The race:** a bare lease and a pinned lease both refuse when the remote-tracking ref is stale.
  They differ only when the ref is *fresh* and origin moved after the guard read it. So the test
  must fetch after the outside push (or update `refs/remotes/origin/<branch>` to it) before the
  block's push runs, and make the block push. Without that fetch, the bare lease refuses too, and the
  test proves nothing. Calibrate it first: with the bare lease, the outside commit is overwritten,
  and the test is red. The injection point is the `push-policy.sh` stub, which each block calls
  immediately before its push, as develop-batch's `raceOnPush` does; no `git` shim is needed.
- **Control:** with no outside push, the pinned push succeeds, and the existing stale-arm (`:308`)
  and refusal (`:656`) tests stay green.
- **Temp directories:** the file's existing fixture helper owns removal. New cases use it.
- **Command:** `node --test shared/resources/tests/tick-in-pr-blocks.test.mjs`, then
  `npm run test:remote` and `CI=true npm run test:remote`.

## 9. Success Criteria

### Functional

- [ ] F1: no `force-with-lease` in `skills/develop-next/SKILL.md` is bare. Each names
  `<branch>:<sha>`, in a push or in a printed recovery command (Phases 1–2).
- [ ] F2: with an outside commit on origin after the guard, and a fresh remote-tracking ref, the
  stale arm's push is refused and the outside commit stays on origin (Phase 1).
- [ ] F3: the same holds for the refusal block's push (Phase 2).
- [ ] F4: with no outside push, the stale arm and the refusal flow behave as today (the existing
  `:308` and `:656` tests).

### Performance

- [ ] P1: no new fetch or network call. `LEASE` is a local `rev-parse`.

### Code Quality

- [ ] Q1: each push site is mutation-proved by its race test, and the QA report names the test that
  went red.
- [ ] Q2: `npm run test:remote` passes, plain and under `CI=true`. `npm run bundle:check` and
  `python skills/create-skill/scripts/quick_validate.py skills/develop-next` pass.

### Migration

- [ ] M1: `CHANGELOG.md` `[Unreleased]` has the entry, citing `(task 350)`.

## 10. Risk Assessment

### High Risk

None.

### Medium Risk

1. **Merge conflict with task 345.**
   - Probability: none now: T345 merged (PR #993) before this task started. Impact: a manual rebase.
   - Mitigation: ranked after T345 on the roadmap; the citations in § 3 were re-read after it merged.

### Low Risk

1. **A race test that passes for the wrong reason.** A stale remote-tracking ref makes the bare lease
   refuse too. The calibration step in § 8 holds the test to the case where only the pin refuses.

## 11. Rollback Plan

- **Immediate:** revert the merge commit. The pushes return to the bare lease, which is today's
  behaviour.
- **Partial:** Phase 2 (the refusal block) can be reverted alone.
- **Triggers:** an in-PR tick that HALTs on a lease refusal with no outside push. That would mean
  `LEASE` or `SHA` was read wrongly.

## QA Testing Results

**QA Status**: WAIVED
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-04
**Quality Score**: 90/100
**Gate Decision**: WAIVED

### QA Report
- **Full Report**: [task.350.qa.1.develop-next-pinned-lease.md](./task.350.qa.1.develop-next-pinned-lease.md)
- **Gate File**: [task.350.gate.1.develop-next-pinned-lease.yml](./task.350.gate.1.develop-next-pinned-lease.yml)

### Test Coverage Summary
- **Tests Executed**: 36 (block tests) + 9517 (ci:fast, plain and CI=true)
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security: CONCERNS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
QA-1 (medium): the changed refusal blocks are a repo-state boundary that no probe-engine form reaches — waived by the owner (2026-12-04), citing the two committed race tests that execute the refusal. Both pins mutation-proved by their race tests. CR-1 and CR-2 are advisory.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.350.qa.1.develop-next-pinned-lease.md`
**Gate File**: `task.350.gate.1.develop-next-pinned-lease.yml`
**Gate Status**: WAIVED (decided CONCERNS). QA-1 was waived by the owner (Lorien Gamaroff), 2026-12-04.
**Quality Score**: 90/100

All Definition of Done criteria have been verified:

✅ **Success Criteria:** 8/8 met. F1–F4 are held by the block and race tests, and P1 by a network-call test added during `/finalise` (Step 8a, `c0f046574`). Q1 is held by the QA mutation records, Q2 by the QA record plus CI, and M1 by `CHANGELOG.md:9`.
✅ **PR Review:** PR #1024. No review is required on this repo; the Step 5c `/review-pr` report reads APPROVE with 0 findings.
✅ **CI:** SUCCESS on `c0f046574` (6/6 checks).
✅ **Documentation:** CHANGELOG cites `(task 350)`, and the develop-next Step 3 prose states the pinned-lease rule.
✅ **Security Review:** PASS by recorded override. The only finding is the probe zero-guard, which the owner's waiver covers.
➖ **Compliance Review:** not applicable.

**Task marked as ACCEPTED on:** 2026-12-04

**Detailed Verification Log:** See `task.350.dod.1.develop-next-pinned-lease.md` for the complete verification evidence, the deviations and the timestamps.

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-03 | 1.0     | Initial draft | create-task |
| 2026-12-04 | 1.1     | Review passed (8/10) — citations re-measured after task 345 merged, listing kept in T345's format reading `$LEASE`, `:761` literal pin listed, race injection named as the `push-policy.sh` stub | review-task |
| 2026-12-04 |         | Status → ready-for-development | review-task |
| 2026-12-04 |         | Implemented — 3 files (develop-next Step 3, its block tests, CHANGELOG), 2 new race tests, 4 updated; each push site mutation-proved | develop |
| 2026-12-04 |         | QA gate CONCERNS (90/100) — 1 finding | qa-task |
| 2026-12-04 |         | QA gate WAIVED (90/100) — QA-1 waived by owner | qa-task |
| 2026-12-04 | 1.2 | DoD passed — accepted (PR #1024) | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: pin the tick block
- [x] Phase 2: pin the refusal block
- [x] Phase 3: tests and docs

## References

- Gate 7 `recommendations.future`: `../task.336.develop-batch-ticks-inside-the-item-pr/task.336.gate.7.develop-batch-ticks-inside-the-item-pr.yml`
- First raised: `../task.336.develop-batch-ticks-inside-the-item-pr/task.336.gate.4.develop-batch-ticks-inside-the-item-pr.yml` `recommendations.future`
- The develop-batch rule: `skills/develop-batch/SKILL.md` Step 3.1, "The push never deletes a commit it has not read"
- Overlapping work: `../task.345.develop-next-divergence-halt-listing/task.345.develop-next-divergence-halt-listing.md`

## Notes

- QA report: `task.350.qa.{N}.develop-next-pinned-lease.md`; gate: `task.350.gate.{N}.develop-next-pinned-lease.yml`; bugs: `task.350.bug.{N}.{name}.md`, all co-located here.
