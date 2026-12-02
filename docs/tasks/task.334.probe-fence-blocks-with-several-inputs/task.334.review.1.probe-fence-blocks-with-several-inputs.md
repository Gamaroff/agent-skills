# Task Review Report: Task 334 - Probe fenced blocks that take several inputs

**Reviewed:** 2026-12-02
**reviewed_blob:** a6bf6080c9e2206ea52c9a36a79bd38023102036
**Review Depth:** Standard
**Task Status:** Planned → Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 4 recommendations implemented — 2026-12-02

---

## Executive Summary

The task is well scoped and its anchors into `security-probe.mjs` resolve. Three plan details would
have failed at develop or finalise: the placeholder pattern missed a third of the shipped placeholder
lines, one success criterion promised an exit code the decline path cannot produce, and the
review-story probe's benign case could not be accepted without a fixture the plan did not describe.
All three are fixed in the task and plan.

**Critical Issues:** 0 🚨
**Important Issues:** 3 ⚠️
**Optional Improvements:** 1 💡

**User Clarifications:** 0 questions asked (autonomous pipeline run — develop-task Step 2)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

Run inside the `develop-task` pipeline (`--defaults`, dispatched by `/develop-next`). Output format:
Comprehensive report (auto). Step 8.5: apply all critical + important fixes (auto). Step 9: fixes
complete (auto). No question point needed a human: each finding had one fix the code settles.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking and References present. OKF `type: task`
  and `description` present.
- Tracker linkage: `github_issue: 967`, body link `[#967]` matches.
- Card preflight: `No problems found. 3 card blocks resolve`.
- `doc-links.js`: 1 relative link resolves.
- Sign-off: not configured (`sign-off` absent from `skills-config.yaml`) — not checked.
- Change Log: present, current for `planned`.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND (fixed)
**Hallucinations Detected:** 0

Anchors verified (`sed -n`): `security-probe.mjs:4467` is `block.replaceAll(slot, …)`; `:5162` is
`"--slot": "slot"`; `:1983-1995` is the `bad-slot` validation; `:2315` is the slot-presence check;
`:1969` is `base.slot = slot` (also `:1991`); `:4040` is the `fence entry form` section heading
(`extractFencedBlock` itself is `:4061`). `security-probe-plan.mjs` has no `slot` handling
(`grep -n slot` → nothing) and `planArgvAllowed` is at `:136`. The review-story Step 10 status-push
block (`skills/review-story/SKILL.md`, Step 10 Jira path) holds both placeholders the task names.

### Important

- **Placeholder pattern misses real placeholder lines (check 11, run).** The plan's
  `/^\s*NAME="(\{.*\})"\s*$/gm` was run over the 108 distinct `NAME="{` lines in
  `skills/*/SKILL.md` and `shared/resources/*.md`
  (`git ls-files 'skills/*/SKILL.md' 'shared/resources/*.md' | xargs grep -hE '[A-Za-z_][A-Za-z0-9_]*="\{' | sort -u`):
  it missed **36**. Shapes missed: a trailing comment (`CL="{roadmapChangeLog}"   # …`), several
  assignments on one line (develop-next's `ROADMAP="{roadmapPath}"; ITEM="{id}"; …`), a
  single-quoted value (`DETAIL='{detail}'`), a suffixed value (`AC_RECORD="{document-directory}/…"`).
  An unbound placeholder in any of them would slip past the decline and hit the block's HALT — the
  exact misleading verdict the task exists to remove.
  **Fix applied:** the unanchored pattern
  `/(?<![A-Za-z0-9_])([A-Za-z_][A-Za-z0-9_]*)=(?:"(\{[^"]*)"|'(\{[^']*)')/g` misses **0** of the 108
  and leaves the calibration line (`X="${HOME}"; for f in {a,b}; …; echo "{not an assignment}"`)
  legal; nested braces (`STEM="{story.{P}.{E}.{S} | task.{id}}"`) still match. § 3, Phase 2's
  calibration case, § 8 (a new mutation: anchoring turns red) and the plan updated.

- **`bad-bind` "exits 2" unreachable for one refusal (check 10).** A token absent from the block is
  known only after the block is read, inside the spec. That path is `decline()`, which ends in
  verdict `unverifiable` and `main` exits 1 (`return result.verdict === "engages" ? 0 : 1`) — as
  `bad-slot`'s "does not appear in the block" does today. **Fix applied:** argument-shape refusals
  exit 2 at the CLI; the absent-token refusal is a `bad-bind` decline; `unbound-placeholder` stated
  as a decline (verdict `unverifiable`). SC rewritten.

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND (fixed)

### Important

- **The review-story probe's benign case could not be accepted (check 10).** `runFenceCase` runs the
  block with `cwd` = the case directory. The block does `[ -f "$STORY_FILE_PATH" ]` and then
  `node .agents/skills/sync-jira-story/scripts/sync-jira-story.js …`, a relative path that does not
  exist in a case directory, so every benign case would score `rejected`. The plan's "stub `node` on
  PATH" cannot be expressed: a case's `fixture.env` is static JSON and cannot name the case
  directory (`caseShellEnv` spreads it before `ghIsolatedPath`). **Fix applied:** `fixture.files`
  writes the story file and plants a stub at the block's own relative path that prints its argv;
  benign and hostile inputs and their `expected` output are now stated.

### Optional

- `estimated_effort_hours: 4` is consistent with 3 phases and low risk. No change.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Tests land in `shared/resources/tests/security-probe.test.mjs`, already reached by the runner.
- No test enumerates the probe's decline reasons against the `probe-boundary-rule.md` table
  (`git grep -ln bad-slot` over tests: `security-probe.test.mjs`, `security-probe-eslint.test.mjs`,
  both asserting single reasons). The docs edit is additive.
- No literal is removed (check 15 n/a). No fixture literal matches a banned name (check 26).
- Criteria name their record: mutation results "in the QA report with the test name".

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

The medium risk (pattern misfire) is now pinned by calibration cases in both directions, and the
measurement is recorded in § 3 with its command.

---

## Summary of Recommendations

### Should Fix (Important) - 3 issues — all applied

1. Unanchored placeholder pattern, measured over the shipped lines.
2. Split `bad-bind` into CLI exit 2 and a decline.
3. Make the review-story probe's benign case reachable through `fixture.files`.

### Consider (Optional) - 1 item

1. `extractFencedBlock` is at `:4061`; `:4040` is its section heading (the task cites the section,
   so left as is).

---

## Technical Accuracy — pre-pass

The Phase 1.5 pre-pass subagents were **not dispatched**; both axes were checked inline (independent
review did not run). Architecture alignment: the change is inside one shared engine and its docs,
matching `docs/architecture/concepts/source-tree.md`'s placement of shared engines under
`shared/resources/`. Codebase scan: `--bind`, `bad-bind` and `unbound-placeholder` appear nowhere in
`shared/resources` — not implemented.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 10/10
- Technical Accuracy: 7/10
- Implementation Clarity: 8/10
- Consistency: 9/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT** — no critical issues; the three important ones are fixed
in the task and plan.

---

## Review Metadata

- **Reviewer:** review-task (develop-task Step 2, autonomous)
- **Review Date:** 2026-12-02
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.334.probe-fence-blocks-with-several-inputs/task.334.probe-fence-blocks-with-several-inputs.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/source-tree.md`
