# Definition of Done Verification

**Story/Task:** task.372.review-bug-stale-pre-pass-diffs-named-files
**Verification Started:** 2026-12-15T14:02Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.372.qa.3.review-bug-stale-pre-pass-diffs-named-files.md`
**Gate File Found:** `task.372.gate.3.review-bug-stale-pre-pass-diffs-named-files.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**QA cycles:** 3 (gate 1 FAIL → gate 2 FAIL → gate 3 PASS)
**PR review (5c):** `task.372.pr-review.1.review-bug-stale-pre-pass-diffs-named-files.md` — ✅ APPROVE, 0 findings

**Immediate Actions from QA:** None
**Preconditions preflight:** ok (PR #1083 OPEN, review decision null — no reviews required on this host)
**Record criteria preflight:** ok — #9 (mutation proofs, qa.1:85 / qa.2:108) and #11 (LAN count, qa.3:100) are recorded in committed QA reports
**Re-run at head:** not-configured

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS
**PR:** #1083 (source: branch)
**PR Status:** OPEN (PR #1083)
**PR diff:** source=merge-base base=3f33c6f8b682 head=220c94469c73 files=25 excluded=2
**PR Review Decision:** null (no review required on this host). The 5c report `task.372.pr-review.1.review-bug-stale-pre-pass-diffs-named-files.md` reads APPROVE and stands in for it
**AC YAML:** extracted from the agent's transcript (10282 bytes, sha256 705b94da…, verified)
**Re-run scope:** full (no-prior-record) — 13 re-judged, 0 carried

### Acceptance Criteria

#### #1: moved lists exactly the changing commit; unmoved control; nothing before baseline

**Status:** ✅ PASS

- Code evidence: `shared/resources/bug-moved-since.js:292`
- Test evidence: `shared/resources/tests/bug-moved-since.test.mjs:102` (also :118 and :129; per-PR `npm test`)

#### #2: an uncommitted bug uses its created date from local midnight, and the output names the baseline source

**Status:** ✅ PASS

- Code evidence: `shared/resources/bug-moved-since.js:288`
- Test evidence: `shared/resources/tests/bug-moved-since.test.mjs:155` (also :140 and :172)

#### #3: only exact tracked files count; directories, globs and . are ignored; file:N counts

**Status:** ✅ PASS

- Code evidence: `shared/resources/bug-moved-since.js:119`
- Test evidence: `shared/resources/tests/bug-moved-since.test.mjs:225` (also :237 and :375)

#### #4: a shallow clone answers shallow with exit 1

**Status:** ✅ PASS

- Code evidence: `shared/resources/bug-moved-since.js:253`
- Test evidence: `shared/resources/tests/bug-moved-since.test.mjs:198`

#### #5: Phase 1.5 runs the engine before the dispatch; Agent B takes {MOVED_SINCE} and reads the diffs first

**Status:** ✅ PASS

- Code evidence: `skills/review-bug/SKILL.md:60`
- Test evidence: `skills/review-bug/tests/review-bug.test.js:77` (also :101)

#### #6: an engine failure leaves the pre-pass running as it does today

**Status:** ✅ PASS

- Code evidence: `skills/review-bug/SKILL.md:66`
- Test evidence: `skills/review-bug/tests/review-bug.test.js:96`

#### #7: the Consumption rules are unchanged

**Status:** ✅ PASS

- Code evidence: `skills/review-bug/references/review-bug-prepass-prompts.md:80`
- Test evidence: `NOT_APPLICABLE: documentation criterion`
- Note: the two prompt hunks (Variables, Agent B) do not reach `## Consumption`

#### #8: no performance bound set

**Status:** ✅ PASS

- Code evidence: task document line 212
- Test evidence: `NOT_APPLICABLE: no performance tests applicable`

#### #9: all three § 8 mutations turn a test red, recorded in the QA report

**Status:** ✅ PASS

- Code evidence: the `task.372.qa.1` report, line 85
- Test evidence: `NOT_APPLICABLE: process criterion`
- Members: range → qa.2:112 ✅; path filter → qa.2:113 ✅; `T00:00:00` → qa.2:114 ✅

#### #10: bundle:check, validate review-bug and prettier --check all clean

**Status:** ✅ PASS

- Code evidence: the `task.372.qa.2` report, line 101 (and qa.3:58, gate.3:47)
- Test evidence: `.github/workflows/validate.yml:128` (per-PR)

#### #11: CI=true npm run test:remote green on the LAN server, counts recorded

**Status:** ✅ PASS

- Code evidence: the `task.372.qa.3` report, line 100 (9962 tests, 0 failed, 3 skipped)
- Test evidence: `NOT_APPLICABLE: measured criterion`

#### #12: CHANGELOG.md [Unreleased] entry

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:9` (also :44)
- Test evidence: `evals/shared/tests/changelog-entry-drift.test.mjs:1` (a post-merge guard)

#### #13: no consumer action needed

**Status:** ✅ PASS

- Code evidence: task document line 216
- Test evidence: `NOT_APPLICABLE: documentation criterion`

### Advisory (not a gap)

- **#9**: the § 8 mutation proofs were last recorded at `ed7341109`. Cycle 2 (`b370edc6c`) did not touch the three mutated sites, and qa.3 spot-checked only the cycle-2 guards. Low risk.

### Documentation

- **review-bug skill and pre-pass prompt updated**: ✅ PASS — `skills/review-bug/SKILL.md:60`

**Agent summary:** 13/13 criteria PASS. The engine and the review-bug wiring are covered by tests in the per-PR `npm test` lane. Mutation proofs, bundle/validate/prettier results and the LAN count are recorded in committed QA reports. criteria-drift is clean.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/bug-moved-since.js:46-71`

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/bug-moved-since.js:73-81`
- Note: all git calls go through `execFileSync('git', argv)` with no shell; paths go after `--`; `GIT_LITERAL_PATHSPECS=1` is set

### --head option/reflog guard present

**Status:** ✅ PASS
- Evidence: `shared/resources/bug-moved-since.js:103-111`

### General Security

- **security TODOs/FIXMEs**: ✅ PASS — none in the added lines
- **dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` is unchanged

### Probe Results

**Candidates executed:** 27 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 1 control (`head-rev`, `cli:shared/resources/bug-moved-since.js`, sink `git-ref-name`), record `task.372.dod.1.security.run.json`; cases `task.372.dod.1.security.cases.json`; 0 escapes, 0 refusals
- Plan extracted from the agent's transcript (9705 bytes, sha256 94bb571a…, reply `text`)
- Not planned: the named-file filter (`namedFiles`, lines 119-132). No probe form reaches it without a committed `--fixture-setup`. The unit tests cover it at `bug-moved-since.test.mjs:225` and `:375`.

**Agent summary:** Boundary true (the criteria classifier matched "never"). The `--head` ref guard was probed with QA cycle 3's 27 cases and held.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

**Agent summary:** This is an internal skill-tooling change: a git-history engine plus review-bug prompt, SKILL.md and test updates. It touches no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:9` (and :44), both citing `(task 372)` under `[Unreleased]`

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `skills/review-bug/SKILL.md:60`
- Note: the SKILL.md change is body-only, so the catalog needs no regeneration

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE
- Note: no public API, config variable or user-facing command added

**Agent summary:** The CHANGELOG cites task 372, and the skill docs describe the new `{MOVED_SINCE}` input.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (gate 3, quality score 100/100, 3 cycles)
- Acceptance Criteria: ✅ 13/13 met
- PR Review & Tests: ✅ the 5c `/review-pr` report reads APPROVE (the host requires no reviews; GitHub review decision is null)
- Documentation: ✅ CHANGELOG `(task 372)` entries and review-bug skill docs updated
- Security Review: ✅ PASS (boundary probed: 27 executed, 0 reproduced, 0 escaped)
- Compliance Review: ⚠️ NOT_APPLICABLE (internal tooling)
- CI reading 1: SUCCESS @ `220c94469c73290c8f9cc94efb10235b28bb8949` over 6 checks
- CI-state criteria: none deferred (`resolve-ci` answered `none-deferred`, AC_OVERALL PASS)

**Outcome:** The task meets all Definition of Done criteria and is ready for acceptance.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-15T14:14Z
**Total Duration:** 12 minutes
**CI reading 1:** SUCCESS @ `220c94469c73` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with the DoD verification section, `status: accepted` and a Change Log row
- ✅ Sprint Review summary created (`sprint-review-summary.md`)
- ✅ AC record `task.372.dod.1.ac.json`; security probe record, cases and plan `task.372.dod.1.security.*`
- Outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire **after** this file is committed and pushed, at the Step 7 publish boundary. Their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here

**Next Steps:**

- The task is ready for Sprint Review
- No further action required
