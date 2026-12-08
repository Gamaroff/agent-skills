# Definition of Done Verification

**Bug:** bug.26.git-output-default-maxbuffer (general bug — `docs/bugs/bug.26.git-output-default-maxbuffer/`)
**Verification Started:** 2026-12-08T12:25Z
**PR:** [#1047](https://github.com/Gamaroff/agent-skills/pull/1047) → `develop`, head `b64f6a3de149`
**Mode:** `/finalise --bug` checks the fix evidence for a bug report. A bug has no acceptance criteria and carries no Change Log (`document-change-log.md` §Exclusions). It closes through its own lifecycle in `develop-bug` Step 7 Part B. The mode skips the story/task-shaped steps; that is not a judgement call (see the skip table in `SKILL.md` § "What bug mode runs and skips"). Every check below was verified against disk in this run, not carried over.

---

## Step 1: QA Report Review

**QA Reports:** None. A bug directory has no gate file and no `bug.26.qa.*.md` / `bug.26.gate.*.yml`. The develop-bug verify loop is the QA record. The implementation report (`bug.26.implementation.1.git-output-default-maxbuffer.md` §QA Iteration History) has 2 cycles:

- Cycle 1 FAIL: the new guard tripped the relationship-assertion lint. Review applies were made in the same cycle.
- Cycle 2 PASS.

The bug file's `#### QA Verification` on Iteration 1 reads `✅ Fixed`.

---

## Step 2: Fix Evidence (the bug's "acceptance criteria")

**Overall:** ✅ PASS. The agent returned PARTIAL on one low documentation finding, which was fixed in this run before the acceptance commit and re-verified (see Documentation).
**PR diff:** rc=0 source=merge-base base=32cf21416744 head=b64f6a3de149 files=118 excluded=19

#### Expected behaviour: "Every git call whose output grows with the repository sets an explicit, large `maxBuffer` (or streams), so test results do not depend on the size of the tracked tree."

**Status:** ✅ PASS
- Code evidence: all four sites that failed in CI now set `maxBuffer: 256 * 1024 * 1024`:
  - `tests/bundled-links.test.js:55`
  - `tests/ci-tool-skips.test.js:34`
  - `tests/orchestration-instrument-reads.test.js:119`
  - `tests/test-runner-reach.test.js:49`
  
  The same option is set on about 100 further test, eval and script call sites, and on the wrapper definitions in `shared/resources/{ci-tree-equivalence,finalise-delta,finding-anchors,tick-in-pr}.js`.
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:345` asserts that no direct git call in the tracked tree is unbounded. It runs in `npm test` (`package.json` test:suite glob `shared/resources/tests/*.test.mjs`), which `.github/workflows/test.yml` runs on every pull request.
- Executed evidence:
  - The full `ci:fast` suite ran on .249 against the task.357 tree, whose `git ls-files` output is 1,048,677 bytes (over 1 MiB): 9,705 tests, 0 ENOBUFS. Its one failure (the lint on the guard) was fixed in verify cycle 1.
  - Hosted CI is green on `b64f6a3de149`.

#### Regression test fails without the fix, passes with it

**Status:** ✅ PASS
- Before the fix, the guard reported 144 offenders, including all four CI failures.
- Mutation proof: removing `maxBuffer` at `tests/bundled-links.test.js:54` turned the guard red, naming that line; restoring it turned it green.
- Behaviour proof: on `811ddfe6e`, a tree over 1 MiB, the four files failed with ENOBUFS before the fix and passed after it.

#### The guard's stated scope matches its scanned scope

**Status:** ✅ PASS
- Scans every tracked `.js`/`.mjs`/`.cjs` file (`git ls-files` with its own `maxBuffer`). It excludes bundled copies of `shared/resources/` sources and `NOT_SCANNED` entries, and every `NOT_SCANNED` entry must name a tracked file and give a reason.
- Non-vacuity floors:
  - more than 400 files;
  - at least one file under each of `tests/`, `evals/`, `scripts/`, `shared/resources/tests/` and `skills/loop-supervisor/references/`;
  - more than 200 direct git calls matched (274 when the floor was set). Mutation-proven: a broken pattern matched 24 calls and the test went red.
- Stated blind spot: git calls routed through a wrapper whose command is a variable. This is recorded in the guard header and the bug report, and tracked as observation #239.

#### Bundled copies match the source

**Status:** ✅ PASS
- `npm run bundle:check`: 129 skill(s) checked, 0 problems. Every changed `shared/resources/` source has its bundled copies in the same change.

#### Suite + lint green

**Status:** ✅ PASS
- Fast gate `ci:fast` on .249 (verify cycle 1): 9,638 tests, 9,635 pass, 0 fail.
- Hosted CI on `b64f6a3de149`: Test, validate, shellcheck, link-check, secret-scan and branch policy all SUCCESS.
- `prettier --check .` is clean.

### Documentation

- **Bug report fix record**: ✅ PASS. Iteration 1 has Investigation, Fix Implementation and QA Verification. The agent found one leftover template line, `[This section will be filled by developer during fix process]`, under `## Developer Fix Cycle` (severity low). It was removed in this run and re-checked: 0 bracketed template placeholders remain in the fix-cycle sections. The Resolution Summary placeholders are filled by develop-bug Part B.
- **Status History**: ✅ PASS. 7 rows; every transition is recorded (New ×2, In Progress, Ready for QA, Reopened, Ready for QA) plus this run's DoD row. The last row matches frontmatter `ready-for-qa`.
- **Change Log**: ⚠️ NOT_APPLICABLE. Bug reports carry `## Status History`, never a Change Log (`document-change-log.md` §Exclusions). The bug file has 0 `## Change Log` headings, as required.
- **Review report**: ✅ PASS. `bug.26.git-output-default-maxbuffer.review.1.git-output-default-maxbuffer.md` reads READY TO FIX 9/10.
- **Implementation report**: ✅ PASS. `bug.26.implementation.1.git-output-default-maxbuffer.md` has Pipeline Progress through Steps 5–6 and two Verify Cycle entries.
- **Behaviour docs**: ⚠️ NOT_APPLICABLE. No SKILL.md, reference doc or runbook describes `maxBuffer` or the guard. The change adds an option key and restates no documented behaviour.

---

## Step 3: Security Review

**Story Type:** bug. The fix adds Node `child_process` options to git calls in tests, evals and scripts.
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: PASS. No added line matches a credential literal.
- **No new unsafe patterns**: PASS. The added `exec(` tokens are `RegExp.prototype.exec`, and the new git calls use the argv form with fixed arguments.
- **Resource bound on git output**: PASS. `maxBuffer` is 256 MiB, a bounded ceiling rather than Infinity. `stdio`, `encoding`, argv and commands are unchanged (`shared/resources/tick-in-pr.js:128`).
- **Security TODOs/FIXMEs**: PASS. **Dependency risk**: NOT_APPLICABLE (`package.json` is unchanged).
- **Boundary**: `boundary: false`. The only predicate touched, `unboundedGitCalls` in a test file, is a source lint over the repository's own committed source. Its regexes are unchanged; they were only moved into shared constants. No production accept/reject predicate is added or changed. The criteria classifier answered `no-criteria`, so no criteria signal applies.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None. The change involves no user data, no UI, no persistence and no third-party service: GDPR, PCI-DSS, WCAG and HIPAA are all NOT_APPLICABLE.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS (see Step 2 → Documentation). CHANGELOG: `### Fixed` under `## [Unreleased]` cites `(bug 26)` at `CHANGELOG.md:94` (agent 4; `changelog.enforce` on). README and architecture docs are NOT_APPLICABLE: the change is internal, with no public API, configuration or CLI change. The bug registry row flips to `closed` in Part B.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA record: ✅ verify loop PASS (cycle 2 of 5)
- Fix evidence: ✅ 5/5 checks
- PR review: no human review. This is an autonomous run; the merge gate is CI on the PR branch plus the rollup. The review decision is `null` (the repository requires none).
- Documentation: ✅ (one low finding fixed in this run)
- Security: ✅
- Compliance: ⚠️ N/A
- **CI rollup on `b64f6a3de149`:** branch policy, link-check, secret-scan, shellcheck, Test and validate all SUCCESS. Rollup `SUCCESS` over 6 checks, read on `b64f6a3de149`.

**Outcome:** The fix meets every applicable Definition of Done criterion on a CI-green head. Accepted.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-08T12:27Z
**CI reading 1:** SUCCESS @ `b64f6a3de149` (the acceptance decision — Step 6)
**CI reading 2:** Taken on the acceptance commit after this file is committed and pushed. Recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary).

**Artifacts Generated:**

- ✅ This DoD summary (committed and pushed at 6a)
- ✅ Bug report: Status History row `DoD verified — bug.26.dod.1.git-output-default-maxbuffer.md` (6a). The Resolution Summary and `status: closed` are written by develop-bug Step 7 Part B, after this skill returns.
- Outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire **after** this file is committed and pushed (Step 7 publish boundary). Their outcomes are recorded on the PR canonical comment and in the implementation report, not here.
- Sprint Review summary: not generated. A bug fix is reported through its Resolution Summary and the registry, not a sprint-review artifact (bug mode skip).
- Change Log row: not written. Forbidden for a bug report (bug mode skip).
- Task registry tick: `not-a-task` (a bug run; the bug registry is written in Part B).
- Skipped (bug mode): `rerun-scope`, `record-preflight`, `rerun-at-head`, `ac-agent`, `frontmatter-accepted`, `change-log-row`, `body-dod-section`, `sprint-review`.

**Next Steps:**

- develop-bug Step 7 Part B: Resolution Summary, `status: closed`, final Status History row, registry row
