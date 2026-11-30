# Definition of Done Verification

**Story/Task:** task.335.develop-next-ticks-inside-the-item-pr
**Verification Started:** 2026-11-30T16:03Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**Gate File:** `task.335.gate.7.develop-next-ticks-inside-the-item-pr.yml`. **Gate Status:** ✅ PASS (100/100), `top_issues: []`
**QA Report:** `task.335.qa.7.develop-next-ticks-inside-the-item-pr.md`. 7 QA cycles; gate 6 hit the loop limit and the owner granted one extra cycle.
**PR review:** `task.335.pr-review.2.develop-next-ticks-inside-the-item-pr.md`: ✅ APPROVE (0 conformance findings). The host requires no reviews (`reviewDecision` null).
**Re-run at head:** not-configured. **Record criteria:** ok (no criterion demands a record).
**PR:** #983 (source: branch)

### Mutation record — T335-CR-501 on the current code (criterion #15)

The first AC pass on this run failed #15 on one member: CR-501's revert-and-red proof was recorded only in the implementation report, and it ran on cycle-5 code that the CR-601 fix later rewrote. Re-proved here, on the head this DoD judges (`a87bf4ff9`):

- Reverted: `skills/develop-next/SKILL.md:449` `if ! git merge-base --is-ancestor "origin/$BRANCH" HEAD; then` → `if false; then` (the divergence HALT disabled; a `cp` snapshot was taken first).
- Ran: `command node --test shared/resources/tests/tick-in-pr-blocks.test.mjs` → `ℹ fail 2`, `ℹ pass 20`. Red:
  - `✖ a crash between the pre-tick rebase and its push: the resume HALTs on the divergence, ticks nothing and names the owner's push; after that push it ticks once (task.335 QA cycle 5, CR-501)`
  - `✖ the tick block on \`none\` with commits pushed to origin from elsewhere: HALT, never a fast-forward — nothing ticked, origin untouched (task.335 QA cycle 6, CR-601)`
- Restored from the snapshot (`cmp` equal, `git diff --quiet` clean) → `ℹ pass 22`, `ℹ fail 0`.

