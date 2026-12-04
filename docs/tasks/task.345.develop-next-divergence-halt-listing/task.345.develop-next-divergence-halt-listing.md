---
id: task.345
title: "develop-next's divergence HALT marks pre-rebase copies"
type: task
description: "The in-PR tick block's divergence HALT lists each side with --cherry-mark and without the base's commits, so after an unpushed rebase the branch's own commits read `=` and an outside push stands out as `+`; two comments that blame a refused drop for leaving local behind origin are corrected to a crash after a successful drop."
tags: [develop-next, tick, in-task-pr, halt, qa-follow-up]
category: refactoring
status: accepted
priority: Low
risk_level: low
created: 2026-12-01
updated: 2026-12-04
assignee: Claude
estimated_effort_hours: 4
github_issue: 993
completed_date: 2026-12-04
pr_number: 1019
---

# Technical Task: develop-next's divergence HALT marks pre-rebase copies

**GitHub Issue**: [#993](https://github.com/Gamaroff/agent-skills/issues/993)

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.345.review.1.develop-next-divergence-halt-listing.md` implemented 2026-12-03

---

## 1. Overview

task.335 added a divergence check to `/develop-next`'s in-PR tick block. When `probe` answers `none`
and `origin/$BRANCH` is not an ancestor of `HEAD`, the block prints both sides and HALTs, and the
owner decides between two causes: an unpushed rebase (force-push local) or someone else's push
(review it first). The listing is meant to make that call easy, but after an unpushed rebase it does
not. The local side also lists every base commit the rebase brought in, and nothing marks which
origin commit is a pre-rebase copy of which local one (CR-701).

This task changes the two listings so equivalent commits are marked `=` and the base's commits are
left out. It also corrects two comments that say a HALT at `drop` leaves local behind origin. A
refused `drop` resets nothing; it is a crash **after** a successful `drop` that does (CR-401).

**Deliverables:** the two `git log` lines and the HALT message in `skills/develop-next/SKILL.md`; two
corrected comments in the same file; updated assertions in
`shared/resources/tests/tick-in-pr-blocks.test.mjs`; a CHANGELOG entry.

**Outcome:** after an unpushed rebase, each of the branch's own commits is marked `=` in both lists,
and no base commit is listed. After an outside push, the outside commit is marked `+` on the origin side.

Source: CR-701 in task.335 QA cycle 7 and gate 7 `recommendations.future`; CR-401 in gate 4 and
gate 7 `recommendations.future`.

## 2. Motivation

**Current problems:**

- **The local list includes the base's commits.** After an unpushed rebase onto a base that moved,
  `git log --oneline "origin/$BRANCH..HEAD"` lists the rebased work **and** every commit the base
  gained. Measured in a scratch repository (§ 3): the local side shows `work` and `roadmap moved`,
  where only `work` is the branch's own commit.
- **Nothing pairs a pre-rebase copy with its rebased commit.** The two lists show different SHAs
  with the same subject. The owner has to compare subjects by eye to tell an unpushed rebase from an
  outside push. That is the one judgement this HALT exists to support, and the one where a mistake
  either discards someone's commits (force-push over them) or merges them unreviewed.
- **Two comments give the wrong cause.** The refusal block's comment and the tick block's `on-branch`
  comment both say a HALT at `drop` leaves local behind origin. `drop` that refuses prints
  "nothing was reset" and exits. Only a crash after a successful `drop` (before the push) leaves
  local behind. A future reader would reason about resume from the wrong state.

**Benefits:**

- The owner reads the likely cause off the markers: an origin `=` hints at a pre-rebase copy; any `+`
  on the origin side needs review (QA cycles 3–4: the markers are a hint, confirmed by the comparison
  the HALT names).
- The base's commits no longer pad the local list.
- The comments match the code they describe.

## 3. Technical Background

### Current Architecture

All citations are against `develop` `b90998e01`. At review (`18e781241`) every `SKILL.md`
coordinate below had moved by +17 (listing `:488–490`, `on-branch` comment `:531`, refusal comment
`:796`) and the two tests by +2 (`:355`, `:393`); re-grep by the quoted text before editing.

- **Divergence check, tick block `none` arm:** `skills/develop-next/SKILL.md:470`
  *(`if ! git merge-base --is-ancestor "origin/$BRANCH" HEAD; then`)*. The listings are `:471`
  *(`echo "Only on origin/$BRANCH:"; git log --oneline "HEAD..origin/$BRANCH"`)* and `:472`
  *(`echo "Only on local $BRANCH:"; git log --oneline "origin/$BRANCH..HEAD"`)*. The HALT message is
  `:473` *(`HALT: origin/$BRANCH carries commits local $BRANCH lacks — nothing ticked. If they are the
  pre-rebase copies …`)*. The gate's `SKILL.md:451` coordinate predates tasks 341 and 342.
- **`BASE` is already bound in the block:** `skills/develop-next/SKILL.md:442`
  *(`BASE="{baseBranch}"`)*, and the same arm rebases onto `origin/$BASE` a few lines later
  (`git rebase -q "origin/$BASE"`). So `origin/$BASE` is the ref the unpushed rebase used.
- **CR-401 site 1, tick block `on-branch` arm:** `skills/develop-next/SKILL.md:514–516`
  *(`# \`on-branch\` allows a local branch that lags origin's tick: a refusal block that HALTed at
  # \`drop\`, its fetch or an aborted rebase leaves one.`)*. The gate's `:461` coordinate is stale.
- **CR-401 site 2, refusal block:** `skills/develop-next/SKILL.md:779–780`
  *(`# The old tick is still on origin until this push. A HALT at \`drop\`, the fetch or an aborted
  rebase`)*. The gate's `:723` coordinate is stale.
- **What a refused drop does:** `skills/develop-next/SKILL.md:774–775`
  *(`tick-in-pr.js drop … || { echo "HALT: tick-in-pr.js drop refused — nothing was reset"; exit 1; }`)*.
  The fetch and the rebase that follow run only after a successful drop, so "a HALT at the fetch or
  an aborted rebase" is correct as written. Only the `drop` clause is wrong.
- **Tests that read the listing:** `shared/resources/tests/tick-in-pr-blocks.test.mjs` extracts the
  Step 3 blocks from `SKILL.md` (`:36` *(`const SKILL = join(REPO_ROOT, "skills", "develop-next", "SKILL.md")`)*,
  `:60–80`) and runs them with `bash -u` in a temporary repository. Two tests assert on the listing:
  - the CR-501 test (`:353`, "a crash between the pre-tick rebase and its push") at `:375–376`
    *(`/Only on origin\/feature\/task\.1\.x:\n[0-9a-f]+ work\n/`)*. Its base moved by a commit named
    `roadmap moved`, so today's local list holds that commit as well.
  - the CR-601 test (`:391`, "commits pushed to origin from elsewhere") at `:404–406`
    *(`/Only on origin\/feature\/task\.1\.x:\n[0-9a-f]+ outside\n/`)*.
- **Not bundled.** `skills/develop-next/SKILL.md` is a source file, not a `references/` copy, so it is
  edited in place and `npm run bundle` does not touch it. No other skill carries this block today
  (`grep -rn "Only on local" skills/ shared/`: only `skills/develop-next/SKILL.md:472`).

### The remedy, verified (gate 7 marks it `remedy: unverified`)

The gate's remedy is `git log --oneline --cherry-mark --left-right origin/$BRANCH...HEAD`. It was run
once in a scratch repository (git 2.56.0): `base` on `develop`; `work` on `feature`, pushed; `roadmap
moved` added to `develop`; `feature` rebased onto `origin/develop` and **not** pushed.

```
$ git log --oneline origin/feature..HEAD              # today's local list
c80d783 work
1b058d4 roadmap moved
$ git log --oneline HEAD..origin/feature              # today's origin list
f48976a work
$ git log --oneline --cherry-mark --left-right origin/feature...HEAD   # the gate's remedy
= f48976a work
= c80d783 work
> 1b058d4 roadmap moved
```

**Finding:** the remedy marks the pre-rebase pair `=`, but it does **not** hide the base's commits.
`roadmap moved` still shows, marked `>`. So the gate's remedy fixes half of CR-701. Excluding the
base closes the other half:

```
$ git log --oneline --cherry-mark --left-right origin/feature...HEAD ^origin/develop
= f48976a work
= c80d783 work
```

With an outside commit also pushed to `origin/feature`, the same command shows it unmarked as a
pair:

```
< 360e26e outside push
= c80d783 work
= f48976a work
```

The per-side forms keep today's two headings. `--left-only` / `--right-only` with `--cherry-mark`
print `=` for a commit with an equivalent on the other side and `+` for one without:

```
$ git log --oneline --cherry-mark --right-only origin/feature...HEAD
= c80d783 work
+ 1b058d4 roadmap moved
```

### Target Architecture

- The two listing lines become:
  - `git log --oneline --cherry-mark --left-only "origin/$BRANCH...HEAD" "^origin/$BASE"` under
    `Only on origin/$BRANCH:` (QA cycle 2, T345-QA-4: QA cycle 1 dropped this exclusion so a copy
    the base already holds would read `=`, but then an outside commit matching any base commit read
    `=` too and drew the force-push advice; the exclusion is restored, and such a copy reads `+`,
    which only asks for review)
  - `git log --oneline --cherry-mark --right-only "origin/$BRANCH...HEAD" "^origin/$BASE"` under
    `Only on local $BRANCH:`
- Keeping the two headings keeps the owner's question per side ("what is only on origin?") and keeps
  both tests' heading anchors. Each line now starts with `=` or `+`.
- The HALT message reads the markers: an origin line marked `=` is a patch-id match with one of
  local's own commits, a hint that it is a pre-rebase copy; since a patch-id ignores whitespace and
  pairs empty commits, the HALT names `git range-diff origin/$BASE origin/$BRANCH HEAD` as the
  comparison to run before any force-push (QA cycle 3, T345-QA-6). range-diff skips merge commits,
  so every `+` line is reviewed on its own as well (QA cycle 4, T345-QA-8). An origin `+` line
  matches none of local's own commits (an outside push, a merge, or a commit the base already took),
  and it needs review first; on the local list, `=` has a match on origin and `+` is not on origin
  yet (T345-QA-9). An empty origin list HALTs on its own (QA cycle 2).
- **Why excluding `origin/$BASE` is safe.** The unpushed rebase was onto `origin/$BASE`, so every
  base commit it brought in is reachable from that ref. A commit hidden on the origin side is one the
  base already holds, so it was reviewed when it reached the base. If the local `origin/$BASE` ref is
  stale, fewer commits are hidden, never more: the listing degrades towards today's, it does not lose
  an outside commit. This is an output change only; the HALT condition (`:470`) is unchanged.
- **CR-401:** both comments say that a crash after a successful `drop`, a HALT at the fetch, or an
  aborted rebase leaves local behind origin's tick, and that a refused `drop` resets nothing.

## 4. Scope

### In Scope

- ✅ The two listing lines and the HALT message of the divergence check in `skills/develop-next/SKILL.md`.
- ✅ The two CR-401 comments in the same file.
- ✅ The listing assertions in the CR-501 and CR-601 tests, plus one new assertion that a base
  commit is not listed.
- ✅ A CHANGELOG `[Unreleased]` entry.

### Out of Scope

- ❌ **CR-302** (a resume after a transient fetch failure past `drop` ends at the spent-retry HALT).
  The owner decided on 2026-12-01 to keep the HALT: it fails closed and the owner resolves it. No
  automatic re-entry of the refusal block's fetch, rebase and push.
- ❌ Changing when the HALT fires. The ancestry check stays exactly as it is; only what it prints
  changes.
- ❌ `/develop-batch`. Its divergence HALTs (`skills/develop-batch/SKILL.md`, the rebase block and the
  in-PR tick block task 336 added) keep the unmarked listing; applying this one there is a follow-up
  (QA cycle 1, T345-QA-3: this line first said develop-batch had no in-PR tick block).
- ❌ Any other gate 7 future item (CR-305, CR-204, ref-name validation, the develop-batch block test).

## 5. Breaking Changes

None. The HALT still fires on the same condition and still exits 1. Only the text an owner reads
changes: list lines gain a leading `=` or `+`, and base commits are no longer listed. No script parses
this output.

## 6. Implementation Plan

> Detailed implementation guide: [task.345.plan.develop-next-divergence-halt-listing.md](task.345.plan.develop-next-divergence-halt-listing.md)

### Phase 1: mark the listing (Risk: Low)

Files: `shared/resources/tests/tick-in-pr-blocks.test.mjs`, `skills/develop-next/SKILL.md`.

- [x] Change the tests first and confirm each is red on the unchanged block: the CR-501 test expects
      `= ` before `work` on both sides and no `roadmap moved` line; the CR-601 test expects `+ ` before
      `outside` on the origin side.
- [x] Replace the two `git log` lines with the `--cherry-mark --left-only` / `--right-only` forms
      that exclude `^origin/$BASE`.
- [x] Reword the HALT message to name the markers.

### Phase 2: correct the CR-401 comments (Risk: Low; independent of Phase 1)

File: `skills/develop-next/SKILL.md`.

- [x] The `on-branch` comment in the tick block: a crash after a successful `drop`, a HALT at the
      fetch, or an aborted rebase leaves the lagging branch; a refused `drop` resets nothing.
- [x] The comment above the push in the refusal block: the same correction.

### Phase 3: docs (Risk: Low; after Phase 1)

- [x] `CHANGELOG.md` `[Unreleased]`: an entry citing `(task 345)`.
- [x] `npm run validate -- skills/develop-next`.

## 7. Files Summary

**Core implementation:**

1. ✅ `skills/develop-next/SKILL.md`: the divergence listing (`:471–473`) and two comments (`:514–516`, `:779–780`).

**Tests:**

2. ✅ `shared/resources/tests/tick-in-pr-blocks.test.mjs`: the CR-501 (`:353`) and CR-601 (`:391`) tests.

**Documentation:**

3. ✅ `CHANGELOG.md`: `[Unreleased]`.

## 8. Testing Strategy

**Unit:** `command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs`. The suite runs the
block extracted from `SKILL.md`, so it tests the shipped text, not a copy.

- **CR-501 test (unpushed rebase, base moved by `roadmap moved`):** the origin list is exactly one
  line, `= <sha> work`; the local list is exactly one line, `= <sha> work`; no line of the output
  contains `roadmap moved`.
- **CR-601 test (outside push, no rebase):** the origin list holds `+ <sha> outside`; the HALT message
  still names the review case. Its regex pins the old phrase `otherwise someone else pushed, and
  their commits need review first`, which the new HALT sentence drops, so it is updated with the
  block (plan § Phase 1), as is the CR-501 test's `If they are the pre-rebase copies` regex.
- **Unchanged:** both tests keep their existing assertions on exit code, `HEAD`, origin and
  `tickCommit`.

**Mutations** (apply with the edit tool, run, revert, confirm a clean `git diff`):

| Mutation | Red |
| --- | --- |
| drop `--cherry-mark` from both lines | CR-501 and CR-601 listing assertions |
| drop `"^origin/$BASE"` from the local line | CR-501's "no `roadmap moved`" assertion only |
| swap `--left-only` and `--right-only` | CR-601's origin-side `+ outside` assertion |

**Regression:** the full suite with `CI=true` through `npm run test:remote`.

## 9. Success Criteria

### Functional

- [ ] F1: after an unpushed rebase onto a base that moved, both lists show only the branch's own commit, each line marked `=`, and no base commit is listed (CR-501 test, Phase 1).
- [ ] F2: after an outside push, the origin list marks the outside commit `+`, and the HALT message tells the owner that a `+` line on origin needs review first (CR-601 test, Phase 1).
- [ ] F3: the HALT condition and its exit code are unchanged; both tests' existing assertions on `HEAD`, origin and `tickCommit` still pass.
- [ ] F4: neither CR-401 comment says a HALT at `drop` leaves local behind origin; both name a crash after a successful `drop` (Phase 2).

### Performance

- [ ] P1: no bound is claimed; the HALT path runs two `git log` calls, as today.

### Code Quality

- [ ] Q1: each mutation in § 8 turns red the tests it names. Record each in the QA report's mutation table.
- [ ] Q2: `npm run validate -- skills/develop-next` exits 0. Record it in the QA report.
- [ ] Q3: the PR's CI run is green. Record the pre-push `CI=true npm run test:remote` result in the QA report.

### Migration

- [ ] M1: `CHANGELOG.md` `[Unreleased]` has the entry, citing `(task 345)`.

## 10. Risk Assessment

### HIGH

None.

### MEDIUM

None.

### LOW

1. **A stale `origin/$BASE` ref.** Probability is low, because the same block fetched and rebased
   onto it. Impact: some base commits show again, marked `+` on the local side, which is today's
   output plus markers. It never hides an outside commit on the origin side.
2. **An unfamiliar marker.** An owner may not know `=` and `+`. The HALT message names both, and the
   listing still sits under the same two headings.
3. **`git` versions.** The forms were run on git 2.56.0 only. The CI run of
   `tick-in-pr-blocks.test.mjs` exercises them on the runner's git, so a version that lacks them
   turns the suite red rather than failing silently on a real run.
4. **A missing `origin/$BASE` ref.** `git log` then errors and prints no list. The HALT still fires
   and still exits 1, because the listing does not decide it. The test fixture pushes `develop` with
   `-u` (`tick-in-pr-blocks.test.mjs:180`), so the ref exists in both tests.

## 11. Rollback Plan

**Immediate rollback (< 1 hour):** revert the task's merge commit on `develop`. Trigger: the HALT
listing is empty or wrong on a real run. Validation: `tick-in-pr-blocks.test.mjs` passes on the
reverted tree.

**Partial rollback:** Phase 2 is comments only and is independent. Revert Phase 1's lines alone if
the listing misleads.

**Forward fix:** wording problems in the HALT message are fixed forward.

## QA Testing Results

**QA Status**: CONCERNS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-03
**Quality Score**: 90/100
**Gate Decision**: WAIVED. Gate 5 read CONCERNS at the loop limit. On 2026-12-04 the owner accepted the residual through `accept-qa-residual`: T345-QA-11 and T345-QA-12 are waived because they err toward review and never toward a force-push. The wording fix is followed up in bug 6.

### QA Report
- **Full Report**: [task.345.qa.5.develop-next-divergence-halt-listing.md](./task.345.qa.5.develop-next-divergence-halt-listing.md)
- **Gate File**: [task.345.gate.5.develop-next-divergence-halt-listing.yml](./task.345.gate.5.develop-next-divergence-halt-listing.yml)

### Test Coverage Summary
- **Tests Executed**: 34
- **Phases Verified**: 3/3
- **Critical Issues**: 0
- **NFR Status**: Security PASS, Performance PASS, Reliability CONCERNS, Maintainability PASS

### Key Findings
Cycle 4's fixes hold (T345-QA-8, -9 and -10; bug 5 closed). Two findings remain:

- **T345-QA-11** (medium, reproduced): a clean rebase that changes a branch commit's context lines makes both copies read `+`. The HALT's closed list of `+` causes then names someone else as the author. This error leads to a review, never to a force-push.
- **T345-QA-12** (low): wording.

The 5-gate budget is spent, so the loop escalated.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

### QA Report Summary

**QA Report**: `task.345.qa.5.develop-next-divergence-halt-listing.md`
**Gate File**: `task.345.gate.5.develop-next-divergence-halt-listing.yml`
**Gate Status**: WAIVED (90/100)
**Waiver**: T345-QA-11 and T345-QA-12 are wording-only, and both err toward review, never toward a force-push. Bug 6 is the follow-up. Approved by Lorien Gamaroff.

All Definition of Done criteria have been verified:

✅ **Acceptance Criteria:** 9/9 met (F1–F4, P1, Q1–Q3, M1). Q3 was graded on CI reading 1, SUCCESS @ `b00d6e57da89`.
✅ **PR Review:** PR #1019. The host requires no reviews, so the 5c report `task.345.pr-review.1.develop-next-divergence-halt-listing.md` (CONCERNS, doc-only findings fixed) stands in.
✅ **Tests:** `tick-in-pr-blocks.test.mjs` 34/0. Mutations A–H are recorded in QA reports 1–5.
✅ **Documentation:** the `CHANGELOG.md` `[Unreleased]` entry cites (task 345), and the skill file has been updated.
✅ **Security Review:** PASS (no boundary; secrets and unsafe-pattern scans clean).
⚠️ **Compliance Review:** not applicable.

**Task marked as ACCEPTED on:** 2026-12-04

**Detailed Verification Log:** See `task.345.dod.1.develop-next-divergence-halt-listing.md` for the full verification evidence and timestamps.

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-01 | 1.0     | Initial draft | create-task |
| 2026-12-01 | 1.1 | Effort lowered from 8h (rubric) to 4h: one listing change, two comments, two test updates (approved by the owner) | owner amendment |
| 2026-12-03 | 1.2 | Review passed (9/10): the CR-601 test's pinned HALT phrase added to the plan's test edits; line anchors re-measured (+17); proposed `git log` forms re-run in a scratch repo | review-task |
|            |     | Status → ready-for-development | review-task |
| 2026-12-03 |  | Implemented — 3 files (SKILL.md listing + HALT + 2 comments, block test, CHANGELOG), 2 tests tightened, 3 mutations proven | develop |
| 2026-12-03 |  | QA gate CONCERNS (80/100) — 3 findings | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 1, 3 findings (origin list compared with the base, listing failures HALT, scope line corrected), 2 tests added | qa-fix |
| 2026-12-03 |  | QA gate FAIL (80/100) — 2 findings | qa-task |
|            |     | Status → in-progress | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 2, 2 findings (origin-list exclusion restored, empty list HALTs, `+` wording scoped), 2 tests added; Status → ready-for-review | qa-fix |
| 2026-12-03 |  | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-03 |  | QA findings fixed — cycle 3, 2 findings (the HALT no longer certifies a force-push on `=`; it names the range-diff comparison; test comment corrected), 1 test added | qa-fix |
| 2026-12-03 |  | QA gate CONCERNS (90/100) — 3 findings | qa-task |
| 2026-12-04 |  | QA findings fixed — cycle 4, 3 findings (the HALT says range-diff skips merges, the marker definitions are scoped to each list, the "every line `=`" claim is corrected), 1 test added | qa-fix |
| 2026-12-04 |  | QA gate CONCERNS (90/100) — 2 findings; loop limit reached, escalated | qa-task |
| 2026-12-04 |  | QA residual accepted by owner — gate 5 WAIVED (T345-QA-11/12; follow-up bug 6); PR review CONCERNS (doc-only, fixed) | develop-task |
| 2026-12-04 | 1.3 | DoD passed — accepted (PR #1019); gate 5 WAIVED by owner, follow-up bug 6 | finalise |
<!-- change-log-end -->

## Progress Tracking

- [x] Phase 1: mark the listing
- [x] Phase 2: correct the CR-401 comments
- [x] Phase 3: docs

## References

- CR-701: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.qa.7.develop-next-ticks-inside-the-item-pr.md` § New Findings This Cycle
- CR-401: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml` `recommendations.future`
- Both, as carried: `../task.335.develop-next-ticks-inside-the-item-pr/task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml` `recommendations.future`
- CR-601 / CR-602 (why the HALT lists both sides): `../task.335.develop-next-ticks-inside-the-item-pr/task.335.implementation.1.develop-next-ticks-inside-the-item-pr-initial-run.md`

## Notes

- task.350 (pinned lease) rewrites the same divergence block (`SKILL.md:488–490`). Whichever lands
  second rebases onto the other and keeps both changes: this task's marked listing, task.350's lease.
- QA report: `task.345.qa.{N}.develop-next-divergence-halt-listing.md`; gate: `task.345.gate.{N}.develop-next-divergence-halt-listing.yml`; bugs: `task.345.bug.{N}.{name}.md`, all co-located here.
