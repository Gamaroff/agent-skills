# Definition of Done Verification

**Story/Task:** task.394.open-the-pr-after-review
**Verification Started:** 2026-12-31T12:57Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report Found:** [`task.394.qa.8.open-the-pr-after-review.md`](./task.394.qa.8.open-the-pr-after-review.md)
**Gate File Found:** [`task.394.gate.8.open-the-pr-after-review.yml`](./task.394.gate.8.open-the-pr-after-review.yml)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**NFR Validation:** Security PASS (44 probes, 0 escaped), Performance PASS, Reliability PASS, Maintainability PASS
**PR review (no human review is required on this repository):** [`task.394.pr-review.2`](./task.394.pr-review.2.open-the-pr-after-review.md), APPROVE
**Earlier cycles:** 8 gates; bugs 1 to 19 Closed.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ⚠️ PARTIAL until the CI reading (criteria 8 and 9 are CI state); re-folded at Step 6
**PR Status:** OPEN (PR #1120)
**PR:** #1120 (source: branch)
**PR diff:** source=merge-base base=6b691b3ab051 head=cb7bd44b72d4 files=86 excluded=45
**PR Review Decision:** null (no human review is required; [`task.394.pr-review.2`](./task.394.pr-review.2.open-the-pr-after-review.md) reads APPROVE)
**Re-run scope:** full (no-prior-record) — 11 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript, verified

### Acceptance Criteria

| # | Criterion | Status | Code evidence | Test evidence |
| :-- | :-- | :-- | :-- | :-- |
| 1 | A pipeline that opens a PR merges the latest base first, unless disabled | ✅ PASS | `shared/resources/pr-readiness.sh:339` | `evals/shared/tests/open-pr-late-wiring.test.mjs:231` |
| 2 | A failing `affectedTestCommand` gives `tests-failed` and stops before `/create-pr` | ✅ PASS | `shared/resources/pr-readiness.sh:385` | `evals/shared/tests/open-pr-late-wiring.test.mjs:215` |
| 3 | Under `late`, no push or PR before the loop passes, then one of each | ✅ PASS | `shared/resources/push-policy.sh:207` | `evals/shared/tests/open-pr-late-wiring.test.mjs:198` |
| 4 | Under `late`, a HALT leaves the branch on the remote with no PR | ✅ PASS | `shared/resources/push-held.sh:149` | `shared/resources/tests/push-policy.test.mjs:1828` |
| 5 | A `late` attended bug run closes after merge; `/develop-next` finalises in the code PR | ✅ PASS | `skills/develop-bug/references/develop-bug-step-7-close-bug.md:33` | `evals/shared/tests/open-pr-late-wiring.test.mjs:319` |
| 6 | A `late` fixture with two fix cycles makes one push of work commits | ✅ PASS | `shared/resources/push-policy.sh:207` | `evals/shared/tests/open-pr-late-wiring.test.mjs:198` |
| 7 | With `openPr` unset, the fixture's push count is unchanged | ✅ PASS | `shared/resources/develop-pipeline-step-4-create-pr.md:220` | `evals/shared/tests/open-pr-late-wiring.test.mjs:207` |
| 8 | `ci:fast`, `lint:shell` and `bundle:check` pass | ⏳ DEFERRED-CI | `.github/workflows/test.yml:1` | CI state |
| 9 | `npm run validate` passes for each changed skill | ⏳ DEFERRED-CI | `.github/workflows/validate.yml:1` | CI state |
| 10 | A project with none of the new keys keeps its step order | ✅ PASS | `shared/resources/develop-pipeline-step-4-create-pr.md:220` | `evals/shared/tests/open-pr-late-wiring.test.mjs:207` |
| 11 | `configuration.md` documents each new key and which CI setup `late` suits | ✅ PASS | `docs/reference/configuration.md:502` | `evals/shared/tests/open-pr-late-wiring.test.mjs:607` |

### Advisory (not a gap)

- **#9**: gate 8's member list omits `create-pr`; CI validates every skill, so the CI reading covers it.

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

| Check | Status | Evidence / note |
| :-- | :-- | :-- |
| No secrets in version control, none hardcoded | ✅ PASS | grep of added lines found no match |
| No new unsafe patterns | ✅ PASS | `shared/resources/pr-readiness.sh:369` — the new `bash -c` runs two commands read from `skills-config.yaml` at HEAD, the same trust as the branch's own code |
| No security TODOs; dependency risk | ✅ PASS | no package added (`package.json:28`) |
| TLS, log PII | ⚠️ NOT_APPLICABLE | no network or logging change |

### Probe Results

- Probe run by /finalise from the security agent's plan — 7 controls, record [`task.394.dod.1.security.run.json`](./task.394.dod.1.security.run.json); plan extracted from the agent's transcript (19479 bytes).

**Candidates executed:** 101 — **reproduced:** 0, escaped: 0, refused entries: 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process); a write to an absolute path outside the sandbox.

✅ **The boundary held** — every candidate returned its expected verdict.

Not probed: the `unreviewed-commits` difference itself, which needs a second commit the setup script does not make. The wiring tests cover it.

### Recommendations for the owner

These are not security findings and do not count against the verdict. Tightening the specification is the owner's decision.

- **Spec challenge:** a code or script file added under the work item's directory after the last passing review — allowed by task document line 78 (the whole directory is left out of the reviewed-tree comparison). Such a file would reach the PR without review.
- **Spec challenge:** an untracked source file that the affected tests import — allowed by task document line 76. Tests can pass locally, the script answers `ready`, and CI then fails.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — no personal data, payments, UI or healthcare data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS (after one doc-only fix in this run)

| Item | Status | Evidence / note |
| :-- | :-- | :-- |
| `CHANGELOG.md` updated | ✅ PASS | `CHANGELOG.md:9` cites (task 394) |
| Reference docs updated | ✅ PASS | `docs/reference/tracker-workflow.md:134`, `docs/reference/commands.md`, `docs/reference/configuration.md:500` |
| README / architecture docs | ⚠️ NOT_APPLICABLE | nothing there describes step order or these keys |

**First reading: ❌ FAIL (low).** `tracker-workflow.md` did not say that `in-review` and `ready-for-merge` fire later under `openPr: late`, and `commands.md` omitted `/review-pr --range`. Both were fixed (documentation only, under `ci.docsOnly.patterns`) and the docs agent re-run: PASS. The two edits are staged and ride the acceptance commit; no QA cycle re-read them.

---

## Step 5: Acceptance Decision

**CI reading 1:** SUCCESS @ `cb7bd44b72d4` (6 checks: test, validate, shellcheck, link-check, secret-scan, branch rule)
**CI-state criteria:** #8 → PASS, #9 → PASS (CI reading 1) — AC_OVERALL re-folded: PASS

**Decision:** ✅ ACCEPTED

- QA gate 8: PASS (100/100)
- Acceptance criteria: 11/11
- PR review: APPROVE (no human review is required)
- Documentation: PASS
- Security: PASS (101 probes, none got through)
- Compliance: not applicable

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-31T13:05Z
**Total Duration:** 8 minutes
**CI reading 1:** SUCCESS @ `cb7bd44b72d4` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with the DoD section
- ✅ Sprint Review summary created
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed; their outcomes are recorded on the PR canonical comment and in the implementation report

**Next Steps:**

- Merge PR #1120 (the owner's call)
