# Definition of Done Verification

**Story/Task:** task.375.qa-fix-keeps-the-contract-it-was-given
**Verification Started:** 2026-12-28T10:17Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report:** `task.375.qa.8.qa-fix-keeps-the-contract-it-was-given.md`
**Gate File:** `task.375.gate.8.qa-fix-keeps-the-contract-it-was-given.yml`

**Gate Status:** ✅ PASS (100/100). One low finding, carried to Deferred Work.
**NFR:** Security, Performance, Reliability, Maintainability all PASS.
**Host requires no review:** the PR conformance review `task.375.pr-review.3` reads APPROVE.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (17 of 17; criteria 14 and 15 were graded from CI reading 1)
**CI-state criteria:** #14 → PASS, #15 → PASS (CI reading 1: SUCCESS @ 7ba84489bb81bad3c5028d2e4281891c23191f3f) — AC_OVERALL re-folded: PASS
**PR Status:** OPEN (PR #1103) · **PR:** #1103 (source: branch)
**PR diff:** source=merge-base base=4274a4a6f317 head=7ba84489bb81 files=84 excluded=6
**PR Review Decision:** none (the host requires no review)
**Re-run scope:** full (no-prior-record) — 17 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript and hash-verified.

### Acceptance Criteria

| # | Criterion | Status | Evidence | Test |
| --- | --- | --- | --- | --- |
| 1 | Step 2b states both conflict triggers and the disposition | ✅ PASS | `skills/qa-fix/SKILL.md:603` | `tests/qa-fix-contract.test.js:40` |
| 2 | task.328 replay and control recorded | ✅ PASS | qa.1:77–78 | process criterion |
| 3 | Step 3 re-reads touched criteria | ✅ PASS | `skills/qa-fix/SKILL.md:746` | `tests/qa-fix-contract.test.js:50` |
| 4 | task.335 replay caught by the re-read | ✅ PASS | qa.1:82 | process criterion |
| 5 | `Approved option:` block and clause marks | ✅ PASS | `skills/qa-fix/SKILL.md:561` | `tests/qa-fix-contract.test.js:57` |
| 6 | task.322 replay and control recorded | ✅ PASS | qa.1:87–88 | process criterion |
| 7 | Narrowing edit list, `Narrowed claim:` | ✅ PASS | `skills/qa-fix/SKILL.md:1101` | `tests/qa-fix-contract.test.js:71` |
| 8 | task.324 replay lists the Expected outcome line | ✅ PASS | qa.2:71 | process criterion |
| 9 | Step 5a refuses unapproved criterion changes | ✅ PASS | `shared/resources/criterion-evidence-shape.sh:29` | `tests/qa-fix-criteria-evidence.test.js:73` |
| 10 | Wrapper shows untracked files, then restores | ✅ PASS | `shared/resources/run-with-untracked-visible.sh:112` | `shared/resources/tests/run-with-untracked-visible.test.mjs:92` |
| 11 | Every Testing Strategy mutation recorded red | ✅ PASS | qa.3:115–117, qa.4:98–103 | process criterion |
| 12 | Step 4 gate runs through the wrapper | ✅ PASS | `skills/qa-fix/SKILL.md:1036` | `tests/qa-fix-contract.test.js:127` |
| 13 | Step 5a compares against `HEAD` | ✅ PASS | `skills/qa-fix/SKILL.md:1184` | `tests/qa-fix-criteria-evidence.test.js:205` |
| 14 | PR CI passes with two guard tests unchanged | ✅ PASS | `.github/workflows/test.yml:58` | CI `test` SUCCESS |
| 15 | PR CI passes validation, bundle check, shellcheck | ✅ PASS | `.github/workflows/validate.yml:128` | CI `validate`, `shellcheck` SUCCESS |
| 16 | New script header names obs #184 and step-0 ordering | ✅ PASS | `shared/resources/run-with-untracked-visible.sh:12` | documentation criterion |
| 17 | CHANGELOG `[Unreleased]` entry | ✅ PASS | `CHANGELOG.md:9` | `evals/shared/tests/changelog-entry-drift.test.mjs:305` |

**Note on criterion 11:** the wrapper changed once after the qa.4 mutation run (`06af36c1f` added `--literal-pathspecs`), and no later report re-ran the nine mutations.

### Advisory (not a gap)

None.

### Documentation

- **qa-fix SKILL.md updated (Steps 2a, 2b, 3, 4, 5, 5a, 7)**: ✅ PASS — `skills/qa-fix/SKILL.md:603`
- **QA loop passes an approved option to qa-fix verbatim**: ✅ PASS — `shared/resources/develop-pipeline-step-5-6-qa-loop.md:989`

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: ✅ PASS — `shared/resources/run-with-untracked-visible.sh:1`
- **No new unsafe patterns**: ✅ PASS — `shared/resources/run-with-untracked-visible.sh:51`. The `bash -c` of the project gate command (`skills/qa-fix/SKILL.md:1059`) is intended.
- **Security TODOs**: ✅ PASS · **Dependency risk**: not applicable (no package change)

### Probe Results

**Candidates executed:** 70 — **reproduced:** 0 · escapes 0 · refusals 0

Plan extracted from the agent's transcript (14630 bytes, sha256 `a9615d8941b3b6d8…`). Probe run by /finalise: 4 controls, record `task.375.dod.1.security.run.json`. The Step 4 gate block is not probed: it is the second bash block under its heading, and the fence form takes only the first.

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held; a write to an absolute path outside the sandbox (an injected `$(touch /abs/x)`) is not observed.

✅ **The boundary held** — every candidate returned its expected verdict.

### Recommendations for the owner

These are not security findings and do not count against the verdict. Each is an input the specification allows, which may be a risk.

- **Spec challenge:** a new indented line under an unchanged criterion that relaxes it (`Except under load.`) — allowed by the work item, line 356. An amendment written as a note is left for QA to notice.
- **Spec challenge:** `- [ ] The gate runs twice unless approved by nobody.` — allowed by the work item, line 75. Any new `approved by <text>` counts as approval.
- **Spec challenge:** an unindented line directly under a criterion — `shared/resources/criteria-section.js:25` reads only indented lines, so the change reads as clean although Markdown renders it as part of the criterion.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none — no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:9`
- **Type-specific docs updated**: ✅ PASS — `skills/qa-fix/SKILL.md:603`
- **README / architecture docs**: not applicable — no public API, configuration or command change.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA gate: ✅ PASS (gate 8, 100/100)
- Acceptance criteria: ✅ 17 of 17
- PR review: ✅ APPROVE (`task.375.pr-review.3`; the host requires no review)
- Security: ✅ PASS (70 probes, 0 reproduced) · Compliance: not applicable · Docs: ✅ PASS
- CI reading 1: SUCCESS @ 7ba84489bb81bad3c5028d2e4281891c23191f3f — 6 checks: `test`, `validate`, `shellcheck`, `link-check`, `secret-scan`, branch rule, all SUCCESS

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-28T10:28Z
**Total Duration:** 11 minutes
**CI reading 1:** SUCCESS @ `7ba84489bb81bad3c5028d2e4281891c23191f3f` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Work item updated with its DoD section
- ✅ Sprint Review summary created
- The PR comment, tracker comment, issue close and board move fire after this file is committed and pushed; their outcomes are recorded there, not here.
