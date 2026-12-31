# Definition of Done Verification

**Story/Task:** task.356.roadmap-tick-invisible-char-none-keyword
**Verification Started:** 2026-12-07T10:16Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md`
**Gate File Found:** `task.356.gate.2.roadmap-tick-invisible-char-none-keyword.yml`
**Preconditions preflight:** ok (task task.356)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**Success Criteria Coverage (from QA):** F1, F2, P1, Q1, Q2, M1, M2 PASS; Q3 (PR CI green on the head) graded at `/finalise`.

**NFR Validation (from QA):** Security ✅ PASS (measured, 9 probes, 0 escaped); Performance ✅; Reliability ✅; Maintainability ✅

**Immediate Actions from QA:** None
**Future Actions from QA:** 2 (CR-1 U+FEFF comment cleanup; gate 1 CR-1 non-Cf default-ignorables, pre-existing)
**5c PR review:** `task.356.pr-review.2.roadmap-tick-invisible-char-none-keyword.md` — APPROVE, 0 findings
**PR:** #1038 (source: branch)

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (PARTIAL at Step 3c with Q3 deferred; re-folded to PASS by Step 6 action 2a, as the CI-state line below records)
**PR Status:** OPEN (PR #1038)
**PR diff:** source=merge-base base=d5d18d5c36f1 head=63d2c297732e files=18 excluded=2
**PR Review Decision:** null (no review required on this host) — satisfied by `task.356.pr-review.2.roadmap-tick-invisible-char-none-keyword.md`, verdict APPROVE (obs #253 rule)
**Re-run scope:** full (no-prior-record) — 8 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (verified, sha256 `05e6271b92f1…`)

### Acceptance Criteria

#### F1: `none` + U+200B/200C/200D/2060/00AD refused as usage, exit 2, nothing written

**Status:** ✅ PASS

- Code evidence: `shared/resources/roadmap-tick.js:831`
- Test evidence: `shared/resources/tests/roadmap-tick.test.mjs:1511`
- Note: Test H rows 1513–1519 cover each character and the leading and interior positions; `assertRefused` (:1410) checks usage, exit 2, and unchanged bytes under a run and under `--check`. The test runs on every PR through `test.yml` `npm test`.

#### F2: plain `none` ticks without a log row; `none.md` and the `hist…ory.md` control tick as paths

**Status:** ✅ PASS

- Code evidence: `shared/resources/roadmap-tick.js:838`
- Test evidence: `shared/resources/tests/roadmap-tick.test.mjs:1537`

#### P1: no performance bound is claimed

**Status:** ✅ PASS

- Code evidence: `task.356.roadmap-tick-invisible-char-none-keyword.md:179`
- Test evidence: `NOT_APPLICABLE: documentation criterion`

#### Q1: each Section 8 mutation reds the tests it names, with the names recorded in the QA report

**Status:** ✅ PASS

- Code evidence: `task.356.qa.1.roadmap-tick-invisible-char-none-keyword.md:136` (mutations 1–4 at lines 138–141); re-proved in `task.356.qa.2…md:99`
- Test evidence: `NOT_APPLICABLE: process criterion`

#### Q2: `bundle:check` clean; `validate` clean for develop-next and develop-batch

**Status:** ✅ PASS

- Code evidence: `task.356.qa.2.roadmap-tick-invisible-char-none-keyword.md:90`
- Test evidence: `.github/workflows/validate.yml:58` (runs on every PR that changes `shared/resources/**` or `skills/**`)

#### Q3: PR CI is green on the head

**Status:** ⏳ DEFERRED-CI — graded at Step 6 from CI reading 1

- Code evidence: `.github/workflows/test.yml:1`
- Test evidence: `NOT_APPLICABLE: CI-state criterion`

#### M1: configuration.md states that invisible characters are refused with the keyword

**Status:** ✅ PASS

- Code evidence: `docs/reference/configuration.md:319`
- Test evidence: `NOT_APPLICABLE: documentation criterion`

#### M2: CHANGELOG `[Unreleased]` cites `(task 356)`

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:30`
- Test evidence: `NOT_APPLICABLE: documentation criterion`

### Advisory (not a gap)

- **M2**: The comment at `roadmap-tick.js:827` lists U+FEFF among the characters `trim()` leaves in place, but `trim()` strips U+FEFF, and the CHANGELOG before-statement generalises the claim. This is QA cycle 2's advisory CR-1, carried in gate 2's `recommendations.future`.

### Documentation

- **Reference doc updated (developNext.roadmapChangeLog keyword rule)**: ✅ PASS — `docs/reference/configuration.md:319`
- **Bundled copies of roadmap-tick.js regenerated**: ✅ PASS — `skills/develop-next/references/roadmap-tick.js:1`

**Agent summary:** 7 of 8 criteria pass with evidence and criteria-drift is clean. Q3 is DEFERRED-CI and graded at Step 6. PR #1038 is OPEN with no review decision.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/roadmap-tick.js:831`
- Note: No added secret-shaped literal in the diff; the guard is pure string comparison.

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/roadmap-tick.js:833`
- Note: No added eval/exec/spawn. The fold is used only for the comparison, and the value itself is never rewritten.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — package.json unchanged

### Probe Results

**Candidates executed:** 9 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held**: all 8 hostile Cf-carrying values were refused and the exact `none` was accepted. There were 0 escapes and 0 refusals.

- Probe run by /finalise from the security agent's plan — 1 control(s), record `task.356.dod.1.security.run.json`
- Plan extracted from the agent's transcript (4259 bytes, sha256 `da8b8bf0593a…`, reply text); boundary signals `refused`, `are refused`

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above.

- **Spec challenge:** `\u{200B}` (a value made only of format characters) — allowed by `task.356…md:181`. It folds to empty, not to `none`, passes the empty-value check (`trim()` keeps U+200B), and is read as a path. It is out of scope as the task records it; the owner may want the empty-value check to use the same fold.
- **Spec challenge:** `n\u{043E}ne` (Cyrillic o) — allowed by `task.356…md:104`. A visible look-alike prints as `none` and is read as a path. It was scoped out as an owner decision.

**Agent summary:** No unsafe patterns, secrets or dependency changes. The `--change-log` keyword guard is a boundary, and the executed probe confirms it holds.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

**Agent summary:** No compliance area applies. This is an internal CLI input guard with tests, docs and bundled copies; it involves no personal data, payments, UI or PHI.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:30`
- Note: `[Unreleased]` entry "Breaking (narrow)" cites (task 356), with a migration note.

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `docs/reference/configuration.md:319`
- Note: Both bundled copies are in the diff. No SKILL.md changed, so the catalog does not need regenerating.

### README / architecture docs updated

**Status:** ✅ PASS
- Evidence: `docs/reference/configuration.md:319`
- Note: README does not mention roadmap-tick. The configuration reference owns this key.

**Agent summary:** The CHANGELOG entry is present, the configuration reference is updated, and the bundled copies are in the diff.

---

**CI reading 1:** SUCCESS @ `63d2c297732ed6f263b818b4371cb6e3509460ba` over 6 checks: test, validate, link-check, secret-scan, shellcheck and the branch-policy check, each SUCCESS.
**CI-state criteria:** Q3 → PASS (CI reading 1: SUCCESS @ 63d2c297732e). AC_OVERALL re-folded: PASS

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100), 2 cycles
- Acceptance Criteria: ✅ 8/8 (Q3 graded from CI reading 1)
- PR Review & Tests: ✅ The host requires no review, so 5c `/review-pr` APPROVE stands in (pr-review.2); Test H runs on every PR
- CI: ✅ SUCCESS on the head (reading 1)
- Documentation: ✅ PASS
- Security Review: ✅ PASS (probe held, 9/0/0)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Outcome:** The task meets every Definition of Done criterion and is ready for acceptance.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-07T10:22Z
**Total Duration:** 6 minutes
**CI reading 1:** SUCCESS @ `63d2c297732ed6f263b818b4371cb6e3509460ba` (the acceptance decision, Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with a DoD verification section, `status: accepted` and a Change Log row (1.2)
- ✅ Task registry row ticked (staged)
- ✅ Sprint Review summary created
- Outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire **after** this file is committed and pushed (Step 7 publish boundary). Their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here.

**Next Steps:**

- The task is ready for Sprint Review
- No further action required
