# Definition of Done Verification

**Story/Task:** task.335.develop-next-ticks-inside-the-item-pr
**Verification Started:** 2026-11-30T13:32Z

---

## Verification Results

## Step 1: QA Report Review ✅

**QA Report Found:** `task.335.qa.4.develop-next-ticks-inside-the-item-pr.md` (4 cycles)
**Gate File Found:** `task.335.gate.4.develop-next-ticks-inside-the-item-pr.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**NFR Validation (from QA):** Security PASS (measured, 10 probes), Performance PASS, Reliability PASS, Maintainability PASS
**Immediate Actions from QA:** None
**Future Actions from QA:** 5 (CR-401, CR-305, CR-302, CR-204, develop-batch block test)
**PR Review (Step 5c):** `task.335.pr-review.1.develop-next-ticks-inside-the-item-pr.md` — CONCERNS, no coverage finding. The host requires no review (`reviewDecision` null), so this report stands in for review approval.
**Record criteria:** ok — no criterion demands a record
**Re-run at head:** not-configured

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL
**PR Status:** OPEN (PR #983, source: branch)
**PR diff:** source=merge-base base=f4a9654f2665 head=41d53c8e6eb6 files=32 excluded=15
**PR Review Decision:** null — covered by the Step 5c PR review report (CONCERNS)
**Re-run scope:** full (no-prior-record) — 18 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (handback), verified by hash

### Acceptance Criteria

| # | Criterion (short) | Status | Evidence |
| --- | --- | --- | --- |
| 1 | One PR, tick last, no docs branch | ✅ PASS | `skills/develop-next/SKILL.md:394`; `tick-in-pr-blocks.test.mjs:510` |
| 2 | Registry PR carries `PR #N accepted`; selector passes it over | ✅ PASS | `SKILL.md:449`; `tick-in-pr.test.mjs:663` |
| 3 | No `merged` in in-task-pr tick text; push/pr byte-identical | ✅ PASS | `roadmap-tick.js:148`; `roadmap-tick.test.mjs:948`, `:970` |
| 4 | `already` for a complete tick in either wording | ✅ PASS | `roadmap-tick.js:102`; `roadmap-tick.test.mjs:981` |
| 5 | Three resume states + two concurrent PRs → one tick each | ✅ PASS | `tick-in-pr.test.mjs:548`, `:585`; `tick-in-pr-blocks.test.mjs:560` |
| 6 | Every § 8 resume case → one Change Log row, ≤1 tick commit | ✅ PASS | `tick-in-pr-blocks.test.mjs:271`, `:301`, `:315`, `:372`, `:560` |
| 7 | Epic-integration, develop-batch, merged-without-tick → `pr` route with reason | ✅ PASS | `tick-in-pr.js:70`; `tick-in-pr.test.mjs:266`, `:271` |
| 8 | `push`/`pr` unchanged; tick-pr and push-policy suites pass | ✅ PASS | `push-policy.test.mjs:561` (one added site id) |
| 9 | One PR and one gate run per item | ✅ PASS | `tick-in-pr-blocks.test.mjs:510` |
| 10 | Un-rebased tick commit changes only the tick file | ✅ PASS | `tick-in-pr-blocks.test.mjs:263` |
| 11 | BLOCKED waits; DIRTY/BEHIND triggers exactly one retick | ✅ PASS | `tick-in-pr.js:90`; `tick-in-pr-blocks.test.mjs:301`, `:315` |
| 12 | A rebase happens only when `needs-rebase` answers `stale` | ❌ FAIL (medium) | `skills/develop-next/SKILL.md` calls `needs-rebase` nowhere (verified: 0 matches) |
| 13 | `npm run test:remote` passes, also under `CI=true` | ✅ PASS | graded from CI reading 1 (SUCCESS @ 41d53c8e6eb6) |
| 14 | `bundle:check` clean; `quick_validate` passes | ✅ PASS | graded from CI reading 1 (SUCCESS @ 41d53c8e6eb6) |
| 15 | Each fix is mutation-proved | ❌ FAIL (low) | CR-1's proof is recorded only in the implementation report |
| 16 | `configuration.md` documents in-task-pr, fallbacks, row template | ❌ FAIL (low) | `docs/reference/configuration.md:320` lacks the Change Log lead and the detail rule |
| 17 | CHANGELOG `[Unreleased]` entry | ✅ PASS | `CHANGELOG.md:21` |
| 18 | Runbook/workflow docs no longer say the tick always follows the merge | ✅ PASS | `docs/operations/workflows.md:87`; `docs/runbooks/unattended-overnight-runs.md:287` |

**CI-state criteria:** #13 → PASS, #14 → PASS (CI reading 1: SUCCESS @ 41d53c8e6eb6) — AC_OVERALL re-folded: PARTIAL

#### #12 detail

Target Architecture step 4 (`tick-in-pr.js needs-rebase` → `stale` → rebase, before the tick is written) is not in the Step 3 tick block. The refusal block rebases whenever `refusal` answers `retick`, and on GitHub that is DIRTY or BEHIND alone. `needs-rebase` is consulted only on the Bitbucket arm, inside the engine. `tick-in-pr-blocks.test.mjs:384` rebases where the base moved only in another file, which is the case `needs-rebase` answers `fresh`. The design's "back to 4 forced" and the Phase 1 refusal bullet (GitHub DIRTY/BEHIND → retick) conflict with this criterion's wording. Closing it needs code (the pre-tick `needs-rebase` step, and/or gating the GitHub retick on it) or an owner-approved criterion amendment. It fails closed: the cost is an extra rebase, CI and gate run, and the one retry.

