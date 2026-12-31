# Task Review Report: Task 361 - develop-bug: re-enter the verify loop after DoD gaps, and record owner-granted cycles

**Reviewed:** 2026-12-12
**reviewed_blob:** b8e68a840793108213c135cbcca0df04370ee96a
**Review Depth:** Standard
**Task Status:** Ready for Development
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All recommendations implemented — 2026-12-12

---

## Executive Summary

Re-review after the owner settled all three open architectural decisions from Review 1 and the task document was expanded to the full 11-section specification. Every Critical and Important finding from `task.361.review.1` is resolved: the re-entry and grant helpers are dedicated siblings in `shared/resources/` (keeping `reenter-qa-after-finalise.sh`, `grant-qa-cycles.sh`, and `advance-pipeline-lock.sh` untouched), Criterion #5 has a deterministic CLI check (`finalise-preconditions.js bug-iterations`), and all affected docs, parity suites, and `package.json` test wiring are explicitly scoped.

**Critical Issues:** 0 🚨
**Important Issues:** 0 ⚠️
**Optional Improvements:** 0 💡

**User Clarifications:** 3 questions asked and answered (owner Decisions 1–3)
**Implementation Readiness:** 9/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

### Decision 1 — Bug Re-entry Script Architecture & Movement Baseline
- **Question:** Dedicated `reenter-verify-after-finalise.sh` vs `--bug` arm in `reenter-qa-after-finalise.sh` vs no movement diff check?
- **Owner Decision:** Dedicated `shared/resources/reenter-verify-after-finalise.sh` (story/task script untouched; measures committed non-docs code movement outside `<bug-dir>` since the newest DoD commit via `ci-tree-equivalence.js`).
- **Impact:** Preserves `reenter-qa-after-finalise.sh` and `reenter-qa-refusals-parity.test.mjs` untouched; bundles cleanly into `skills/develop-bug/references/`.

### Decision 2 — Cycle Grants Mechanism & Report Writer Boundary
- **Question:** Dedicated `grant-verify-cycles.sh` vs flag on `advance-pipeline-lock.sh` vs `--bug` arm in `grant-qa-cycles.sh`?
- **Owner Decision:** Dedicated `shared/resources/grant-verify-cycles.sh` (mirrors `grant-qa-cycles.sh`; lock records `verify_cycle_limit` + `verify_cycle_grants[]` with granter; verify loop writes `(owner-granted by <owner>)` into the cycle heading when the cycle runs).
- **Impact:** Keeps `advance-pipeline-lock.sh` monotonic and clean; preserves the lock-helper / report-writer separation.

### Decision 3 — Criterion #5 Executed Verification
- **Question:** Deterministic iteration-record check in `finalise-preconditions.js` vs prose + fixture regex only?
- **Owner Decision:** Add a deterministic `bug-iterations` check to `shared/resources/finalise-preconditions.js`, wire it into `/finalise --bug`'s fix-evidence check, and test it on a re-entry fixture.
- **Impact:** Turns Criterion #5 into a verifiable, mutation-provable executed test without breaking `check` or `bug-verdict`.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 required sections present (`Overview`, `Motivation`, `Technical Background`, `Scope`, `Breaking Changes`, `Implementation Plan`, `Files Summary`, `Testing Strategy`, `Success Criteria`, `Risk Assessment`, `Rollback Plan`) plus `Change Log` and `Progress Tracking`.
- Tracker linkage: `github_issue: 1053` (`OPEN`), body link matches.
- Card preflight (`sync-jira-task.js --check-card`): verified clean.
- Relative Markdown links (`doc-links.js`): verified clean.

---

## 2. Technical Accuracy

**Status:** ACCURATE
**Hallucinations Detected:** 0

- All cited files, scripts, parity tests, and `package.json` `test:suite` wiring verified against the repository on `2026-12-12`.
- Consumer project name removed from target prose; no consumer names will enter shipped skills.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

- Four phased deliverables with concrete file paths, refusal/schema contracts, executed tests, and 3 mutation proofs.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Success Criteria map 1:1 to the four implementation phases and executed test suites.
- Stale lines in `develop-pipeline-resume-contract.md` (`:207`, `:829`) and hardcoded `5` literals in `develop-bug-step-5-6-verify-loop.md` are explicitly inventoried.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

- Medium risks (parity test sensitivity, DoD-commit baseline fallback, consumer-name guard) each have concrete mitigations; immediate and partial rollback procedures are defined.
