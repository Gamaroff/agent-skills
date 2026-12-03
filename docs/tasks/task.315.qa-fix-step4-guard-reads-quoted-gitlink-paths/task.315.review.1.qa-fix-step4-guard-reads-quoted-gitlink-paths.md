# Task Review Report: Task 315 - qa-fix Step 4 guard reads quoted gitlink paths

**Reviewed:** 2026-12-03
**reviewed_blob:** ba7d7228992696fcacfc5ff3eb3ad5bdb5fa8b1d
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 2 recommendations implemented — 2026-12-03

---

## Executive Summary

A small, well-measured task. Every line anchor resolves, the remedy (`-z`) is the right one, and the
NUL read was run under bash and zsh. Two Important gaps were fixed in place: the plan left open a
here-string/variable route that cannot work (bash drops NUL bytes from a command substitution), and
the backslash case named in deliverable 1 had no scenario or criterion.

**Critical Issues:** 0 🚨
**Important Issues:** 2 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (autonomous `develop-next` run; every finding had one correct fix)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None asked. Invoked by `develop-task` Step 2 in an autonomous run: output format "Comprehensive report",
Step 8.5 "apply all critical + important fixes", Step 9 "fixes complete" — all pipeline auto-answers.
Pre-pass agents B and C were not dispatched; both passes were performed inline (independence loss
recorded here).

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections present; frontmatter `type: task`, `description`, `tags` present.
- No placeholders. Sign-off not enabled. Change Log present and current after this review's rows.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve, no findings.
- `doc-links.js`: 4 relative links resolve.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (1 Important, fixed)

Anchors verified by reading the lines: `skills/qa-fix/SKILL.md:939` (`GLIST=…ls-files -s`), `:940`
(`grep -E '^160000 ' | cut -f2-`), `:942`–`:945`; `tests/qa-fix-step4-guard.test.js:480` (`gitlinkAt`),
`:506`, `:633`, `:640`, `:647`, `:661`, `:907` (listing mutant `from`). All correct.

**Check 11 — invariant run.** Scratch repository (`GIT_CONFIG_GLOBAL=/dev/null`), gitlinks at
`pkg/sé`, `pkg/a"b`, `pkg/c\d`:

- `git ls-files -s -- pkg` prints all three C-quoted (`"pkg/a\"b"`, `"pkg/c\\d"`, `"pkg/s\303\251"`) — confirms the task's problem statement.
- `git ls-files -s -z -- pkg | while IFS= read -r -d '' rec; do case … 160000\ *) …; g=${rec#*<tab>}; cd -P -- "$g"` — all three reached, under **bash and zsh**.
- `X=$(git ls-files -s -z -- pkg)` under bash: `warning: command substitution: ignored null byte in input`; records joined.

#### Important
- **The plan's here-string / temp-variable route is falsified.** Phase 2 told the developer to keep
  `GLIST=$(… -z …)` and feed the loop from the variable "if the shell keeps the NULs". Bash does not.
  - **Fix applied:** task § Target Architecture and plan Phase 2 now say: keep the existing
    `GLIST=$(git --literal-pathspecs ls-files -s -- "$p") || {…; continue; }` line unchanged as the
    could-not-look gate, and feed the loop from a second `-z` listing inside the pipe.

Checks 15 (removed literal): the only test pinning the changed literals is the listing mutant's
`from` at `tests/qa-fix-step4-guard.test.js:907`, already named. `git grep` for `160000`, `GLIST`,
`read -r g;` across `*.test.*`, `tests/`, `evals/` found no other pin of this block. Checks 18, 25,
26, 28, 31, 32: not applicable (existing test file, no new class member, fixture literals are
neutral, the existing `gitlinkAt` helper is reused, no transfer/build command, no allow-list).

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE (after fix)

Phases are specific, with files, shapes and the mutant. Effort 2h is consistent with the rubric.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (1 Important, fixed)

#### Important
- **Backslash case unheld.** Overview deliverable 1 names "a non-ASCII byte, a double quote or a
  backslash", but scenarios and success criteria covered only the first two.
  - **Fix applied:** Phase 3 and the plan add `clean-gitlink-backslash-in-name-under-dir`
    (`pkg2/c\d`); Success Criteria gains the matching functional criterion.

#### Optional
- The success criteria say "in bash and zsh"; zsh is installed on CI (`.github/workflows/test.yml`)
  and the test file runs zsh when present (`tests/qa-fix-step4-guard.test.js:414`), so the criterion
  is per-PR holdable. No change.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The guard change widens what is admitted (a clean quoted-path gitlink); the plan's refused scenario
(`gitlink-non-ascii-under-dir`, untracked file inside) is the differential case that must still refuse.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 2 (both applied)

1. Read the `-z` listing through the pipe; keep the existing listing as the could-not-look gate.
2. Add a backslash-path admitted scenario and criterion.

### Consider (Optional) - 1

1. None actionable (zsh coverage confirmed).

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; the two Important gaps had one correct fix each and are applied.

---

## Next Steps

Implement phase by phase; mutation-prove the `-z` read against the non-ASCII admitted scenario.

---

## Review Metadata

- **Reviewer:** Claude (review-task, develop-task Step 2)
- **Review Date:** 2026-12-03
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md (zsh/bash portability rules via the test file)
- **Review Duration:** (not measured)
