# Task Review Report: Task 367 - Migrate agent-skills from scripts/colab to colab-workstation skill

**Reviewed:** 2026-12-12
**reviewed_blob:** 19bc0ef3aaf4016d2eefc7268c58da08c5982613
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

---

## Decisions Log

```
Branch setup:
  - Started on: develop
  - Now on:     feature/task.367.migrate-agent-skills-to-colab-workstation
  - Base:       develop
  - Epic branch: N/A
  - Auto-skip:  false
```

---

## Executive Summary

> **Implementation Status**: ✅ All 6 recommendations (4 Important, 2 Optional) implemented — 2026-12-12

`task.367` is well-structured, fully template-compliant, and unblocked now that `task.366` (`skills/colab-workstation/`) is merged on `develop` (`6166d65bd`). Automated preflight (`card-preflight.js`, `doc-links.js`), pre-pass architecture alignment (`aligned`), and codebase scan (`not-implemented`) all pass cleanly. Four Important gaps were identified against the live codebase — most notably a missed `scripts/colab/run.sh` comment in `scripts/lib/sync-worktree.sh:2` that would fail the zero-hits grep criterion, plus clarifying offline stub verification for warm `colab:up` and aligning `skills-config.yaml` / test-literal migration details across the task and plan documents.

**Critical Issues:** 0 🚨
**Important Issues:** 4 ⚠️
**Optional Improvements:** 2 💡

**User Clarifications:** 3 questions asked and answered
**Implementation Readiness:** 8/10
**Recommendation:** NEEDS REVISION (4 small Important fixes; ready immediately once applied)

---

## User Decisions & Clarifications

**IMPORTANT**: This section documents the clarifying questions asked during review and the user's decisions. All recommendations below incorporate these decisions.

### Question Point 1: Verification, Canonical Paths & Test Layout

**Q1: Success Criteria (Performance, line 200) states "Warm `colab:up` in `agent-skills` skips bootstrap, workstation, and `agy` installs when stamps are valid." How should QA verify this?**
- **User Decision**: Offline stub test only — verify stamp-skipping (bootstrap, workstation, `agy`) in stubbed tests under `CI=true` without spinning up a live billed Colab VM.
- **Impact**: Update Success Criteria → Performance to explicitly state offline stub verification under `CI=true` (recording the result in the QA report) so QA never attempts to spin up a live billed Colab VM.

**Q2: Target Architecture (line 67) lists two paths for `as-colabrunner.sh` in docs/runbooks. Which canonical path should `docs/contributing/` and `docs/runbooks/` use?**
- **User Decision**: `.agents/skills/colab-workstation/scripts/as-colabrunner.sh` (matches consumer repos and `skills/colab-workstation/SKILL.md`).
- **Impact**: Remove the `(or skills/colab-workstation/scripts/as-colabrunner.sh)` parenthetical from Target Architecture so all docs/runbooks standardize on `.agents/skills/colab-workstation/scripts/as-colabrunner.sh`.

**Q3: Overview (line 29) mentions "(or consolidate into the skill test suite)" while Phase 2 and Files Summary keep `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js` in `tests/`. Which do you prefer?**
- **User Decision**: Keep in `tests/` and retarget — remove the `(or consolidate into the skill test suite)` parenthetical from Overview.
- **Impact**: Align Overview with Target Architecture, Phase 2, and Files Summary.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 required numbered sections are present, plus Change Log, Progress Tracking, References, and Notes.
- File naming (`task.367.migrate-agent-skills-to-colab-workstation.md`) and co-located plan (`task.367.plan.migrate-agent-skills-to-colab-workstation.md`) follow project standards.
- OKF frontmatter is complete (`id`, `title`, `type: task`, `description`, `tags`, `status: planned`, `priority: Medium`, `created`, `updated`, `estimated_effort_hours: 8`, `github_issue: 1068`).
- `card-preflight.js` passed (`ok: true`, 0 findings; 3 card blocks resolved).
- `doc-links.js` passed (`exit 0`, 0 broken links) on both task and plan files.
- GitHub Issue `#1068` verified `OPEN` (`[Task 367] Migrate agent-skills from scripts/colab to colab-workstation skill`), matching frontmatter and body link.
- Change Log is present with valid initial row (`1.0 | Initial draft | create-task`). `sign-off.enabled` is absent in `skills-config.yaml` (skipped).

