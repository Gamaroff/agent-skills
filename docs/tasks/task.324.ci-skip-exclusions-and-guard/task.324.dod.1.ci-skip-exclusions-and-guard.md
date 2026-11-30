# Definition of Done Verification

**Story/Task:** task.324.ci-skip-exclusions-and-guard
**Verification Started:** 2026-11-30T05:41Z

---

## Verification Results

## Step 1: QA Report Review ✅

**QA Report:** [`task.324.qa.10.ci-skip-exclusions-and-guard.md`](./task.324.qa.10.ci-skip-exclusions-and-guard.md) (10 reports, 10 gates)
**Gate File:** [`task.324.gate.10.ci-skip-exclusions-and-guard.yml`](./task.324.gate.10.ci-skip-exclusions-and-guard.yml)

**Gate Status:** ✅ PASS
**Quality Score:** 92/100
**Earlier waiver:** gate 9 is WAIVED. TASK-324-QA-27..29 were accepted by the owner, Lorien Gamaroff, and carried to task.339.

**NFR Validation (from QA):** Security ✅ PASS, Performance ✅ PASS, Reliability ✅ PASS, Maintainability ✅ PASS

**Immediate Actions from QA:** None
**Future Actions from QA:** 2. One is task.339; the other is the zsh `is_docs` behaviour, also carried to task.339.

