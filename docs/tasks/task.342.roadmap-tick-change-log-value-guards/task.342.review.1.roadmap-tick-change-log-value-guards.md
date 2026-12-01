# Task Review Report: Task 342 - roadmap-tick refuses a .git log path and a mis-cased none

**Reviewed:** 2026-12-01
**reviewed_blob:** 49c4be0c45bcd460ae38ba28833fd8717edf59ff
**Review Depth:** Standard
**Task Status:** planned (promoted to ready-for-development by this review)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 8 recommendations implemented — 2026-12-01

---

## Executive Summary

A small, well-evidenced task. Every line anchor resolves. The plan's two guards and all five § 8
mutations were run in a scratch probe, and each mutation is caught by the input the task names. The
gaps are in how three success criteria will be graded at finalise, not in the design.

**Critical Issues:** 0 🚨
**Important Issues:** 3 ⚠️
**Optional Improvements:** 5 💡

**User Clarifications:** 4 questions asked and answered
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

**Q1: Output format.** Decision: comprehensive report.

**Q2: Branch.** Decision: a new feature branch off `develop`. It was created as
`feature/task.342.roadmap-tick-change-log-value-guards` at `develop` `6ea8fb675` with `git checkout -b`,
not through `/create-branch`. The name follows the Gitflow convention `/create-branch` uses.

**Q3: SC Q2 runs `npm run validate` bare, and bare it exits 1.** Decision: name the two skills that
bundle `roadmap-tick.js` (`skills/develop-next`, `skills/develop-batch`).

**Q4: Gitignored and submodule log paths.** These also produce a log row git will not stage, but there
`git add` fails loudly. Decision: list them Out of Scope and narrow the Outcome sentence to the two
values this task guards.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking and References are present. No placeholders.
- OKF: `type: task`, `description` and `tags` are present.
- Sign-off: not configured in `skills-config.yaml`, so not checked.
- Change Log: present and current for `planned`.
- Tracker: `github_issue: 987` is an open issue titled `[Task 342] …`. The body link matches.
- Card preflight (`sync-jira-task.js --check-card`): exit 0, 3 card blocks resolve. The `+N more`
  counts are 4 summary sentences, 4 criteria and 2 breaking changes.
- Links (`doc-links.js`): 1 relative link, which resolves.

---

## 2. Technical Accuracy

**Status:** ACCURATE
**Hallucinations Detected:** 0

**Pre-pass, run inline.** The two Explore pre-pass agents were not dispatched. Explore subagents hung
three times in an earlier session, and this task is small. Both passes were done in-line, so this
review has no independent second read.
- Architecture (B): `source: architecture`. Axes checked: Cross-skill resources (the `shared/resources/`
  source and `npm run bundle`) and Validation before commit. Result: `aligned`.
- Codebase (C): `not-implemented`. The probe in § 3 of the task reproduces today's behaviour.

**Verified:**
- Anchors: `:668`/`:669` (empty-value refusal), `:670` (`noLog`), `:712` (containment `if`), `:823`
  (`realish`) and `:834` (`inside`) all resolve. So do the call-site witnesses `develop-next/SKILL.md:177`,
  `:450` and `:1015`, and `develop-batch/SKILL.md:672`.
- **Invariant probe (check 11).** The planned segment check and each § 8 mutation were re-implemented
  and run over a scratch tree with `.git/info`, `sub/.git`, `.GIT`, `.github`, `git` and a `logs → .git`
  symlink. Results:
  - The plan's check matches all four `.git` cases and none of the three controls.
  - `abs` in place of `realish(abs)` misses only `logs/history.md`.
  - Dropping the lower-casing misses only `.GIT/h.md`.
  - A prefix match also hits `.github/history.md` and `.gitignore-notes.md`.
  - The keyword test is true for `NONE`, `None` and `nOnE`, and false for `none` and `" none"`.
  - So every mutation is caught by the input the task names.
