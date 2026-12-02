# Task Review Report: Task 338 - red-first.js lists subtests declared after a runtime t.skip()

**Reviewed:** 2026-12-02
**reviewed_blob:** cbbd89c6657c71b0bdf6028ae2103b9325e36971
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 2 recommendations implemented — 2026-12-02

---

## Executive Summary

A small, well-scoped fix with a working reproduction and an exact plan. Every code anchor resolves, the reproduction was re-run and still lists nothing, and the planned test and mutation hold the change. Two small fixes were applied to the document: the reproduction command lacked `--out`, and the Performance criterion stated no bound and named no test.

**Critical Issues:** 0 🚨
**Important Issues:** 1 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (autonomous run inside `/develop-task` Step 2, invoked by `/develop-next`)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

No questions were needed. The run is autonomous (`/develop-task --defaults`): output format = Comprehensive report, Step 8.5 = apply all critical + important fixes, Step 9 = fixes complete. No finding needed a choice the document did not already settle.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Progress Tracking, References and Notes present. No placeholders.
- OKF frontmatter: `type: task`, `description`, `tags` present.
- Tracker: `github_issue: 977` exists (OPEN); body link `[#977](…/issues/977)` matches.
- Card preflight (`sync-jira-task.js --check-card`): exit 0, 3 card blocks resolve.
- Change Log present and current (initial draft + issue creation); sign-off not enabled.
- Relative links (`doc-links.js`): 3 resolve.

## 2. Technical Accuracy

**Status:** ACCURATE — hallucinations detected: 0

Anchors checked by reading the lines (`sed -n`):

| Citation | Holds |
| --- | --- |
| `shared/resources/red-first.js:592` | `const unseen = l.directive && l.childless;` ✅ |
| `shared/resources/red-first.js:443` | `childless: i === 0 \|\| out[i - 1].depth <= l.depth,` ✅ |
| `shared/resources/mutation-proving.md:575` | `subtests never ran, is listed even when the merge base has one of the same name,` ✅ |
| `shared/resources/tests/red-first.test.mjs:709` | the skipped-describe real-node TAP test ✅ |

**Invariant run (check 11).** The reproduction was run on node v26.14.0. The head's TAP is `    ok 1 - c` then `ok 1 - rs # SKIP`, as the task says, and `red-first.js tap … --out n.json` exits 0 with `n.json` = `[]`. The defect is real on the current tree.

**Outcome reachability (check 10).** With `unseen = Boolean(l.directive)`, the `rs # SKIP` line is never subtracted; `resultOf` on an ok line gives `green`, so `[{file, name: "rs", result: "green"}]` is the branch that fires. The child `c` is subtracted against the base (`n <= baseCount`), as § 3 says.

**Other prose sites (check 20).** `git grep -n 'with no children\|reports no children' -- shared/resources skills/*/SKILL.md` finds `red-first.js:26`, `:27`, `:365`, `:589` and `mutation-proving.md:574`. `:26` and `:365` describe which suite lines `readTap` treats as entries, which the task keeps out of scope; `:27`, `:589` and `mutation-proving.md:574–575` are the three the plan rewrites. Complete.

**Removed literal (check 15).** `git grep` of `directive && l.childless`, `reports no children` and `with no children` over `*.test.*`, `tests/**`, `evals/**`: 0 hits. Tests that name `mutation-proving.md` (`red-first.test.mjs`, `mutation-proving-pointers-parity.test.mjs`, `finalise-dod-prompt-contract.test.mjs`) read fenced blocks or pointers, not this sentence.

**Test reach (check 18).** `shared/resources/tests/*.test.mjs` is in `package.json`'s `test:suite` glob. **Temp dirs (check 28).** `tapTree` and `scratch` clean up through `t.after`. **Prettier (check 30).** The changed code files are `.js` / `.mjs` outside `.prettierignore`.

### Issues

#### Optional
- **Reproduction command omits `--out`.** `tap` refuses a call without it (exit 2, `usage`). **Fixed:** the command now carries `--out n.json`, with the re-run recorded.

## 3. Implementation Plan Completeness

**Status:** COMPLETE. Two phases, exact files, exact before/after code, test code supplied, mutation named. Effort 2h is consistent with the rubric.

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (1, fixed)

#### Important
- **Performance criterion holds neither way (obs #206).** "No measurable change: the change is one boolean condition" states no numeric bound and names no test, so finalise would send it down the behaviour path and fail it. **Fixed:** rescoped to an explicit "Not applicable — no performance criterion and no performance test" line, finalise's "no unit tests applicable" kind.

Other criteria: the reproduction criterion is held by the new test; the mutation criterion names its record (the QA report); `npm run test:remote`, `bundle:check` and `prettier --check` are re-runnable commands.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. The change widens what is listed (never narrows), so the failure direction is over-listing, which the task accepts and explains. Rollback is a revert plus `npm run bundle`.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 1
1. Rescope the Performance criterion to not applicable. ✅ applied

### Consider (Optional) - 1
1. Add `--out` to the reproduction command. ✅ applied

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 10/10
- Consistency: 9/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ READY TO IMPLEMENT

**Justification:** The defect reproduces on the current tree, the plan's change makes the stated outcome the branch that fires, and every prose site is covered.

---

## Review Metadata

- **Reviewer:** Claude (review-task, inside `/develop-task` Step 2)
- **Review Date:** 2026-12-02
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.338.red-first-runtime-skip-subtests/task.338.red-first-runtime-skip-subtests.md
- **Architecture Docs Consulted:** docs/architecture/concepts/coding-standards.md, tech-stack.md, source-tree.md (via always-load)
- **Pre-pass:** Agents B and C not dispatched — the task touches one engine and one test file; both axes were checked inline (anchors, repro run, prose-site grep). Independent pre-pass review did not run.