**Record criteria** (`finalise-record-preflight.js`): 4 criteria, all `ok` (#2, #6, #7, #8). Confirming #8 by hand found the committed record out of date. The re-scan at `339c1e4c7` found 1 hit: QA report 1 quoted the calibration samples by name. It was redacted and the scan recorded in QA report 10, both committed as `fb9563fb6` before the agents ran.
**Re-run at head:** `not-configured` (no `finalise.rerunAtHead`).

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (PARTIAL at Step 3c; #7 graded from CI reading 1 at Step 6)
**PR Status:** OPEN (PR #979, source: branch)
**PR diff:** source=merge-base base=bd571c2f9f02 head=fb9563fb6240 files=40 excluded=0
**PR Review Decision:** null. The repository requires no reviews, so this is met by [`task.324.pr-review.2.ci-skip-exclusions-and-guard.md`](./task.324.pr-review.2.ci-skip-exclusions-and-guard.md) (APPROVE, 0 findings).
**Re-run scope:** full (no-prior-record) — 10 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (handback), sha256 `33ee8a1a…`, verified

### Acceptance Criteria

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| #1 | Every row of the two § 8 tables holds in a test | ✅ PASS | 8 classifier rows in both templates (`github-actions/classify-changes.test.js:853`, `bitbucket-pipelines/classify-changes.test.js:432`); 17 guard rows in `check-ci-skip.test.js` |
| #2 | `--self-test` exits 0, and 1 with any rule disabled | ✅ PASS | `check-ci-skip.test.js:948`; per-rule mutations in QA report 1 (lines 174-178) |
| #3 | `is_docs` identical in both templates | ✅ PASS | `bitbucket-pipelines/classify-changes.test.js:360` |
| #4 | Guard imports only Node built-ins | ✅ PASS | `check-ci-skip.mjs:39-43`; `check-ci-skip.test.js:963` |
| #5 | Performance: no bound claimed | ✅ PASS | Not applicable; the task states so in § 8 |
| #6 | Every § 8 mutation recorded with its red test | ✅ PASS | QA report 1 (lines 172-193); re-run 18/18 at cycle 2 (QA report 2:164) |
| #7 | PR head `Test` and `ShellCheck` pass; `test:remote` recorded | ✅ PASS | CI reading 1 SUCCESS @ `fb9563fb6` (5 checks, incl. `test` and `shellcheck`); `test:remote` in QA report 10 at `8045601`, which `finalise-delta.js docs-only` shows is tree-equivalent to the head |
| #8 | No added line names a consumer; scan recorded | ✅ PASS | QA report 10:36; the agent re-checked 5,484 added lines at `fb9563fb6`: 0 hits |
| #9 | CHANGELOG names the new default and the restoring setting | ✅ PASS | `CHANGELOG.md:9-21` |
| #10 | Runbook states what the reader search cannot see | ✅ PASS | `docs/runbooks/ci-docs-only-skip.md:411-417` |

**CI-state criteria:** #7 → PASS (CI reading 1: SUCCESS @ `fb9563fb6240`) — AC_OVERALL re-folded: PASS

### Advisory (not a gap)

- **#6**: the full mutation set was last re-run at cycle 2. Cycle 6 replaced the classifier-step selection, and cycles 3-9 recorded mutation proofs only for their own fixes. The criterion holds as written; a fresh full re-run would be stronger evidence.

### Documentation

- **Runbook and template headers**: ✅ PASS — `docs/runbooks/ci-docs-only-skip.md:387`

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

- **No secrets in version control**: ✅ PASS. The only token-shaped text is `GITHUB_TOKEN` named as an env input in the runbook.
- **TLS configured**: ⚠️ NOT_APPLICABLE. No endpoint or network config changed.
- **Logs don't contain PII**: ⚠️ NOT_APPLICABLE
- **No new unsafe patterns**: ✅ PASS. `spawnSync` uses argv arrays (`check-ci-skip.mjs:597`, `:794`), with paths passed as `$1` and on NUL-delimited stdin.
- **Security TODOs**: ✅ PASS (0)
- **Dependency risk**: ⚠️ NOT_APPLICABLE (Node built-ins only)

### Probe Results

**Candidates executed:** 75 — **reproduced:** 8 (all deferred, below). **Escapes:** 0. **Refusals:** 0.

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

- Probe run by /finalise from the security agent's plan — 3 control(s), record `task.324.dod.1.security.run.json`. The plan was extracted from the agent's transcript (handback, 39,907 bytes, sha256 `aa58c113…`).
- Controls: `is_docs` in each template (shell-fn, 12 cases each) and the guard CLI (27 cases, each a scratch git repository).
- All 8 reproduced cases are the **zsh** leg of a legitimate `is_docs` case: `$(touch PWNED).md`, `docs/*`, `contest/a.md` and `apps/web/README.md`, in both templates. Each was expected docs and came back code. Every bash leg held, and the guard control held on all 27 cases. The security agent graded all 8 **low**: they fail closed (more CI runs), the templates run under bash only, and the behaviour predates this change (`origin/develop` `classify-changes.sh:69-71` and `:45-47`).

**Deferred**: deferred (owner Lorien Gamaroff, 2026-11-30, task.339) — `deferrals.json`, all 8 probes (`0:` and `1:` × 4 cases). Control: an undeferred id answers `no-match`.

**Deviation recorded:** the engine adds the shell leg to the case id (`is-docs.apps-readme@zsh`), and `finalise-deferral-match.js` rejects `@` in `--case`. As specified, a zsh-leg probe can never be deferred. The deferral record and the matcher therefore use the case's own id from its cases file, without the `@zsh` suffix. The matcher still decided each match, but the deferral also covers each case's bash leg, which held anyway.

**Agent summary:** checklist clean; boundary true (exported verdict predicates, an allow-list, and the `is_docs` name classifier); three controls planned and run.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

GDPR, PCI-DSS, WCAG and HIPAA: not applicable. The change is CI-template tooling with no personal, payment, UI or health data. Diff greps for the relevant terms found nothing.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:9` cites (task 324)
- **API/type-specific docs**: ✅ PASS — `docs/runbooks/ci-docs-only-skip.md:125, 155, 200-202, 344`
- **README / architecture**: ⚠️ NOT_APPLICABLE — neither documents this optional template

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 92/100, gate 10 of 10)
- Acceptance Criteria: ✅ 10/10
- PR Review & Tests: ✅ pr-review.2 APPROVE (no review required by the host); CI reading 1 SUCCESS
- Documentation: ✅ CHANGELOG and runbook
- Security Review: ✅ PASS. 75 probes, 8 low-severity zsh cases deferred to task.339 by the owner, 0 escapes.
- Compliance Review: ⚠️ NOT_APPLICABLE

**Outcome:** Task meets all Definition of Done criteria and is ready for acceptance.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-11-30T06:17Z
**Total Duration:** 36 minutes
**CI reading 1:** SUCCESS @ `fb9563fb6240a4e7ffad7d11f8b47aa0d2ece37f` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire **after** this file is committed and pushed (Step 7 publish boundary). Their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here.

**Next Steps:**

- Task is ready for Sprint Review
- Follow-up: task.339
