# Task Review Report: Task 339 - CI skip guard: task 324 residuals and is_docs under zsh

**Reviewed:** 2026-12-03
**reviewed_blob:** 78825bc4948f0c3018caaffb7f8d98cf20d14659
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 recommendations implemented — 2026-12-03

---

## Executive Summary

A small, well-scoped task whose anchors and measured claims hold. Three Important findings, all about the evidence the criteria ask for: the probe criterion was already met by task 324's own record, the "8 deferred cases" were miscounted in the plan, and the zsh tests' CI status was left open when CI already installs zsh. All were fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 3 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (autonomous run — develop-task Step 2, invoked by develop-next)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Autonomous pipeline run: no questions were asked. Output format "Comprehensive report", Step 8.5 "apply all critical + important fixes", and Step 9 "Yes, fixes complete" were auto-answered per `develop-pipeline-autonomous-defaults.md`. No finding needed a decision only the owner could make: each fix follows from a measurement recorded below.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Progress Tracking and References present. Frontmatter carries `type: task`, `description`, `tags`. No placeholders.
- Card preflight (`sync-jira-task.js --check-card`): "No problems found. 3 card blocks resolve".
- Change Log present and current (a review row and a status row added by this review).
- No tracker issue linked (`github_issue` absent). Autonomous run: tracker sync not offered; run `/sync-github-task` later if a card is wanted. Not counted against readiness.
- Sign-off: not enabled in `skills-config.yaml` — not checked.

## 2. Technical Accuracy

**Status:** ACCURATE
**Hallucinations Detected:** 0

Verified:
- `LIMITS` at `check-ci-skip.mjs:56` (4 entries, none names the runner); printed as `note:` lines at `:1029`.
- `PATTERN_VARS` / `PATTERN_KEY_ANY_CASE` / `PATTERN_KEY` / `MISSPELT` at `:618-622`; `named` at `:730`; refusals at `:731-734`; workflow-level check at `:752-757`.
- `is_docs()` at `github-actions/classify-changes.sh:74` and `bitbucket-pipelines/classify-changes.sh:44`.
- Check 11 (invariant), run at review:
  `zsh -c 'source classify-changes.sh; is_docs "$p"'` → code for `apps/web/README.md`, `contest/a.md`, `docs/*`, `$(touch PWNED).md`; bash → docs for all four; `zsh -c 'emulate sh; source …'` → docs for all four, and `scripts/README.md` → code in every shell. No `PWNED` file created. The task's § 3 table holds.
- Check 15 (removed literals): the `MISSPELT` text is unchanged; it is only given to fewer keys. Tests pinning it (`check-ci-skip.test.js:634-659`, "spelt in any case but upper, as a key at any env: level") use `docs_patterns` / `Code_Patterns` in env: maps, which still get `MISSPELT`. The `with: DOCS_PATTERNS` case (`:614-617`) is upper case and still refused as "outside an env: mapping". No pinned test breaks.
- Check 18: no new test files; `docs/examples/ci/*/*.test.js` is in `test:suite`.
- Check 31: the named commands exist (`.agents/skills/finalise/references/security-probe-plan.mjs`, `npm run lint:shell`).
- Relative links: `doc-links.js` — 3 resolve.

### Issues

#### Important
- **The probe criterion was already met (check 10).** Task 324's run record (`task.324.dod.1.security.run.json`) reads `reproduced: 0` on both `is_docs` entries, with `overblocked: 4` on each. The 8 deferred zsh cases are the `overblocked` count. "0 reproduced" passes with no change at all. **Fixed:** Phase 3 and the Quality criterion now require 0 overblocked and 0 reproduced, and say why.

## 3. Implementation Plan Completeness

**Status:** COMPLETE (after fix)

#### Important
- **The deferred-case list was miscounted.** The plan named "the 8 deferred inputs (… four named …, plus the hostile four)". The DoD (`task.324.dod.1.*.md:85`) and the run record say the 8 cases are 4 inputs × 2 templates. **Fixed:** task Phase 3 and the plan name the 4 inputs and state the 8 as 4 × 2.

#### Optional
- **"`env:` map" was left for develop to define.** **Fixed:** Phase 1 now says the map is the value of an `env` key, found by passing the parent key down, so a sibling step's, a `container:`'s or a service's `env:` still refuses a lower-case key.

## 4. Consistency & Completeness

**Status:** CONSISTENT (after fix)

#### Important
- **The zsh criterion's CI status was left open (check 4, CI platform).** The plan said to "say whether CI ran it; if CI has no zsh, the local run is the evidence". CI installs zsh (`.github/workflows/test.yml`, "Install awk variants and zsh"), and `tests/ci-tool-skips.test.js` fails a zsh skip under `CI=true`. **Fixed:** the plan and task now say CI runs the zsh block and the skip probe must be one that test finds (`command -v zsh`).

Success criteria classified the way `/finalise` will: behaviour criteria each name their test (`check-ci-skip.test.js`, the zsh tests, the parity test); "LIMITS and the runbook state…" is a documentation criterion; the probe and mutation records name the QA report; "PR head's `Test` and `ShellCheck` jobs pass" is a CI-state criterion; CHANGELOG is a documentation criterion. None can only be met after merge.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Risks rated Low with mitigations; rollback is a revert. The `env:`-only change narrows a refusal (a guard exemption, review-task Step 7 check 1): its differential oracle is the Phase 1 test that a lower-case key in a sibling step's `env:` is still refused, plus the unchanged container/with: refusal tests. Adequate.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 3 issues (all applied)

1. Probe criterion names `overblocked`, not only `reproduced`.
2. Deferred cases stated as 4 inputs × 2 templates.
3. zsh tests run on CI; skip probe visible to `ci-tool-skips`.

### Consider (Optional) - 1 item (applied)

1. Define the `env:` map by its parent key.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 9/10
- Implementation Clarity: 8/10
- Consistency: 7/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; every claim checked held, and the three evidence gaps were fixed in the document.

---

## Next Steps

1. Follow the three phases in order; record each mutation in the QA report.
2. Run `npm run lint:shell` after Phase 3.

---

## Review Metadata

- **Reviewer:** Claude (review-task, autonomous within develop-task Step 2)
- **Review Date:** 2026-12-03
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.ci-skip-guard-residuals-and-zsh.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md, source-tree.md (always-load)
- **Pre-pass:** Agents B and C not dispatched — both passes performed inline (independence loss recorded: the anchor, invariant and pin checks above were run by the reviewer, not a separate agent)
