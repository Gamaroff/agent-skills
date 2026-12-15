# Task Review Report: Task 372 - review-bug stale pre-pass diffs the files a bug names

**Reviewed:** 2026-12-15
**reviewed_blob:** fadb03e592e63e1e1369657124822af6991c1bc9
**Review Depth:** Standard
**Task Status:** planned
**Overall Assessment:** NEEDS IMPROVEMENT

---

## Executive Summary

> **Implementation Status**: ✅ All 8 critical and important recommendations implemented — 2026-12-15. Status promoted to ready-for-development.

The task is well-scoped and its motivating calibration holds: on bug.28 the add-commit lookup returns exactly the fixing commit `aa7fcba67`. Three claims about how git behaves are false, and each one was shown false by running it. The token rule accepts directories, globs and `.`, and drops `file:line` citations. A bare-date `--since` depends on the time of day the command runs. A shallow clone returns a wrong baseline with exit 0, where the task expects `git-failed`. All three have one-line fixes, and the user chose each fix.

**Critical Issues:** 3 🚨
**Important Issues:** 5 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 4 questions asked and answered
**Implementation Readiness:** 6/10 before fixes
**Recommendation:** NEEDS REVISION

---

## User Decisions & Clarifications

**Q1: How should the engine pick named files?** (Critical C1)
- **User Decision**: Exact file + strip `:N`. One `git ls-files` call builds a set. A token is kept only when it equals a tracked file exactly, once any trailing `:N` or `:N-M` is removed.
- **Impact**: Phase 1 files step, plan step 2, and two new unit cases.

**Q2: What should the date fallback do?** (Critical C2)
- **User Decision**: Local midnight, `--since=<date>T00:00:00`, with a test that holds a commit made early on the created date.
- **Impact**: Phase 1 commits step, plan step 4, and one new unit case.

**Q3: What happens in a shallow clone?** (Critical C3)
- **User Decision**: Refuse when shallow. `git rev-parse --is-shallow-repository` returns true → a new reason `shallow` with exit 1, and review-bug falls back to today's behaviour.
- **Impact**: the exit-code list, Risk Assessment (Low 2), and one new unit case.

**Q4: Which smaller fixes to apply?**
- **User Decision**: all three: fix two criteria, use one record location, and add `npm run validate` plus the head-consistent add-commit lookup.

---

## 1. Template Structure Compliance

**Status:** PASS

All 11 numbered sections are present, plus Change Log, Progress Tracking, References and Notes. OKF `type: task` and `description` are present. Sign-off is not enabled. The Change Log is current for `planned`. There are no placeholders.

- Card preflight (`sync-jira-task.js --check-card`, after the fixes): exit 0. Summary, Success Criteria and Breaking Changes all resolve, with 3, 8 and 1 items omitted behind "+N more". Doc links: every relative link resolves.
- `github_issue: 1082`. The body link `[#1082](…/issues/1082)` matches it.

## 2. Technical Accuracy

**Status:** ISSUES FOUND. **Falsified invariants:** 3

Pre-pass B (architecture alignment, `prepass-axes.js` source `architecture`): `drift`, all low. It found that `npm run validate` is missing from Phase 3 (folded into I4). It also warned that a full `shared/resources/<file>` path cited inside the engine's comments would bundle that file into review-bug; the plan already says to cite siblings by bare filename. The test location `.test.mjs` follows the repository's practice.

### Critical (falsified invariants, check 11)

- **C1: "every backticked token that `git ls-files --error-unmatch` accepts" is not "a named file."**
  - **Location:** § 6 Phase 1 bullet 3; plan Phase 1 step 2.
  - **Evidence:** `git ls-files --error-unmatch -- <t>` accepted `shared/resources` (609 files), `skills/*/SKILL.md` (130), `docs` (8713) and `.` (11669). It rejected `tests/test-colab-runner.test.js:12`. Bug.14 backticks `*.sh` and a dozen `skills/*/references/` directories. 189 of the 621 bug reports in the § 3 population cite at least one backticked `path:line`.
  - **Recommendation (Q1):** one `git ls-files` call (one spawn, not one per token) into a `Set`. Remove a trailing `:N` or `:N-M` from each token, then keep it only on `Set.has(token)`. Add unit cases: a directory or glob token is ignored, and `src/a.js:3` counts as `src/a.js`.
- **C2: `--since=<YYYY-MM-DD>` is not "since that date."**
  - **Location:** § 6 Phase 1 bullet 4; plan Phase 1 step 4.
  - **Evidence:** in a scratch repository with commits at 01:00 and 23:00 on 2026-12-10, `git log --since=2026-12-10` run at 13:03 listed only the 23:00 commit. `--since=2026-12-10T00:00:00` listed all four commits of a second probe. The planned `created-date` test would pass or fail depending on the time of day it ran.
  - **Recommendation (Q2):** `--since=<date>T00:00:00`, plus a case where a commit made at 00:30 on the created date is listed.
