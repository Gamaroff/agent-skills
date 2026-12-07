# Definition of Done Verification

**Bug:** bug.25.config-indent-mid-file-document (general bug — `docs/bugs/bug.25.config-indent-mid-file-document/`)
**Verification Started:** 2026-12-07T21:26Z
**PR:** [#1044](https://github.com/Gamaroff/agent-skills/pull/1044) → `develop`, head `404745569ebc` (fix head; the checks below first ran on `4892c97ffef7`)
**Mode:** `/finalise --bug` — fix-evidence DoD for a bug report. A bug has no acceptance criteria, carries no Change Log (`document-change-log.md` §Exclusions), and closes through its own lifecycle in `develop-bug` Step 7 Part B; the story/task-shaped steps are skipped by the mode, not by judgement (see the skip table in `SKILL.md` § "What bug mode runs and skips"). Every check below was verified against disk in this run, not inherited.

---

## Step 1: QA Report Review

**QA Reports:** none — a bug directory carries no gate file; the develop-bug verify loop is the QA record: 1 cycle in the implementation report (`bug.25.implementation.1.config-indent-mid-file-document.md` §QA Iteration History), PASS on cycle 1, with the bug file's `#### QA Verification` reading `✅ Fixed`.

**PR:** #1044 (source: branch)

---

## Step 2: Fix Evidence (the bug's "acceptance criteria")

**Overall:** ✅ PASS (agent answered ⚠️ PARTIAL on one low documentation item, closed in this run — see Documentation)
**PR diff:** source=merge-base base=8c05a7f7e178 head=4892c97ffef7 files=9 excluded=8

#### Expected behaviour — "The reader should refuse such a file, as it refuses a file indented whole from its first row ... It must not fall back to the defaults in silence."

**Status:** ✅ PASS
- Code evidence: `shared/resources/ci-tree-equivalence.js:533` — `writtenKeys` takes the indent reference per document; a column-0 marker row resets it, the next content row sets it again.
- Test evidence: `shared/resources/tests/ci-tree-equivalence.test.mjs:4022` (ci path), `shared/resources/tests/push-policy.test.mjs:2069` (pipeline path), `shared/resources/tests/finalise-rerun-at-head.test.mjs:893,897` (finalise path); all in the `test:suite` glob (`package.json:27`), run per PR by `.github/workflows/test.yml:58`.
- Executed evidence: the three suites 244/244 at the fix head; the security probe plan's 30 hostile cases refused (see Step 3).

#### Regression test fails without the fix, passes with it

**Status:** ✅ PASS
- Red first on the unfixed code (`Missing expected exception`), recorded in the bug report's Fix Implementation §Testing and the implementation report's Verify Cycle 1. The DoD-time fix (Step 3) was mutation-proved in this run: its test went red on revert (`.claude/state/finalise-mutation-proof.log`) and green on restore.

#### The guard's stated scope matches its scanned scope

**Status:** ⚠️ NOT_APPLICABLE
- The diff adds no test that scans a set of files; the new tests are fixed input strings.

#### Bundled copies match the source

**Status:** ✅ PASS
- All 8 `skills/*/references/ci-tree-equivalence.js` copies are in the diff; `npm run -s bundle:check` at the fix head: `129 skill(s) checked, 0 problems`.

#### Suite + lint green

**Status:** ✅ PASS
- Fast gate (`npm run test:remote` → `ci:fast` on the LAN server) on the fix tree: 9634 pass, 0 fail, format check included.

### Documentation

- **Bug report fix record**: ✅ PASS — Investigation, Fix Implementation and QA Verification for iteration 1. The agent flagged (low) the template filler `[This section will be filled by developer during fix process]` under `## Developer Fix Cycle`; it was removed in this run and rides the 6a commit. The `## Resolution Summary` stub is written by develop-bug Step 7 Part B by design (bug-mode `body-dod-section`), so it is not a gap here.
- **Status History**: ✅ PASS — 5 rows, last `Ready for QA`, matching frontmatter `status: ready-for-qa` and the header.
- **Change Log**: ⚠️ NOT_APPLICABLE — bug reports carry `## Status History`, never a Change Log (`document-change-log.md` §Exclusions); count of `## Change Log` in the bug file = 0. ✅ as required.
- **Review report**: ✅ PASS — `bug.25.review.1.config-indent-mid-file-document.md` (READY TO FIX 9/10).
- **Implementation report**: ✅ PASS — `bug.25.implementation.1.config-indent-mid-file-document.md`; Pipeline Progress through Step 5–6; Verify Cycle 1 PASS.
- **Behaviour docs**: ✅ PASS — `docs/reference/configuration.md:473` already says a `ci`, `pipeline` or `finalise` key the parse does not read is refused "in a file indented whole"; the fix makes the code keep that promise for a later document.

---

## Step 3: Security Review

**Story Type:** bug — a strict config reader (`skills-config.yaml`), Node module
**Overall Security Status:** ✅ PASS (❌ FAIL at first reading, closed by Step 8a — see Deviations)

- **No hardcoded secrets introduced**: ✅ PASS — `shared/resources/ci-tree-equivalence.js:525`
- **No new unsafe patterns**: ✅ PASS — `writtenKeys` uses only string and regex operations; no new `eval`/`exec`/`child_process`.
- **Marker test applies to indented rows (over-refusal of block-scalar text)**: ❌ FAIL (low) at first reading → ✅ fixed. The trimmed row was tested for a marker, so an indented `---` or `...` inside block-scalar text reset the indent reference and `note: |\n  intro\n  ---\n  * item\n` was refused as "not a plain key" on all three readers. A regression this PR introduced; fails closed; no tracked `skills-config.yaml` holds the shape.
- **General — security TODOs/FIXMEs**: ✅ PASS · **dependency risk**: ⚠️ NOT_APPLICABLE (no `package.json` change).

### Probe Results

- Probe run by /finalise from the security agent's plan — 3 control(s) (`parseConfig`, `parsePipelineConfig`, `parseRerunList`, sink `template-render`), record `docs/bugs/bug.25.config-indent-mid-file-document/bug.25.dod.1.security.run.json`. Plan extracted from the agent's transcript (16355 bytes, sha256 `4fe49b87…ac103c`, reply `text`).
- **First run (head `4892c97ffef7`):** 48 executed — 3 reproduced, all the legitimate case `…-block-scalar-markdown-rule` refused (expected accepted). Graded `low` by the security agent (fails closed, never misread, no tracked config affected). Spec check (item 3a): `docs/reference/configuration.md:473` refuses a top-level block-scalar row, not a key whose value is a block scalar, and the control case without the `---` line is accepted — the case agrees with its line, so the probes were real findings. No `deferrals.json` (item 5a: `no-match`).
- **Re-run on the fix head (`404745569ebc`):** **Candidates executed:** 48 — **reproduced:** 0. ✅ **The boundary held** — every candidate returned its expected verdict.

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

**Deviations recorded, not hidden:**

1. The security fix (`404745569ebc`) landed during `/finalise`, after the verify loop exited; it was verified inline — fast gate (9634/0), mutation proof ("an indented --- inside block-scalar text is not a document marker (bug.25 DoD)": red on revert), the section's reproduction re-run (the probe plan, 48 executed, 0 reproduced) — rather than by a further verify cycle or an independent reviewer. The other three DoD sections were not re-run: the fix touched only `shared/resources/ci-tree-equivalence.js`, its test file and the 8 bundled copies, inside the Files Summary, and they were evaluated against a tree those paths did not change in kind.
2. Fix-and-recheck preconditions: all five held (`finalise-fix-and-recheck.mjs` exit 0 before the commit and again with `--git-base 4892c97ffef7` after it; record at `.claude/state/finalise-fix-finding.json`).

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none — no user data, no UI, no persistence, no payments, no health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS (see Step 2 → Documentation). CHANGELOG: `CHANGELOG.md:94` under `## [Unreleased]` / `### Fixed` cites `(bug 25)`; `bug registry` row flips to `closed` in Part B.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA record: ✅ verify loop PASS (cycle 1 of 5)
- Fix evidence: ✅ 4/4 applicable checks (1 N/A)
- PR review: — no human review (autonomous run; the merge gate is `npm run ci` on the PR branch plus the CI rollup)
- Documentation: ✅
- Security: ✅ (after one bounded fix-and-recheck)
- Compliance: ⚠️ N/A
- **CI rollup on `404745569ebc`:** SUCCESS over 6 checks (test, link-check, secret-scan, shellcheck, validate, branch guard).

**Outcome:** the fix meets every applicable Definition of Done criterion on a CI-green head. Accepted.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-07T21:58Z
**Total Duration:** 32 minutes
**CI reading 1:** SUCCESS @ `404745569ebc` over 6 checks (the acceptance decision — Step 6, retaken on the fix head; the first reading was SUCCESS @ `4892c97ffef7` over 6 checks)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ This DoD summary (committed and pushed at 6a)
- ✅ Bug report: Status History row `DoD verified — bug.25.dod.1.config-indent-mid-file-document.md` (6a); Resolution Summary + `status: closed` are written by develop-bug Step 7 Part B, after this skill returns
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report, not here
- — Sprint Review summary: not generated — a bug fix is reported through its Resolution Summary and the registry, not a sprint-review artifact (bug mode skip)
- — Change Log row: not written — forbidden for a bug report (bug mode skip)
- — Task registry tick: `not-a-task` (a bug run; the bug registry / parent Bug Reports table is written in Part B)
- Skipped — bug mode (`rerun-scope`, `record-preflight`, `rerun-at-head`, `ac-agent`, `frontmatter-accepted`, `change-log-row`, `body-dod-section`, `sprint-review`)

**Next Steps:**

- develop-bug Step 7 Part B: Resolution Summary, `status: closed`, final Status History row, parent linkage / registry row
