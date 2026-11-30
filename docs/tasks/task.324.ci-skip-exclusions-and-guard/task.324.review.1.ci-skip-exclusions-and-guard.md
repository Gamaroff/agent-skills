# Task Review Report: Task 324 - The CI skip template can exclude paths, and a guard holds its wiring

**Reviewed:** 2026-11-29
**reviewed_blob:** b52fff0011dc58d4df95dd7431933f5c3dcd53da
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 5 recommendations implemented — 2026-11-29

---

## Executive Summary

The task is well sourced: every path and line anchor resolves, the proposed `CODE_PATTERNS` default was
re-run and gives the § 3 table exactly, and the new test file is reached by `npm test`. Five Important
findings, all in how criteria are held or how rule 1 is scoped, were fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 5 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous `develop-next` run; no question needed an answer the document or the code did not give)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Run unattended by `/develop-next` → `/develop-task --defaults`. Output format: Comprehensive report (pipeline default). Step 8.5: apply all critical + important fixes (pipeline default). No finding needed a human choice: each fix is the one the review checks prescribe.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking and References present; no placeholders.
- OKF: `type: task`, `description`, `tags` present.
- Sign-off: not enabled in `skills-config.yaml` — not checked.
- Change Log: present; a review row and a status row added.
- Tracker: `github_issue: 945`, body link `[#945](…/issues/945)` matches.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve; Breaking Changes shows a `+N more` link (5 omitted) — information, not a defect.
- Doc links (`doc-links.js`): 5 in the task and 1 in the plan, all resolve.

## 2. Technical Accuracy

**Status:** ACCURATE · **Hallucinations Detected:** 0

- **Anchors**: `github-actions/classify-changes.sh:65` and `bitbucket-pipelines/classify-changes.sh:41` are both `is_docs() {`; `bitbucket-pipelines/classify-changes.test.js:360` is the identity test. The plan's `:388` lands on the pinned `cases` array (lines 386–388).
- **Invariant run (check 11)**: the default `CODE_PATTERNS` run as `case` patterns under `set -f` gives `code` for `scripts/README.md`, `tests/fixtures/a.md`, `docs/scripts/build.sh`, `docs/x.test.js` and no match for `apps/web/README.md`, `docs/tasks/t.md`, `contest/a.md`, `src/a.ts`, `attest/x.md` — the § 3 table holds.
- **Test reach (check 18)**: `package.json` `test:suite` lists `'docs/examples/ci/*/*.test.js'`, so `check-ci-skip.test.js` runs. `lint:shell` reads `git ls-files '*.sh'`, so both scripts are linted.
- **Workflow triggers (check 8)**: `test.yml` and `shellcheck.yml` are not path-filtered.
- **Removed literals (check 15)**: the runbook sentences the plan replaces ("A template pattern cannot exclude", "Nothing in this template notices that for you", runbook lines 196 and 210). `git grep -l ci-docs-only-skip` over tests finds no test that pins the runbook; only the template files link to it.
- **Enumerated class (check 25)**: no test enumerates `docs/examples/ci/`. `prettier --check .` (`format:check`) covers `.mjs`/`.js`, so the two new files are formatted by it (Optional 1).
- **Temp directories (check 28)**: removal planned in `t.after` and in `--self-test`'s `finally`.
- **Architecture (pre-pass B, run inline)**: `prepass-axes.js` source `architecture`, domains Runtimes, Languages, Package management, Distribution, Test and eval harness, Infrastructure and CI, Skill-bundled assets. A dependency-free Node script and a POSIX shell edit are aligned with the tech stack.
- **Pre-pass C (run inline)**: `git grep 'CODE_PATTERNS\|check-ci-skip'` outside `docs/tasks` finds nothing — not implemented.

#### Important
- **I5 — Rule 1's population (check 10).** As written, rule 1 fails any job "not on the light list" that lacks the gate. The shipped snippet's `changes` job (no gate) and `ci-ok` (`if: always()`) are such jobs, so the guard case "the shipped snippet … exit 0" was unreachable, and the list defaults were unstated. **Fixed**: rule 1 covers every job except `changes`, the aggregate and the light list; defaults stated (`--aggregate ci-ok`, `--long-lived main master develop release/**`, the rest empty).

## 3. Implementation Plan Completeness

**Status:** COMPLETE — four phases, files named, test-first order, dependencies explicit.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND → fixed

#### Important
- **I1 — Negative-content criterion without a scan (obs #7).** "No shipped line names a consumer" had no test; `tests/no-consumer-names.test.js` excludes `docs/`, and the template already names a consumer in a comment (`classify-changes.sh`, the rename note). **Fixed**: rescoped to added lines, with the scan and its result recorded in the QA report.
- **I2 — `--self-test` disabled-rule half had no mechanism.** **Fixed**: the test asserts exit 0; each rule disabled is a mutation recorded in the QA report.
- **I3 — "imports only Node built-ins" named no test.** **Fixed**: `check-ci-skip.test.js` asserts every specifier starts with `node:`, with a non-vacuity count.
- **I4 — `test:remote` / `lint:shell` criteria named no record (check 22).** **Fixed**: the PR head's `Test` and `ShellCheck` CI jobs (CI-state), and the `test:remote` result recorded in the QA report.

Control cases (check 2): the reader-search table carries a clean file, a comment and a longer message — present.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. Medium risks carry mitigations; rollback is a revert, with the guard removable alone.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 5 (all applied)

1. State rule 1's population and the list defaults (I5)
2. Rescope the consumer-name criterion to added lines with a recorded scan (I1)
3. Give `--self-test` a test and a mutation (I2)
4. Name the test for the built-in-imports criterion (I3)
5. Give the CI criteria a CI-state form and a record location (I4)

### Consider (Optional) - 2

1. Run `prettier --write` on the two new files before the first gate: `format:check` covers them.
2. All of this task's files are under `docs/**`, which this repository's `ci.docsOnly.patterns` calls docs; the merge-time docs-only rule runs `checkCommand` (`npm test`), which holds the new tests.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 8/10
- Consistency: 7/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical findings; the five Important ones were in the document's own criteria and scope and are fixed.

---

## Review Metadata

- **Reviewer:** review-task (Claude, autonomous pipeline)
- **Review Date:** 2026-11-29
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.ci-skip-exclusions-and-guard.md
- **Architecture Docs Consulted:** docs/architecture/concepts/tech-stack.md, coding-standards.md (via `prepass-axes.js`)
- **Pre-pass**: Agents B and C run inline, not as subagents — independence of that pass is lost.
