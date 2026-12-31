# Task Review Report: Task 361 - develop-bug: re-enter the verify loop after DoD gaps, and record owner-granted cycles

**Reviewed:** 2026-12-12
**reviewed_blob:** b3d06ba567f16acd3ab9d8ff496f9563cb560068
**Review Depth:** Standard
**Task Status:** Draft
**Overall Assessment:** NEEDS IMPROVEMENT

---

## Executive Summary

Task 361 clearly motivates two real gaps in `/develop-bug` (re-entering the verify loop after a `/finalise --bug` DoD-gaps verdict, and recording owner-granted verify cycles past 5), and its tracker linkage (`#1053` OPEN) and card preflight (`2 card blocks resolve`) pass. However, the document is still an unrefined draft: it is missing required sections (`Implementation Plan`, `Files Summary`, `Testing Strategy`, `Risk Assessment`, `Rollback Plan`, `Change Log`) and leaves three non-trivial architectural choices explicitly open ("to be refined at review"). Under autonomous `--defaults` execution, the pipeline halts here so the owner can settle those design choices before development begins.

**Critical Issues:** 3 🚨
**Important Issues:** 4 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 0 questions asked (autonomous `--defaults` run — halted at Step 2 for owner decisions)
**Implementation Readiness:** 4/10
**Recommendation:** NEEDS REVISION

---

## User Decisions & Clarifications

Autonomous run (`--defaults` from `/develop-next`) cannot answer open architectural choices with non-trivial trade-offs. Three design decisions are surfaced below for owner input before re-running `/review-task`:

### Decision 1 — Bug Re-entry Script Architecture & Movement Baseline
- **Open question:** Should bug re-entry live in a dedicated `skills/develop-bug/references/reenter-verify-after-finalise.sh` or as a `--bug` arm in `shared/resources/reenter-qa-after-finalise.sh`? And because a bug verify loop writes **no gate file** (so there is no gate `head:` SHA), how should code movement be measured (e.g., against the newest DoD commit or last Verify Cycle commit from the implementation report, or accepting any DoD-gaps state without a gate-head diff)?
- **Codebase context:** `evals/shared/tests/reenter-qa-refusals-parity.test.mjs` pins `shared/resources/reenter-qa-after-finalise.sh` to an exact refusal-set match with `shared/resources/develop-pipeline-resume-contract.md` and story/task SKILL.md invocations. A dedicated `reenter-verify-after-finalise.sh` avoids coupling bug-specific refusals into the story/task parity test and satisfies Success Criterion #2 ("The develop-story re-entry script is not changed for story runs") cleanly, while still reusing `advance-pipeline-lock.sh --newest-dod` and `--restore --allow-dod-gaps`.

### Decision 2 — Cycle Grants Mechanism, Lock Schema & Report Writer Boundary
- **Open question:** Should cycle grants be a new flag `advance-pipeline-lock.sh --grant-cycles N --by <owner>` writing `verify_cycle_limit` (and directly editing the implementation report heading), **or** a dedicated sibling script (`shared/resources/grant-verify-cycles.sh` / `--bug` arm on `grant-qa-cycles.sh`) following the story/task pattern where the lock helper records the grant and the verify loop writes the cycle heading when Verify Cycle `{N}` runs?
- **Codebase context:** In `develop-story`/`develop-task`, `advance-pipeline-lock.sh` is intentionally scoped to step advance/restore/halt, while `shared/resources/grant-qa-cycles.sh` is the dedicated grant writer (`qa_max_cycles`, `extra_cycles_granted`, `qa_phase`, `convergence_from_cycle`), pinned by `evals/shared/tests/qa-loop-lock-fields-parity.test.mjs`. Mutating the implementation report directly from `advance-pipeline-lock.sh` also crosses the lock-helper/report-writer boundary and interacts with `report-lint.js`.

### Decision 3 — Executed Verification of Criterion #5 (Fix-Evidence Check)
- **Open question:** Criterion #5 states: *"`/finalise --bug`'s fix-evidence check passes on a fixture that went through re-entry."* Because `shared/resources/finalise-dod-fix-evidence-prompt.md` is an Explore subagent prompt (not a deterministic CLI), should this task (a) scope Criterion #5 to deterministic checks (`develop-bug-step-5-6-verify-loop.md` mandates `#### Investigation` + `**Decision**:` on re-entered/granted cycles + `finalise-preconditions.js bug-verdict` + a structural fixture test mirroring the prompt's Step 4 check), or (b) extract a deterministic Node check that `/finalise --bug` also calls?

---

## 1. Template Structure Compliance

**Status:** ISSUES FOUND

