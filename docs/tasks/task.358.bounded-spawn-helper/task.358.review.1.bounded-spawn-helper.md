# Task Review Report: Task 358 - Bounded spawn helper for wrapper-routed child processes

**Reviewed:** 2026-12-08
**reviewed_blob:** 2bf9f021c3ff5dde3755ceabf2035974513ea0d2
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 critical + important recommendations implemented (plus 2 optional) — 2026-12-08

---

## Executive Summary

The task is well-grounded: every line anchor in § 3 resolves to the code it names, the plan file is
concrete down to the helper's source and the guard's regex, and the shallow-clone hazard of reading
`62ddca428^` at test time is already handled in the plan. Three success criteria would not hold at
`/finalise` as written, and the helper's option rule loses the bound when a caller passes
`maxBuffer: undefined`. All four were fixed in the document.

**Critical Issues:** 0 🚨
**Important Issues:** 4 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 0 questions asked (autonomous develop-task pipeline run, develop-next; every fix below is a re-scope or a specification the document's own intent settles)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

None asked. The review ran inside the `develop-task` pipeline under `develop-next` (`--defaults`);
Step 8.5 auto-answered "apply all critical + important fixes". No finding needed a choice the
document leaves open.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Progress Tracking and References present. No placeholders.
- OKF frontmatter: `type: task`, `description`, `tags` present.
- Change Log present (1 row); a review row is added by this review.
- Sign-off: not configured (`sign-off` absent from `skills-config.yaml`) — not checked.
- Tracker: `github_issue: 1048`, body link `[#1048]` matches.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve; Summary +4, Success
  Criteria +6, Breaking Changes +2 sentences/items omitted behind the "+N more" link (information,
  not a defect).
- `doc-links.js`: 2 relative links resolve.

---

## 2. Technical Accuracy

**Status:** ACCURATE (one specification gap)
**Hallucinations Detected:** 0

Pre-pass B: `alignment: aligned`, `axes_checked`: What this repo produces, File naming, Status
lifecycle, Cross-skill resources, Plan files, Registries, Validation before commit, Do not
(`prepass-axes.js` source: `architecture`). Its four low findings are notes, not drift (CommonJS
matches the repo; `.test.mjs` under `shared/resources/tests/` is the existing convention; comments
must cite siblings by bare filename — a standing rule).

Line anchors verified (`sed -n`): `tick-in-pr.js:122`, `gh-stage.js:264`,
`ci-tree-equivalence.js:1010/1376/1570`, `finalise-delta.js:52/352`, `finding-anchors.js:229/257/322`,
`doc-link-branch.test.mjs:325`, `push-policy.test.mjs:51`, `doc-link-branch-sites-execute.test.js:46`,
`release-ci-gate.test.js:59` — each names the definition the task says it does. The pre-bug-26
`makeExec` at `git show 62ddca428^:shared/resources/tick-in-pr.js` line 124 is the unbounded
`spawnSync(cmd, args, { cwd, env, encoding: "utf8" })` the task quotes.

### Important

- **[I-1] The helper's option rule loses the bound on `maxBuffer: undefined`** (check 11, run, not
  read). § 3 Target Architecture says the bound is "filled in only when the caller set none", and the
  plan implements it as `{ maxBuffer: MAX_BUFFER, ...opts }`. A spread copies an explicit
  `undefined`: `command node -e 'console.log({maxBuffer:5,...{maxBuffer:undefined}})'` →
  `{ maxBuffer: undefined }`, and Node then applies its 1 MiB default. A caller that forwards an
  optional `maxBuffer` it never set is silently unbounded. **Fix applied:** the bound is
  `opts.maxBuffer ?? MAX_BUFFER`, written after the spread, with a Phase 1 test case for
  `{ maxBuffer: undefined }`.

### Other checks

- Check 13/20 (site list carries its search): § 3 records the population's definition and the scan,
  not a hand list. ✓
- Check 14: the task names engine *definitions* (`gh-stage.js` `makeExec`), not call sites — not
  applicable.
- Check 15 (removed literal): no test pins `makeExec`'s `spawnSync(cmd, args, { cwd, env` text
  (`grep -rln makeExec --include='*.test.*'` → none). ✓
- Check 18: `shared/resources/tests/*.test.mjs` is globbed in `package.json` `test:suite`; the new
  test is reached. ✓
- Check 25 (enumerated class): `readdirSync(shared/resources)` scans in
  `pipeline-answers-generic.test.mjs` (consumer names, `.md|.js`) will read `bounded-spawn.js`; it
  carries no consumer name. The others filter to `.md` or named prefixes. The bundler follows
  `require("./bounded-spawn.js")` siblings (`JS_SIBLING_RE`), so every skill that bundles
  `tick-in-pr.js` or `gh-stage.js` gains the copy. ✓
