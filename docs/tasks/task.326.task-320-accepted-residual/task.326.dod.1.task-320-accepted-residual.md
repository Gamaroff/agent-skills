# Definition of Done Verification

**Story/Task:** task.326.task-320-accepted-residual
**Verification Started:** 2026-12-01T17:52Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.326.qa.7.task-320-accepted-residual.md`
**Gate File Found:** `task.326.gate.7.task-320-accepted-residual.yml`

**Gate Status:** WAIVED (approved by Lorien Gamaroff, 2026-12-01)
**Waiver**: T326-CR-701 is pre-existing on develop (the ci path already refuses the shape); it and the withoutComments shape go to a follow-up task — approved by Lorien Gamaroff
**Quality Score:** 90/100

**NFR Validation (from QA):** Security CONCERNS (one pre-existing bypass, waived; probe plan 194 executed, 0 escaped), Performance PASS, Reliability PASS, Maintainability PASS.

**Immediate Actions from QA:** none
**Future Actions from QA:** 2 (both to one follow-up task: T326-CR-701, and the `1. <!-- c` withoutComments shape)

**PR:** #996 (source: branch)
**PR review (Step 5c):** `task.326.pr-review.1.task-320-accepted-residual.md` — CONCERNS, 4 consistency findings, all fixed in the task document by the carry; no coverage finding.

**Record criteria:** ok — 2 record criteria (#4, #9), both confirmed in `task.326.qa.7` (probe plan record, corpus record).
**Re-run at head:** not-configured (no `finalise.rerunAtHead` list).

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL
**PR Status:** OPEN (PR #996)
**PR diff:** source=merge-base base=ecb918ec8a48 head=db38b6d23a65 files=25 excluded=9
**PR Review Decision:** null (no review required); the Step 5c report `task.326.pr-review.1.task-320-accepted-residual.md` (CONCERNS) stands in
**Re-run scope:** full (no-prior-record) — 11 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (16093 bytes, verified)

### Acceptance Criteria

- **#1** ✅ PASS — code `shared/resources/finalise-rerun-at-head.js:357`, test `finalise-rerun-at-head.test.mjs:1344` (T320-CR-601, six HTML block kinds).
- **#2** ✅ PASS — code `finalise-rerun-at-head.js:453`, tests `:1449` (T320-CR-603) and `:1499` (T326-CR-501). The amendment is approved (criteria-drift: reworded, approver Lorien Gamaroff).
- **#3** ✅ PASS — code `shared/resources/ci-tree-equivalence.js:496`, tests `ci-tree-equivalence.test.mjs:3947`, `push-policy.test.mjs:1982`.
- **#4** ✅ PASS — measured: qa.7:70 (194 executed, 0 reproduced, 0 over-blocked at b820446; HEAD is tree-equivalent to it).
- **#5** ✅ PASS — the T320-CR-501 test (`:1308`) is byte-identical to the merge base.
- **#6** ✅ PASS — red-first at qa.7:94 (10 red, 4 green with mutation proofs). Note: the T326-CR-501 test is red only by elimination; a named row would make the record exact.
- **#7** ❌ FAIL (low) — the trailing-comment strip in `writtenKeys` (`ci-tree-equivalence.js:510`) has no test that goes red when it is reverted. Its proof (M1) predates `RE_NOT_PLAIN_KEY`, which now decides every case first. Reproduced independently by /finalise: with the strip removed, 9 candidate inputs × 2 parsers gave identical answers.
- **#8** ✅ PASS — CI-state, graded from CI reading 1 (SUCCESS @ db38b6d23a65).
- **#9** ✅ PASS — measured: qa.7:84 (5249 md, 1320 yml, 0 changed).
- **#10** ✅ PASS — `CHANGELOG.md:9`, `:27`.
- **#11** ✅ PASS — task 320 bug 5 reads Closed, citing task 326.

**CI-state criteria:** #8 → PASS (CI reading 1: SUCCESS @ db38b6d23a65) — AC_OVERALL re-folded: PARTIAL

### Advisory (not a gap)

None.

### Documentation

- **CHANGELOG [Unreleased] entries**: ✅ PASS — `CHANGELOG.md:9`
- **Configuration reference states the new top-level key refusal**: ❌ FAIL (low) — `docs/reference/configuration.md:471`

**Agent summary:** 11 criteria: 9 pass on the agent's read, #8 passes from CI reading 1, and #7 fails (low).

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: ✅ PASS
- **No new unsafe patterns**: ✅ PASS — only `RegExp.prototype.exec`

### General Security

- **Security TODOs/FIXMEs**: ✅ PASS
- **Dependency risk**: ⚠️ NOT_APPLICABLE — no package.json change

### Probe Results

**Candidates executed:** 220 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 25 control(s), record `task.326.dod.1.security.run.json`. Plan extracted from the agent's transcript (76288 bytes, sha256 194ea39b15c4…, reply text). Escapes 0, refusals 0.
- The waived pre-existing T326-CR-701 was not probed, by design.

**Agent summary:** Boundary deliverables (`writtenKeys`/`RE_NOT_PLAIN_KEY`, `partsOf`/`opensComment`/`holdsHtmlBlock`). Entries 1–22 are task 320's DoD 2 plan inlined; 23–25 add 26 cases for the widened rules.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

**Agent summary:** Internal tooling refactor; no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ❌ FAIL

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:9`, `:27`
- **API/type-specific docs updated**: ✅ PASS — engine docblocks at `ci-tree-equivalence.js:496`, `finalise-rerun-at-head.js:326`
- **README / architecture docs updated**: ❌ FAIL (low) — `docs/reference/configuration.md:471` still lists only a `ci`, `pipeline` or `finalise` key behind an anchor, a tag or `?`; as delivered, every top-level row that is not a plain key is refused (alias, explicit `?` with a comment, merge key, flow collection, block scalar).

**Agent summary:** One low gap: the configuration reference understates the breaking change.

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA Gate: WAIVED (90/100), approved by Lorien Gamaroff
- Acceptance Criteria: ⚠️ 10/11 (criterion #7 fails, low)
- PR Review & Tests: ✅ Step 5c report CONCERNS (no coverage finding); CI reading 1 SUCCESS @ db38b6d23a65 over 6 checks
- Documentation: ❌ configuration reference not updated (low)
- Security Review: ✅ 220 probes, 0 reproduced
- Compliance Review: ⚠️ not applicable

**Fix-and-recheck (Step 8a):** not applicable — two sections are FAIL (acceptance criteria and docs), and the path admits one.

**Blocking Issues:**

1. Criterion #7: the trailing-comment strip in `writtenKeys` (`shared/resources/ci-tree-equivalence.js:510`) is subsumed by `RE_NOT_PLAIN_KEY`; no test goes red on its revert. Remove the strip (a code change) or pin a case it alone decides.
2. Docs: `docs/reference/configuration.md:471` does not state that every top-level key that is not plain is refused.

**Outcome:** The task does not yet meet the Definition of Done. Both gaps are low severity.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-12-01T18:04Z
**Total Duration:** 12 minutes
**CI reading 1:** SUCCESS @ `db38b6d23a65` (6 checks)

**Blocking Issues Summary:**

1. Criterion #7 — dead trailing-comment strip has no red test (low)
2. Docs — configuration reference understates the refusal (low)

**Estimated Effort to Close Gaps:** Small (under 1 hour), plus one QA cycle for the code change

**Artifacts Generated:**

- ✅ Gap report added to task document
- ✅ PR comment posted

**Next Steps:**

- Fix the configuration reference (document-only)
- Remove the dead strip; the code change re-enters QA before this verification re-runs
- Re-run /finalise after fixes
