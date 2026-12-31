# QA Report: Task 370 - Probe closed name allow-lists with their own cases (cycle 2)

**Task**: [task.370.probe-closed-name-allow-lists.md](./task.370.probe-closed-name-allow-lists.md)
**Gate File**: [task.370.gate.2.probe-closed-name-allow-lists.yml](./task.370.gate.2.probe-closed-name-allow-lists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Gate Status**: CONCERNS

---

## Executive Summary

Cycle 2 is a full-diff refute pass over PR #1077 at `5a6412b17`. The cycle-1 fix (T370-CR-1) holds, and QA's own mutation proof shows it is `covered`. The refute reviewer found one medium correctness bug in the same function, and QA reproduced it with controls: a relative cases path that resolves outside the repository is recorded as if it were repo-relative. The reviewer also found a low mismatch between the §3.3 wording and the `count` field.

**Overall Assessment**: CONCERNS
**Deployment Recommendation**: CONDITIONAL (fix T370-CR-2)

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T370-CR-1 (low): `..name/` directory recorded with an absolute path | ✅ FIXED | `isWithin` containment at `5a6412b17`. Mutation proof below is `covered` |

## New Findings This Cycle

- **[medium]** `shared/resources/security-probe.mjs:5115`: a relative `--cases-file` outside `repoRoot` keeps the caller's string, so it reads as a repo-relative path → record the resolved absolute path (T370-CR-2)
- **[low]** `shared/resources/probe-boundary-rule.md:178`: §3.3 says `cases_source.count` "shows how many cases ran", but it is the size of the source → reword (T370-CR-3)

---

## Testing Scope

### Review Methodology

Direct tools, plus one Explore reviewer for the cycle-2 refute pass. The reviewer was dispatched at about 21:38Z and reported back after 105674 ms (`duration_ms` in its completion notice).

Re-review scope: whole branch diff (`origin/develop...HEAD`, 25 files) — cycle 2 refute pass, SAFETY_REPROBE=false (clause 1: false; prior gate security PASS)

Diff review: code review (the change set includes `.mjs` code)

CI on 5a6412b174cb: pending

Step 4b: not applicable to the cycle-1 delta (no fenced bash changed). The cycle-1 report covers the branch's prose blocks; this cycle changed no prose.

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: engine records cases_source / reason_detail | CONCERNS | T370-CR-2 (path for an outside relative file) |
| Phase 2: rule §3.3 and citations | CONCERNS | T370-CR-3 (count wording) |
| Phase 3: fixture + end-to-end test | PASS | Fixture engages (cycle 1); unchanged |

**Overall Phase Completion**: 3/3 implemented; 2 phases carry open findings

---

## Success Criteria Verification

Criteria text is unchanged since review: `criteria-drift.js` reports `clean` (base: reviewed-blob). The cycle-1 verification of all 9 criteria stands for the unchanged code. The cycle-1 fix touches only `casesSourceFor`'s path branch, which the "cases source" test now holds on both sides.

CHANGELOG: `changelog-cites.sh task.370` → `cites (task 370)`.

---

## Issues Found

### MEDIUM Severity Issues (1)

**T370-CR-2: relative cases path outside the repository reads as repo-relative**
- **Severity**: MEDIUM (reviewer: medium / confidence high, unchanged)
- **Origin**: code-review, reproduced by QA
- **Observation and reproduction** (cwd a scratch directory outside the repository):

```
repro  (relative, cwd outside repo): tests/fixtures/probe/agent-names.cases.json
control(absolute, outside repo)    : /tmp/claude-1000/s/111894324404/scratchpad/cr1.Fntg00/tests/fixtures/probe/agent-names.cases.json
control(in repo)                   : tests/fixtures/probe/agent-names.cases.json
```

  The outside file and the in-repo file record the same `path`.
- **Provenance**: `casesSourceFor` does not exist on `origin/develop` (`grep -c` → 0), so the finding is new to this branch.
- **Recommendation**: record `resolve(casesFile)` when the file is outside the root, and add a test with cwd ≠ repoRoot. Bug report: none filed. The finding goes straight into the fix loop through the gate.

### LOW Severity Issues (1)

- T370-CR-3: §3.3 wording of `cases_source.count` (see New Findings).

**Total Issues**: HIGH: 0, MEDIUM: 1, LOW: 1

---

## NFR Assessment

### Security — PASS
- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- boundary: false. `boundary_signals: ["never"]`. The signal is SC4's "never under .claude/state/", which is a rule about a file location, not an input gate. Candidates: `casesSourceFor` (a recorder) and `withCasesSource` (chooses message text). Neither refuses input.

### Performance — PASS
Not applicable: the task sets no bound.

### Reliability — PASS
Legacy records load (test). Verdict, reason and controlKey are unchanged.

### Maintainability — PASS
Rule stated once. Bundle in sync (`bundle:check`: 130 skills, 0 problems).

---

## Code Review

**Correctness bugs (3):**
- [medium/high] `shared/resources/security-probe.mjs:5115`: a relative cases path outside repoRoot is recorded unchanged and reads as repo-relative → record the resolved absolute path. **Gate: T370-CR-2** (reproduced above)
- [low/medium] `shared/resources/security-probe.mjs:5241`: `cases_source` is not part of `controlKey`, and `onReplace` fires only when argv differs, so a corpus run and a cases-file run of one control replace each other silently → warn when `cases_source` kind or sha256 changes. Advisory, not reproduced. Routed to `recommendations.future`: a re-run replacing its control's entry is the record's intended behaviour, and only the missing warning is in question.
- [low/high] `shared/resources/probe-boundary-rule.md:178`: `count` is described as cases run but is the source size → reword. **Gate: T370-CR-3** (confirmed against `casesSourceFor`: `count: Array.isArray(cases) ? cases.length : null`)

**Cleanups (0)**

Anchor check (`finding-anchors.js --rev HEAD`): `ok` for all three findings.

mutation-proven: casesSourceFor containment reverted to `!relative(root, file).startsWith("..")` → "cases source: a cases-file run records its path, the sha256 of the bytes it parsed, and its count" → covered (pass 0 / fail 1; restored with `cp` from the snapshot, `cmp` clean, baseline 6/6)

---

## Test Artifacts

### Test Commands Executed

```bash
command node --test --test-name-pattern='cases source|reason detail|record entry' shared/resources/tests/security-probe.test.mjs   # 6/6
command node --test shared/resources/tests/security-probe.test.mjs   # 357 pass / 0 fail (qa-fix cycle 1)
CI=true npm run test:remote   # ci:fast on the LAN server: 9933 pass / 0 fail, TEST_EXIT=0 (qa-fix cycle 1)
```

---

## Final Assessment

**Gate Status**: CONCERNS
**Quality Score**: 90/100
**Deployment Recommendation**: CONDITIONAL. Fix T370-CR-2. T370-CR-3 is a one-line rewording.

**Next Steps**: `/qa-fix` cycle 2 for T370-CR-2 and T370-CR-3.
