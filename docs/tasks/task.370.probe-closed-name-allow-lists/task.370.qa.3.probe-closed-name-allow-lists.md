# QA Report: Task 370 - Probe closed name allow-lists with their own cases (cycle 3)

**Task**: [task.370.probe-closed-name-allow-lists.md](./task.370.probe-closed-name-allow-lists.md)
**Gate File**: [task.370.gate.3.probe-closed-name-allow-lists.yml](./task.370.gate.3.probe-closed-name-allow-lists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Gate Status**: PASS

---

## Executive Summary

This is a scoped re-review of `47afdeaa6`. Both cycle-2 findings are fixed, and QA's mutation proof shows the T370-CR-2 fix is `covered`. The review found two low findings, both confirmed, and no high or medium.

**Overall Assessment**: PASS (2 open low findings)
**Deployment Recommendation**: APPROVED

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T370-CR-2 (medium): relative cases path outside the repo recorded as repo-relative | ✅ FIXED | The path is derived from `resolve(casesFile)`; the mutation proof below is `covered` |
| T370-CR-3 (low): §3.3 `count` described as cases run | ✅ FIXED | Now "how many cases the file holds" |

## New Findings This Cycle

- **[low]** `shared/resources/security-probe.mjs:5126` ⚠️ unverified anchor (text-mismatch): with a symlinked repo root, an in-repo cases file is recorded with an absolute path (T370-CR-4)
- **[low]** `shared/resources/probe-boundary-rule.md:179`: the rule does not say that `executed` counts (case, shell) runs (T370-CR-5)

---

## Testing Scope

### Review Methodology

Direct tools, plus one Explore reviewer. It was dispatched at 22:08:52Z and reported back after 50939 ms (`duration_ms` in its completion notice).

Re-review scope: files changed since gate 2 (head 5a6412b174cb; 12 files) — default

Diff review: code review

CI on 47afdeaa6eff: pending

---

## Implementation Verification

| Phase | Status | Notes |
| --- | --- | --- |
| Phase 1: engine | PASS | T370-CR-4 (low) is open |
| Phase 2: rule and citations | PASS | T370-CR-5 (low) is open |
| Phase 3: fixture and end-to-end test | PASS | Unchanged |

---

## Success Criteria Verification

`criteria-drift.js`: `clean` (base: reviewed-blob). `changelog-cites.sh task.370`: `cites (task 370)`. The criteria verification from cycle 1 stands; this cycle's changes touch only the path branch and one sentence of the rule.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

### LOW Severity Issues (2)

**T370-CR-4: a symlinked repo root makes an in-repo cases file read as absolute.** Reproduced in a scratch directory (`real/repo/t/x.json`, `link -> real`, cwd `link/repo`):

```
repro   (symlinked root, relative file): /tmp/claude-1000/s/111894324404/scratchpad/cr31.KC4vWe/real/repo/t/x.json
control (real root, relative file)     : t/x.json
```

The recorded path still names the right file, absolutely. The skills pass `--repo-root "$(git rev-parse --show-toplevel)"`, which is a physical path, so the shipped call sites are not affected. Provenance: new on this branch.

**T370-CR-5: the `executed` wording in §3.3.** For a shell form, `executed` counts (case, shell) runs. The cycle-1 measurement on `agent-names.cases.json` was 46 cases and 92 executed.

---

## NFR Assessment

### Security — PASS
- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- boundary: false; `boundary_signals: ["never"]` (SC4's "never under .claude/state/" is a file-location rule, not an input gate).

### Performance — PASS
### Reliability — PASS
### Maintainability — PASS

---

## Code Review

**Correctness bugs (2):**
- [low/high] `shared/resources/security-probe.mjs:5126` ⚠️ unverified anchor (text-mismatch; the quoted line is at :5124): `platform-variance:` symlinked root → absolute path. **Gate: T370-CR-4** (reproduced above)
- [low/medium] `shared/resources/probe-boundary-rule.md:179`: the `executed` counting is not stated. **Gate: T370-CR-5** (confirmed by the 46/92 measurement)

**Cleanups (1):**
- `shared/resources/tests/security-probe.test.mjs:11250` ⚠️ unverified anchor (text-mismatch; the quoted line is at :11256): test comments still say an outside path "keeps the path it was given". Advisory; recorded in `recommendations.future`.

mutation-proven: casesSourceFor `let path = file` reverted to `let path = casesFile` → "cases source: a cases-file run records its path, the sha256 of the bytes it parsed, and its count" → covered (pass 0 / fail 1; restored with `cp`, `cmp` clean, baseline 7/7)

---

## Test Artifacts

```bash
command node --test --test-name-pattern='cases source|reason detail|record entry|closed allow-list' shared/resources/tests/security-probe.test.mjs   # 7/7
CI=true npm run test:remote   # ci:fast on the LAN server: 9933 pass / 0 fail (qa-fix cycle 2)
```

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: The loop's route classifier decides whether these two lows get a fix cycle or are deferred.