### Issues

None.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND
**Hallucinations Detected:** 0

- **Pre-pass Agent B (`prepass-axes.js` source: `architecture`)**: `alignment: aligned`, `axes_checked: [libraries, patterns, contracts, security]`.
- **Pre-pass Agent C**: `implementation_status: not-implemented`, `findings: []`.
- **Prerequisite verification**: `task.366` is merged on `develop` (`6166d65bd`); `skills/colab-workstation/SKILL.md`, all 10 scripts under `skills/colab-workstation/scripts/`, and `skills/colab-workstation/tests/colab-workstation.test.js` (13 passing tests) exist on disk.
- **Line anchors & baseline counts verified**: `package.json:29-32` matches the 4 Colab scripts; `tests/test-colab-runner.test.js` has 62 passing tests; `tests/test-colab-workstation.test.js` has 41 passing tests; `CHANGELOG.md` has `## [Unreleased]` at line 5; `tests/no-consumer-names.test.js` passes (0 failures).

### Issues

#### Important

1. **Removed-literal sweep missed `scripts/lib/sync-worktree.sh:2`** (Check 15 / Check 20)
   - **Evidence**: `git grep -n 'scripts/colab' -- ':!docs/tasks/' ':!CHANGELOG.md'` matches `scripts/lib/sync-worktree.sh:2` (`# sync-worktree.sh — sourced by scripts/remote-test/run.sh and scripts/colab/run.sh.`).
   - **Impact**: Leaving that comment untouched causes Success Criterion 3 (`git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` returns 0 hits) to fail during QA. Note that `skills/colab-workstation/scripts/run.sh` uses its own bundled `sync-worktree.sh`, so `scripts/lib/sync-worktree.sh` is now sourced only by `scripts/remote-test/run.sh`.
   - **Location**: Phase 3, Files Summary (task doc and plan doc).
   - **Recommendation**: Add `scripts/lib/sync-worktree.sh` to Modified Files and Phase 3 to update its header comment (while still keeping the file itself intact for `scripts/remote-test/run.sh`).

2. **Warm `colab:up` Performance criterion does not specify offline stub verification** (Check 22)
   - **Evidence**: Section 9 (Performance, line 200) says *"Warm `colab:up` in `agent-skills` skips bootstrap, workstation, and `agy` installs when stamps are valid"* without stating that this is verified via offline stubbed tests under `CI=true`.
   - **Impact**: Automated QA could interpret this as requiring a live billed Colab VM spin-up (contradicting `AGENTS.md` guidance) or fail to locate the recorded evidence.
   - **Location**: Section 9 (Success Criteria → Performance).
   - **Recommendation**: Clarify that this is verified offline via stubbed tests under `CI=true` (with the pass result recorded in the QA report) — _Per user decision on Q1_.

3. **`skills-config.yaml` block and `installAgy: true` test interaction need explicit specification**
   - **Evidence**: The plan doc (`Phase 1`) includes `defaultRunScript: ci:fast` in the `colab:` block while the main task doc (`Scope`, `Phase 1`, `Target Architecture`) omits it. Additionally, adding `installAgy: true` to `agent-skills/skills-config.yaml` makes `dev-up.sh` default `COLAB_INSTALL_AGY=true` whenever `tests/test-colab-workstation.test.js` runs inside the repo without overriding `SKILLS_CONFIG_FILE`.
   - **Location**: Section 4 (Scope), Section 6 (Phase 1 & Phase 2), and plan doc Phase 1 & Phase 2.
   - **Recommendation**: Include `defaultRunScript: ci:fast` consistently in both task and plan docs, and explicitly note in Phase 2 that `tests/test-colab-workstation.test.js` must account for `colab.installAgy: true` from `skills-config.yaml` (either asserting the `--install-agy` path or isolating with `SKILLS_CONFIG_FILE` in tests that assert the `installAgy: false` default).

