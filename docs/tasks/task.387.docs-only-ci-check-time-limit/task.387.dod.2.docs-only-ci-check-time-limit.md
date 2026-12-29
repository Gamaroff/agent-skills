# Definition of Done Verification

**Story/Task:** task.387.docs-only-ci-check-time-limit
**Verification Started:** 2026-12-28T18:04Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.387.qa.3.docs-only-ci-check-time-limit.md`
**Gate File Found:** `task.387.gate.3.docs-only-ci-check-time-limit.yml` (head `d58531aed`; the one commit since is documentation only)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Open findings:** none. One advisory item outside this task: the output-size stop in `finalise-rerun-at-head.js` still kills at once (observation #268).

**PR review:** `task.387.pr-review.2.docs-only-ci-check-time-limit.md` — APPROVE, no findings.

**Previous run:** `task.387.dod.1.…` ended on one gap: the security probe could not import the guard's classifier. The detector now lives in `tests/lib/docs-reads.js` and exports `readsDocsInSource`.

**Record criteria:** #5 and #9 have their records in the QA reports (timings in qa.1 and qa.3; engine and poll mutations in qa.1 Record 2, detector and `test:docs` mutations in qa.2 and qa.3).

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS
**PR Status:** OPEN (PR #1105, source: branch)
**PR diff:** source=merge-base base=c7bbadd8895e head=81e08234346f files=37 excluded=11
**PR Review Decision:** null (the repository requires no review; `task.387.pr-review.2.…` reads APPROVE)
**Re-run scope:** scoped (prior-record) — 9 re-judged, 2 carried
**AC YAML:** extracted from the agent's transcript (verified)

**CI reading 1:** SUCCESS @ `81e08234346fddcdeb688e19a57ce3c07a564e81` — branch check, link-check, secret-scan, shellcheck, test, validate all SUCCESS.
**CI-state criteria:** #6, #7, #8 → PASS (CI reading 1) — AC_OVERALL re-folded: PASS

### Acceptance Criteria

| AC | Status | Code evidence | Test evidence |
| -- | ------ | ------------- | ------------- |
| #1 timed-out check leaves nothing running | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1286` | `ci-tree-equivalence.test.mjs:3799`, `:3821` |
| #2 same after SIGTERM / SIGINT | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1365` | `ci-tree-equivalence.test.mjs:3863`, `:3889` |
| #3 reason on stderr, shown by the poll | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1441` | `ci-tree-equivalence.test.mjs:1541`, `:2711`; `finalise-6c-head-read.test.mjs:377` |
| #4 `test:docs` holds every test the guard classifies | ✅ PASS | `package.json:28` | `tests/docs-check-coverage.test.js:134` (69 files) |
| #5 at most 285 s | ✅ PASS (carried) | qa.1 Record 1 (238 s); qa.3 Record 1 (241 s at `d58531aed`) | measured criterion |
| #6 `npm run ci` | ✅ PASS | CI reading 1 | CI-state criterion |
| #7 `bundle:check` | ✅ PASS | CI reading 1 | CI-state criterion |
| #8 `validate` three skills | ✅ PASS | CI reading 1 | CI-state criterion |
| #9 each mutation turns a test red | ✅ PASS (carried) | qa.1 Record 2 | process criterion |
| #10 CHANGELOG | ✅ PASS | `CHANGELOG.md:9` | `changelog-entry-drift.test.mjs:305` |
| #11 `configuration.md` states the kill's reach | ✅ PASS | `docs/reference/configuration.md:487` | documentation criterion |

### Advisory (not a gap)

- **#5**: the agent noted the qa.1 timings are at `ee523958e`, and code changed since. qa.3 Record 1 re-measured at `d58531aed` (median 241 s); the head differs from it in documentation only.
- **#5**: the comment above `checkCommand` quotes 237 s; the counted medians are 238 s and 241 s.
- **#1**: a `setsid` child that nothing forwards `SIGTERM` to would survive. `configuration.md:487` states this limit.

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ❌ FAIL (8 reproduced probes)

