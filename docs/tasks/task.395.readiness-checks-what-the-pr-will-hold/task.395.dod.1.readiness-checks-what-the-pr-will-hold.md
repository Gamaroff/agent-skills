# Definition of Done Verification

**Story/Task:** task.395.readiness-checks-what-the-pr-will-hold
**Verification Started:** 2027-01-02T08:34Z

---

## Verification Results

## Step 1: QA Report Review ✅

**QA Report Found:** `task.395.qa.7.readiness-checks-what-the-pr-will-hold.md`
**Gate File Found:** `task.395.gate.7.readiness-checks-what-the-pr-will-hold.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Cycles:** 7 (the loop limit was 5; the owner agreed to 2 more)

**Acceptance Criteria Coverage (from QA):** criteria 1 to 8, 10 and 11 PASS; criterion 9 (CI) is left for Step 5.

**NFR Validation (from QA):** Security PASS (66 probes, 0 escaped), Performance PASS, Reliability PASS,
Maintainability PASS.

**PR review:** `task.395.pr-review.1.readiness-checks-what-the-pr-will-hold.md`, verdict CONCERNS. All six findings were
about this task's document. They are fixed, and the fixes ride the acceptance commit.

**Immediate Actions from QA:** none
**Future Actions from QA:** three, listed under Deferred Work in the task document (T395-CR7-1, T395-CR4-1,
T395-CR5-4)

**Commands re-run at the head:** not configured (`finalise.rerunAtHead` is not set)
**Record criteria:** one, criterion 8. QA reports 1 to 7 each hold a table of mutation proofs. Reports 1 to 3 name the
tests that went red; reports 4 to 7 do not (see criterion 8 below).

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ❌ FAIL (10 of 11 criteria pass)
**PR Status:** OPEN (PR #1136)
**PR:** #1136 (source: branch)
**PR diff:** source=merge-base base=681049a00c23 head=a3b599a14690 files=110 excluded=43
**PR Review Decision:** none required by the host. The pipeline's own review,
`task.395.pr-review.1.readiness-checks-what-the-pr-will-hold.md`, reads CONCERNS.
**Re-run scope:** full (no-prior-record) — 11 re-judged, 0 carried

### Acceptance Criteria

| # | Criterion | Status | Code evidence | Test evidence |
| - | --------- | ------ | ------------- | ------------- |
| 1 | A file that is not a record, added after a passing gate, gives `unreviewed-commits` | ✅ PASS | `shared/resources/pr-readiness.sh:345` | `shared/resources/tests/pr-readiness.test.mjs:501` |
| 2 | Records added after a passing gate give `ready` | ✅ PASS | `shared/resources/pr-readiness.sh:313` | `shared/resources/tests/pr-readiness.test.mjs:516` |
| 3 | With a command configured, an untracked file gives `untracked-files` and no command runs | ✅ PASS | `shared/resources/pr-readiness.sh:419` | `shared/resources/tests/pr-readiness.test.mjs:576` |
| 4 | The readiness table says what to do for `untracked-files`, and to restore on every exit | ✅ PASS | `shared/resources/develop-pipeline-step-4-create-pr.md:218` | not applicable: documentation |
| 5 | Files held by a second guard run are restored | ✅ PASS | `shared/resources/step4-hold.js:411` | `shared/resources/tests/step-4-leak-check.test.mjs:239` |
| 6 | One run of the script runs each configured command once | ✅ PASS | `shared/resources/pr-readiness.sh:446` | `shared/resources/tests/pr-readiness.test.mjs:914` |
| 7 | The record rule judges a path by its name alone, a deleted file included | ✅ PASS | `shared/resources/pr-readiness.sh:312` | `shared/resources/tests/pr-readiness.test.mjs:531` |
| 8 | Each new behaviour is mutation-proved, recorded in the QA report | ❌ FAIL (medium) | see below | see below |
| 9 | CI is green on the PR head | ✅ PASS | `.github/workflows/test.yml:1` | CI reading 1, below |
| 10 | Both breaking changes are in `CHANGELOG.md` with their migration path | ✅ PASS | `CHANGELOG.md:9`, `CHANGELOG.md:16` | not applicable: documentation |
| 11 | `docs/reference/configuration.md` states both rules | ✅ PASS | `docs/reference/configuration.md:529`, `docs/reference/configuration.md:534` | not applicable: documentation |

#### Criterion 8, by member

| Member | Status | Evidence |
| ------ | ------ | -------- |
| The record rule, the untracked check, the lists on stdin, no overwrite of a held file | ✅ PASS | `task.395.qa.1` |
| The fixes of cycles 1 and 2 | ✅ PASS | `task.395.qa.2`, `task.395.qa.3` |
| The fixes of cycle 3 | ❌ FAIL | `task.395.qa.4` gives counts of red tests and does not name them |
| The fixes of cycles 4, 5 and 6 | ❌ FAIL | `task.395.qa.5`, `qa.6` and `qa.7` say "covered" and do not name the red tests |
| `sed` runs in the C locale (`shared/resources/pr-readiness.sh:114`) | ❌ FAIL | no mutation proof in any report |

The first two failures are gaps in the record. The proofs were run, and the saved logs name the red tests.

The third is a missing test. The task document said that a Linux test cannot tell this change apart. That is wrong.
During this verification a stand-in `sed` on `PATH` that logs `LC_ALL` read `C` with the change and `C.UTF-8`
without it.

### Advisory (not a gap)

None.

### Documentation

- **Configuration reference describes the readiness step and the guard**: ✅ PASS — `docs/reference/configuration.md:522`
- **Step 4 document describes the new reason**: ✅ PASS — `shared/resources/develop-pipeline-step-4-create-pr.md:218`
- **The QA loop and the `develop-bug` verify loop point to the new row**: ✅ PASS —
  `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md:48`

**Agent summary:** 9 of 11 criteria pass, criterion 9 was left for CI, and criterion 8 fails. No criterion's text has
changed since the review.

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

- **No secrets in version control**: ✅ PASS — `shared/resources/step4-hold.js:41`
- **No new unsafe patterns (eval, exec, shell string)**: ✅ PASS — `shared/resources/step4-hold.js:58`. Git is started
  with a list of arguments and no shell.
- **The destructive step is limited to a hold directory**: ✅ PASS — `shared/resources/step4-hold.js:95`
- **TLS configured**: ⚠️ NOT_APPLICABLE — no endpoint or certificate changes
- **Logs don't contain PII**: ⚠️ NOT_APPLICABLE — no logging changes

### General Security

- **Security TODOs/FIXMEs**: ✅ PASS — none in the added lines
- **Dependency risk**: ⚠️ NOT_APPLICABLE — no package file changed

### Probe Results

**Candidates executed:** 61 — **reproduced:** 0 — **written outside the sandbox:** 0

| Control | Executed | Verdict |
| ------- | -------- | ------- |
| The record and untracked rules (`pr-readiness.sh`) | 28 | engages |
| The guard (`step4-hold.js hold`) | 13 | engages |
| Restore (`step4-hold.js restore`) | 8 | engages |
| `--hold-state` (`advance-pipeline-lock.sh`) | 12 | engages |

**Not observed by this run:** what a target does with a value it accepts. A hostile case that is accepted counts as
reproduced, and one that is refused counts as held.

✅ **The boundary held** — every candidate returned its expected verdict. The plan was extracted from the agent's
transcript (33932 bytes, sha256 `659d95e4e0c9`).

### Recommendations for the owner

These do not count against the verdict above.

- **Spec challenge:** code committed under a record's name, such as `task.9.qa.1.tool.sh`, reaches the PR with no
  review under `openPr: late`. The task accepts this at line 116. Listing the skipped records in the JSON output
  would let a reader of the PR see them.
- **Spec challenge:** an untracked `skills-config.yaml` that restricts tracker access is held by the guard, and while
  it is held the restriction reads as full access. It is older than this task and deferred as T395-CR4-1. The bug
  report the owner agreed to still has to be filed.
- **Not run as a case:** a hold record whose second line is `08` or `09` would make the arithmetic at
  `shared/resources/advance-pipeline-lock.sh:249` fail. The only writer stores a plain number.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

- **GDPR**: no personal data, data collection or user account is added. The hold records list local paths only.
- **PCI-DSS**: no payment feature.
- **WCAG**: no user interface file is in the change.
- **HIPAA**: no healthcare data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **`CHANGELOG.md` updated**: ✅ PASS — `CHANGELOG.md:9`. The entries cite task 395 and match the script.
- **Type-specific docs updated**: ✅ PASS — `docs/reference/configuration.md:534`. No `SKILL.md` changed, so the
  catalog needs no update.
- **README and architecture docs**: ⚠️ NOT_APPLICABLE — neither mentions this step, and no key or command changed.

---

## Step 5: Acceptance Decision

**CI reading 1:** SUCCESS @ `a3b599a14690ea1ca792aefcab0e12f78ed112b9` (6 of 6 checks)
**QA gate:** PASS (100/100)
**Decision:** IN PROGRESS. Criterion 8 is not met.

Step 8a (fix and recheck in this run) is not open: the finding is medium, and that step takes low findings only.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2027-01-02T08:41Z
**Total Duration:** 7 minutes

**Blocking Issues Summary:**

1. Criterion 8: QA reports 4 to 7 do not name the tests that each mutant turned red.
2. Criterion 8: the `sed` C-locale change in `shared/resources/pr-readiness.sh:114` has no test and no mutation proof.

**Estimated Effort to Close Gaps:** Small

**Artifacts Generated:**

- Gap report in the task document
- Gap comment on PR #1136

**Next Steps:**

- Write the names of the red tests, from the saved logs, into a committed QA record.
- Add the `sed` test and its mutation proof.
- The new test is a code change, so the run goes back through QA before this verification runs again.
