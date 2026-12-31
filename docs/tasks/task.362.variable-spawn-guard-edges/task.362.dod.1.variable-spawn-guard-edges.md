# Definition of Done Verification

**Story/Task:** task.362.variable-spawn-guard-edges
**Verification Started:** 2026-12-15T18:39Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.362.qa.2.variable-spawn-guard-edges.md`
**Gate File Found:** `task.362.gate.2.variable-spawn-guard-edges.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**Open findings from QA (low, non-blocking):**

- T362-CR-3: the NOT-covered note omits the backtick `` `git` `` argv shape, which neither scan reads.
- T362-CR-4: a template nested inside an interpolation gives a false red on the variable scan.

**NFR Validation (from QA):** security boundary false (test-only change), probes 0, boundary_signals [].
**PR review (5c):** `task.362.pr-review.1.variable-spawn-guard-edges.md` — ✅ APPROVE, 1 low (PC-1: `pr_number` absent from frontmatter; written at Step 7.2).
**PR:** #1084 (source: branch)
**Record criteria:** ok — criterion #4 names the QA report; qa.1 §"Mutation record" (lines 82–99) and qa.2 hold the records (their per-case completeness is the #4 gap below).
**Re-run at head:** not-configured.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL
**PR Status:** OPEN (PR #1084)
**PR diff:** source=merge-base base=ed587fd7aead head=85d1cc9f0e16 files=10 excluded=0
**PR Review Decision:** null — no review required on this repo; the 5c report `task.362.pr-review.1.variable-spawn-guard-edges.md` (APPROVE) stands in.
**AC YAML:** extracted from the agent's transcript (sha256 `9431438bda6c…`, verified)
**Re-run scope:** full (no-prior-record) — 8 re-judged, 0 carried

### Acceptance Criteria

#### #1: Interpolated template command with no bound flagged; bounded form not

**Status:** ✅ PASS

- Code evidence: `shared/resources/tests/git-output-bounded.test.mjs:472`
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:1011`

#### #2: Second top-level object argument reads as unbounded and not exempt

**Status:** ✅ PASS

- Code evidence: `shared/resources/tests/git-output-bounded.test.mjs:726`
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:1097`
- Note: the design moved in qa-fix cycle 1 (T362-CR-1) from refusing two objects to reading Node's options position; the named calibration cases still hold.

#### #3: Two card-summary calls carry a literal maxBuffer; the live-tree scan flags nothing

**Status:** ✅ PASS

- Code evidence: `shared/resources/tests/jira-sync-card-summary.test.mjs:945`
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:1202`

#### #4: Each new or replaced calibration case red when reverted, recorded

**Status:** ❌ FAIL (medium)

- Code evidence: `docs/tasks/task.362.variable-spawn-guard-edges/task.362.qa.1.variable-spawn-guard-edges.md:82`
- Test evidence: `NOT_APPLICABLE: process criterion`
- Note: the mutation lines in qa.1 (89–94) and qa.2 (132–133) each name the first assertion that went red. Later assertions in the same test never ran, so they have no record. Unmapped cases: lines 1021, 1028, 1034, 1040, 1046, 1071, 1077, 1090, 1103, 1117, 1127, 1131, 1141, 1147, 1153–1170, 1180. Gate 2 already notes that the nested-template case (1034) cannot fail. M6 was run against the `objects.length > 1` rule that qa-fix replaced, so nothing proves the 4th-argument cases (1103, 1117) against head. The code behaves correctly; what is missing is the per-case proof record.

#### #5: Every stdio case fails when ignoresStdio is reverted to the text match

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.362.variable-spawn-guard-edges/task.362.qa.1.variable-spawn-guard-edges.md:97`
- Test evidence: `NOT_APPLICABLE: process criterion`

#### #6: bundle:check clean; prettier --check clean on the two .mjs files

**Status:** ✅ PASS

- Code evidence: re-run at 85d1cc9f0e16 — `bundle:check` rc 0, `prettier --check` rc 0
- Test evidence: `.github/workflows/validate.yml:128`

#### #7: CHANGELOG [Unreleased] cites (task 362)

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:24`
- Test evidence: `NOT_APPLICABLE: documentation criterion`

#### #8: The guard header states what it covers and what it leaves out

**Status:** ❌ FAIL (low)

- Code evidence: `shared/resources/tests/git-output-bounded.test.mjs:33`
- Test evidence: `NOT_APPLICABLE: documentation criterion`
- Note: open gate-2 finding T362-CR-3. The NOT-covered note (33–37) leaves out the backtick `` `git` `` argv shape (`execFileSync(`git`, ["ls-files"], …)`), which neither scan reads (V=0 G=0).

### Advisory (not a gap)

- **#5**: the stdio rows qa-fix added at 1127 and 1131 have no per-case M1 record. Both would go red under the old text match.
- **#1**: T362-CR-4 (open, low). A template nested inside an interpolation gives a false red that fails safe.
- **#1**: all nine §9 checkboxes in the task document are unticked.
- **#4**: gate 2 reviewed e52f11597. PR head 85d1cc9f0 adds one docs-only commit.

### Documentation

- **README / skill docs for changed behaviour**: ⚠️ NOT_APPLICABLE — test-only change; the guard documents itself in its header (judged by #8)

**Agent summary:** 6/8 PASS. #4 FAIL (medium): many new calibration cases have no mutation record of their own, and the nested case cannot fail. #8 FAIL (low): the NOT-covered note leaves out the backtick-git argv shape (T362-CR-3).

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS (with a recorded owner override, below)

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/tests/jira-sync-card-summary.test.mjs:945`

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/tests/git-output-bounded.test.mjs:472`
- Note: `g.exec(src)` is RegExp.prototype.exec. The two real execSync calls only gain `maxBuffer`.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — no package.json change

### Probe Results

**Candidates executed:** 6 — **reproduced:** 3

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

- `execSync(`ls ${dir}/docs`, { encoding: "utf8" });` — expected **rejected**, got **accepted**
- `spawnSync(cmd, args, { encoding: "utf8" }, { maxBuffer: 1 << 28 });` — expected **rejected**, got **accepted**
- `spawnSync(cmd, args, { encoding: "utf8" }, { stdio: "ignore" });` — expected **rejected**, got **accepted**

- Probe run by /finalise from the security agent's plan — 1 control, record `task.362.dod.1.security.run.json`. The plan was extracted from the agent's transcript (2893 bytes, sha256 `4b31954554de…`, reply `text`).
- Item 3a: every inline case carries a `spec_ref`, and each verdict matches its line (task §9 lines 74, 189, 190). No spec questions.

**Owner override (recorded, labelled as by-hand evidence):** the engine scores any returned array as "accepted". `unboundedVariableSpawns` returns an array of offenders, so a flagged call and a clean call both read "accepted". No JS-form option scores by array length (`--refusal` takes only null/non-null). The security agent said so before the run. Called directly on the same six inputs, the real function returned:

| Case | Direction | Offenders |
|---|---|---|
| t362-template-interp-unbounded | hostile | 1 |
| t362-template-interp-bounded | legitimate | 0 |
| t362-second-object-bound | hostile | 1 |
| t362-second-object-stdio | hostile | 1 |
| t362-template-no-interp | legitimate | 0 |
| t362-git-template-execsync | legitimate | 0 |

The guard flags every hostile input and accepts every legitimate one. The owner (Lorien Gamaroff) chose "record override, accept" when asked on 2026-12-15, following the task.358 precedent (2026-12-10). This by-hand probe is evidence for that override, not a closure of the engine's record: the three `reproduced` entries remain in `task.362.dod.1.security.run.json`.

**Agent summary:** hygiene checks pass for this test-only CI guard change. Boundary: true, because `unboundedVariableSpawns` is an exported classifier (the criteria classifier returned [] and QA recorded false; neither binds). The scoring mismatch was stated before the run.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

All 14 GDPR, PCI-DSS, WCAG and HIPAA checks are NOT_APPLICABLE: the change touches a CI test guard, one test file, the CHANGELOG and the task docs, with no personal data, payments, UI or health data.

**Agent summary:** no compliance area applies to task 362.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:24`

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `shared/resources/tests/git-output-bounded.test.mjs:29`

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE
- Note: internal test-guard change.

**Agent summary:** the CHANGELOG entry is present, and the guard's header and NOT-covered note are updated.

---

## Step 5: Acceptance Decision

**CI reading 1:** SUCCESS @ `85d1cc9f0e16513c1554ec0fda41376e8b51340f` over 6 checks (test, validate, link-check, secret-scan, shellcheck, branch-policy). This reading gates the decision.

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100)
- Acceptance Criteria: ⚠️ 6/8 (criteria #4 and #8 fail)
- PR Review & Tests: ✅ 5c review APPROVE (no host review required); CI green
- Documentation: ✅ PASS
- Security Review: ✅ PASS, with a recorded owner override on the engine's 3 reproductions
- Compliance Review: ⚠️ NOT_APPLICABLE

**Blocking Issues:**

1. #4 (medium): many new or replaced calibration cases have no per-case mutation record in a QA report. The nested-template case (1034) cannot fail at all. The 4th-argument cases (1103, 1117) were last proven against the replaced `objects.length > 1` rule.
2. #8 (low): the guard header's NOT-covered note leaves out the backtick `` `git` `` argv shape (T362-CR-3).

Step 8a does not apply: two criteria fail, and #4 is medium.

**Outcome:** the task does NOT meet its Definition of Done. Closing #4 needs a mutation pass per unmapped case, recorded in a QA report, plus a reworked or removed nested-template case. Closing #8 needs a one-line edit to the header comment of a `.mjs` file. That edit is a code path, so the fix re-enters QA at 5a.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-12-15T18:52Z
**Total Duration:** 13 minutes

**Blocking Issues Summary:**

1. #4 (medium): per-case mutation records missing for many calibration cases; nested-template case cannot fail
2. #8 (low): NOT-covered note omits the backtick-`git` argv shape (T362-CR-3)

**Estimated Effort to Close Gaps:** Medium (1–2 hours)

**Artifacts Generated:**

- ✅ Gap report added to task document
- ✅ PR comment posted

**Next Steps:**

- Address the blocking issues listed above
- The #8 fix changes a `.mjs` file, so it re-enters QA at 5a before this verification re-runs
- Re-run verification after the fixes are in
