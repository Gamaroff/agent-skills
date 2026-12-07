# Definition of Done Verification

**Bug:** bug.24.rerun-misses-ac-heading-command (general bug — `docs/bugs/bug.24.rerun-misses-ac-heading-command`)
**Verification Started:** 2026-12-07T19:44Z
**PR:** [#1042](https://github.com/Gamaroff/agent-skills/pull/1042) → `develop`, head `1c4422efbd82`
**Mode:** `/finalise --bug` — fix-evidence DoD for a bug report. A bug has no acceptance criteria, carries no Change Log (`document-change-log.md` §Exclusions), and closes through its own lifecycle in `develop-bug` Step 7 Part B; the story/task-shaped steps are skipped by the mode, not by judgement (see the skip table in `SKILL.md` § "What bug mode runs and skips"). Every check below was verified against disk in this run, not inherited.

---

## Step 1: QA Report Review

**QA Reports:** none — a bug directory carries no gate file, and `bug.24.qa.*.md` / `bug.24.gate.*.yml` match nothing. The develop-bug verify loop is the QA record: 1 cycle in `bug.24.implementation.1.rerun-misses-ac-heading-command.md` §QA Iteration History, verdict PASS, and the bug file's `#### QA Verification` reads `✅ Fixed`.
**PR:** #1042 (source: branch)
**Preconditions:** `finalise-preconditions.js` — ok (verdict basis: implementation report)

---

## Step 2: Fix Evidence (the bug's "acceptance criteria")

**Overall:** ✅ PASS
**PR diff:** source=merge-base base=b18f9938ddd2 head=1c4422efbd82 files=9 excluded=1

#### Expected behaviour — "When a listed command shows [under an AC heading] and no read criterion names it, the answer should be `scan-broken` (fail closed, with a message naming the command), not `none-named`."

**Status:** ✅ PASS
- Code evidence: `shared/resources/finalise-rerun-at-head.js:1216`. The entries branch computes `whole` and `acRegion` (`:1211-1215`) through the new `textUnder` (`:367`) and `headingsOf` (`:344`), and returns `scan-broken` (exit 1, naming the command) at `:1220-1228`, before the `none-named` return and the run loop.
- Test evidence: `shared/resources/tests/finalise-rerun-at-head.test.mjs:1939` and `:1982`. Lane: `package.json` `test:suite` globs `shared/resources/tests/*.test.mjs`. It runs under `npm test` in `.github/workflows/test.yml`, which triggers on `pull_request` with no paths filter.
- Executed evidence: the security probe plan (Step 3) ran the shipped CLI on 12 cases. All 7 hostile cases were refused with nothing run, and all 5 controls answered as expected.

#### Regression test fails without the fix, passes with it

**Status:** ✅ PASS
- Bug file lines 124–125 and implementation report lines 48–49 record that both tests failed on the pre-fix engine, giving `none-named` and `ran` where `scan-broken` is expected. Disabling the new check turns both red. Disabling the whole-document arm turns the first red.

#### The guard's stated scope matches its scanned scope

**Status:** ⚠️ NOT_APPLICABLE
- The diff adds no test that scans a set of files. Both new tests are fixture-based unit tests. The 5455-file corpus comparison was a one-off probe and was not added as a test.

#### Bundled copies match the source

**Status:** ✅ PASS
- `skills/finalise/references/finalise-rerun-at-head.js` is in the same change and differs from its source only by the generated header. `npm run bundle:check` was clean at `89791428a`.

#### Suite + lint green

**Status:** ✅ PASS
- `finalise-rerun-at-head.test.mjs` passes 58/58 and Prettier is clean (verify cycle 1). On the fast gate (`ci:fast` on .249, CI=true), 9632 of 9636 tests passed. The one red was a load-sensitive timing budget in `tests/test-clean-checkout.test.js`, which passed 13/13 when re-run alone. See the implementation report's Issues Log.

### Documentation

- **Bug report fix record**: ✅ PASS — Iteration 1 has Investigation, Fix Implementation and QA Verification (`✅ Fixed`), with no placeholders in it. The Resolution Summary is filled in Part B.
- **Status History**: ✅ PASS — 5 rows. The last, Ready for QA, matches the current status.
- **Change Log**: ⚠️ NOT_APPLICABLE — bug reports carry `## Status History`, never a Change Log (`document-change-log.md` §Exclusions). The bug file has 0 `## Change Log` headings, as required (✅).
- **Review report**: ✅ PASS — `bug.24.review.1.rerun-misses-ac-heading-command.md` (READY TO FIX 9/10)
- **Implementation report**: ✅ PASS — `bug.24.implementation.1.rerun-misses-ac-heading-command.md`. Pipeline Progress is complete through Steps 5–6, with Verify Cycle 1 PASS.
- **Behaviour docs**: ✅ PASS — `skills/finalise/SKILL.md:669` (`scan-broken` row), `docs/reference/configuration.md:316` (`finalise.rerunAtHead` row), and the engine's own header reason table.

---

## Step 3: Security Review

**Story Type:** bug — Node engine (`/finalise` re-run at head)
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: ✅ PASS — `shared/resources/finalise-rerun-at-head.js:1204`. The changed files add no secret literal.
- **No new unsafe patterns**: ✅ PASS — `shared/resources/finalise-rerun-at-head.js:354`. The only new `exec(` is `RegExp.prototype.exec`. There is no eval or shell call, and the change adds a refusal before the existing run loop.
- **Security TODOs/FIXMEs**: ✅ PASS — none.
- **Dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` is unchanged.

### Probe Results

**Boundary:** `true`. The engine's header says a list it cannot read whole "is refused", and the PR adds a fail-closed `scan-broken` refusal. The criteria signal answered `no-criteria`, because a bug report has no criteria section.
**Candidates executed:** 12 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 1 control (`cli:shared/resources/finalise-rerun-at-head.js`, "rerun AC-heading refusal (bug.24)"), 12 inline cases each with a `spec_ref`, record `bug.24.dod.1.security.run.json`; plan extracted from the agent's transcript (10649 bytes, sha256 `8464a5d955029b007d3bdbf1c41500588fcc7520030f988f6a52e63f0248a947`, reply `text`).

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above. Each is an input the work item's specification allows, which may be a risk. Tightening the specification is the owner's decision.

- **Spec challenge:** an AC heading indented by 1–3 spaces (`   ## AC1 x`). It is allowed by `docs/reference/configuration.md:316`. CommonMark renders it as a heading, but `RE_AC_HEADING` and `headingsOf` are anchored at column 0, so a listed command under it would answer `none-named`. This gap predates the PR: the empty branch has it too.
- **Spec challenge:** a setext AC heading (`AC1 x` underlined with `-----`). It is allowed by `docs/reference/configuration.md:316`. No ATX-only reader recognises it.
- **Spec challenge:** a tab after the `#`s (`##\tAC1 x`). It is allowed by `docs/reference/configuration.md:316`. `RE_AC_HEADING` requires spaces.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — no user data, no UI, no persistence, no third-party service. The fix is to an internal `/finalise` engine.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS (see Step 2 → Documentation). The CHANGELOG entry is under `## [Unreleased]` → `### Fixed` (`CHANGELOG.md:94`) and cites `(bug 24)`. It was added in this run, at `1c4422efb`, because the pipeline had not written one. The `finalise` SKILL.md change is to the body only, so the skill catalog needs no regeneration. The bug registry row flips to `closed` in Part B.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA record: ✅ verify loop PASS (cycle 1 of 5)
- Fix evidence: ✅ 4/4 applicable checks (the guard-scope check is N/A)
- PR review: — no human review (autonomous run; the merge gate is `npm run ci` on the PR branch plus the CI rollup)
- Documentation: ✅
- Security: ✅ (boundary probed: 12 executed, 0 reproduced)
- Compliance: ⚠️ N/A
- **CI rollup on `1c4422efbd82`:** link-check, secret-scan, shellcheck, test, validate and "PR into main comes from an allowed branch" were all SUCCESS. The rollup reads `SUCCESS` over 6 checks.

**Outcome:** The fix meets every applicable Definition of Done criterion on a head where CI is green. Accepted.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-07T20:01Z
**Total Duration:** 17 minutes
**CI reading 1:** SUCCESS @ `1c4422efbd82` (6 checks; the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ This DoD summary (committed and pushed at 6a)
- ✅ Bug report: Status History row `DoD verified — bug.24.dod.1.rerun-misses-ac-heading-command.md` (6a); Resolution Summary + `status: closed` are written by develop-bug Step 7 Part B, after this skill returns
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report, not here
- — Sprint Review summary: not generated — a bug fix is reported through its Resolution Summary and the registry, not a sprint-review artifact (bug mode skip)
- — Change Log row: not written — forbidden for a bug report (bug mode skip)
- — Task registry tick: `not-a-task` (a bug run; the bug registry / parent Bug Reports table is written in Part B)

**Skipped — bug mode:** `rerun-scope`, `record-preflight`, `rerun-at-head`, `ac-agent`, `frontmatter-accepted`, `change-log-row`, `body-dod-section`, `sprint-review`.

**Next Steps:**

- develop-bug Step 7 Part B: Resolution Summary, `status: closed`, final Status History row, parent linkage / registry row