4. **Concrete old-literal list for retargeting `tests/test-colab-*.test.js`** (Check 15)
   - **Evidence**: `grep -nE 'scripts/colab|agent-skills|colab-dev' tests/test-colab-*.test.js` shows specific old literals that change under `skills/colab-workstation/scripts/`: `/var/lib/agent-skills-colab` → `/var/lib/colab-workstation-agent-skills`, `~/.cache/agent-skills-colab` → `~/.cache/colab-workstation-agent-skills`, `# BEGIN agent-skills colab-dev` / `# END agent-skills colab-dev` → `# BEGIN colab-workstation colab-dev` / `# END colab-workstation colab-dev`, plus Drive/profile.d paths (`agent-skills-colab.sh`, `.agent-skills-colab`).
   - **Location**: Section 6 (Phase 2) and plan doc Phase 2.
   - **Recommendation**: List these concrete literal migrations in Phase 2 of the plan doc so the developer has an exact checklist.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE (with Phase 2 & Phase 3 refinements above)

- Phases 0–3 are clearly sequenced with risk levels and verification commands.
- All `package.json` scripts referenced (`lint:shell`, `lint:secrets`, `format:check`, `bundle:check`, `check:generated`, `validate:all`, `test`, `eval:all`) exist and were verified in `package.json`.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (minor wording ambiguities)

### Issues

#### Optional

1. **Standardize `as-colabrunner.sh` path in docs/runbooks**
   - **Location**: Section 3 (Target Architecture, line 67).
   - **Recommendation**: Replace `.agents/skills/colab-workstation/scripts/as-colabrunner.sh (or skills/colab-workstation/scripts/as-colabrunner.sh)` with `.agents/skills/colab-workstation/scripts/as-colabrunner.sh` — _Per user decision on Q2_.

2. **Remove "(or consolidate into the skill test suite)" parenthetical from Overview**
   - **Location**: Section 1 (Overview, line 29).
   - **Recommendation**: Remove the parenthetical so Overview matches Target Architecture, Phase 2, and Files Summary — _Per user decision on Q3_.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

- High risk (`scripts/lib/sync-worktree.sh` accidental deletion), Medium risks (`~/.ssh/config` `unmanaged-host-conflict` on upgrade; silent test count drop below 62 + 41), and Low risk (stale `scripts/colab/` doc references) are all identified with actionable mitigations.
- Rollback plan (`git revert <sha>` on `develop`, < 5 minutes) is realistic and clean because `task.366` is already on `develop` in a separate commit.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

None.

### Should Fix (Important) - 4 issues

1. Add `scripts/lib/sync-worktree.sh` (header comment update only) to Phase 3 and Files Summary so `git grep -n 'scripts/colab/' -- ':!docs/tasks/' ':!CHANGELOG.md'` reaches 0 hits.
2. Update Section 9 (Performance, line 200) to specify offline stub verification under `CI=true` (recorded in the QA report) for warm `colab:up` stamp-skipping — _per Q1_.
3. Align `defaultRunScript: ci:fast` in the `skills-config.yaml` `colab:` block between the task doc and plan doc, and document the `installAgy: true` interaction with `tests/test-colab-workstation.test.js` in Phase 2.
4. Enumerate the exact parameterized literal updates in Phase 2 of the plan doc for `tests/test-colab-runner.test.js` and `tests/test-colab-workstation.test.js`.

### Consider (Optional) - 2 items

1. Standardize Target Architecture (line 67) on `.agents/skills/colab-workstation/scripts/as-colabrunner.sh` — _per Q2_.
2. Remove `(or consolidate into the skill test suite)` from Overview (line 29) — _per Q3_.

---

## Implementation Readiness Assessment

**Score:** 8/10

**Scoring Breakdown:**

- Template Compliance: 10/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:**

- ⚠️ **NEEDS REVISION**: Apply the 4 Important fixes (and 2 Optional cleanups from user decisions), then promote status to `Ready for Development`.

**Justification:** The task is well-scoped and `task.366` is already merged; applying the 4 targeted clarifications eliminates the `scripts/lib/sync-worktree.sh` grep trap, prevents live-VM ambiguity in QA, and gives the developer an exact test-migration checklist.

---

## Next Steps

1. Apply the 4 Important fixes and 2 Optional cleanups to `task.367.migrate-agent-skills-to-colab-workstation.md` and `task.367.plan.migrate-agent-skills-to-colab-workstation.md`.
2. Promote task status from `Planned` to `Ready for Development`.
3. Run `/develop-task 367` to execute the migration.

---

## Review Metadata

- **Reviewer:** Antigravity (`review-task`)
- **Review Date:** 2026-12-12
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.367.migrate-agent-skills-to-colab-workstation/task.367.migrate-agent-skills-to-colab-workstation.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md`
- **Review Duration:** ~6 minutes
