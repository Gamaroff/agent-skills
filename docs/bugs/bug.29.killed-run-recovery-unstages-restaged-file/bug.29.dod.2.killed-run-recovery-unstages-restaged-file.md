# Definition of Done Verification

**Bug:** bug.29.killed-run-recovery-unstages-restaged-file (general bug — `docs/bugs/bug.29.killed-run-recovery-unstages-restaged-file/`)
**Verification Started:** 2026-12-29T14:00Z
**PR:** [#1108](https://github.com/Gamaroff/agent-skills/pull/1108) → `develop`, head `4a2f6b4bccb7`
**Mode:** `/finalise --bug` — fix-evidence DoD for a bug report. A bug has no acceptance criteria, carries no Change Log (`document-change-log.md` §Exclusions), and closes through its own lifecycle in `develop-bug` Step 7 Part B; the story/task-shaped steps are skipped by the mode, not by judgement (see the skip table in `SKILL.md` § "What bug mode runs and skips"). Every check below was verified against disk in this run, not inherited.

This is run 2. Run 1 (`bug.29.dod.1.…`) found three gaps: a printed command that zsh misread for a name starting with `=`, one stale sentence in `skills/qa-fix/SKILL.md`, and one stale header comment in the script. Commit `4a2f6b4bc` fixes all three.

---

## Step 1: QA Report Review

**QA Reports:** none. A bug directory carries no gate file; the develop-bug verify loop is the QA record. Two cycles in `bug.29.implementation.1.killed-run-recovery.md`, both PASS: cycle 1, then cycle 2 after the DoD-gaps re-entry. The bug file's Iteration 2 `#### QA Verification` reads `✅ Fixed`. `bug.29.review.1.fix-readiness.md` is the Step 2 review.

---

## Step 2: Fix Evidence (the bug's "acceptance criteria")

**Overall:** ✅ PASS
**PR diff:** source=merge-base base=644688ea17b0 head=4a2f6b4bccb7 files=15 excluded=1

#### Expected behaviour — "Recovery returns only what the dead run left. Staging the owner did afterwards is kept, or the run says it cannot tell and leaves the decision to the owner."

**Status:** ✅ PASS
- Code evidence: `shared/resources/run-with-untracked-visible.sh:83` (`report_killed()` unstages nothing; it names each file still staged as new and prints the command); `quote_path()` at lines 73-76 handles a leading `=`. The fix takes the "says it cannot tell" branch.
- Test evidence: `shared/resources/tests/run-with-untracked-visible.test.mjs:269` (index unchanged after the next run, three owner cases) and `:316` (a name starting with `=`). In the `test:suite` glob (`package.json:29`), run by `.github/workflows/test.yml` on every pull request.
- Executed evidence: the 60 test files that mention `qa-fix` or the script, 1918/1918 pass, 0 skipped, on `4a2f6b4bc` with `CI=true`.

#### Regression test fails without the fix, passes with it

**Status:** ✅ PASS
- Bug file `#### QA Verification`: 10 of 46 fail on the unfixed script. The `=` test failed under zsh (47/48) before `4a2f6b4bc`, 48/48 after.

#### The guard's stated scope matches its scanned scope

**Status:** ⚠️ NOT_APPLICABLE
- The diff adds behaviour tests for one script. No test that scans a set of files.

#### Bundled copies match the source

**Status:** ✅ PASS
- `npm run bundle:check` exit 0 on the head. `skills/qa-fix/references/run-with-untracked-visible.sh` differs from the source only by the AUTO-GENERATED header.

#### Suite + lint green

**Status:** ✅ PASS
- `shellcheck` (source and copy), `format:check` and `bundle:check` exit 0 on the head. The full suite on the head is the CI `test` job (see CI reading 1).

### Documentation

- **Bug report fix record**: ✅ PASS — `bug-iterations` exit 0 for iterations 1 and 2.
- **Status History**: ✅ PASS — every transition recorded.
- **Change Log**: ⚠️ NOT_APPLICABLE — bug reports carry `## Status History`, never a Change Log; count of `## Change Log` in the bug file = 0. ✅ as required.
- **Review report**: ✅ PASS — `bug.29.review.1.fix-readiness.md`.
- **Implementation report**: ✅ PASS — `bug.29.implementation.1.killed-run-recovery.md`, two verify cycles.
- **Behaviour docs**: ✅ PASS — `skills/qa-fix/SKILL.md:1088` and the script header.

---

## Step 3: Security Review

**Story Type:** bug — a bash wrapper that decides what stays staged and prints a command the owner pastes
**Overall Security Status:** ✅ PASS

- **No hardcoded secrets introduced**: ✅ PASS — the PR diff grep matched nothing (`shared/resources/run-with-untracked-visible.sh:73`).
- **No new unsafe patterns**: ✅ PASS — the recovery command is printed, not run; both forms take the path through `quote_path` (`shared/resources/run-with-untracked-visible.sh:101`).
- **Security TODOs/FIXMEs**: ✅ PASS — none in the diff.
- **Dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` is not in the diff.

### Probe Results

**Candidates executed:** 66 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 3 controls, record `docs/bugs/bug.29.killed-run-recovery-unstages-restaged-file/bug.29.dod.2.security.run.json`
- Plan extracted from the agent's transcript (`reply: text`, 8548 bytes, sha256 `524e24226dd35b4fade59bdf55917a897e44878f58da815652b2b0bd85a24bd9`). Not reused from dod.1: the script changed (`engine-changed`).

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above.

- **Spec challenge:** an untracked file nobody staged (for example a `.env` that is not ignored), left staged by a killed run — allowed by the bug file's expected behaviour. Recovery changes nothing, so a later commit can include the file if the notice is missed. A commit-time guard or a halt would close this.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none — no personal, payment or health data, and no UI.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS (see Step 2 → Documentation). `CHANGELOG.md:72` cites `(bug 29)` under `## [Unreleased]`; `skills/qa-fix/SKILL.md:1088` describes the new notice. README and architecture docs: not applicable. The bug registry row flips to `closed` in Part B.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA record: ✅ verify loop PASS (cycle 2 of 5)
- Fix evidence: ✅ 4/4 applicable checks
- PR review: — no human review (autonomous run; the merge gate is `npm run ci` on the PR branch plus the CI rollup)
- Documentation: ✅
- Security: ✅
- Compliance: ⚠️ N/A
- **CI rollup on `4a2f6b4bccb7`:** `SUCCESS` over 6 checks (test, validate, shellcheck, link-check, secret-scan, branch-source rule)

**Outcome:** the fix meets every applicable Definition of Done criterion on a CI-green head. Accepted.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-29T14:12Z
**CI reading 1:** SUCCESS @ `4a2f6b4bccb74c3b6ab542b37f71c66c914e4dc9` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ This DoD summary (committed and pushed at 6a)
- ✅ Bug report: Status History row `DoD verified — {this file}` (6a); Resolution Summary + `status: closed` are written by develop-bug Step 7 Part B, after this skill returns
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report, not here
- — Sprint Review summary: not generated — a bug fix is reported through its Resolution Summary and the registry, not a sprint-review artifact (bug mode skip)
- — Change Log row: not written — forbidden for a bug report (bug mode skip)
- — Task registry tick: `not-a-task` (a bug run; the bug registry row is written in Part B)

Skipped — bug mode: `rerun-scope`, `record-preflight`, `rerun-at-head`, `ac-agent`, `frontmatter-accepted`, `change-log-row`, `body-dod-section`, `sprint-review`.

**Next Steps:**

- develop-bug Step 7 Part B: Resolution Summary, `status: closed`, final Status History row, registry row
