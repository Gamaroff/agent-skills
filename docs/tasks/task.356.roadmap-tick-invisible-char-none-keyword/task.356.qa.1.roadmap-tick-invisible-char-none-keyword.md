# QA Report: Task 356 - roadmap-tick refuses a none carrying an invisible character

**Task**: [task.356.roadmap-tick-invisible-char-none-keyword.md](./task.356.roadmap-tick-invisible-char-none-keyword.md)
**Gate File**: [task.356.gate.1.roadmap-tick-invisible-char-none-keyword.yml](./task.356.gate.1.roadmap-tick-invisible-char-none-keyword.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Testing Completed**: 2026-12-07
**Gate Status**: PASS

---

## Executive Summary

QA cycle 1 (first review) of PR #1038. The `--change-log` keyword guard now folds out Unicode format (`Cf`) characters before comparing with `none`, so `none` carrying U+200B, U+200C, U+200D, U+2060, U+00AD or U+FEFF is refused as `usage` (exit 2) before anything is read or written. All 86 engine tests pass, the four mutation proofs from task Section 8 each turn red exactly the tests the task names, and a 9-case security probe of the shipped CLI engages with no escape.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (3/3, every checkbox `[x]`)
- [x] Tests passing
- [x] Breaking changes documented (CHANGELOG "Breaking (narrow)" entry)
- [x] Code on feature branch with open PR (#1038, OPEN)

### Testing Approach

- [x] Automated Testing (unit, CLI-level)
- [x] Regression Testing
- [x] Security Review (executed probe)
- [x] Code Review (Step 3b subagent)
- [x] Mutation proofs (Step 3c)

### Review Methodology

Direct tools: a small task (3 phases, one module, no risk level set), so no parallel agents. One read-only Explore subagent ran the Step 3b diff review (dispatched 09:42:25Z, returned before 09:44:12Z; `duration_ms` 41497). The traceability mapper ran before this skill (`.summaries/qa-traceability-matrix.md`, 8 criteria).

Diff review: code review (the change set includes `shared/resources/roadmap-tick.js` and its test, which `ci.docsOnly` does not treat as docs).

Step 4b: not applicable — no runnable prose in the change set (no `SKILL.md` or `shared/resources/*.md` changed).

CI on 00c266c75969: pending

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: Engine guard | PASS | Verified | `keywordFold` at `shared/resources/roadmap-tick.js:831`; the guard at :836-840 keeps the `!== "none"` exactness; the refusal escapes each `Cf` character (:843-846) |
| Phase 2: Test H | PASS | Verified | `shared/resources/tests/roadmap-tick.test.mjs`, Test H: 7 refused values under a run and `--check`, the `\u{200B}` message form, a file named `none​` untouched, three controls |
| Phase 3: Docs, CHANGELOG, bundle | PASS | Verified | configuration.md row, CHANGELOG `(task 356)` entry, both bundled copies regenerated (`bundle:check` 0 problems) |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| Criterion | Target | Actual | Status | Evidence |
| --------- | ------ | ------ | ------ | -------- |
| F1 | `none` + U+200B/200C/200D/2060/00AD (leading, trailing, interior) → `usage`, exit 2, run and `--check`, nothing written | as targeted | PASS | Test H (committed, per PR); security probe, 8 hostile cases refused |
| F2 | plain `none` ticks with no log row; `none.md`, `hist​ory.md` tick as paths | as targeted | PASS | Test H controls, Test B |
| P1 | no performance bound claimed | — | N/A | — |
| Q1 | each Section 8 mutation turns red the tests it names, red names recorded here | 4/4 | PASS | [Mutation proofs](#mutation-proofs) below |
| Q2 | `bundle:check` clean; `validate` clean for develop-next, develop-batch | clean | PASS | `npm run bundle:check` → 129 skills, 0 problems; `npm run validate -- skills/develop-next/` ✓, `skills/develop-batch/` ✓ |
| Q3 | PR CI green on the head | pending | not yet graded | CI read once: `CI on 00c266c75969: pending`; graded at `/finalise` |
| M1 | configuration.md states invisible characters are refused | present | PASS | `docs/reference/configuration.md`, `developNext.roadmapChangeLog` row |
| M2 | CHANGELOG `[Unreleased]` entry citing `(task 356)` | present | PASS | `changelog-cites.sh` → `cites (task 356)`, rc 0 |

Criteria drift: `criteria-drift.js` → `clean` against the reviewed blob, no changed criterion.

---

## Breaking Changes Validation

### Breaking Change: a `--change-log` value that folds to `none` but is not exactly `none` is refused

Documented: Yes (CHANGELOG "Breaking (narrow)", PR body)
Migration Path Provided: Yes (write `none`, or rename the file)
Migration Tested: Yes (Test H: `none` still ticks; a path such as `hist​ory.md` still ticks)
Consumer Code Updated: N/A (no known Change Log file of that name)

**Overall Breaking Changes Assessment:** PASS

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 (in `top_issues`). One pre-existing low finding is routed to `recommendations.future`; see Code Review.

---

## NFR Assessment

### Performance — PASS
One regex replace over a short flag value. No bound claimed.

### Reliability — PASS
A refused value exits 2 before any read or write, under a run and under `--check`.

### Security — PASS

- **Status**: PASS
- **Evidence**: measured
- **Probes executed**: 9 (copied from the run record's `totals.executed`); escaped: 0
- **Boundary**: true. The guard decides whether a flag value is a keyword or a path to read and write. `probe-boundary-signals.mjs` matched `["refused","are refused"]` in the criteria.
- Probe: `security-probe.mjs --sink filename --entry 'cli:shared/resources/roadmap-tick.js' --argv '[..., "--check", "--change-log", "{input}"]' --cases-file task.356.qa.1.security.cases.json --record task.356.qa.1.security.run.json` → verdict `engages` (`hostile-rejected-legitimate-accepted`). 8 hostile cases refused (U+200B, U+200C, U+200D, U+2060, U+00AD trailing; U+FEFF leading; U+200B interior; ` NONE​ ` padded); the exact `none` accepted.

### Maintainability — PASS
One fold, defined beside the guard, with a comment naming the task. The bundled copies match the source.

---

## Code Review

Step 3b, cycle 1, whole branch diff (`origin/develop...HEAD`, 10 files). Advisory unless promoted; nothing was promoted.

**Correctness bugs (1):**
- [low/medium] `shared/resources/roadmap-tick.js:833` — CR-1: the fold deletes only `Cf`, so `none` with a non-`Cf` default-ignorable character (U+034F, U+FE0F, U+180B, U+3164, U+115F) is still read as a path, while the message and configuration say "invisible characters". → widen the fold to `\p{Default_Ignorable_Code_Point}`, or narrow the wording to "format (Cf) characters".
  - Anchor: line 833 reads `.replace(/\p{Cf}/gu, "")`, matching `line_text` (checked by hand).
  - Reproduced by QA (5d): with the shipped fold, `none͏`, `none️` and `noneㅤ` do not fold to `none` (`false` each). Control: `none​` folds to `none` (`true`).
  - Provenance (5b): the base fold (`trim().toLowerCase()`) gives the same answer for all three (`false` each), so the change did not introduce it. The task names the `Cf` class, so non-`Cf` characters are outside its scope. Classified **pre-existing**. Severity and confidence are recorded as returned. The finding goes to the gate's `recommendations.future` with a named follow-up, not to `top_issues`.

**Cleanups (0):** none.

**Boundary rule:** `boundary: true`, probed (above): `probes_executed: 9`, `escaped: 0`.

### Mutation proofs

Each mutation was made with the file tool on `shared/resources/roadmap-tick.js`. The file was snapshotted with `cp` first and restored from the snapshot, with `cmp` printing nothing. Each mutation was confirmed applied by a count before the run. After all four, the baseline is 86/86 green and `git status` matches its state before the step.

- mutation-proven: fold reverted to `trim().toLowerCase()` (the `\p{Cf}` delete removed) → `Test H — --change-log none carrying a format character …` went red (1 fail / 85 pass); Test G stayed green → covered
- mutation-proven: whitespace-only fold (`.replace(/\s/gu, "")` in place of the `\p{Cf}` delete) → `Test H — --change-log none carrying a format character …` went red (1 fail / 85 pass) → covered
- mutation-proven: refuse any value containing a `Cf` character (`|| /\p{Cf}/u.test(o.changeLog)`) → `Test H` went red on the `hist​ory.md` control (`AssertionError: hist​ory.md`) → covered
- mutation-proven: `o.changeLog !== "none"` exactness dropped → 7 red: `Test B — --change-log none still ticks with no log row (task.342 control)`, `Test H` (plain-`none` control), `F1: a consumer-shaped bug row, outstanding, no Change Log anywhere → none ticks it (task.341)`, `no Change Log in the roadmap: unset refuses, none ticks the row only, a path ticks and logs there`, `none on a roadmap that HAS a Change Log leaves the table alone`, `none on a row ticked for another PR → ticked-other, exit 1, nothing written`, `none without --change-file: re-run is already, byte-identical; --check answers would-tick-no-log then already`; Test A stayed green → covered

4 of 4 proofs `covered`.

---

## Regression Testing

`command node --test shared/resources/tests/roadmap-tick.test.mjs` → 86 tests, 86 pass, 0 fail (Tests A–G and every other roadmap-tick test unaffected). The implementation's fast gate (`ci:fast` on the CI-parity host) passed 9598, failed 0. PASS.

---

## Test Artifacts

### Files Reviewed
- `shared/resources/roadmap-tick.js`
- `shared/resources/tests/roadmap-tick.test.mjs`
- `skills/develop-next/references/roadmap-tick.js`, `skills/develop-batch/references/roadmap-tick.js`
- `docs/reference/configuration.md`, `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test shared/resources/tests/roadmap-tick.test.mjs
npm run validate -- skills/develop-next/
npm run validate -- skills/develop-batch/
npm run bundle:check
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc <task-file> --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task-file> --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.356
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1038
command node .agents/skills/qa-task/references/security-probe.mjs --sink filename --entry 'cli:shared/resources/roadmap-tick.js' ... --record task.356.qa.1.security.run.json --json
```

### Coverage Report
Not measured. The repository runs `node --test` without a coverage reporter. Coverage of the change is shown by the mutation proofs above.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. CR-1 follow-up (pre-existing): widen the fold to `\p{Default_Ignorable_Code_Point}`, or narrow "invisible characters" to "format (Cf) characters" in the message and in `docs/reference/configuration.md`.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: Every criterion QA can grade passes, with committed tests and four `covered` mutation proofs. The one review finding is pre-existing and outside the scope. CI (Q3) is graded once, at `/finalise`.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.356.qa.1.roadmap-tick-invisible-char-none-keyword.md`
**Gate File**: co-located at `task.356.gate.1.roadmap-tick-invisible-char-none-keyword.yml`
**Next Steps**: PR conformance review (develop-task Step 5c), then `/finalise`.
