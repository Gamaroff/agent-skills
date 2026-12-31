# Definition of Done Verification

**Story/Task:** task.376.qa-fix-fixes-in-the-safe-direction
**Verification Started:** 2026-12-29T10:01Z

---

## Verification Results

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.376.qa.3.qa-fix-fixes-in-the-safe-direction.md`
**Gate File Found:** `task.376.gate.3.qa-fix-fixes-in-the-safe-direction.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**Carried from the gate (not blocking):** TASK376-QA-7 (LOW, carried to `recommendations.future`).

**PR review:** `task.376.pr-review.1.qa-fix-fixes-in-the-safe-direction.md`: APPROVE, 3 low findings (PC-2 and PC-3 fixed; PC-1 open: success criterion 1 is worded without the one exception the shipped rule has).

**Record criteria:** the preflight answered `ok` for criteria #6 and #8. The pairing of #6's named items against lines in the QA report was done by search only and missed one; the AC agent found it (see Step 2).

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL (2 fail, 1 deferred to CI)
**PR Status:** OPEN (PR #1106, source: branch)
**PR diff:** source=merge-base base=3db583832a47 head=8e51cea3e450 files=21 excluded=6
**PR Review Decision:** null (the host requires no review; the pr-review report above reads APPROVE)
**Re-run scope:** full (no-prior-record) — 12 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript, hash verified (`task.376.dod.1.ac.json`)

### Acceptance Criteria

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | A fix to an asymmetric rule asserts each previously restrictive input still is | ❌ FAIL (low) | `skills/qa-fix/SKILL.md:893` adds one exception the criterion text does not allow; `tests/qa-fix-safe-direction.test.js:63` |
| 2 | Test asserts the costly direction; an undecidable boundary goes to Scope the claim | ✅ PASS | `skills/qa-fix/SKILL.md:894`; test `:89` |
| 3 | A new shared-state recovery defaults to HALT | ✅ PASS | `skills/qa-fix/SKILL.md:744`; test `:108` |
| 4 | `Recovery arms:` block named and still renders in a shell | ✅ PASS | `skills/qa-fix/SKILL.md:1302`; test `:121` |
| 5 | Identity probe and refute directives name history lookups; should-not-merge example | ✅ PASS | `skills/qa-fix/SKILL.md:849`; `tests/identity-rule-probe.test.js:132` |
| 6 | Control case records each rule's verdict on the chosen task, and the leave-alone instance | ❌ FAIL (low) | `task.376.qa.1…md:82-90`: the history-lookup rule has no verdict on either chosen task |
| 7 | Performance: not applicable | ✅ PASS | no runtime code in the changed files |
| 8 | Each new test mutation-proven red and recorded | ✅ PASS | `task.376.qa.2…md:90-94` |
| 9 | Refute parity test still passes | ✅ PASS | `tests/identity-rule-probe.test.js:65` |
| 10 | CI on the PR head passes | ⏳ DEFERRED-CI | CI reading 1 is `PENDING`, so it is ungraded |
| 11 | CHANGELOG entry cites task 376 | ✅ PASS | `CHANGELOG.md:9` |
| 12 | Population probe block in the QA report | ✅ PASS | `task.376.qa.1…md:126`, `task.376.qa.2…md:104` |

**Why #1 fails:** the shipped rule is right (without the exception a finding about a wrongly restricted input cannot be fixed). The criterion text was never amended to allow it, and amending a criterion needs a named approval.

### Advisory (not a gap)

- **#5**: the test would stay green if the tool names (`git log --follow`, rename or copy detection) were deleted from qa-fix's identity probe (`skills/qa-fix/SKILL.md:849-851`). Read from the assertions; no mutation was run.
- **#4**: the owed-blocks check before posting does not list `Recovery arms:`. Gate 3 carries this in `recommendations.future`.

### Documentation

- **Skill and shared prose updated where behaviour changed**: ✅ PASS — `skills/qa-fix/SKILL.md:881`, `skills/qa-task/SKILL.md:637`, `skills/qa-story/SKILL.md:1160`, `shared/resources/code-review-prompt.md`

**Agent summary:** 9 pass, 2 low fails (#1 unamended exception; #6 no history-lookup verdict), #10 deferred to CI.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `.claude/state/finalise-pr.diff`
- Note: no secret, token or private-key shape in the added lines.

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `tests/qa-fix-safe-direction.test.js:126`
- Note: the one new process execution is a test-only `bash -e -c` over the repository's own `SKILL.md` text.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — no package or lockfile change

### Probe Results

_Probe mode did not fire — the deliverable is not a boundary._

**Agent summary:** No security findings.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

The change is skill prose, task documents, tests and the CHANGELOG: no data handling, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:9`

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `skills/qa-fix/SKILL.md:881`

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE
- Note: no public API, configuration key, command or user-facing feature changes.

**Agent summary:** CHANGELOG entry and skill docs are in place.

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA gate: ✅ PASS (100/100)
- Acceptance criteria: ⚠️ 9 of 12 pass; #1 and #6 fail, #10 ungraded
- PR review: ✅ APPROVE (`task.376.pr-review.1…md`)
- CI reading 1: `PENDING` @ `8e51cea3e450d188e52e7117340a1ed081b8325b` — `test` still running; `validate`, `link-check`, `secret-scan`, `shellcheck` and the branch check succeeded. The docs-only tree-equivalence check was not run: the verdict is gaps whatever it answers.
- Security: ✅ PASS
- Compliance: NOT_APPLICABLE
- Documentation: ✅ PASS

**Fix-and-recheck (Step 8a):** not applicable. It closes one section's findings by a commit, and criterion 1 cannot be closed without a named approval.

**Outcome:** The task does not meet the Definition of Done yet. Both failures are wording or record gaps; no code change is needed.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-12-29T10:09Z
**Total Duration:** 8 minutes

**Blocking Issues Summary:**

1. Criterion 1 says "each", and the shipped rule has one exception; amending the criterion needs a named approval.
2. Criterion 6: the control-case record has no verdict for the history-lookup rule on task.375 or task.357.
3. Criterion 10: CI on the PR head had not finished when it was read.

**Estimated Effort to Close Gaps:** Small (under 1 hour)

**Artifacts Generated:**

- ✅ Gap report added to the task document
- ✅ PR comment posted

**Next Steps:**

- Approve (or refuse) the amendment to criterion 1
- Add the history-lookup verdict to the control-case record
- Re-run `/finalise`; both fixes are documentation only, so QA does not need to run again