- **C3: a shallow clone does not answer `git-failed`.**
  - **Location:** § 10 Low Risk 2.
  - **Evidence:** in a `git clone --depth 2` of a 4-commit repository, `git log --diff-filter=A --format=%s -- f01 | tail -1` printed the boundary commit `c03` with exit 0. The engine would report the boundary as the add commit, a wrong baseline presented as real.
  - **Recommendation (Q3):** check `git rev-parse --is-shallow-repository` first. If it prints `true`, return `reason: shallow` with exit 1, and add a depth-limited clone case.

### Verified

- Calibration (§ 3): re-run on 2026-12-15. Add commit `62ac735db`, `62ac735db..4d27cac3f -- tests/test-colab-runner.test.js` → `aa7fcba67` only.
- Anchors: `skills/review-bug/SKILL.md:56` and `:61`, `criteria-drift.js:291` (`reportCommit`, `--diff-filter=A`, last line), `criteria-drift.js:428` exports, `bug-doc.js:297` (`readBugFields`, which reads `created`/`Created` at `:316`), `.github/workflows/test.yml:18` (`fetch-depth: 0`). All resolve to what they name. The export list sits at `bug-doc.js:664ff`.
- Test reach (check 18): `package.json` `test:suite` globs `shared/resources/tests/*.test.mjs` and `skills/review-bug/tests/*.test.js`.
- Agent B fields (check 21): the prompt emits `reproduces`, `found_at`, `evidence` and `confidence`. The plan reads and writes only those.
- CHANGELOG (obs #30): `## [Unreleased]` is at line 5, above `## [v0.75.1]` at line 397.
- Temp directories (check 28): `mkdtemp` + `t.after(rmSync)` is named.
- Enumerated classes (check 25): `git grep` found 10 tests that call `readdirSync` over shared/skill trees. None of them was read in full, and none was found to require something of every new `shared/resources/*.js`. `bundle:check` and `ci:fast` remain the backstop.
- Plan commands (check 31): the calibration commands were run. `npm run bundle` writes in place and has no dry-run form (`bundle:check` is the read-only check), so it is unrun: no safe form.

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (Important)

- **I4: Phase 3 omits `npm run validate -- skills/review-bug/`**, which `coding-standards.md:70` requires when a skill is touched (pre-pass B).
- **I5: the add commit is looked up on `HEAD` while the range uses `--head`.** If HEAD and `--head` differ, the baseline comes from the wrong history. Run `git log <head> --diff-filter=A …`.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND

- **I1: Performance criterion is inaccurate.** It says "None beyond the single `git log` call", but the plan runs several git calls: the add commit, the file list, the range, and one `diff-tree` per commit. It is also a non-functional criterion with no bound and no test. Replace it with "Not applicable: a handful of git calls per review."
- **I2: `prettier --check` on the changed files** (check 30): `.prettierignore` excludes `*.md` and `*.json`, so for the Markdown files the check reads nothing. Scope it to the changed `.js`/`.mjs` files.
- **I3: two record locations.** § 8 sends the mutation results to the "Dev Agent Record" and § 9 to the QA report. Use the QA report in both (check 22).
- PREPASS_C: `not-started`. No engine, prompt input or Phase 1.5 step exists yet, and `code-moved-since-gate.sh` is a different job (QA gate staleness).

### Optional

- **O1:** the bug's own directory is excluded. For a task or story bug that directory is the parent's, so the parent task document and its reports are excluded too. That is harmless, because they are not code. Say so in § 3 Important Clarifications.
- **O2:** the Agent B prompt change has evidence only from the engine (bug.28 plus controls). No control shows that Agent B leaves an "other lines" commit alone. That is acceptable for a prompt, and the Medium risk already names it.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE after C3

Low Risk 2 is corrected by C3. Rollback is realistic: revert, then bundle.

---

## Summary of Recommendations

### Must Fix (Critical) - 3
1. Exact tracked-file matching with `:N` stripped (C1, Q1).
2. `--since=<date>T00:00:00` (C2, Q2).
3. `shallow` refusal, exit 1 (C3, Q3).

### Should Fix (Important) - 5
1. Performance criterion → not applicable (I1).
2. Prettier criterion scoped to `.js`/`.mjs` (I2).
3. Mutation results recorded in the QA report (I3).
4. `npm run validate -- skills/review-bug/` in Phase 3 (I4).
5. Add-commit lookup on `<head>` (I5).

### Consider (Optional) - 2
1. Note the own-directory exclusion for task/story bugs (O1).
2. Agent B "other lines" control (O2), left as stated risk.

---

## Implementation Readiness Assessment

**Score:** 6/10 before fixes; 9/10 once the fixes above are applied.

- Template Compliance: 10/10
- Technical Accuracy: 5/10 (three falsified git invariants)
- Implementation Clarity: 8/10
- Consistency: 7/10
- Risk Management: 7/10

**Confidence Level for Successful Implementation:** High once C1–C3 are in the document.

**Recommendation:** ⚠️ NEEDS REVISION. Each Critical has a one-line fix chosen by the user. Once they are applied, the task is ready.

---

## Review Metadata

- **Reviewer:** review-task (Claude)
- **Review Date:** 2026-12-15
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.372.review-bug-stale-pre-pass-diffs-named-files/task.372.review-bug-stale-pre-pass-diffs-named-files.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md` (via pre-pass B)
- **Pre-pass:** B `drift` (low only), C `not-started`; both agents completed
