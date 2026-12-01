# Definition of Done Verification

**Story/Task:** task.326.task-320-accepted-residual
**Verification Started:** 2026-12-01T18:53Z

---

## Verification Results

## Step 1: QA Report Review ✅

**QA Report Found:** `task.326.qa.8.task-320-accepted-residual.md`
**Gate File Found:** `task.326.gate.8.task-320-accepted-residual.yml`
**PR Review:** `task.326.pr-review.2.task-320-accepted-residual.md` — APPROVE (reviewed gate.8; PC-1 fixed in `7966d6f00`, PC-2 closed by this run replacing the gaps section)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Top issues:** none. T326-CR-701 (medium, pre-existing) was waived at gate 7 by Lorien Gamaroff and goes to a follow-up task.

**DoD 1 gaps, both closed:**

- Criterion #7: the trailing-comment strip had no red test. Removed as dead code in `4feab2e82`; qa.8:123 records the reinstated strip reds nothing (180/180).
- Docs: `configuration.md:471` understated the refusal. Rewritten in `4feab2e82`, narrowed in `aaa7ade30`.

**Record criteria:** ok — 2 record criteria (#4, #9), both recorded in committed QA reports (qa.7:70-80, qa.7:84).
**Re-run at head:** not-configured.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL at Step 3c (#8 DEFERRED-CI; graded at Step 6)
**PR Status:** OPEN (PR #996, source: branch)
**PR diff:** source=merge-base base=ecb918ec8a48 head=7966d6f00c6c files=135 excluded=9
**PR Review Decision:** null (no reviews required) — satisfied by `task.326.pr-review.2.task-320-accepted-residual.md`, verdict APPROVE
**Re-run scope:** scoped (prior-record) — 4 re-judged, 7 carried
**AC YAML:** extracted from the agent's transcript (sha256 `bc7972d9cf97`, verified)

### Acceptance Criteria

#### #1: Column-0 opener inside an HTML block before a fenced `## y` is refused

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `shared/resources/finalise-rerun-at-head.js:357`
- Test evidence: `shared/resources/tests/finalise-rerun-at-head.test.mjs:1344`

#### #2: Indented closed comment answers as column 0; marker-line opener refused (amended)

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `shared/resources/finalise-rerun-at-head.js:453`
- Test evidence: `shared/resources/tests/finalise-rerun-at-head.test.mjs:1449`
- Note: criteria drift re-run: one entry, #2 reworded, approved by Lorien Gamaroff.

#### #3: Exact `ci`/`pipeline` key behind `?` with a comment, or as an alias, is refused

**Status:** ✅ PASS

- Code evidence: `shared/resources/ci-tree-equivalence.js:496`
- Test evidence: `shared/resources/tests/ci-tree-equivalence.test.mjs:3947`, `push-policy.test.mjs:1982`
- Note: re-judged after `4feab2e82`; `RE_NOT_PLAIN_KEY` reads only the row's start. 180/180 at head 7966d6f.

#### #4: Task 320 DoD 2 probe plan: 194 cases, 0 reproduced, 0 over-blocked

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `task.326.qa.7.task-320-accepted-residual.md:70`
- Test evidence: `NOT_APPLICABLE: measured criterion`

#### #5: Every T320-CR-501 assertion holds unchanged

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `shared/resources/finalise-rerun-at-head.js:453`
- Test evidence: `shared/resources/tests/finalise-rerun-at-head.test.mjs:1308`

#### #6: Every new test red before its change; red runs in the QA report

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `task.326.qa.7.task-320-accepted-residual.md:94`
- Test evidence: `NOT_APPLICABLE: process criterion` — 14 members, each cited (qa.5:103-114, qa.7:94-101)

#### #7: Reverting any one remedy turns a named test red; table in the QA report

**Status:** ✅ PASS

- Code evidence: `task.326.qa.8.task-320-accepted-residual.md:123`
- Test evidence: `NOT_APPLICABLE: process criterion`
- Note: the member DoD 1 failed (the trailing-comment strip) no longer exists in the code (`4feab2e82`); qa.8:123 records no-red-dead on reinstating it. The other 10 members are carried.

#### #8: `npm test` passes under `CI=true`; `npm run bundle` leaves no diff

**Status:** ⏳ DEFERRED-CI — graded at Step 6 from CI reading 1

- Code evidence: `.github/workflows/test.yml:58`, `validate.yml:134`

#### #9: Corpus comparison with `develop` shows no changed answer

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `task.326.qa.7.task-320-accepted-residual.md:84`
- Test evidence: `NOT_APPLICABLE: measured criterion`

#### #10: CHANGELOG `[Unreleased]` cites (task 326) and names the refused key spellings

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `CHANGELOG.md:27`

#### #11: Task 320's bug 5 reads Closed, citing this task

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.320.task-319-leftover-findings/task.320.bug.5.opener-inside-an-html-block-hides-a-fence.md:7`
- Note: re-judged after the correction row at :44; still Closed, still cites task 326.

### Advisory (not a gap)

None.

### Documentation

- **Configuration reference states the not-plain-key refusal**: ✅ PASS — `docs/reference/configuration.md:471`
- **Bundled reference copies regenerated**: ✅ PASS — `skills/finalise/references/ci-tree-equivalence.js:1`

**Agent summary:** 10 of 11 criteria pass and #8 (CI state) is deferred to Step 6. Both DoD 1 gaps are closed.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/ci-tree-equivalence.js:507-520`

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/ci-tree-equivalence.js:69`

### Removed trailing-comment strip does not widen the not-plain-key refusal

**Status:** ✅ PASS
- Evidence: `shared/resources/ci-tree-equivalence.js:496`
- Note: `RE_NOT_PLAIN_KEY` and `topLevelKey` are anchored at the row's start; a trailing comment never reaches either.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` unchanged

### Probe Results

**Candidates executed:** 220 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 25 control(s), record `task.326.dod.2.security.run.json`
- Plan extracted from the agent's transcript (8158 bytes, sha256 `992ed3e55234`, reply: text); 0 escapes, 0 refusals.

**Agent summary:** Boundary true (signals `refused`, `is refused`). The only code change since DoD 1 removed a dead strip; the DoD 1 plan, all 25 cases files hash-verified, re-ran at head 7966d6f: 220 executed, 0 reproduced.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

GDPR, PCI-DSS, WCAG and HIPAA: NOT_APPLICABLE. The change touches two internal parsers, their tests, bundled copies and docs; no personal data, payments, UI or PHI.

**Agent summary:** All four areas are not applicable.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:27`

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `docs/reference/configuration.md:471`
- Note: matches `RE_NOT_PLAIN_KEY` at `ci-tree-equivalence.js:496`.

### README / architecture docs updated

**Status:** ✅ PASS
- Evidence: `docs/reference/configuration.md:471`
- Note: README needs no change. The DoD 1 gaps section left in the task document is replaced at acceptance.

**Agent summary:** CHANGELOG cites task 326 for both fixes; configuration.md:471 matches the code; bundled copies match their sources.

---

## Step 5: Acceptance Decision

**CI re-run:** attempt 1 FAILURE on `test`, `tests/test-remote-runner.test.js` ("lockctl take is atomic: of eight simultaneous takes exactly one wins"), @ 7966d6f00c6c; delta 9bd9ff8229be..7966d6f00c6c is docs-only (`finalise-delta.js rerun-eligible` → eligible, 57 paths); attempt 2 SUCCESS @ 7966d6f00c6c
**CI reading 1:** SUCCESS after one re-run (see the CI re-run line) @ `7966d6f00c6c24728bfa038ea2d6df98a66e8183` — 6 checks: test, validate, link-check, secret-scan, shellcheck, branch rule
**CI-state criteria:** #8 → PASS (CI reading 1 above) — AC_OVERALL re-folded: PASS

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100, gate 8)
- Acceptance Criteria: ✅ 11/11
- PR Review & Tests: ✅ pr-review.2 APPROVE (host requires no reviews); CI green
- Documentation: ✅ PASS
- Security Review: ✅ PASS (220 probes, 0 reproduced)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Registry:** `registry-tick.js --stage` → ticked (`planned` → `accepted`), staged.

**Outcome:** Task meets all Definition of Done criteria and is ready for acceptance.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-01T19:09Z
**Total Duration:** 16 minutes
**CI reading 1:** SUCCESS after one re-run @ `7966d6f00c6c` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with the DoD PASSED section (replacing run 1's gap report), `status: accepted`, Change Log 1.2
- ✅ Task registry row ticked
- ✅ Sprint Review summary created
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here

**Next Steps:**

- Task is ready for Sprint Review
- Follow-up task: T326-CR-701 and the `1. <!-- c` withoutComments shape