| Check | Status | Evidence |
| ----- | ------ | -------- |
| No secrets in version control | ✅ PASS | grep of added lines |
| TLS configured | ⚠️ NOT_APPLICABLE | no network change |
| Logs don't contain PII | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1441` |
| No new eval/exec | ✅ PASS | `shared/resources/ci-tree-equivalence.js:1569` |
| Security TODOs/FIXMEs | ✅ PASS | none in changed files |
| Dependency risk | ✅ PASS | `package.json` adds scripts only |

### Probe Results

- Probe run by /finalise from the security agent's plan — 1 control, record `docs/tasks/task.387.docs-only-ci-check-time-limit/task.387.dod.2.security.run.json`
- Plan extracted from the agent's transcript (6396 bytes, sha256 `b612658e…`). The dod.1 plan was not reusable (`engine-path-missing`).

**Candidates executed:** 27 — **reproduced:** 8

**Not observed by this run:** what a target does with an accepted value is not observed.

`readsDocsInSource` answered `false` (does not read the repository's docs) for each of these. Severity was graded by a second agent. The run record counts them as `overblocked`; for this detector a `false` is the unsafe direction.

| Severity | Case | Input |
| -------- | ---- | ----- |
| medium | `template-reporoot` | `` `${repoRoot}/docs/reference/configuration.md` `` |
| medium | `template-repo` | `` `${REPO}/CHANGELOG.md` `` |
| medium | `concat-rootish` | `REPO_ROOT + "/docs/reference/configuration.md"` |
| medium | `git-grep-changelog` | `["grep", "-c", "task 387", "--", "CHANGELOG.md"]` |
| low | `process-cwd-join` | `join(process.cwd(), "docs", "tasks")` |
| low | `exists-check` | `existsSync("docs/reference/configuration.md")` |
| low | `require-docs-module` | `require("../docs/examples/…/classify-changes.js")` |
| low | `import-docs-module` | `import … from "../docs/examples/…/classify-changes.js"` |

- Each case was checked against its `spec_ref` line; none of the lines refuses it, so none was set aside. `repoRoot` and `REPO` are named as root names at `tests/lib/docs-reads.js:16`, yet the template arm omits both.
- No test is misclassified today: a scan of 380 tracked tests (calibrated to catch all 8 inputs) found none outside `test:docs` using any of these spellings. CI on `develop` runs the full suite.
- No `deferrals.json` beside the work item, so nothing is deferred.
- The grading agent's prose says "three medium"; its grades list four.

**Fix-and-recheck refused: severity-low** (`finalise-fix-and-recheck.mjs` exit 1; `mutation-proved` was the other open id, as expected before a fix).

### Recommendations for the owner

Not security findings; each is allowed by the specification.

- **Spec challenge:** a path built in two steps (`const dir = "docs"; readdirSync(join(REPO_ROOT, dir))`) may go undetected (`tests/lib/docs-reads.js:12`).
- **Spec challenge:** a nested root expression (`join(path.resolve(__dirname, ".."), "docs")`) may read as two steps (`tests/lib/docs-reads.js:12`).
- **Spec challenge:** a read made by a script the test runs is outside the guard (task document, Important Clarifications).

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — internal CI tooling; no personal, payment or health data and no UI.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

| Item | Status | Evidence |
| ---- | ------ | -------- |
| CHANGELOG.md updated | ✅ PASS | `CHANGELOG.md:9` |
| Type-specific docs updated | ✅ PASS | `docs/reference/configuration.md:487`; three `SKILL.md` files |
| README / architecture docs | ⚠️ NOT_APPLICABLE | no public API or configuration key changed |

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA gate: ✅ PASS (100/100); PR review: APPROVE
- Acceptance criteria: ✅ 11/11
- CI: ✅ SUCCESS on the head
- Documentation: ✅ PASS
- Compliance: not applicable
- Security: ❌ FAIL

**Outcome:**

- [ ] Security: `readsDocsInSource` answers `false` for 8 spellings of a docs read (4 medium, 4 low). Widen the detector, or narrow what it claims to answer (owner's decision).

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED
**Completion Time:** 2026-12-28T18:14Z
**Total Duration:** 10 minutes

**Blocking Issues Summary:**

1. Security: the guard's detector misses 8 spellings of a docs read (4 medium, 4 low).

**Estimated Effort to Close Gaps:** Small

**Next Steps:**

- A code fix re-enters QA at 5a before /finalise re-runs.
- Re-run verification after the fix.

