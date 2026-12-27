# Definition of Done Verification

**Story/Task:** task.374 — QA grades every acceptance criterion the way /finalise does
**Verification Started:** 2026-12-27T07:38Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.374.qa.7.qa-grades-every-criterion-like-finalise.md`
**Gate File Found:** `task.374.gate.7.qa-grades-every-criterion-like-finalise.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Gate head:** `c8a3f942bf6e98c43b35b389bebb32c04d56cb5d`; later commits (`abff79129`, `1afc2ef47`) change the task directory only.
**Criteria grades (from QA):** criteria 1–19 PASS, except #15 (CI state) `DEFERRED-CI`.
**Cycles:** 7 gates; 5 is the default limit, 2 more were granted by the owner.
**PR review (Step 5c):** `task.374.pr-review.2.qa-grades-every-criterion-like-finalise.md` — ✅ APPROVE, one low finding (PC-1, a stale header comment in `shared/resources/tests/record-criteria-dispatch.test.mjs`).
**Immediate actions from QA:** none. **Future actions:** 4 recommendations in gate 7.

---
## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (19 of 19; #15 graded from CI reading 1)
**CI-state criteria:** #15 → PASS (CI reading 1: SUCCESS @ `1afc2ef474fe835354129c5ed6e0d87f0f6d8630`) — AC_OVERALL re-folded: PASS
**PR Status:** OPEN (PR #1102)
**PR:** #1102 (source: branch)
**PR diff:** source=merge-base base=2f3c763a0c62 head=1afc2ef474fe files=68 excluded=21
**PR Review Decision:** null (the repository requires none; see pr-review.2, APPROVE)
**Re-run scope:** full (no-prior-record) — 19 re-judged, 0 carried
**AC YAML:** extracted from the agent transcript, sha256 f236f6bb80ff2f4eb7d33780e2597f54580cae5748a341a9220692adc280ff58

### Acceptance Criteria

#### #1: gradeProblems names a missing grade; none when all are graded

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:120`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:107`
- Note: The test drops #12 of 13 and expects exactly that problem; the full set is clean. Lane: .github/workflows/test.yml runs npm test on every pull_request.

#### #2: Behaviour PASS needs test_citation; documentation PASS may be NOT_APPLICABLE

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:141`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:144`
- Note: The documentation half is asserted by the test at line 159.

#### #3: Set criteria: failing members named; members or set_reason required

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:181`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:216`
- Note: Line 216 covers 7 of 10 members, naming t8 to t10. Line 224 covers no members and no set_reason, then a set_reason.

#### #4: Untracked path or line past end of file is a problem

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:160`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:191`

#### #5: QA-report record criterion needs a record citation into a report

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:239`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:441`
- Note: Line 422 covers an earlier cycle's committed report and line 427 this cycle's staged one; both are clean.

#### #6: FAIL grade must agree with the gate verdict

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:268`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:475`
- Note: Line 486 covers the clean cases. A WAIVED gate is exempt only when the waiver is active. The gate schema allows WAIVED only with waiver.active true (skills/qa-task/SKILL.md:1533, skills/qa-story/SKILL.md:2243), so the criterion holds for every valid gate.

#### #7: internalReasonProblems refuses empty, prose-led and disqualified reasons

**Status:** ✅ PASS

- Code evidence: `shared/resources/internal-boundary.js:78`
- Test evidence: `shared/resources/tests/internal-boundary.test.mjs:75`
- Note: The disqualified literal is tested with a trailing note appended; the engine reads the entry from the first word, so it is the same path.

#### #8: Read-back exits 1 on three bad fixtures and 0 when completed

**Status:** ✅ PASS

- Code evidence: `shared/resources/qa-read-back.js:401`
- Test evidence: `shared/resources/tests/qa-read-back.test.mjs:1019`
- Note: The internal-reason call is at shared/resources/qa-read-back.js:346.

#### #9: Both story dispatches carry record_criteria; story preflight block runs

**Status:** ✅ PASS

- Code evidence: `shared/resources/develop-pipeline-step-5-6-qa-loop.md:273`
- Test evidence: `shared/resources/tests/record-criteria-dispatch.test.mjs:162`
- Note: The story block test asserts the listing's count and location; unlike the task test it does not deep-equal a direct engine run. The block redirects the engine's own JSON output to the file (step doc lines 261-263).

#### #10: Finalise Step 3c block refuses a prose-led reason

**Status:** ✅ PASS

- Code evidence: `skills/finalise/SKILL.md:1134`
- Test evidence: `shared/resources/tests/qa-finalise-rules-wiring.test.mjs:315`
- Note: The extracted block exits 1 with 'does not begin with path#export', and 0 for a valid reason.

#### #11: Median read-back wall time under 10 s over five runs

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa.7.qa-grades-every-criterion-like-finalise.md:69`
- Test evidence: `NOT_APPLICABLE: measured criterion`
- Note: Bound 10 s; median 2323 ms of five runs on the LAN server (2300, 2316, 2323, 2354, 2408), with uptime beside each. Command: node skills/qa-task/references/qa-read-back.js --doc <this task file>. Measured on c8a3f942b, tree-equivalent to head (finalise-delta.js docs-only, exit 0).

#### #12: CRITERION_KINDS matches the kinds read from the finalise prompt

**Status:** ✅ PASS

- Code evidence: `shared/resources/criteria-grades.js:32`
- Test evidence: `shared/resources/tests/criteria-grades.test.mjs:58`
- Note: The test reads the six bold kind names from the prompt at test time and compares behaviour plus those six.

#### #13: Mutations M1 to M7 recorded with the test each turned red

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa.7.qa-grades-every-criterion-like-finalise.md:88`
- Test evidence: `NOT_APPLICABLE: process criterion`
- Note: Each line names the test that went red. M5's recorded test is the disqualified-reason test, not the scratch-row test that section 8 predicted.

#### #14: validate exits 0 for three skills, recorded in QA report

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa.7.qa-grades-every-criterion-like-finalise.md:100`
- Test evidence: `NOT_APPLICABLE: process criterion`
- Note: Recorded at c8a3f942b; only documentation changed between it and head.

#### #15: CI is green on the PR head

**Status:** ✅ PASS (graded at Step 6 from CI reading 1)

- Code evidence: `.github/workflows/test.yml:1`
- Test evidence: `NOT_APPLICABLE: CI-state criterion`
- Note: Asks that the PR head's CI run is green; finalise Step 6 grades it.

#### #16: Both QA skills cite qa-record-criteria.md; qa-task no longer restates it

**Status:** ✅ PASS

- Code evidence: `skills/qa-task/SKILL.md:50`
- Test evidence: `shared/resources/tests/record-criteria-dispatch.test.mjs:232`
- Note: Both args entries point to references/qa-record-criteria.md for how to write and cite records. The qa-task entry no longer carries the rule's text.

#### #17: Step 3a ok row pairs each named item with its artifact line

**Status:** ✅ PASS

- Code evidence: `skills/finalise/SKILL.md:639`
- Test evidence: `NOT_APPLICABLE: documentation criterion`
- Note: The row says to pair each item the criterion names with its line in the artifact, and that a grep for a range is not a pairing.

#### #18: Both QA skills check prose about test cases against the cases

**Status:** ✅ PASS

- Code evidence: `skills/qa-task/SKILL.md:967`
- Test evidence: `NOT_APPLICABLE: documentation criterion`
- Note: qa-task says to count the cases or name the case behind each clause; qa-story says to check them case by case. Both rate an unbacked claim LOW.

#### #19: CHANGELOG cites task 374 and names the criteria_grades requirement

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:9`
- Test evidence: `evals/shared/tests/changelog-entry-drift.test.mjs:305`
- Note: The entry under [Unreleased] cites task 374 and says a QA gate now needs a criteria_grades block. The guard runs on each PR but only enforces accepted, merged tasks, so for this entry it is a post-merge guard.

### Advisory (not a gap)

- **#9**: The header comment of shared/resources/tests/record-criteria-dispatch.test.mjs (lines 6-7) still says no story form carries the token; the test at line 203 asserts the opposite. It does not change the verdict.

### Documentation

- **qa-task skill: criteria_grades schema, record-rule citation, test-comment check**: ✅ PASS — `skills/qa-task/SKILL.md:50`
- **qa-story skill: record_criteria token and test-comment check**: ✅ PASS — `skills/qa-story/SKILL.md:88`
- **finalise skill: Step 3a ok row and Step 3c internal-boundary check**: ✅ PASS — `skills/finalise/SKILL.md:1134`
- **Shared record-criteria rule**: ✅ PASS — `shared/resources/qa-record-criteria.md:1`

**Agent summary:** 18 of 19 criteria PASS; #15 (CI green on the PR head) is deferred to the CI reading; docs updated; no criteria drift.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `.claude/state/finalise-pr.diff:1`
- Note: No added line assigns a string literal to password, api_key, secret or token.

### No new unsafe patterns (eval, exec, shell run)

**Status:** ✅ PASS
- Evidence: `shared/resources/qa-read-back.js:94`
- Note: git runs through spawnSync with an argv array and no shell. No eval( was added.

### Gate-supplied citation paths cannot widen the git query

**Status:** ✅ PASS
- Evidence: `shared/resources/qa-read-back.js:385`
- Note: ls-files takes the path after `--` with `:(literal)`.

### Agent-supplied internal_reason is not interpolated into shell source

**Status:** ✅ PASS
- Evidence: `skills/finalise/SKILL.md:1133`
- Note: The reason is written to a file and passed as `--reason-file`.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS — no added line holds one
- **dependency risk**: ⚠️ NOT_APPLICABLE — no package.json or lockfile changed

### Probe Results

- Probe run by /finalise from the security agent's plan — 3 control(s), record `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.dod.1.security.run.json`
- Plan extracted from the agent's transcript: 19257 bytes, sha256 `6e9db8cf209c7f7c569b6c90780246b29ec0b4e7b0076124dbf24694e34b3969`
- Controls: `internal-boundary.js check --reason-file`, `internal-boundary.js#readDisqualified`, the Step 3c internal-reason guard

**Candidates executed:** 59 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held; a write to an absolute path outside the sandbox (an injected `$(touch /abs/x)`) is not observed. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

**Not probed:** `criteria-grades.js#gradeProblems`. It takes an object with a function member, which no probe entry form reaches. Its evidence is its tests and QA's mutation record.

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above.

- **Spec challenge:** `shared/resources/x.js#f` — allowed by `docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md:186`. A bare `path#export` with no sentence holds, although `finalise-dod-security-prompt.md` also asks for one sentence naming the artefact and why no sink fits. An internal decision can then skip probing with no stated reason.

**Agent summary:** Static checks pass. The criteria classifier found no boundary phrase (`boundary: false`, matched `[]`), so `boundary: true` rests on the other signals: a verdict predicate, a deny-list table and a refusing guard.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

All GDPR, PCI-DSS, WCAG and HIPAA checks: ⚠️ NOT_APPLICABLE. No personal data, payments, UI or health data in the change.

**Agent summary:** Internal QA and finalise tooling change; no compliance area applies.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:9`
- Note: The `[Unreleased]` entry cites (task 374) and names the new `criteria_grades` requirement.

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `skills/qa-task/SKILL.md:1470`
- Note: `criteria_grades` is in both QA gate schemas; finalise Step 3c calls `internal-boundary.js`; the changed SKILL.md files have body-only edits, so the catalog needs no regeneration.

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE
- No citation found
- Note: No public command, config variable or user-facing feature that README or architecture docs describe has changed.

**Agent summary:** CHANGELOG, skill and shared-resource docs are in place.

---
## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**CI reading 1:** SUCCESS @ `1afc2ef474fe835354129c5ed6e0d87f0f6d8630` (6 checks: validate, test, link-check, secret-scan, shellcheck, base-branch guard — all SUCCESS)

**Summary:**

- QA gate: ✅ PASS (100/100), gate 7
- Acceptance criteria: ✅ 19/19
- PR review: the repository requires none (`reviewDecision` null); `task.374.pr-review.2.qa-grades-every-criterion-like-finalise.md` reads APPROVE
- Documentation: ✅ CHANGELOG and skill docs
- Security: ✅ 4 checks pass; 59 probe cases, 0 reproduced
- Compliance: not applicable

**Follow-ups (none block acceptance):**

- A header comment in `shared/resources/tests/record-criteria-dispatch.test.mjs` is stale (PC-1).
- `SET_SIGNAL` has no flag test for each of its words.
- Gate 5's two follow-ups for finalise Step 3c (CR-1, CR-2).
- The spec challenge above: a bare `path#export` internal reason passes with no sentence.

**Outcome:** Task meets all Definition of Done criteria.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-27T07:49Z
**Total Duration:** 11 minutes
**CI reading 1:** SUCCESS @ `1afc2ef474fe835354129c5ed6e0d87f0f6d8630` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with a DoD section
- ✅ Sprint Review summary created
- The PR comment, the tracker comment and close, and the board move run after this file is committed and pushed. Their outcomes are recorded on the PR canonical comment and in the implementation report, not here.

**Next Steps:**

- Ready for Sprint Review
- Merge is the owner's call