- **Tracker linkage:** PASS — `github_issue: 1053` exists (`OPEN`), body link `[#1053](https://github.com/Gamaroff/agent-skills/issues/1053)` matches.
- **Tracker card preflight (`sync-jira-task.js --check-card`):** PASS — 2 card blocks resolve (`Summary`: 144 chars, `Success Criteria`: 769 chars; `Breaking Changes`: absent-optional). Note: 4 sentences omitted from Summary, 1 item omitted from Success Criteria (`+N more` links).
- **Relative Markdown links (`doc-links.js`):** PASS — 0 broken links.

### Issues

#### Critical
- **Missing required task sections:** The document has only 5 sections (`1. Overview`, `2. Motivation`, `3. Proposed solution (to be refined at review)`, `4. Success Criteria`, `5. Out of scope`). Required sections per the task template are missing: `## 3. Technical Background` (current vs target architecture), `## 6. Implementation Plan` (phased with file paths and risks), `## 7. Files Summary`, `## 8. Testing Strategy`, `## 10. Risk Assessment`, and `## 11. Rollback Plan`.

#### Important
- **Missing `## Change Log`:** Every task document requires an append-only `## Change Log` (`shared/resources/document-change-log.md`). Added by this review (Step 8.5).

#### Optional
- **No `risk_level:` frontmatter field** (acceptable — defaults to `standard` mode).

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND
**Hallucinations Detected:** 0

### Issues

#### Critical
- **Unresolved architectural design in `§3 Proposed solution (to be refined at review)`:** Two core mechanisms are left as open alternatives (`reenter-verify-after-finalise.sh` vs `--bug` arm in `reenter-qa-after-finalise.sh`; `advance-pipeline-lock.sh --grant-cycles` vs sibling grant helper) and the code-movement baseline without a gate file is unspecified. See Decisions 1 and 2 above.

#### Important
- **Existing prose contradictions not inventoried:** `shared/resources/develop-pipeline-resume-contract.md` explicitly asserts twice that `develop-bug` has neither grants (`:207`: "`develop-bug` has no grant prompt") nor re-entry (`:829`: "`develop-bug` has no re-entry — its verify loop does not use the step-5 lock shape"). `shared/resources/develop-pipeline-pause.md` and `shared/resources/develop-pipeline-on-stop.sh` also document/consume lock fields and must be listed in scope.
- **Hardcoded limit sites in `develop-bug-step-5-6-verify-loop.md` not inventoried:** The file hardcodes `5` in at least 6 places (`:14`, `:74`, `:92`, `:304`, `:315`, `:334`), plus `skills/develop-bug/SKILL.md:268,337`. All must read the lock's limit rather than literal `5`.
- **Parity tests affected:** `evals/shared/tests/qa-loop-lock-fields-parity.test.mjs` and `evals/shared/tests/reenter-qa-refusals-parity.test.mjs` pin lock-field spellings and refusal sets across shared docs and skills; the plan must name how they are preserved and extended.

#### Optional
- **Consumer project name in task prose:** `tinker-city` is cited in `§1` and `§2` (acceptable in `docs/tasks/`), but the plan should note that no consumer name may enter shipped skills or `shared/resources/` (`task.220` guard).

---

## 3. Implementation Plan Completeness

**Status:** GAPS FOUND

### Issues

#### Critical
- **No phased Implementation Plan or Testing Strategy:** `§3` is a 3-bullet sketch with no file-by-file change list, no test files named, no mutation proofs, and Criterion #5 references a prompt-driven agent check as if it were an executed fixture test (see Decision 3).

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND

### Issues

#### Important
- **Existing `develop-bug` verify-loop Step 5b already appends `### Iteration {N+1}` with `Re-Investigation`**, whereas `/finalise --bug` Step 4 (`finalise-dod-fix-evidence-prompt.md:91`) checks *"every iteration carries Investigation + Fix Implementation; the last carries QA Verification"*. The task should clarify whether re-entered cycles reuse Step 5b's iteration structure or need a distinct re-entry step that writes `#### Investigation` + `**Decision**:`.

---

## 5. Risk & Rollback Assessment

**Status:** GAPS FOUND

### Issues

#### Important
- **Missing Risk Assessment and Rollback Plan:** Changing `advance-pipeline-lock.sh` or `reenter-qa-after-finalise.sh` carries regression risk for `develop-story` and `develop-task` resume/parity guards; risks, mitigations, and rollback steps need to be documented before implementation.

---

## Next Steps

1. Owner settles **Decisions 1, 2, and 3** above.
2. Update `docs/tasks/task.361.develop-bug-reenter-after-dod-gaps/task.361.develop-bug-reenter-after-dod-gaps.md` with the chosen architecture and required sections (`Technical Background`, `Implementation Plan`, `Files Summary`, `Testing Strategy`, `Risk Assessment`, `Rollback Plan`).
3. Clear `halted: false` in `.claude/state/develop-next.state.json` (or re-run `/develop-task docs/tasks/task.361.develop-bug-reenter-after-dod-gaps/task.361.develop-bug-reenter-after-dod-gaps.md`) to resume from Step 2.