- Pattern pins (check 15). `git grep` for `roadmapChangeLog|roadmap-tick` in the test trees found
  six suites. Only `roadmap-tick.test.mjs` exercises the keyword, and the others pass lower-case
  `none` or a path. No test pins the header reason list or the configuration row.
- Test reach (check 18): `shared/resources/tests/*.test.mjs` is in the `test:suite` glob.

### Issues

#### Important
- **SC Q2 cannot pass as written (check 31).** Running `npm run validate` exits 1 with
  `Usage: python quick_validate.py <skill_directory>`. Fixed per Q3.

#### Optional
- **The call-site witness list has no search beside it (check 20).**
  `git grep -nE '(roadmapChangeLog|\$CL|CHANGE_LOG)[^|]*\bnone\b|""\|none\)' -- 'skills/*/SKILL.md' 'shared/resources/*.md' 'shared/resources/*.js'`
  also finds `develop-next/SKILL.md:754`, the merge-refusal arm. That arm runs only once a tick
  commit is recorded, so the engine has already refused `NONE`. The "no call-site change" decision
  holds. Add the line and the grep.
- **The header comment edit is conditional, but the condition is met.** `roadmap-tick.js:80` lists the
  `usage` reasons. Make the edit definite.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE (two gaps fixed)

#### Optional
- **CHANGELOG `[Unreleased]` is empty.** It is line 5, and line 7 is `[v0.72.0]`. "Match the file's
  current sections" has no section to match. Use `### Changed`, since § 5 calls this breaking.
- **`.GIT/h.md` throws EEXIST on a case-insensitive filesystem**, because `sandbox()` has already made
  `.git`. CI is Linux, so this does not block, but the plan now says so.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

#### Important
- **SC Q1 cannot be graded as the tests are structured.** The plan puts all `.git` cases and their
  controls in one `test()`, and the `none` control inside the `NONE` test. Four different mutations
  would turn the same test red, so "turns red only the test it names" cannot hold. Fix: one test per
  mutation target. Those are the keyword refusal, the keyword control, the direct and nested `.git`
  paths, `.GIT`, the symlink, and the prefix controls.
- **SC Q3 names no record location.** `npm run test:remote` runs on the LAN server, and finalise needs
  committed evidence. Fix: grade it on the PR's CI run being green (a CI-state criterion), and record
  the `CI=true npm run test:remote` result in the QA report.

#### Optional
- **The Outcome overclaims.** "Every `--change-log` value is either acted on as documented or refused"
  is not true of a gitignored or submodule path. Narrowed per Q4, with an Out of Scope bullet.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The risks are rated appropriately and the two guards are independent, so partial rollback is real.
The new guard narrows what is accepted and exempts nothing, so no differential oracle is needed.

---

## Summary of Recommendations

### Should Fix (Important) - 3
1. Q1: split the tests so each mutation reddens one named test.
2. Q2: `npm run validate -- skills/develop-next` and `-- skills/develop-batch`.
3. Q3: grade on the PR's CI being green, and record the `test:remote` result in the QA report.

### Consider (Optional) - 5
1. Record the witness grep and add `develop-next/SKILL.md:754`.
2. Make the header-comment edit (`roadmap-tick.js:80`) definite in the phases and Files Summary.
3. CHANGELOG: create `### Changed` under `[Unreleased]`.
4. Note in the plan that `.GIT` only works on a case-sensitive filesystem.
5. Narrow the Outcome sentence and list gitignored and submodule paths as Out of Scope.

---

## Implementation Readiness Assessment

**Score:** 9/10

- Template Compliance: 10/10
- Technical Accuracy: 10/10
- Implementation Clarity: 9/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ READY TO IMPLEMENT

**Justification:** There are no critical findings, and the design was verified by running it. The three
Important findings were all grading gaps, and each is now fixed in the document.

---

## Review Metadata

- **Reviewer:** review-task (Claude)
- **Review Date:** 2026-12-01
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.342.roadmap-tick-change-log-value-guards/task.342.roadmap-tick-change-log-value-guards.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md`
- **Independent review:** none. The pre-pass ran inline (see § 2).
