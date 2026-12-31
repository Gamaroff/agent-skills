# Definition of Done Verification

**Story/Task:** task.360.finalise-bug-path-follow-ups
**Verification Started:** 2026-12-10T21:36Z

---

## Verification Results

## Step 1: QA Report Review ✅

**QA Report Found:** `task.360.qa.3.finalise-bug-path-follow-ups.md` (cycles 1 and 2 beside it)
**Gate File Found:** `task.360.gate.3.finalise-bug-path-follow-ups.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**NFR Validation (from QA):** Security, Performance, Reliability and Maintainability all PASS.

**Immediate Actions from QA:** None
**Future Actions from QA:** 2: T360-QA-6 (low, wording) and the 7.3 `status-history.js` block that reads an unbound `$DOC_FILE` (pre-existing)

**PR review:** `task.360.pr-review.1.finalise-bug-path-follow-ups.md`, verdict APPROVE

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL at aggregation, because #8 waits for CI (graded at Step 6)
**PR:** #1060 (source: branch)
**PR Status:** OPEN (PR #1060)
**PR diff:** source=merge-base base=c75ce47787cf head=8e66c41c6799 files=23 excluded=0
**PR Review Decision:** null (the host requires no review; the PR review report above satisfies the column)
**Re-run scope:** full (no-prior-record) — 10 re-judged, 0 carried
**Re-run at head:** not-configured
**AC YAML:** extracted from the agent's transcript, 9344 bytes, sha256 `dec1a23f0b3b…`, verified

### Acceptance Criteria

| Criterion | Status | Code evidence | Test evidence |
| --- | --- | --- | --- |
| #1: a bug report path without `--bug` exits 1 with a HALT naming the re-run, bash and zsh | ✅ PASS | `skills/finalise/SKILL.md:76` | `evals/shared/tests/finalise-bug-mode.test.mjs:367` |
| #2: a `--bug` run and a story/task path resolve as before | ✅ PASS | `skills/finalise/SKILL.md:56` | `evals/shared/tests/finalise-bug-mode.test.mjs:367` |
| #3: each 7.4 call HALTs on an unsubstituted `{document-path}`, engine not run | ✅ PASS | `skills/finalise/SKILL.md:2081`, `:2159` | `shared/resources/tests/finalise-6a-registry-staging.test.mjs:834` |
| #4: each 7.4 block exits 1 with a HALT when the engine exits non-zero | ✅ PASS | `skills/finalise/SKILL.md:2084`, `:2162` | `shared/resources/tests/finalise-6a-registry-staging.test.mjs:856` |
| #5: each 7.4 reason table has a non-zero-exit HALT row | ✅ PASS | `skills/finalise/SKILL.md:2114`, `:2181` | `shared/resources/tests/finalise-6a-registry-staging.test.mjs:883` |
| #6: no runtime path changes | ✅ PASS | task document line 272; the changed-path list agrees | not applicable |
| #7: `bundle:check` clean, mutation proofs recorded with their red tests | ✅ PASS | `task.360.qa.1.finalise-bug-path-follow-ups.md:69` to `:75` (7 of 7 proofs) | not applicable: process criterion |
| #8: `npm run ci:fast` green | ⏳ DEFERRED-CI, graded at Step 6 from CI reading 1 | `.github/workflows/test.yml:55` | not applicable: CI-state criterion |
| #9: CHANGELOG `[Unreleased]` cites (task 360) | ✅ PASS | `CHANGELOG.md:86` | `evals/shared/tests/changelog-entry-drift.test.mjs:305` |
| #10: the stale-prose scan finds none of its five phrases and flags all five in its non-vacuity case | ✅ PASS | `skills/develop-bug/references/develop-bug-step-7-close-bug.md:43` | `evals/shared/tests/finalise-bug-mode.test.mjs:1476`, `:1486` |

- Note on #7: the mutation proofs date from QA cycle 1. `SKILL.md` has since changed only in prose and message text, and they were not repeated. The agent ran `bundle_skill.py --check` at `8e66c41c6`: 129 skills checked, 0 problems.

### Advisory (not a gap)

- **#1**: T360-QA-6. The HALT text says a story or task run "can never finish on a bug report". The 7.7 guard passes when a task run binds the parent's stem. The refusal is correct; only the stated reason is too strong.

### Documentation

- **finalise skill file describes the HALT and the 7.4 guards**: ✅ PASS — `skills/finalise/SKILL.md:82`
- **develop-bug Step 7 reference describes the flagless HALT**: ✅ PASS — `skills/develop-bug/references/develop-bug-step-7-close-bug.md:43`

**Agent summary:** 9 of 10 criteria PASS with evidence; #8 is DEFERRED-CI pending the PR's test job; criteria drift is clean and no criterion fails.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

| Check | Status | Evidence |
| --- | --- | --- |
| No hardcoded secrets introduced | ✅ PASS | `skills/finalise/SKILL.md:2081` |
| No new unsafe patterns | ✅ PASS | `skills/finalise/SKILL.md:2082` |
| A flagless bug report is refused before anything is written | ✅ PASS | `skills/finalise/SKILL.md:76` |
| Both 7.4 calls refuse an empty or unsubstituted path and HALT on a non-zero exit | ✅ PASS | `shared/resources/tests/finalise-6a-registry-staging.test.mjs:834` |

### General Security

- **security TODOs/FIXMEs**: ✅ PASS — `skills/finalise/SKILL.md:68`
- **dependency risk**: ⚠️ NOT_APPLICABLE — no `package.json` or lockfile changed

### Probe Results

**Candidates executed:** 24 — **reproduced:** 0

- Probe run by /finalise from the security agent's plan — 2 controls, record `task.360.dod.1.security.run.json`
- Plan extracted from the agent's transcript: 6870 bytes, sha256 `803fd45419b4…`, reply `text`
- Refusals: none. Escapes: none.

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held; a write to an absolute path outside the sandbox (an injected `$(touch /abs/x)`) is not observed. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

The two 7.4 guards are a second boundary the engine cannot reach: its fence form reads only the first bash block under a heading. They rest on the repository's executed tests (criteria #3 and #4).

**Agent summary:** No secrets, unsafe patterns or new dependencies. The Document-kind block refuses input, so it was probed without and with `--bug`.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

All 14 GDPR, PCI-DSS, WCAG and HIPAA checks read NOT_APPLICABLE. The task changes skill instructions, tests and documents, with no personal data, payment, UI or healthcare change.

**Agent summary:** No compliance area applies.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:86` cites (task 360). T360-QA-6 applies to its wording too.
- **API/type-specific docs updated**: ✅ PASS — `skills/finalise/SKILL.md:82`. The frontmatter is unchanged, so the skill catalog needs no regeneration.
- **README / architecture docs updated**: ⚠️ NOT_APPLICABLE — neither describes the changed behaviour