### Advisory (not a gap)

None.

### Documentation

- **Skill files updated where behaviour changed**: ✅ PASS — `skills/develop-next/SKILL.md:394`
- **Reference/runbook docs for the new tickVia value**: ✅ PASS — `docs/reference/configuration.md:320` (row-template gap graded under #16)

**Agent summary:** 18 criteria judged: 15 PASS, 3 FAIL (#12 medium, #15 low, #16 low). #13 and #14 were graded from CI. PR #983 OPEN, reviewDecision null, criteria-drift clean.

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: ✅ PASS — `shared/resources/tick-in-pr.js:61`
- **No new unsafe patterns (eval/exec/shell)**: ✅ PASS — `shared/resources/tick-in-pr.js:114` (spawnSync with argv arrays, no shell)
- **Flag-value injection into git/gh argv**: ✅ PASS — `shared/resources/tick-in-pr.js:447`
- **Destructive operation is guarded (drop's reset --hard)**: ✅ PASS — `shared/resources/tick-in-pr.js:313`
- **Fail-closed on unread state (probe/refusal)**: ✅ PASS — `shared/resources/tick-in-pr.js:394`

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — no package changes

### Probe Results

**Candidates executed:** 10 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 1 control(s), record `task.335.dod.1.security.run.json`
- Plan extracted from the agent's transcript (322 bytes, sha256 `0da024d8…f539`, reply handback)

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above.

- **Spec challenge:** `--base 'develop:refs/heads/main'` (also with a leading `+`) — `tick-in-pr.js` passes `--base` unvalidated to `git fetch -q origin <base>`. A refspec value makes fetch write a local ref. The value comes from trusted config, so the risk is low. Consider `git check-ref-format --branch` and refusing `:` and a leading `-`.
- **Spec challenge:** `--branch '-m'` / `--branch 'feature/x:refs/heads/develop'` — `probe` passes `--branch` unvalidated to `git fetch`. Only a `--` prefix is refused. The value comes from run state, so the risk is low; the same ref-name validation would close it.

**Agent summary:** No secrets, no shell, argv arrays throughout, `--`-prefixed values refused, drop and refusal fail closed. Probe re-run of the needs-rebase `--file` path sink: 10 executed, 0 reproduced.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

GDPR, PCI-DSS, WCAG and HIPAA do not apply. This is internal developer tooling; the only email strings in the diff are synthetic git identities in test fixtures.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:21`
- **API/type-specific docs updated**: ✅ PASS — `skills/develop-next/SKILL.md:30`
- **README / architecture docs updated**: ✅ PASS — `docs/reference/configuration.md:320`

**Agent summary:** CHANGELOG entry present; skill files, configuration reference, workflows, overnight runbook and roadmap template updated; no SKILL.md frontmatter changed, so no catalog regeneration.

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100)
- Acceptance Criteria: ⚠️ 15/18 met (#12, #15, #16 open)
- PR Review & Tests: ✅ Step 5c report CONCERNS (no coverage finding); host requires no review
- CI: ✅ CI reading 1: SUCCESS @ 41d53c8e6eb6
- Documentation: ✅ PASS
- Security Review: ✅ PASS (probe held, 10/0)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Fix-and-recheck (Step 8a):** not applicable — #12 is medium severity, and three findings are open.

**Outcome:**

- [ ] #12 (medium): Target Architecture step 4, the pre-tick `needs-rebase` → rebase-only-on-`stale` step, is not implemented; `skills/develop-next/SKILL.md` never calls `needs-rebase`, and the GitHub retick rebases on DIRTY/BEHIND alone. Implement it (and gate the retick rebase on it), or have the owner amend criterion #12.
- [ ] #15 (low): record CR-1's mutation proof (`ticked: true` written on the ROUTE pr arm → 3 tests red) in a committed QA report or this DoD, not only the implementation report.
- [ ] #16 (low): `docs/reference/configuration.md` should state the in-task-pr row template, i.e. the Change Log lead `**<id> accepted, PR #<N>**` and decision 3's detail rule (QA score only, no merge SHA or merge-gate figure).

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-11-30T13:40Z
**Total Duration:** 8 minutes
**CI reading 1:** SUCCESS @ `41d53c8e6eb6cfccf9f5907d10d19ff14a7559d5`

**Blocking Issues Summary:**

1. #12 (medium): the pre-tick `needs-rebase` step is not implemented; rebases are not gated on `stale`
2. #15 (low): CR-1's mutation proof is not in a committed QA record
3. #16 (low): `configuration.md` lacks the in-task-pr row template

**Estimated Effort to Close Gaps:** Medium. #12 needs a code change (or an owner amendment) and therefore another QA pass; #15 and #16 are documentation.

**Artifacts Generated:**

- ✅ Gap report added to the task document
- ✅ PR comment posted

**Next Steps:**

- Address the gaps above
- #12 is closed by changing code, so it re-enters QA before this verification re-runs; #15 and #16 are document-only and re-run it directly
- Re-run `/finalise` after the fixes