- Check 26/28: no fixture literals; no temp directory (plan says so). ✓
- `gh-stage.js` `makeExec` runs a literal `"gh"`, so neither the direct-call scan (literal `"git"`
  only) nor the new variable-spawn scan will see it. Migrating it is still in scope; it is held by the
  documentation criterion below, not by the guard (see I-2).

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Four phases with risk, files and checkboxes; the plan file gives the helper's source, the guard's
regex and exemption table, and the calibration and floor tests. Effort 16h is plausible for ~25 sites
plus a guard.

### Optional

- **[O-1] § 8 Guard calibration cites `git show 62ddca428^` without saying the test must not run it.**
  The plan says "inlined as a string literal. Never shell out to `git show` in the test"; the task's
  § 8 bullet read as if the test reads history. **Fix applied:** § 8 now says the pre-bug-26 text is
  inlined.
- **[O-2] Two skill scripts would gain a bundle dependency.** Moving `run-loop.mjs`
  (`loop-supervisor`) and `tracker-reconcile.js` onto the helper adds `bounded-spawn.js` to those
  skills' `references/`. That is fine, but it should be a stated choice rather than a surprise in
  `bundle`. **Fix applied:** Phase 2 names it.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

Each criterion classified as `/finalise` will.

### Important

- **[I-2] "Every wrapper definition named in § 3 calls the helper or sets `maxBuffer`" has no test
  that holds it.** § 3 names the injected `exec = execFileSync` defaults (held by `EXEC_OPTS`, not by
  the helper) and `gh-stage.js` `makeExec` (literal `"gh"`, invisible to both scans). As written it is
  a behaviour claim over a population nothing enumerates. **Fix applied:** re-scoped to a
  documentation criterion naming the six definitions in § 4 and the call each contains; the injected
  defaults are stated as held by their bounded `EXEC_OPTS` (bug 26), unchanged.
- **[I-3] Performance: "No new test file adds more than one oversized-output child per export"**
  states a bound no planned test asserts. **Fix applied:** re-scoped to a documentation criterion on
  `bounded-spawn.test.mjs` (one oversized child per export, plus the premise case).
- **[I-4] Performance: "The guard reads each file once, as today"** is a behaviour claim with no
  planned test and no numeric bound. **Fix applied:** replaced with the "no unit tests applicable"
  statement § 8 already makes (no bound is claimed).

### Optional

- **[O-3] Plan command not run (check 31).** `npm run bundle` writes in place; its safe form is
  `npm run bundle:check`, which the success criteria already require. Recorded as unrun — the bundle
  closure change is predicted in O-2.

Success criteria otherwise classify cleanly: the helper tests (behaviour, named tests), guard
calibration and population (behaviour, named tests), reason-length test (behaviour, named), the three
mutations (process criterion, recorded in the QA report — named location), `bundle:check`/`lint`
(re-run kind), CHANGELOG and guard header (documentation).

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Risks name the allowlist-growth and `process.execPath` exemption hazards with mitigations. The
exemption table is a widening of what a guard treats as safe; the plan's calibration case ("removing
the table entry turns the calibration case red") is the differential oracle check 7.1 asks for.
Rollback is per-phase and realistic.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

### Should Fix (Important) - 4 issues (all applied)

1. I-1 — `maxBuffer: opts.maxBuffer ?? MAX_BUFFER`, plus a test for `{ maxBuffer: undefined }`.
2. I-2 — re-scope the wrapper criterion to a documentation criterion over the six definitions.
3. I-3 — re-scope the oversized-child criterion to a documentation criterion on the test file.
4. I-4 — replace "reads each file once" with the not-applicable statement.

### Consider (Optional) - 3 items

1. O-1 — § 8 says the calibration text is inlined (applied).
2. O-2 — Phase 2 names the bundle-closure change for two skills (applied).
3. O-3 — `npm run bundle` unrun; `bundle:check` is the safe form and a criterion.

---

## Implementation Readiness Assessment

**Score:** 8/10

**Scoring Breakdown:**

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 9/10
- Consistency: 7/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** No critical issues; the four important ones were specification and criterion-shape
fixes, applied in this review.

---

## Next Steps

Task is ready for implementation. Follow the plan phase by phase; record the three mutations in the
QA report.

---

## Review Metadata

- **Reviewer:** review-task (Claude, develop-task pipeline Step 2)
- **Review Date:** 2026-12-08
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.358.bounded-spawn-helper/task.358.bounded-spawn-helper.md
- **Architecture Docs Consulted:** docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/coding-standards.md (pre-pass B)
- **Pre-pass:** B `aligned` (source `architecture`); C `not-implemented`
