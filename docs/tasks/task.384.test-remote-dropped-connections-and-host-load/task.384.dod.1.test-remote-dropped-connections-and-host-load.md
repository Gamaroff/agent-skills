# Definition of Done Verification

**Story/Task:** task.384.test-remote-dropped-connections-and-host-load
**Verification Started:** 2026-12-30T15:23Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.384.qa.7.test-remote-dropped-connections-and-host-load.md` (7 cycles)
**Gate File Found:** `task.384.gate.7.test-remote-dropped-connections-and-host-load.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Gate head:** `8428f24b71799573d9df634c7b6585a8a8751444` (only documents changed since)

**Success criteria (from QA):** 20 of 20 PASS.

**NFR Validation (from QA):** Security, Performance, Reliability, Maintainability all PASS.

**Immediate Actions from QA:** None.
**Future Actions from QA:** C6-CR-1 (low, recorded on the owner's direction), C2-CR-3, C2-CR-5, C2-CR-7, C2-CR-8, C2-CR-9.

**PR Review:** `task.384.pr-review.2.test-remote-dropped-connections-and-host-load.md` — APPROVE (no review decision on the host, which requires none).

**Record criteria preflight:** 7 record criteria. #3, #7, #8, #10, #11, #17 confirmed in the committed QA reports (qa.6 § Measurements and § 8 mutation proofs; qa.1). #9 reads `no-location`: its word "records" is the behaviour Step 6 must have, not a record this task owes. Not blocking.

**Re-run at head:** `not-configured`.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (PARTIAL from the agent; #13–#15 graded from CI reading 1 below)
**PR Status:** OPEN (PR #1115)
**PR:** #1115 (source: branch)
**PR diff:** source=merge-base base=c506ec1bf32a head=9c8fa5bed427 files=64 excluded=10
**PR Review Decision:** null (the host requires no review); [PR review 2](./task.384.pr-review.2.test-remote-dropped-connections-and-host-load.md) verdict APPROVE
**Re-run scope:** scoped (prior-record) — 6 re-judged, 14 carried

**Deviation, recorded:** the first AC pass failed #3, #10 and #12 (low, "re-measure"): their figures were from `780bc1209`, and a later one-line citation in `skills/finalise/SKILL.md` counts as code. The three figures were taken again on `9c8fa5bed` ([QA report 7, § Measurements](./task.384.qa.7.test-remote-dropped-connections-and-host-load.md), commit `3581a245e`), and a fresh agent judged them.

### Acceptance Criteria

| # | Criterion | Status | Evidence (code; test or record) |
|---|---|---|---|
| 1 | Busy host exits 75, no lock, no sync | ✅ PASS | `run.sh:358`; `test-remote-runner.test.js:1875` |
| 2 | Red run prints start and end load | ✅ PASS | `run.sh:593`; `:1941` |
| 3 | Frozen client: container gone within 180 s | ✅ PASS | median 115 s over five runs (114–126 s), qa.7:83 |
| 4 | `remote-run.sh` kills on closed stdin | ✅ PASS | `remote-run.sh:86`; `:2453`, `:2471` |
| 5 | `--reclaim` removes only a dead local run | ✅ PASS | `run.sh:267`; `:2249` |
| 6 | Refusals name `--reclaim` or the manual commands | ✅ PASS | `run.sh:383`; `:2284`, `:2302`, `:868` (amendment approved) |
| 7 | SEC-1, SEC-1b 20/20 under load | ✅ PASS | qa.6:98, 124–125 |
| 8 | Push-held failure not reproducible; guard kept | ✅ PASS | qa.1:96, qa.2:96 (amendment approved) |
| 9 | One observation per cleared red | ✅ PASS | `skills/finalise/SKILL.md:1796`; `finalise-cleared-red-observation.test.mjs:87` |
| 10 | At most 5 s more before sync | ✅ PASS | 0.33 s added (2.06 → 2.39 s), qa.7:93 |
| 11 | Five `ci:fast` runs keep the same status | ✅ PASS | qa.6:100 (five runs, 10222 pass, 0 fail) |
| 12 | SEC times on an idle laptop no longer than `develop` | ✅ PASS | SEC-1 1.07 vs 1.06 s, SEC-1b 0.19 vs 0.20 s, qa.7:103 |
| 13 | `ci:fast` passes | ✅ PASS | CI `test` job green on `9c8fa5bed` |
| 14 | `lint:shell` passes | ✅ PASS | CI `shellcheck` job green on `9c8fa5bed` |
| 15 | `bundle:check` and `validate` pass | ✅ PASS | CI `validate` job green on `9c8fa5bed` |
| 16 | `load-sensitive-marker` test passes | ✅ PASS | `traps.md:200`; `load-sensitive-marker.test.js:129` |
| 17 | Each § 8 mutation turns its test red | ✅ PASS | qa.6:118–123 |
| 18 | `testing-remote.md` describes the changes | ✅ PASS | `testing-remote.md:53`, 27, 52, 68, 79–83 |
| 19 | CHANGELOG names task 384 and the observations | ✅ PASS | `CHANGELOG.md:9` |
| 20 | `traps.md` lists only marked suites | ✅ PASS | `traps.md:174`; `load-sensitive-marker.test.js:129` |

**CI-state criteria:** #13, #14, #15 → PASS (`CI reading 1: SUCCESS @ 9c8fa5bed427`) — AC_OVERALL re-folded: PASS

### Advisory (not a gap)

- **#12**: the criterion's "0.3–0.4 s" matches SEC-1b only. SEC-1 takes about 1.06 s on `develop` too. Read literally SEC-1 misses it; the wording needs an owner-approved amendment.
- **#6**: the unknown-state lock refusal (`run.sh:494-495`) names only `--unlock`. It says it cannot tell whether the lock is held.
- **#6**: the refusal for a container that appears after the lock is taken names only `docker rm -f`; that run's own lock is released on exit.

### Documentation

- Remote testing guide covers the changed runner behaviour: ✅ PASS — `docs/contributing/testing-remote.md:53`
- Load-sensitive tests list updated: ✅ PASS — `docs/contributing/traps.md:200`
- finalise skill documents the cleared-red observation step: ✅ PASS — `skills/finalise/SKILL.md:1796`

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

| Check | Status | Evidence |
|---|---|---|
| No secrets in version control | ✅ PASS | `scripts/remote-test/run.sh:265` |
| TLS configured | ⚠️ NOT_APPLICABLE | No TLS change; the transport is ssh |
| Logs don't contain PII | ✅ PASS | `scripts/remote-test/remote-run.sh:78` |
| No new unsafe patterns (eval/exec of input) | ✅ PASS | `scripts/remote-test/run.sh:561` |
| Values spliced into the remote command are validated | ✅ PASS | `scripts/remote-test/run.sh:556`, `remote-run.sh:21-27` |
| Reclaim removes only a dead run of this machine | ✅ PASS | `scripts/remote-test/run.sh:283` |
| Signal handlers installed before the check is spawned | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1375` |
| Cleared-red block treats failing file names as data | ✅ PASS | `skills/finalise/SKILL.md:1828` |

### General Security

- **Security TODOs/FIXMEs**: ✅ PASS, none found.
- **Dependency risk**: ⚠️ NOT_APPLICABLE, `package.json` and the lock file are unchanged.

### Probe Results

**Candidates executed:** 84 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by `/finalise` from the security agent's plan — 6 controls, record `task.384.dod.1.security.run.json`. Plan extracted from the agent's transcript (21485 bytes, sha256 `208cc16e…`). 0 escapes, 0 refusals.

### Recommendations for the owner

- **Spec challenge:** a second machine with the same short hostname, with a pid not live here, passes the `--reclaim` host comparison, which the specification allows. Already recorded as C2-CR-3.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none (GDPR, PCI-DSS, WCAG, HIPAA). Developer test tooling and skill files; no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

| Item | Status | Evidence |
|---|---|---|
| CHANGELOG.md updated | ✅ PASS | `CHANGELOG.md:9` (task 384, obs #189, #197, #201, #223, #231) |
| API/type-specific docs updated | ✅ PASS | `docs/contributing/testing-remote.md:27` |
| README / architecture docs updated | ⚠️ NOT_APPLICABLE | A contributor-only route the root README does not document |

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA gate 7: ✅ PASS (100/100)
- Acceptance Criteria: ✅ 20/20
- PR Review: ✅ APPROVE (PR review 2; the host requires no review)
- CI: `CI reading 1: SUCCESS @ 9c8fa5bed427` (6 checks, all green)
- Documentation: ✅ PASS
- Security Review: ✅ PASS (84 probes, 0 reproduced, 0 escapes)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Outcome:** The task meets the Definition of Done.

**Known residuals, not blocking:** C6-CR-1 (recorded limit), C2-CR-3/5/7/8/9, and the #12 wording above.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-30T16:15Z
**Total Duration:** 52 minutes
**CI reading 1:** SUCCESS @ `9c8fa5bed42778cc9bb21405aceec532651baec5` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects (PR comment, tracker comment, issue close, board move) fire after this file is committed and pushed; their outcomes are recorded on the PR comment and in the implementation report

**Next Steps:** merge PR #1115.
