# Definition of Done Verification

**Story/Task:** task.387.docs-only-ci-check-time-limit
**Verification Started:** 2026-12-28T16:33Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.387.qa.1.docs-only-ci-check-time-limit.md`
**Gate File Found:** `task.387.gate.1.docs-only-ci-check-time-limit.yml` (head `ee523958e`)
**PR review:** `task.387.pr-review.1.docs-only-ci-check-time-limit.md` — APPROVE, one low finding (PC-1, fixed)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**Success Criteria (from QA):** 11 of 11 PASS

**NFR Validation (from QA):** Security, Performance, Reliability, Maintainability — all PASS

**Immediate Actions from QA:** None
**Future Actions from QA:** move `sayWhy` above `run()`'s doc comment (CR-1, advisory)

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (11 of 11)
**PR Status:** OPEN (PR #1105)
**PR:** #1105 (source: branch)
**PR diff:** source=merge-base base=c7bbadd8895e head=f5cb7e4a59f4 files=18 excluded=11
**PR Review Decision:** none required by the host; the Step 5c report `task.387.pr-review.1.docs-only-ci-check-time-limit.md` is APPROVE
**Re-run scope:** full (no-prior-record) — 11 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (hash verified at merge)
**CI reading 1:** SUCCESS @ `f5cb7e4a59f42bd3bc5ca202e8473c8f358806f1` over 6 checks (test, validate, link-check, secret-scan, shellcheck, branch policy)
**CI-state criteria:** #6, #7, #8 → PASS (CI reading 1) — AC_OVERALL re-folded: PASS

### Acceptance Criteria

| AC | Status | Code evidence | Test or record evidence |
| -- | ------ | ------------- | ----------------------- |
| #1 nothing left running after a timeout | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1286` | `shared/resources/tests/ci-tree-equivalence.test.mjs:3799`, `:3821` |
| #2 the same after `SIGTERM` / `SIGINT` | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1366` | `shared/resources/tests/ci-tree-equivalence.test.mjs:3863` |
| #3 reason on stderr, shown by the poll | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1445` | `ci-tree-equivalence.test.mjs:1541`, `:2711`; `evals/shared/tests/finalise-6c-head-read.test.mjs:377` |
| #4 `test:docs` holds every classified test | ✅ PASS | `package.json:28` | `tests/docs-check-coverage.test.js:134` (69 required, 69 listed) |
| #5 at most 285 s | ✅ PASS | `task.387.qa.1…md:85` (median 238 s, load per run) | measured criterion |
| #6 `npm run ci` passes | ✅ PASS | `.github/workflows/test.yml:1` | CI reading 1 |
| #7 `bundle:check` passes | ✅ PASS | `.github/workflows/validate.yml:128` | CI reading 1 |
| #8 three skills validate | ✅ PASS | `.github/workflows/validate.yml:73` | CI reading 1 |
| #9 each mutation turns a test red | ✅ PASS | `task.387.qa.1…md:89` | five of five recorded at `:95`–`:99` |
| #10 CHANGELOG updated | ✅ PASS | `CHANGELOG.md:9` | `evals/shared/tests/changelog-entry-drift.test.mjs:305` |
| #11 configuration.md states the kill's reach | ✅ PASS | `docs/reference/configuration.md:487` | documentation criterion |

### Advisory (not a gap)

- **#1**: the stop signals only the check's process group, so a `setsid` child that nothing forwards to would survive. `configuration.md:487` states the limit.
- **#5**: the comment above `checkCommand` in `skills-config.yaml` quotes a median of 237 s from a series on an uncommitted tree. The recorded median at `ee523958e` is 238 s.
- **#9**: the task's Implementation Summary says the records are in the implementation report; the committed record is the QA report.

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ❌ FAIL

| Check | Status | Evidence |
| ----- | ------ | -------- |
| No secrets in version control | ✅ PASS | `skills-config.yaml:66` |
| TLS configured | ⚠️ NOT_APPLICABLE | no network endpoint or TLS setting changes |
| Logs don't contain PII | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1445` |
| No new unsafe patterns | ✅ PASS | `tests/docs-check-coverage.test.js:100` |
| A trapped `SIGTERM` cannot turn a timeout into a pass | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1580` |
| Security TODOs/FIXMEs | ✅ PASS | `tests/docs-check-coverage.test.js:1` |
| Dependency risk | ✅ PASS | `package.json:27` |
| **probe mode executed no candidates** | ❌ FAIL | `task.387.dod.1.security.run.json` (`totals.executed: 0`) |

### Probe Results

- The security agent reported `boundary: true`: `reads` / `DETECTORS` / `NOT_A_READ` in `tests/docs-check-coverage.test.js` decide which tests the narrowed check must run, and a miss drops a test from it.
- Plan extracted from the agent's transcript (1135 bytes, sha256 `c9773417d270a2fc163a05bb54a1301cec8d746ec696f474398fc22a8960e67f`).
- Probe run by /finalise from the security agent's plan — 1 control, record `task.387.dod.1.security.run.json`.

**Candidates executed:** 0 — **reproduced:** 0

❌ **Probe mode executed no candidates.** The engine declined the entry (`entry-not-probeable`): *"reads is not exported by tests/docs-check-coverage.test.js — a module-private predicate is still a boundary: export it and re-run"*. Nothing was found wrong; nothing was tested.

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held.

The QA gate recorded `boundary: false` for the same change, with an empty criteria signal.

Note on the planned cases: the plan varies only the file path (the source text is a fixed argument), so even with `reads` exported it would not exercise the detectors. The entry to probe should take the source text as its varied input.

Related, found while checking this: `ROOTISH` (`tests/docs-check-coverage.test.js:28`) has no lowercase `root`, so `join(root, "docs")` against the repository root would not be detected. No current test was found that does this (the lowercase `root` joins seen are over fixture trees).

### Recommendations for the owner

- **Spec challenge:** a new test that reads `docs/` only through a script it runs, and is not listed in `test:docs` — allowed by the task document, line 86. A docs-only commit could be cleared locally although a full run would fail; CI on `develop` then catches it.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None. No personal data, payment, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

| Item | Status | Evidence |
| ---- | ------ | -------- |
| CHANGELOG.md updated | ✅ PASS | `CHANGELOG.md:9` |
| API/type-specific docs updated | ✅ PASS | `docs/reference/configuration.md:487` |
| README / architecture docs updated | ⚠️ NOT_APPLICABLE | no public API, key or command added |

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA gate: ✅ PASS (100/100)
- Acceptance Criteria: ✅ 11/11
- PR Review: ✅ APPROVE (5c)
- CI: ✅ SUCCESS on `f5cb7e4a5`
- Documentation: ✅ PASS
- Security: ❌ FAIL (one check)
- Compliance: not applicable

**Blocking Issues:**

1. Security: probe mode executed no candidates — the guard's classifier is a boundary that the probe engine could not reach.

**Fix-and-recheck (Step 8a):** not taken. The failing check carries no severity, so it is not low, and it is not a finding produced by execution.

**Outcome:** the task does not meet the Definition of Done yet.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-12-28T16:42Z
**Total Duration:** 9 minutes

**Blocking Issues Summary:**

1. Security: probe mode executed no candidates on `tests/docs-check-coverage.test.js#reads`

**Estimated Effort to Close Gaps:** Small

**Artifacts Generated:**

- ✅ Gap report added to the task document
- PR comment posted after this file was written

**Next Steps:**

- Recommended: move the guard's classifier into an importable module that takes the test source as its varied input, then probe it. This is a code change, so it re-enters QA at 5a before /finalise re-runs.
- Alternative: the owner records an override for this check.
