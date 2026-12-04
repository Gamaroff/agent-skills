# Definition of Done Verification

**Story/Task:** qa-fix Step 4 guard looks inside nested gitlinks (task.316)
**Verification Started:** 2026-12-04T19:01Z

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.316.qa.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.md`
**Gate File Found:** `task.316.gate.2.qa-fix-step4-guard-looks-inside-nested-gitlinks.yml`

**Gate Status:** ✅ PASS (cycle 2; cycle 1 was CONCERNS 90, both findings fixed in `b69f20f66`)
**Quality Score:** 100/100
**Open findings:** none. CR-1 (pre-existing shape) is a future recommendation.
**PR review:** `task.316.pr-review.1.qa-fix-step4-guard-looks-inside-nested-gitlinks.md` is APPROVE (conformance lens). `reviewed_gate` is gate 2. The host requires no reviews, so this report satisfies the "Tests & PR Approved?" column.
**Re-run at head:** not configured (`finalise.rerunAtHead` unset).

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (8 of 8)
**PR Status:** OPEN (PR #1028, source: branch)
**PR diff:** source=merge-base base=fb6cd9150fbc head=b69f20f66737 files=12 excluded=0
**PR Review Decision:** null (no review required on this host; satisfied by the APPROVE pr-review report above)
**Re-run scope:** full (no-prior-record) — 8 re-judged, 0 carried
**AC YAML:** AC YAML hand-copied (unverified): extract record removed for a hand copy. The agent's answer was extracted byte-exact first; criterion #7 was then regraded by this run (below) and the file re-merged by the hand-copy route.

### Acceptance Criteria

#### #1: Untracked file in a gitlink nested in a gitlink, under a changed directory, is refused in bash and zsh

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:943`
- Test evidence: `tests/qa-fix-step4-guard.test.js:736` (also 743, 751; `SHELLS` at 412 covers bash and zsh)

#### #2: The same shape, clean, is admitted

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:943`
- Test evidence: `tests/qa-fix-step4-guard.test.js:565` (and 578)

#### #3: A chain deeper than the cap is refused as "could not look"; exactly the cap, clean, is admitted

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:936`
- Test evidence: `tests/qa-fix-step4-guard.test.js:769` (beyond cap), `:570` (at cap); the value is pinned at 508-510

#### #4: Quoted non-ASCII nested gitlink: clean admitted, untracked refused

**Status:** ✅ PASS

- Code evidence: `skills/qa-fix/SKILL.md:933` (`ls-files -s -z`)
- Test evidence: `tests/qa-fix-step4-guard.test.js:585` (admitted), `:760` (refused)

#### #5: No performance criterion applies

**Status:** ✅ PASS (not applicable, stated by the task at line 192)

#### #6: Each new clause has a mutant that turns a committed test red

**Status:** ✅ PASS

- Test evidence: mutant table at `tests/qa-fix-step4-guard.test.js:1085-1135` (NUL read, recursion verdict at 2 and 3 deep, cap test, cap value high and low, path join, sibling)
- QA record: `task.316.qa.1...md:145`; the cycle 1 cap-value gap (T316-QA-2) is closed by the pin

#### #7: `npm run validate -- skills/qa-fix/` and `npm run ci:fast` pass

**Status:** ✅ PASS — **regraded by this run**. The AC agent graded it a low FAIL because it had only an earlier-commit record and no head run. Head evidence now:

- `npm run validate -- skills/qa-fix/` run at HEAD `b69f20f66`: `✓ qa-fix`.
- `npm run format:check` run at HEAD: all files use Prettier style.
- `npm test` is the CI job `test` (`.github/workflows/test.yml:58`): SUCCESS on `b69f20f66737`. `ci:fast` is `format:check` plus `npm test`.
- Earlier: 9536 tests, 0 failed on the LAN server at the develop step. `skills/` and `tests/` have not changed since `b69f20f66`.

#### #8: CHANGELOG `[Unreleased]` entry citing task 316

**Status:** ✅ PASS — `CHANGELOG.md:20`; `changelog-cites.sh` reports `cites (task 316)`

### Advisory (not a gap)

- **#7**: `criteria-drift.js` is clean, so no amendment failure applies to any criterion.

### Documentation

- **Prose above the Step 4 block documents the recursion and cap**: ✅ PASS — `skills/qa-fix/SKILL.md:893`, `:900`

**Agent summary:** 8 of 8 criteria PASS after #7 was regraded from head evidence.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `skills/qa-fix/SKILL.md:848`

### No new unsafe patterns (eval / exec / shell.run)

**Status:** ✅ PASS
- Evidence: `skills/qa-fix/SKILL.md:848`. No `eval(` or `exec(`; paths are read NUL-delimited.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — no `package.json` change

### Probe Results

**Candidates executed:** 36 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held; a write to an absolute path outside the sandbox (an injected `$(touch /abs/x)`) is not observed. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict. 0 escapes, 0 refusals.

- Probe run by /finalise from the security agent's plan — 1 control, record `docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.dod.1.security.run.json`. Plan extracted from the agent's transcript (reply: text, 9670 bytes, sha256 `df61e891…e7f`).
- **Limit of the fence form:** a fixture file is text, so a fence case cannot build an index entry with mode 160000 (a real gitlink). The recursion into a gitlink inside a gitlink is not reachable by this probe; the `nested-repo-under-dir` case is an untracked nested repository. The recursion rests on the committed scenarios and mutants in `tests/qa-fix-step4-guard.test.js` (5 refused, 4 admitted, 8 mutants, including the cap of 8). This probe re-checks that the earlier boundary still holds. QA's own run of the same cases file also executed 36 with 0 reproduced.

**Agent summary:** boundary true; checklist clean; probes held.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

All 14 checks (GDPR, PCI-DSS, WCAG, HIPAA) are NOT_APPLICABLE. The change is skill prose and a bash guard with tests and a CHANGELOG entry; it has no data, UI, payment or health surface.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:20`, cites (task 316)
- **API/type-specific docs updated**: ✅ PASS — `skills/qa-fix/SKILL.md:889` (body only; frontmatter unchanged, so no catalog regeneration)
- **README / architecture docs updated**: ⚠️ NOT_APPLICABLE — internal change, no public surface

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**CI reading 1:** SUCCESS @ `b69f20f66737` (6 checks: allowed-branch, link-check, secret-scan, shellcheck, test, validate; no docs-only rule needed)

**Summary:**

- QA Report: ✅ PASS (100/100)
- Acceptance Criteria: ✅ 8/8
- PR Review & Tests: ✅ APPROVE report, CI green
- Documentation: ✅ CHANGELOG and SKILL.md prose
- Security Review: ✅ 36 probes, 0 reproduced
- Compliance Review: ⚠️ NOT_APPLICABLE

**Deviation recorded, not hidden:** the AC agent's one FAIL (#7, low) was settled by this run from head evidence rather than by a fix-and-recheck, since nothing needed fixing. The AC record says `verified: false` for that reason.

**Outcome:** Task meets every Definition of Done criterion.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-04T19:05Z
**Total Duration:** 4 minutes
**CI reading 1:** SUCCESS @ `b69f20f66737` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects (the PR canonical comment) fire after this file is committed and pushed; their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here

**Next Steps:**

- Task is ready for merge
- No further action required
