# QA Report — Cycle 1: task.361 (`develop-bug-reenter-after-dod-gaps`)

**Date:** 2026-12-12
**PR:** [#1070](https://github.com/Gamaroff/agent-skills/pull/1070)
**Reviewed HEAD:** `b435cb9922bca971e5a4295637d328e0045a3f08`
**Gate Decision:** **PASS** (96/100)

---

## 1. Success Criteria Verification

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | `reenter-verify-after-finalise.sh` lowers `current_step` 7 → 5, records `verify_reentry` (`dod_file`), refuses `dod-not-gaps` and `no-code-moved` | ✅ PASS | `shared/resources/reenter-verify-after-finalise.sh`; `reenter-verify-after-finalise.test.sh` (16/16 pass) |
| 2 | `reenter-qa-after-finalise.sh`, `grant-qa-cycles.sh`, `advance-pipeline-lock.sh` unchanged; existing parity tests green | ✅ PASS | `git diff origin/develop...HEAD` empty on all three files; `reenter-qa-after-finalise.test.sh` (85/85), `reenter-qa-refusals-parity.test.mjs`, `qa-loop-lock-fields-parity.test.mjs` pass |
| 3 | `grant-verify-cycles.sh` raises `verify_cycle_limit`, records `verify_cycle_grants[]`, survives resume; loop reads limit & stamps `(owner-granted by <owner>)` | ✅ PASS | `shared/resources/grant-verify-cycles.sh`; `grant-verify-cycles.test.sh` (10/10 pass); `skills/develop-bug/tests/develop-bug.test.js` (46/46 pass) |
| 4 | Without a grant, `verify_cycle_limit` defaults to 5 and loop halts at 5 | ✅ PASS | `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`; `grant-verify-cycles.test.sh` + `develop-bug.test.js` |
| 5 | Verify loop mandates `Investigation`/`Re-Investigation`, `Fix Implementation`, and `Decision` on re-entered/granted cycles; `finalise-preconditions.js bug-iterations` passes/fails deterministically | ✅ PASS | `shared/resources/finalise-preconditions.js`; `shared/resources/tests/finalise-bug-iterations.test.mjs` (6/6 pass) |
| 6 | Packaging, lint, formatting, `CHANGELOG.md` `(task 361)`, 3 mutation proofs | ✅ PASS | `npm run bundle:check` (129 skills, 0 problems), `npm run lint:shell` (166 scripts, clean), `npm run format:check` (clean), `CHANGELOG.md` `[Unreleased]` cites `(task 361)` |

---

## 2. Adversarial Code Review Findings & Resolution

An independent read-only review of PR #1070 initially returned `CONCERNS (90/100)` with 3 actionable items, all fixed and verified in `35425c079`:

1. **`[medium]` `shared/resources/finalise-preconditions.js`** — `stripInlineCode` did not strip double-backticked inline code, `isTemplatePlaceholder` could flag URL path params like `/api/bugs/{id}`, and `hasSubstantiveSectionBody` counted empty fenced code blocks as substantive. **Fixed** in `35425c079` with unit tests in `finalise-bug-iterations.test.mjs`.
2. **`[low]` `skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`** — Qualified `(owner-granted by {owner})` heading suffix on a matching entry existing in `.verify_cycle_grants` (omitted / noted as re-entry when `N > 5` comes from DoD-gaps re-entry without a grant). **Fixed** in `35425c079`.
3. **`[low]` `shared/resources/grant-verify-cycles.sh`** — Tightened `read_limit` to reject `0` and leading-zero strings (`0*`), falling back to `5` with a warning so octal arithmetic cannot fail on corrupted lock files. **Fixed** in `35425c079`.

All 3 findings are resolved; 0 open findings remain.

---

## 3. Mutation Proofs

1. **Mutant 1 (`reenter-verify-after-finalise.sh` `dod-not-gaps` guard removed):**
   - `bash shared/resources/reenter-verify-after-finalise.test.sh` → **RED** (`14 passed, 2 failed`: `newest DoD accepted`, `co-located task bug DoD isolation`).
   - Restored → **16 passed, 0 failed**.
2. **Mutant 2 (`grant-verify-cycles.sh` never-lower guard disabled):**
   - `bash shared/resources/grant-verify-cycles.test.sh` → **RED** (`9 passed, 1 failed`: `never-lower guard`).
   - Restored → **10 passed, 0 failed**.
3. **Mutant 3 (`finalise-preconditions.js` `bugIterations` `Decision` check disabled):**
   - `node --test shared/resources/tests/finalise-bug-iterations.test.mjs` → **RED** (`5 passed, 1 failed`: `fails when an iteration omits **Decision**:`).
   - Restored → **6 passed, 0 failed**.

---

## 4. NFR Validation

- **Security:** PASS — All `jq` mutations use `--arg`/`--argjson` (no shell interpolation), atomic `mktemp + mv` writes, pre-write refusals consume nothing, no consumer project names leaked.
- **Reliability:** PASS — Fail-closed code-movement classification on missing/untracked DoD history; co-located task/story bug DoDs isolated from parent DoDs.
- **Maintainability:** PASS — Dedicated scripts mirror `reenter-qa-after-finalise.sh` and `grant-qa-cycles.sh` without destabilizing story/task parity tests; `shellcheck` clean across all 166 scripts.
