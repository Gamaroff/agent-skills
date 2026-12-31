# QA Report: Task 347 - Task 326's waived residual is closed (cycle 3)

**Task**: [task.347.task-326-waived-residual.md](./task.347.task-326-waived-residual.md)
**Gate File**: [task.347.gate.3.task-326-waived-residual.yml](./task.347.gate.3.task-326-waived-residual.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-07
**Gate Status**: CONCERNS

---

## Executive Summary

The cycle-2 fix admitted `--- !!map` / `--- &root` through a token grammar for node properties, and that grammar let two shapes through. Both gave the defaults silently again (the T326-CR-701 class):

- a flow node written against its property
- a file indented whole under a properties-only marker

There is also one inaccurate CHANGELOG sentence, and one edge of the grammar. The cycle-2 doc findings are fixed.

**Overall Assessment**: CONCERNS (2 MEDIUM, 2 LOW)
**Deployment Recommendation**: BLOCKED until T347-CR-301 and T347-CR-302 are fixed

---

## Re-Review Context

| Previous issue | Status | Evidence |
| --- | --- | --- |
| T347-CR-201: `--- !!map` / `--- &a` refused | ✅ FIXED (but see CR-301, CR-302) | Controls on 3 paths; mutation-proven |
| T347-CR-202: developNext "as before" claim | ✅ FIXED | CHANGELOG reworded |
| T347-CR-203: CHANGELOG example already refused | ✅ FIXED | Example carries a second key |

### Review Methodology

Direct tools. The code review was scoped to the cycle-2 fix diff (`e2b9de60b..HEAD`, 411 lines) and run by one Explore subagent (`duration_ms` 106480). It probed with `yaml@2.9.0`, origin/develop, cycle 1 and HEAD.

Re-review scope: the cycle-2 fix diff (cycle 3 re-reviews what the last fix changed).

CI on 52377ac02: not read this cycle (the fix commit will be gated before push)

---

## New Findings This Cycle

- **[medium]** `shared/resources/ci-tree-equivalence.js:515`: property tokens match flow indicators. `--- !!map{…}` and `--- &r{…}` are skipped and give the defaults. (T347-CR-301)
- **[medium]** `shared/resources/ci-tree-equivalence.js:532`: a skipped marker row is still the indent reference, so a file indented whole under `--- !!map` gives the defaults. (T347-CR-302)
- **[low]** `CHANGELOG.md:50`: "already refused as not a mapping" is false on the pipeline path. (T347-CR-303)
- **[low]** `shared/resources/ci-tree-equivalence.js:515`: an NBSP inside an anchor name is refused, although yaml reads it. (T347-CR-304)

### Reproduction

| Input | develop | cycle 1 | HEAD (52377ac02) |
| --- | --- | --- | --- |
| `--- !!map{"pipeline":{…eager}}` / `other: 1` | batched (silent) | refused | batched (silent) |
| `--- &r{"ci":{…enabled: false}}` / `other: 1` | enabled=true (silent) | refused | enabled=true (silent) |
| `--- !!map` / `  pipeline:` indented whole | refused | refused | batched (silent) |
| `--- {pipeline: …}` alone (pipeline path) | batched (silent) | refused | refused |

The develop and HEAD columns are QA's own runs: the base engine (`db55d1657`, scratch copy) and HEAD. The cycle-1 column is from the code reviewer's run.

---

## Loop note

This is the third cycle in a row with a finding in the marker grammar's boundary:

- cycle 1: the finalise path
- cycle 2: valid YAML refused
- cycle 3: the token grammar admits nodes

That is the narrowing-residue shape, so the fix should narrow the contract rather than patch it: replace the token grammar with an allow-list of root properties and refuse everything else.

---

## Success Criteria Verification

| Criterion | Status | Evidence |
| --- | --- | --- |
| F1: every ❌ row refused | CONCERNS | Refused, but T347-CR-301 admits two shapes of the class |
| F2: bare `---`, `...`, `--- # comment` read as today | PASS | Controls |
| F3: `1. <!-- c` closed with decision | PASS | bug.24 |
| Q1–Q3 | PASS | ci:fast 9633/0 at 52377ac02 |
| M1: corpus, no changed answer | PASS | No tracked YAML has these shapes |
| M2: CHANGELOG | CONCERNS | T347-CR-303 |
| M3: configuration.md | PASS | Present |

Criteria drift: clean.

---

## NFR Assessment

- Security: PASS (measured, 45 probes)
- Reliability: CONCERNS (T347-CR-301, T347-CR-302)
- Performance: PASS
- Maintainability: PASS

---

## Code Review

**Correctness bugs (4):** CR-1 → T347-CR-301, CR-2 → T347-CR-302, CR-3 → T347-CR-303, CR-4 → T347-CR-304. All four were reproduced by QA.

**Cleanups (0)**

---

## Final Assessment

**Gate Status**: CONCERNS · **Quality Score**: 80/100 · **Deployment**: BLOCKED until T347-CR-301 and T347-CR-302 are fixed.
