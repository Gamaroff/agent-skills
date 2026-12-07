# Sprint Review Summary - Close four /finalise gaps found running it in a large consumer monorepo

**Story/Task ID:** task.351
**Completed Date:** 2026-12-07
**Completed By:** Claude (develop-task pipeline)
**Pull Request:** [#1039](https://github.com/Gamaroff/agent-skills/pull/1039)

---

## Summary

`/finalise` and the QA read-back now work in repositories with a very large tracked-file list. The owner can defer a compliance check the same way a security probe case is deferred. The probe engine can test a predicate that returns the offending key. On a Bitbucket-hosted repository, `/finalise` no longer needs `gh`.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1 `finalise-rerun-scope.js merge` and `qa-read-back.js` complete when the tracked-path list exceeds 1 MiB. Every `references/*.js` git call is bounded, and a guard test enforces it.
- [x] #2 A compliance check the owner deferred in `deferrals.json` reads `Deferred`, never PASS.
- [x] #3 A probe on a `fn(value): string | null` predicate reports no false overblock.
- [x] #4 On Bitbucket without `gh`, `/finalise` resolves the PR state with no flags passed by hand.
- [x] #5 `merge` runs within 10% of v0.74.0: median per-pair ratio 1.046 over 10 interleaved pairs.
- [x] #6 When `gh` is present, no extra network call is added.
- [x] #7 / #8 `npm test`, `ci:fast` and `bundle --check` are green in CI on the head.
- [x] #9 Every new test is mutation-proved. 21 records are in qa.1 § Mutation proofs.
- [x] #10 Consumers need no action beyond `setup-consumer.sh --update`.
- [x] #11 / #12 The CHANGELOG has an entry for each phase, and the deferral key is documented in `configuration.md`.

### Key Features Implemented

- **Bounded git reads (Phase 1)**: `maxBuffer` is set on every git call in the finalise and QA engines, which fixes `ENOBUFS` in large repositories.
- **Compliance deferral (Phase 2)**: Step 3b.2 routes a failing compliance check through the same deferral matcher and owner list that security probes use.
- **Probe refusal adapter (Phase 3)**: adds the `--refusal non-null` and `--input-shape object-key` flags and a new `payload-key` corpus sink.
- **Forge-neutral PR reads (Phase 4)**: `pr-read.sh` now reads the PR state and merge commit on both forges. Steps 0b, 3a and 6c read through it, and `finalise-diff.sh` gains a merge-commit arm.

---

## Technical Details

### Files Modified/Created

- `shared/resources/finalise-rerun-scope.js`, `criteria-drift.js`, `finalise-record-preflight.js`, `doc-links.js`, `qa-read-back.js` - bounded git reads
- `shared/resources/finalise-deferral-match.js`, `skills/finalise/SKILL.md` - compliance deferral, and Step 0b, 3a and 6c reads
- `shared/resources/security-probe.mjs`, `security-input-corpus.mjs`, `security-input-corpus.md`, `probe-boundary-rule.md` - adapter flags and the `payload-key` sink
- `shared/resources/pr-read.sh`, `finalise-diff.sh`, `finalise-dod-ac-prompt.md` - forge-neutral PR reads
- Tests: `git-output-bounded.test.mjs`, `finalise-deferral-match-compliance.test.mjs`, `security-probe.test.mjs`, `pr-read.test.sh`, `finalise-diff.test.mjs`, `evals/shared/tests/finalise-preconditions.test.mjs`, `finalise-6c-head-read.test.mjs`

### Architecture/Design Decisions

Phase 3 took the adapter option: two engine flags instead of a new predicate form. Phase 4 branches on `VCS` and reads through the existing `pr-read.sh`, so no new forge client was needed. Two merged-PR cases are deferred to task 357: CI reading 2 on a merged PR, and the resolver's body rung.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Tests:** a test per phase beside its engine. Each of the 21 new tests is mutation-proved, and the record names the test that went red.
- **Test Coverage:** every new route is covered, including the fail-closed paths.

### Code Review

- **Reviewers:** Step 5c `/review-pr` (APPROVE). The host requires no human review.
- **QA Gate:** PASS, 100/100, in 1 cycle
- **Review Comments Addressed:** CR-1 is routed to task 357. CR-2 is an advisory cleanup.

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] The probe boundary held: 9 candidates executed, 0 reproduced, 0 escapes (`task.351.dod.2.security.run.json`)
- [x] No hardcoded secrets, no unsafe exec, no new dependencies

### Compliance Review

✅ **Not applicable** - internal developer tooling; no personal, payment, UI or health data.

---

## Documentation

### Updated Documentation

- [x] `CHANGELOG.md` `[Unreleased]`, one entry per phase
- [x] `docs/reference/configuration.md` (`finalise.deferralApprover` covers compliance ids)
- [x] `probe-boundary-rule.md`, `security-input-corpus.md`, `skills/finalise/SKILL.md`

---

## Demo Notes

### How to Verify

1. Run `node --test shared/resources/tests/git-output-bounded.test.mjs`. The >1 MiB cases pass.
2. Run `node --test shared/resources/tests/security-probe.test.mjs --test-name-pattern "task 351"`. The payload-key adapter cases pass.
3. Run `bash shared/resources/tests/pr-read.test.sh`. State and merge-commit reads pass on both forges.

---

## Impact & Value

### User Impact

`/finalise` no longer fails on large consumer repositories, or on Bitbucket repositories without `gh`. Owners can record a deliberate compliance deferral instead of being stuck with a gap.

### Technical Impact

Every git read in the finalise and QA engines is bounded, and a guard test holds that. All PR reads go through one forge-neutral reader.

---

## Known Limitations & Future Work

### Current Limitations

- Bug mode's `finalise-dod-fix-evidence-prompt.md` still reads the PR state with `gh`.
- CI reading 2 on a merged PR, and the resolver's body rung on a merged PR, are not yet handled.

### Suggested Follow-Up Stories

- task 357 - finalise on a merged PR: CI reading and body rung

---

## Metrics

- **Lines of Code Changed:** +4471 / -246 across 67 files (PR #1039)
- **QA Cycles:** 1

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
