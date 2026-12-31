# Definition of Done Verification

**Story/Task:** task.381 — The QA loop escalates designs and owner-only entries
**Verification Started:** 2026-12-30T23:20Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report:** `task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md`
**Gate File:** `task.381.gate.7.qa-loop-escalates-designs-and-owner-only-entries.yml`
**Gate Status:** ✅ PASS (100/100), 7th gate; no waiver
**PR review:** `task.381.pr-review.3.…` APPROVE, 5 low findings (the host requires no review)
**Since run 1:** DoD run 1 ended on three low gaps (`task.381.dod.1.…`). `6c40f7729` closed them and added two regressions (T381-CR-601, CR-602), which gate 6 caught; `a8161b518` fixed both.
**Open limits:** T381-CR-701 and CR-702 (low), carried to `recommendations.future` with the other follow-ups of gate 7.
**Record criteria:** 5 found. 12, 13 and 14 have their record in the QA reports. 5 and 8 name no record location (both are behaviour criteria); nothing blocks.
**Re-run at head:** not configured.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (16/16)
**PR Status:** OPEN (PR #1118, source: branch)
**PR diff:** source=merge-base base=789468a971de head=776f69b3e78b files=100 excluded=21
**PR Review Decision:** none required; `task.381.pr-review.3.…` APPROVE
**Re-run scope:** scoped (prior-record) — 1 re-judged, 15 carried
**AC YAML:** extracted from the agent's transcript (`task.381.dod.2.ac.json`, verified)

### Acceptance Criteria

All 16 PASS, each with its code and test citation in `task.381.dod.2.ac.json`. Criterion 4 was judged again (its cited code changed); the other 15 are carried from run 1.

### Advisory (not a gap)

- **#11**: the carried citation is QA 5's run at `fed89ac62`; QA 7 records `test:remote` at `a8161b518` (10,273 pass, 0 fail, 3 skipped).

### Documentation

- **develop-task README shows both new halts:** ✅ PASS — `skills/develop-task/README.md:120`
- **develop-story README shows both new halts:** ✅ PASS — `skills/develop-story/README.md:127`

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ❌ FAIL (3 low probe cases, one file)

- **No hardcoded secrets introduced:** ✅ PASS
- **No new unsafe patterns:** ✅ PASS — `shared/resources/repeat-subject.mjs:159`
- **Security TODOs:** ✅ PASS
- **Dependency risk:** ✅ PASS — no new package

### Probe Results

**Candidates executed:** 86 — **reproduced:** 3 — escapes: 0, refusals: 0

**Not observed by this run:** what a target does with an accepted value is not observed; a write to an absolute path outside the sandbox is not observed.

All three are in `shared/resources/repeat-subject.mjs`, graded **low** by a second security agent:

| Case | What happens |
| --- | --- |
| `block-scalar-flow-line-in-finding` | A `- {…}` line inside a `finding: \|` block is read as a HIGH entry, so a design halt can be raised falsely |
| `flow-crlf-trailing-comment` | A one-line entry with a comment in a CRLF file is not read, so a strike is missed |
| `flow-comment-brace-status` | A comment ending in `}` that says `status: fixed` closes an open entry, so a strike is missed |

- Probe run by /finalise from the security agent's plan — 4 controls, record `task.381.dod.2.security.run.json`. Plan extracted from the agent's transcript (14,697 bytes, sha256 `6432be18…`); run 1's plan was not reusable (`engine-changed`).

### Recommendations for the owner

Not security findings; each is an input the specification allows.

- **Spec challenge:** a one-line entry with quoted keys, one wrapped over two lines, or the whole list on the `top_issues:` line is not read. Only bare-key one-line entries are claimed.
- **Spec challenge:** an open `po` entry beside a `dev` entry `in_progress` halts for the owner.
- **Spec challenge:** an unrelated commit after an owner-decision halt lets the resume re-enter.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none — pipeline tooling, no user data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated:** ✅ PASS — `CHANGELOG.md:9`. It does not mention that flow-style `nfr_validation` entries are now read (PC-5); optional.
- **API/type-specific docs:** ✅ PASS — `shared/resources/develop-pipeline-step-5-6-qa-loop.md:1010`
- **README / architecture docs:** ✅ PASS — `skills/develop-task/README.md:120`; run 1's gap is closed

---

## Step 8a: Fix-and-recheck

The three security cases above were the only failing section. Fixed in `997b1081d`; re-run of the saved plan on that head: **86 executed, 0 reproduced**, 0 escapes, 0 refusals. **Security is now ✅ PASS.** The same edit also closes T381-CR-702. Over all 1,319 committed gates the reader answers as before (0 differences).

**Deviations recorded, not hidden:**

1. The security fix (`997b1081d`) landed during `/finalise`, after the QA loop exited at 5c; it was verified inline — fast gate on the LAN server (10,274 pass, 0 fail, 3 skipped), mutation proof (`gateFiles reads a one-line entry in a CRLF file, past a brace in a comment, and never from a block scalar`: red on revert), the section's reproduction re-run (the Step 3b.1 probe block) — rather than by a further QA cycle or an independent reviewer. The other three DoD sections were not re-run: the fix touched only `shared/resources/repeat-subject.mjs`, its three bundled copies and `evals/shared/tests/repeat-subject.test.mjs`, inside the Files Summary, and they were evaluated against a tree those paths did not change.
2. Fix-and-recheck preconditions: all five held (`finalise-fix-and-recheck.mjs` exit 0 before the commit and again with `--git-base 776f69b3e` after it; record at `.claude/state/finalise-fix-finding.json`).

**CI reading 1:** SUCCESS @ `776f69b3e78b0dd3a9341bb22d44e182e0df36e5` (6 checks)
**CI reading 1 (fix head):** SUCCESS @ `997b1081d100897d7a9d5b1052e46a7046647486` (6 checks)

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA gate 7: ✅ PASS (100/100); PR review 3: APPROVE
- Acceptance criteria: ✅ 16/16
- Security: ✅ PASS after Step 8a
- Compliance: not applicable
- Docs: ✅ PASS
- CI: ✅ SUCCESS on the fix head

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-31T00:02Z
**Total Duration:** 42 minutes
**CI reading 1:** SUCCESS @ `997b1081d100897d7a9d5b1052e46a7046647486` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed; their outcomes are recorded on the PR canonical comment and in the implementation report, not here

**Next Steps:**

- No further action required for acceptance