mutation-proven: the divergence check disabled → the CR-501 test (and the CR-601 test) red → covered.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (after Step 6 action 2a graded #13 and #14 from CI reading 1)
**PR Status:** OPEN (PR #983)
**PR diff:** source=merge-base base=f4a9654f2665 head=a87bf4ff91a5 files=47 excluded=15
**PR Review Decision:** null (the host requires no reviews). Satisfied by `task.335.pr-review.2.develop-next-ticks-inside-the-item-pr.md`, which is ✅ APPROVE.
**Re-run scope:** scoped (prior-record): 14 re-judged, 4 carried
**AC YAML:** extracted from the agent's transcript (sha256 `a47e8d07…`, verified)

**First AC pass on this run:** FAIL on #15 (low). The T335-CR-501 member had no committed revert-and-red record on the current code. The mutation was re-proved at this head and recorded in Step 1 above. A second AC pass judged #15 PASS. The first pass's answer was not merged.

### Acceptance Criteria

| # | Criterion | Status | Evidence |
|---|---|---|---|
| #1 | in-task-pr item merges as one PR, tick last, no docs branch | ✅ PASS | `skills/develop-next/SKILL.md:394`, `tick-in-pr-blocks.test.mjs:692` |
| #2 | task-registry PR carries `PR #N accepted`; selector passes it over | ✅ PASS | `SKILL.md:480`, `tick-in-pr.test.mjs:709` |
| #3 | in-task-pr text has no `merged`; push/pr byte-identical | ✅ PASS (carried) | `roadmap-tick.js:148`, `roadmap-tick.test.mjs:948` |
| #4 | `already` for a complete tick in either wording | ✅ PASS (carried) | `roadmap-tick.js:102`, `roadmap-tick.test.mjs:981` |
| #5 | three resume states and two concurrent PRs end with one tick | ✅ PASS | `tick-in-pr.js:365`, `tick-in-pr.test.mjs:631` |
| #6 | every § 8 resume case: one Change Log row, ≤1 tick commit | ✅ PASS | `SKILL.md:489`, `tick-in-pr-blocks.test.mjs:403` |
| #7 | epic-integration, develop-batch, merged-without-tick → pr route, reason named | ✅ PASS | `tick-in-pr.js:73`, `tick-in-pr.test.mjs:249` |
| #8 | push and pr unchanged; tick-pr and push-policy suites unchanged | ✅ PASS (carried) | `push-policy.sh:67`, `push-policy.test.mjs:561` |
| #9 | one PR and one quality-gate run per item | ✅ PASS | `SKILL.md:396`, `tick-in-pr-blocks.test.mjs:692` |
| #10 | un-rebased tick commit changes exactly the tick file | ✅ PASS | `SKILL.md:459`, `tick-in-pr-blocks.test.mjs:253` |
| #11 | BLOCKED waits; DIRTY/BEHIND triggers one drop/rebase | ✅ PASS | `tick-in-pr.js:93`, `tick-in-pr.test.mjs:488` |
| #12 | rebase only when needs-rebase answers stale | ✅ PASS | `SKILL.md:458`, `tick-in-pr.js:405-430`, `tick-in-pr.test.mjs:488` |
| #13 | full suite passes, also under CI=true | ✅ PASS (CI reading 1) | `test` SUCCESS @ `a87bf4ff9` |
| #14 | bundle:check clean; quick_validate passes | ✅ PASS (CI reading 1) | `validate` SUCCESS @ `a87bf4ff9` |
| #15 | each fix mutation-proved | ✅ PASS | qa.1–qa.7 records; CR-501 in this file's Step 1 |
| #16 | configuration.md documents in-task-pr, fallbacks, row template | ✅ PASS | `docs/reference/configuration.md:320` |
| #17 | CHANGELOG [Unreleased] entry, minor release | ✅ PASS | `CHANGELOG.md:21` |
| #18 | three runbook/workflow docs updated | ✅ PASS (carried) | `docs/operations/workflows.md:87` |

**CI-state criteria:** #13 → PASS, #14 → PASS (CI reading 1: SUCCESS @ `a87bf4ff9`). AC_OVERALL re-folded: PASS.

### Advisory (not a gap)

- **#11**: since the #12 fix, DIRTY/BEHIND triggers a drop and rebase only when `needs-rebase` answers `stale`. When the base moved only outside the tick file it HALTs with nothing dropped, which is what #12 requires. The behaviour is right, but #11 still says "exactly one". The owner may want to reword it to "at most one, and only on stale".
- **#15**: CR-602 (the HALT text prints both sides) is treated as a wording fix with no mutation record of its own.

### Documentation

- **Skill and reference docs updated where behaviour changed**: ✅ PASS (`skills/develop-next/SKILL.md:417`)

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: ✅ PASS (`shared/resources/tick-in-pr.js:115`)
- **No new unsafe patterns**: ✅ PASS (`tick-in-pr.js:117`). Every git and gh call uses `spawnSync` with an argument array and no shell.
- **--file confined to the repository**: ✅ PASS (`tick-in-pr.js:134-151`). `repoRelative` runs realpath and refuses empty, `..` and absolute paths. The refusal-routing change runs after it.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE (no package changes)

### Probe Results

**Candidates executed:** 10. **Reproduced:** 0. **Escapes:** 0. **Refusals:** 0.

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed. An accepted hostile case counts as reproduced, and a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held.** Every candidate returned its expected verdict.

- /finalise ran the probe from the security agent's plan (extracted from the agent's transcript, 369 bytes, sha256 `d75e1e49…`). It used 1 control, `tick-in-pr-needs-rebase-file` (path corpus through `needs-rebase --file`). Record: `task.335.dod.2.security.run.json`.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None. This is internal developer tooling: no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS (`CHANGELOG.md:21`). dod.1 gap #16 is closed.
- **API/type-specific docs updated**: ✅ PASS (`docs/reference/configuration.md:320`). dod.1 gap #15 is closed.
- **README / architecture docs**: ✅ PASS. No README change is needed; the operations and runbook docs are updated.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA gate: ✅ PASS (100/100, gate 7)
- Acceptance criteria: ✅ 18/18
- PR review: ✅ pr-review.2 APPROVE (the host requires no reviews)
- CI reading 1: ✅ SUCCESS @ `a87bf4ff91a5` over 6 checks (link-check, allowed-branch, secret-scan, shellcheck, test, validate)
- Documentation: ✅ PASS
- Security: ✅ PASS (probe: 10 executed, 0 reproduced, 0 escaped)
- Compliance: ⚠️ NOT_APPLICABLE

**Outcome:** The task meets every Definition of Done criterion.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-11-30T16:12Z
**Total Duration:** 9 minutes
**CI reading 1:** SUCCESS @ `a87bf4ff91a5` (the acceptance decision, Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed. It is recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary).

**Artifacts Generated:**

- ✅ Task document updated with the DoD verification section
- ✅ Sprint Review summary created
- The outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire only after this file is committed and pushed (Step 7 publish boundary). Their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here.

**Next Steps:**

- The task is ready for Sprint Review.