**Agent summary:** The CHANGELOG entry, the finalise skill and the develop-bug Step 7 reference match the change.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

### CI

- `CI reading 1: SUCCESS after one re-run (see the CI re-run line) @ 8e66c41c67998cfc90393332710d3e31c9fb8458`, over 6 checks: test, validate, shellcheck, secret-scan, link-check and the branch policy
- `CI re-run: attempt 1 FAILURE on test, tests/test-remote-runner.test.js, @ 8e66c41c6799; delta 8b07fd62e1a5..8e66c41c6799 is docs-only; attempt 2 SUCCESS @ 8e66c41c6799` (run 48652738858)
- `finalise-delta.js rerun-eligible` answered `eligible`: this PR does not change the failing test, and only documentation changed since the last green head.
- **The red is a real, pre-existing defect, not noise.** The test `lockctl take is atomic: of eight simultaneous takes exactly one wins` saw two winners. `scripts/remote-test/lockctl.sh` relies on `mkdir` being atomic. `task.320.qa.1` measured that it is not on the runner's image, `ubuntu-26.04` with uutils coreutils: 259 of 300 rounds had more than one winner. No bug or task is filed for it. The recurrence is recorded in observation #223.

**CI-state criteria:** #8 → PASS (CI reading 1: SUCCESS after one re-run @ `8e66c41c6799`) — AC_OVERALL re-folded: PASS

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100)
- Acceptance Criteria: ✅ 10/10
- PR Review & Tests: ✅ the host requires no review; `task.360.pr-review.1.finalise-bug-path-follow-ups.md` reads APPROVE
- Documentation: ✅ PASS
- Security Review: ✅ PASS, 24 probes executed, 0 reproduced
- Compliance Review: ✅ NOT_APPLICABLE

**Registry:** task row `ticked`, `planned` → `accepted` (`staged`); bug registry `not-a-general-bug` (`not-attempted`)

**Outcome:** The task meets every Definition of Done criterion.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-10T21:49Z
**Total Duration:** 13 minutes
**CI reading 1:** SUCCESS after one re-run (see the CI re-run line) @ `8e66c41c67998cfc90393332710d3e31c9fb8458` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with the DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here

**Next Steps:**

- Task is ready for Sprint Review
- No further action required for acceptance
