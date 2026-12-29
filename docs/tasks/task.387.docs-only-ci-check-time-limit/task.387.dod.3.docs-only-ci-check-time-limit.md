# Definition of Done Verification

**Story/Task:** task.387.docs-only-ci-check-time-limit
**Verification Started:** 2026-12-29T05:54Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report:** `task.387.qa.7.docs-only-ci-check-time-limit.md`
**Gate File:** `task.387.gate.7.docs-only-ci-check-time-limit.yml`
**Gate Status:** ✅ PASS (quality score 100/100, `top_issues` empty), head `78e6f019a`
**Success criteria:** 1 to 11 graded PASS by gate 7
**Record criteria (#5, #9):** each has its record in QA report 7 (preflight `ok`)
**PR conformance review:** APPROVE, no findings (`task.387.pr-review.3.docs-only-ci-check-time-limit.md`)
**Limit the owner approved:** the guard promises only the sources its test asserts; other shapes are listed by hand
**Earlier runs:** `dod.1` and `dod.2` halted on gaps since fixed; the body's gap section is history, not evidence

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL before CI reading 1 (8 PASS, 3 DEFERRED-CI); see Step 5 for the re-fold
**PR:** #1105 (source: branch)
**PR Status:** OPEN
**PR diff:** source=merge-base base=c7bbadd8895e head=da4763b57cf7 files=70 excluded=11
**PR Review Decision:** none required by the host; `task.387.pr-review.3.docs-only-ci-check-time-limit.md` is APPROVE
**Re-run scope:** scoped (prior-record) — 6 re-judged, 5 carried
**AC YAML:** extracted from the agent's transcript (verified)

### Acceptance Criteria

| # | Criterion | Status | Code evidence | Test evidence |
|---|---|---|---|---|
| #1 | A timed-out check leaves no reachable process running | ✅ PASS (carried) | `shared/resources/ci-tree-equivalence.js:1286` | `shared/resources/tests/ci-tree-equivalence.test.mjs:3799` |
| #2 | The same after an external SIGTERM or SIGINT | ✅ PASS (carried) | `shared/resources/ci-tree-equivalence.js:1365` | `shared/resources/tests/ci-tree-equivalence.test.mjs:3863` |
| #3 | A check that does not pass writes reason and detail; the poll shows it | ✅ PASS (carried) | `shared/resources/ci-tree-equivalence.js:1441` | `shared/resources/tests/ci-tree-equivalence.test.mjs:1541` |
| #4 | `test:docs` holds every test the guard classifies as a docs reader | ✅ PASS | `package.json:28` (69 required, 69 listed) | `tests/docs-check-coverage.test.js:220` |
| #5 | The new `checkCommand` takes at most 285 s | ✅ PASS (carried) | QA report 7: five runs at `78e6f019a`, median 241 s | measured criterion |
| #6 | `npm run ci` passes | ⏳ DEFERRED-CI | `.github/workflows/test.yml:58` | CI state |
| #7 | `npm run bundle:check` passes | ⏳ DEFERRED-CI | `.github/workflows/validate.yml:128` | CI state |
| #8 | The three skills validate | ⏳ DEFERRED-CI | `.github/workflows/validate.yml:73` | CI state |
| #9 | Each Testing Strategy mutation turns a test red | ✅ PASS (carried) | `task.387.qa.1.docs-only-ci-check-time-limit.md:89` | process criterion |
| #10 | `CHANGELOG.md` updated under `[Unreleased]` | ✅ PASS | `CHANGELOG.md:9` | `evals/shared/tests/changelog-entry-drift.test.mjs:305` |
| #11 | `configuration.md` states the kill's reach and the extra 5 s | ✅ PASS | `docs/reference/configuration.md:488` | documentation criterion |

The AC record's carried citation for #5 names QA report 1 (median 238 s at `ee523958e`). Code and tests changed after
that commit, so QA report 7's re-run is the evidence that holds.

### Advisory (not a gap)

- **#1**: the stop signals only the check's own process group. A child that starts its own session, with nothing
  forwarding a signal to it, would survive. Read from the code, not reproduced. `configuration.md:488` states the limit.

### Documentation

- ✅ `skills/finalise/SKILL.md:1707` describes the stop on a signal; the reason line is read back at `:2714`
- ✅ `skills/develop-next/SKILL.md:645` and `skills/develop-batch/SKILL.md:798` describe the stop on a signal
- ✅ `docs/reference/configuration.md:468` describes this repository's `checkCommand` and the guard's limit

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

| Check | Status | Evidence |
|---|---|---|
| No secrets in version control | ✅ PASS | `skills-config.yaml:66` |
| TLS configured | ⚠️ NOT_APPLICABLE | no network endpoint or transport change |
| Logs don't contain PII | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1441` |
| No hardcoded secrets introduced | ✅ PASS | `skills-config.yaml:66` |
| No new unsafe patterns | ✅ PASS | `tests/docs-check-coverage.test.js:168` (a sample string, not a call) |
| Security TODOs/FIXMEs | ✅ PASS | none in the changed non-docs files |
| Dependency risk | ✅ PASS | `package.json:27`; two scripts, no new package |

### Probe Results

**Candidates executed:** 92 — **reproduced:** 0 — escapes: 0 — refusals: 0

- Probe run by /finalise from the security agent's plan — 1 control, record
  `task.387.dod.3.security.run.json`; plan extracted from the agent's transcript
  (17966 bytes, sha256 `0124d972…`, text reply)

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not
observed: an accepted hostile case counts as reproduced, a refused one as held.

✅ **The boundary held** — every candidate returned its expected verdict.

The 92 cases are the guard test's own promised samples (68 read, 24 not read). This confirms the promise; it is not an
independent search. Other source shapes are outside the promise, which the owner approved.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None

No personal data, payments, UI or health data: the task changes internal CI tooling only.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- ✅ **CHANGELOG.md updated** — `CHANGELOG.md:9`
- ✅ **API/type-specific docs updated** — `docs/reference/configuration.md:488`
- ⚠️ **README / architecture docs** — NOT_APPLICABLE: nothing there describes the docs-only check

---

## Step 5: Acceptance Decision

**CI-state criteria:** #6, #7, #8 → PASS (CI reading 1: SUCCESS @ `da4763b57cf7`) — AC_OVERALL re-folded: PASS
**CI checks on that head:** `test`, `validate`, `shellcheck`, `secret-scan`, `link-check`, branch rule — all SUCCESS (6)

**Decision:** ✅ ACCEPTED

- QA gate 7: PASS (100/100)
- Acceptance criteria: 11 of 11
- PR: no review required by the host; conformance review APPROVE (`task.387.pr-review.3.docs-only-ci-check-time-limit.md`)
- Documentation: PASS
- Security: PASS (92 probes, none reproduced)
- Compliance: not applicable
- CI: SUCCESS

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-29T06:02Z
**Total Duration:** 8 minutes
**CI reading 1:** SUCCESS @ `da4763b57cf76a73eb40fc8afbacb7ad80f7309c` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with the DoD section
- ✅ Sprint Review summary created
- Outward side-effects (PR comment, tracker comment and close, board move) fire after this file is committed and pushed; their outcomes are recorded on the PR and in the implementation report

**Next Steps:**

- The task is ready for Sprint Review
- The PR is not merged; merging is the owner's decision
