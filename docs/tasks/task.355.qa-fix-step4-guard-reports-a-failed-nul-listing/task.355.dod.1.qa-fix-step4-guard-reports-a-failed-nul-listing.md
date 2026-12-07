# Definition of Done Verification

**Story/Task:** task.355.qa-fix-step4-guard-reports-a-failed-nul-listing
**Verification Started:** 2026-12-07T08:44Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.355.qa.2.qa-fix-step4-guard-reports-a-failed-nul-listing.md` (cycle 2; cycle 1 also present)
**Gate File Found:** `task.355.gate.2.qa-fix-step4-guard-reports-a-failed-nul-listing.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**Success Criteria Coverage (from QA):** 7/7 PASS

**NFR Validation (from QA):**

- Security: ✅ PASS (measured — 36 probes, 0 reproduced, 0 escaped)
- Performance: ✅ PASS
- Reliability: ✅ PASS
- Maintainability: ✅ PASS

**Immediate Actions from QA:** None
**Future Actions from QA:** 2 (T355-QA-2 carried by route 2b; CR-2 shim-quoting cleanup)
**PR review (5c):** `task.355.pr-review.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md` — ✅ APPROVE, 0 findings

**PR:** #1037 (source: branch)
**Record criteria:** ok — no criterion demands a record
**Re-run at head:** not-configured

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL (from Step 3c; #6 DEFERRED-CI, graded at Step 6)
**PR Status:** OPEN (PR #1037)
**PR diff:** source=merge-base base=3b66025e8e26 head=9994d059f462 files=15 excluded=0
**PR Review Decision:** null (the host requires no reviews). Satisfied by `task.355.pr-review.1.qa-fix-step4-guard-reports-a-failed-nul-listing.md`, verdict ✅ APPROVE
**Re-run scope:** full (no-prior-record) — 7 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (verified, sha256 recorded in `task.355.dod.1.ac.json`)

### Acceptance Criteria

#### #1: Gitlink with an untracked file is refused when only the NUL listing fails, under bash and zsh

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:939`
- Test evidence: `tests/qa-fix-step4-guard.test.js:769` (with `:779` and `:789`)
- Note: three REFUSED scenarios run under both shells, per PR through `npm test` in test.yml.

#### #2: The same shim shape with a working listing is admitted, by a committed scenario

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:939`
- Test evidence: `tests/qa-fix-step4-guard.test.js:722` (`working-nul-listing-with-shim`)

#### #3: Every scenario that passed before this change still passes

**Status:** ✅ PASS

- Code evidence: `tests/qa-fix-step4-guard.test.js:729`
- Test evidence: `tests/qa-fix-step4-guard.test.js:1008`. 79/79 in the file; 181/181 across the related suites.

#### #4: No performance criterion applies

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:939`, one listing per depth where there were two
- Test evidence: NOT_APPLICABLE (the task states no performance test applies)

#### #5: The proxy-only-gate mutant turns the new scenario red, and is named in the QA report

**Status:** ✅ PASS

- Code evidence: `task.355.qa.2…md:53`
- Test evidence: `tests/qa-fix-step4-guard.test.js:1050`

#### #6: `npm run validate -- skills/qa-fix/` and `npm run ci:fast` pass

**Status:** ✅ PASS (graded at Step 6 from CI reading 1: SUCCESS @ `9994d059f462`; test and validate lanes green)

- Code evidence: `.github/workflows/test.yml:1`
- Test evidence: CI-state criterion
- Note: the last full ci:fast run (9595/0) predates the cycle-1 fix. The verdict comes from the PR head's CI (test.yml runs format:check plus npm test; validate.yml runs quick_validate).

#### #7: `CHANGELOG.md` `[Unreleased]` cites `(task 355)`

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:48`
- Test evidence: NOT_APPLICABLE (documentation criterion)

### Advisory (not a gap)

- **#6**: QA cycle 2 accepted the Step 3 ci:fast figure after a later code change. Evidence at the head comes from PR CI.
- **#1**: open LOW T355-QA-2. Git's stderr is discarded, so a failed listing prints no diagnostic. It is carried in gate 2 `recommendations.future` and is not a criterion.

### Documentation

- **Skill prose updated where the behaviour changed**: ✅ PASS — `skills/qa-fix/SKILL.md:902`

**Agent summary:** 6 of 7 criteria pass with code, test and per-PR evidence; criteria-drift is clean. #6 is DEFERRED-CI.

**CI-state criteria:** #6 → PASS (CI reading 1: SUCCESS @ `9994d059f462`). AC_OVERALL re-folded: PASS

---

## Step 3: Security Review

**Story Type:** task (infrastructure: a refusal guard in a step document)
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `skills/qa-fix/SKILL.md:939`

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `skills/qa-fix/SKILL.md:939`. The sentinel is a fixed literal, and no caller value is interpolated into it.

### TLS configured

**Status:** ⚠️ NOT_APPLICABLE

### Logs don't contain PII

**Status:** ⚠️ NOT_APPLICABLE

### General Security

- **Security TODOs/FIXMEs**: ✅ PASS
- **Dependency risk**: ⚠️ NOT_APPLICABLE (no package changes)

### Probe Results

**Candidates executed:** 36 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held; a write to an absolute path outside the sandbox (an injected `$(touch /abs/x)`) is not observed. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 1 control(s), record `task.355.dod.1.security.run.json`. Plan extracted from the agent's transcript (10160 bytes, sha256 `8f0edb15…`, reply text).
- Limit stated by the agent: the fence form cannot build a real gitlink, and the engine has no fake-git hook, so the new could-not-look path is held by the direct-run scenarios and mutants in `tests/qa-fix-step4-guard.test.js`, not by this probe.

**Agent summary:** the boundary rule fired (`refused`, `is refused`). The plan reused the 18 cases from task 286 inline (36 executions across bash and zsh); the checklist passes.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

**Agent summary:** an internal refactor of a guard; no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:48`

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `skills/qa-fix/SKILL.md:903` (a body-only change, so no catalog regeneration is needed)

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE

**Agent summary:** CHANGELOG cites task 355; the skill prose matches the new behaviour.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100), gate 2
- Acceptance Criteria: ✅ 7/7 (#6 graded from CI reading 1)
- PR Review & Tests: ✅ 5c review APPROVE; the host requires no reviews; 79 guard tests
- Documentation: ✅ PASS
- Security Review: ✅ PASS (36 probes, 0 reproduced)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Outcome:** The task meets every Definition of Done criterion and is accepted.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-07T08:51Z
**Total Duration:** 7 minutes
**CI reading 1:** SUCCESS @ `9994d059f4626614e27017a755bd0e60555a5813` (the acceptance decision — Step 6; 6 checks: test, validate, link-check, shellcheck, secret-scan, branch rule)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated: status accepted, DoD section, Change Log row 1.2
- ✅ Task registry row ticked and staged
- ✅ Sprint Review summary created
- Outward side-effects (the PR canonical comment) fire **after** this file is committed and pushed; their outcomes are recorded on the PR comment and in the implementation report's Decisions Log. No tracker issue is linked.

**Next Steps:**

- Ready for merge (develop-next merge gate)
