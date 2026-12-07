# Definition of Done Verification

**Story/Task:** task.347.task-326-waived-residual
**Verification Started:** 2026-12-07T17:23Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Reports Found:** `task.347.qa.1` to `task.347.qa.4` (newest: `task.347.qa.4.task-326-waived-residual.md`)
**Gate File Found:** `task.347.gate.4.task-326-waived-residual.yml` (gates 1–4; 4 is current)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Gate head:** `418d7e18c` (the QA-cycle-4 docs commit `56549f2d6` is on top of it)

**Phases verified (from QA):** 3/3. Phases with issues: none.

**NFR Validation (from QA):**

- Security: ✅ PASS (measured; 45 probes executed, 0 escaped; boundary: true)
- Performance: ✅ PASS
- Reliability: ✅ PASS (T347-CR-301/302 fixed and mutation-proven)
- Maintainability: ✅ PASS

**Immediate Actions from QA:** None (`top_issues: []`)
**Future Actions from QA:** 4. bug.25 (filed, pre-existing), repeated root properties (pre-existing), the `significantLines`/`writtenKeys` drop asymmetry (pre-existing), bug.24 (filed).

**PR:** #1040 (source: branch)
**Record criteria:** `ok`. 3 record criteria (#3, #4, #7), each confirmed in `task.347.qa.1.task-326-waived-residual.md` (lines 50–64 probe table and bug.24 decision, lines 82–106 red runs and mutation proofs, line 85 and line 185 corpus result).
**Re-run at head:** `not-configured` (no `finalise.rerunAtHead` list).
**PR review (5c):** `task.347.pr-review.1.task-326-waived-residual.md`, verdict APPROVE (PC-1/PC-2 low, doc-only, carried into the acceptance commit). The host requires no reviews (`reviewDecision` null), so this report satisfies "PR approved".

**Record criteria, after the first AC pass:** the first AC agent (at `56549f2d6`) marked #4 FAIL (medium) and #7 FAIL (low). #4 had no committed red-run record for the two T347-CR-201 test blocks. #7's corpus comparison was last measured on the cycle-1 engine. Per Step 3a's record rule ("a record that is missing is written there and committed first"), both were measured at `56549f2d6` and written into `task.347.qa.4` § "Records added at /finalise (dod.1)", committed as `772cc4418`:

- CR-201: both tests red on the cycle-1 engine and green on the shipped one.
- Corpus: 1374 files, develop vs head, 0 changed.

The first AC result was discarded unmerged. The AC agent was re-dispatched at `772cc4418` with a full scope.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL (8/9 PASS; #6 FAIL, graded from CI reading 1)
**PR Status:** OPEN (PR #1040)
**PR diff:** source=merge-base base=db55d1657faf head=772cc44180a3 files=30 excluded=8
**PR Review Decision:** null (no review required). Covered by `task.347.pr-review.1` APPROVE.
**AC YAML:** extracted from the agent's transcript (9940 bytes), merged with `result.verified: true`
**Re-run scope:** full (no-prior-record) — 9 re-judged, 0 carried

### Acceptance Criteria

#### #1: Every failing T326-CR-701 row refused (UsageError, exit 2), both markers

**Status:** ✅ PASS

- Code evidence: `shared/resources/ci-tree-equivalence.js:538`
- Test evidence: `shared/resources/tests/push-policy.test.mjs:2003`, `ci-tree-equivalence.test.mjs:3977-3978`, `finalise-rerun-at-head.test.mjs:916`

#### #2: Bare `---`, bare `...`, `--- # comment` read as today

**Status:** ✅ PASS

- Code evidence: `shared/resources/ci-tree-equivalence.js:527`
- Test evidence: `shared/resources/tests/ci-tree-equivalence.test.mjs:3983`; `push-policy.test.mjs:2014-2018`

#### #3: `1. <!-- c` closed with decision and re-run probe table

**Status:** ✅ PASS

- Code evidence: `task.347.qa.1…md:56-71` (probe table at `952492faa`; filed as bug.24)
- Test evidence: `NOT_APPLICABLE: documentation criterion`

#### #4: Every new test red before its change; red runs recorded

**Status:** ✅ PASS

- Code evidence: `task.347.qa.1…md:91-100`, `qa.2…md:24`, `qa.4…md:24-25` and `:67-75` (CR-201 red on the cycle-1 engine, recorded at this run)
- Test evidence: `NOT_APPLICABLE: process criterion`

#### #5: Reverting the new pattern turns a named test red

**Status:** ✅ PASS

- Code evidence: `task.347.qa.1…md:105`; `qa.2…md:24`; `qa.4…md:24-25`
- Test evidence: `NOT_APPLICABLE: process criterion`

#### #6: `npm test` passes under `CI=true`; `npm run bundle` leaves no diff

**Status:** ❌ FAIL (graded from CI reading 1 = FAILURE @ `772cc4418`)

- Code evidence: `.github/workflows/test.yml:1`
- Test evidence: `NOT_APPLICABLE: CI-state criterion`
- Note: The criterion's own lanes are green on `772cc4418`: `test` SUCCESS (run 47879826834) and `validate` SUCCESS (bundle check). The rollup is FAILURE only because of `link-check` (gap 1 below). The engine grades from the rollup, so this re-grades PASS once the link-check red is cleared.

#### #7: Corpus comparison with develop shows no changed answer

**Status:** ✅ PASS

- Code evidence: `task.347.qa.4…md:77` (1374 files, 0 changed, at `56549f2d6`)
- Test evidence: `NOT_APPLICABLE: measured criterion`

#### #8: CHANGELOG `[Unreleased]` cites (task 347), spelling and migration

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:45-58`

#### #9: configuration.md lists the document-marker row among refused rows

**Status:** ✅ PASS

- Code evidence: `docs/reference/configuration.md:473`

### Advisory (not a gap)

- **#1**: The new tests assert the throw by message (`/document marker/`), not by UsageError class or a CLI exit code of 2. Exit 2 follows from the existing UsageError → exitCode 2 mapping at `ci-tree-equivalence.js:1512-1514`.

### Documentation

- **Reference doc updated for the changed config-read behaviour**: ✅ PASS — `docs/reference/configuration.md:473`

**CI-state criteria:** #6 → FAIL (CI reading 1: FAILURE @ `772cc4418`) — AC_OVERALL re-folded: PARTIAL

**Agent summary:** 8 of 9 criteria PASS with committed evidence. #6 was CI-deferred and is now FAIL on the rollup.

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100, gate.4)
- Acceptance Criteria: ⚠️ 8/9 (#6 FAIL from the CI rollup)
- PR Review & Tests: ✅ pr-review.1 APPROVE (host requires no reviews)
- CI reading 1: ❌ FAILURE @ `772cc44180a3` over 6 checks. `link-check` FAILURE; `test`, `validate`, `shellcheck`, `secret-scan` and branch policy all SUCCESS.
- Documentation: ✅ PASS
- Security Review: ✅ PASS (108 probes, 0 reproduced, 0 escaped)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Blocking Issues:**

1. CI is red on `link-check` (Docs link check run 47879826825): `[✖] mailto:yaml@2.9.0 → Status: 400`. The cause is a bare `yaml@2.9.0` at `task.347.qa.3.task-326-waived-residual.md:35`, which markdown-link-check autolinks as an email address. It has been red since `418d7e18c`, when qa.3 was committed. Reproduced locally with `markdown-link-check@3` and `.github/markdown-link-check.json`. The other pending files (task doc, pr-review.1, implementation report, dod.1, qa.4) pass the same check.

**Why Step 8a does not apply:** its docs-link clause requires `doc-links.js` to reproduce the red. `doc-links.js` checks relative links only and exits 0 on qa.3. The one-re-run arm would answer `in-diff` (qa.3 is in the PR), and the checker is deterministic. Logged as observations #236 and #237.

**Outcome:** Task does NOT meet the Definition of Done on this head. The fix is docs-only (backticks around `yaml@2.9.0`), so the resume re-runs `/finalise` at step 7. It does not re-enter QA.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-12-07T17:41Z
**Total Duration:** 18 minutes
**CI reading 1:** FAILURE @ `772cc44180a3` (link-check only)

**Blocking Issues Summary:**

1. CI `link-check` red on `mailto:yaml@2.9.0` from `task.347.qa.3…md:35`

**Estimated Effort to Close Gaps:** Small (one-line docs edit, push, re-run `/finalise`)

**Artifacts Generated:**

- ✅ Gap report added to task document
- ✅ PR comment posted

**Next Steps:**

- Wrap `yaml@2.9.0` in backticks at `task.347.qa.3…md:35`, commit and push
- A document-only fix re-runs this verification directly (resume at step 7)

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/ci-tree-equivalence.js:504`
- Note: No secret literal on any added line. The code change is two regexes and one UsageError branch in writtenKeys.

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/ci-tree-equivalence.js:538`
- Note: No eval/exec/spawn on any added line. The new branch only throws a UsageError.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE (no package.json or lockfile change)

### Probe Results

**Candidates executed:** 108 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 3 control(s) (`parseConfig`, `parsePipelineConfig`, `parseRerunList`; 36 inline cases each, every case with a `spec_ref`), record `docs/tasks/task.347.task-326-waived-residual/task.347.dod.1.security.run.json`. 0 escapes, 0 refusals.
- Plan extracted from the agent's transcript (32506 bytes, sha256 `34b473da66da2e1f4ec623bffbd7f9ea674822762b1a7d09dc65c5bf82ee980a`, reply `text`). It re-probes the cycle-2/3 allow-list, which the QA engine records (qa.1, qa.2) predate.

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above.

- **Spec challenge:** `--- !!map !!map` (and `--- &a &b`): allowed by `task.347…md:99`. `RE_MARKER_PROPERTIES_ONLY` repeats its group with `+`, so it accepts two tags or two anchors on one root node, which conforming YAML parsers reject. The subset still reads the mapping as written (no default substitution). Capping it at one tag and one anchor would tighten it. This is the same as gate.4's pre-existing future item.

**Agent summary:** No secrets, unsafe calls, security TODOs or dependency changes in the diff. The deliverable is a boundary (probe-boundary-signals: "refused", "is refused"). /finalise ran all three parse paths at HEAD and every case held.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

GDPR, PCI-DSS, WCAG and HIPAA are each NOT_APPLICABLE. The task is an internal change to the skills-config.yaml parser, with tests, docs and CHANGELOG. It involves no personal data, payments, UI or health data.

**Agent summary:** No compliance area applies to task 347.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:46`
- Note: The [Unreleased] "Breaking (narrow)" entry cites (task 347) and names the refused spelling, the migration and the root-property allow-list.

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `docs/reference/configuration.md:473`
- Note: The refused-rows paragraph lists the document marker with content, its migration and the allowed `--- !!map` / `--- &root`. No SKILL.md changed, so the catalog needs no regeneration. The 8 bundled copies are in the diff.

### README / architecture docs updated

**Status:** ✅ PASS
- Evidence: `README.md:130`
- Note: No new command, API or config key. README links to configuration.md.

**Agent summary:** CHANGELOG and configuration.md updated. Nothing else needs a change.

---
