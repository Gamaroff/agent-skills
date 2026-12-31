# QA Report: Task 372 - review-bug stale pre-pass diffs the files a bug names (cycle 3)

**Task**: [task.372.review-bug-stale-pre-pass-diffs-named-files.md](./task.372.review-bug-stale-pre-pass-diffs-named-files.md)
**Gate File**: [task.372.gate.3.review-bug-stale-pre-pass-diffs-named-files.yml](./task.372.gate.3.review-bug-stale-pre-pass-diffs-named-files.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-15
**Testing Completed**: 2026-12-15
**Gate Status**: PASS

---

## Re-Review Context

| Finding | Severity | Fix (commit `b370edc6c`) | Status |
| --- | --- | --- | --- |
| T372-QA-4: named files reached git as pathspecs | medium | `GIT_LITERAL_PATHSPECS=1` set once in the engine's `git()` helper | ✅ FIXED |
| T372-QA-5: the `--follow` add lookup could take another document's add | medium | Explicit walk: newest add of the path, then back through a rename only when the source carries the same bug id (`resolveBugMode`) | ✅ FIXED |

## New Findings This Cycle

One cleanup, no bugs. CR-1 (low, cleanup): one `git diff-tree` per listed commit (N+1). It is the same item gate 1 and gate 2 carried in `recommendations.future`, so it stays there. Scope: 10 files changed since gate 2's head, 96 KB of diff.

---

## Executive Summary

The cycle 2 fixes hold. Each guard was reverted in a scratch worktree, and its named test went red. The identity rule is tested in both directions: a same-id rename is followed, while another bug's file and a reused path are not. The scoped review found no bugs. The security probe still engages at this head.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Review Methodology

- Direct tools, scoped re-review (cycle 3).
- Re-review scope: files changed since gate 2 (head ed73411093a7; 10 files) — default. `SAFETY_REPROBE=false`: clause 1 is false, gate 2's security was PASS, and neither finding was on a safety axis.
- Diff review: code review. One Explore subagent, dispatched 2026-12-15T13:55:24Z, `duration_ms` 54022. Anchors were checked with `finding-anchors.js` (`ok`).
- CI on b370edc6cdf9: pending.
- Step 4b: not applicable — no runnable prose in this cycle's change set.

---

## Implementation Verification

All 12 phases were verified in earlier cycles. This cycle changed the engine's baseline lookup and its git environment, the tests, the bundled copy and the CHANGELOG entry.

## Success Criteria Verification

| Criterion | Evidence | Status |
| --- | --- | --- |
| SC1: commits since filing that changed named files are listed | `bug-moved-since.test.mjs` "moved", plus the new identity and glob tests; live run on bug.28: `moved`, baseline = its add commit `62ac735db`, 2 commits | PASS |
| SC3: named files are exact tracked files, never patterns | "a named file holding glob characters matches only itself" (control included) | PASS |
| Remaining criteria | Unchanged since gate 2 (PASS) | PASS |

`criteria-drift.js`: clean (reviewed-blob). `changelog-cites.sh task.372`: cites (task 372). `quick_validate.py skills/review-bug`: ✓.

---

## Code Review

**Correctness bugs (0):** none.

**Cleanups (1):**
- `shared/resources/bug-moved-since.js:308` — every listed commit triggers one more `git diff-tree` process (an N+1 pattern) → return each commit's files from the single `git log` call. Already carried in `recommendations.future`.

Mutation spot checks, run in a scratch worktree at `b370edc6c` (the reviewer had returned, and nothing else was reading the tree):

- mutation-proven: rename followed regardless of bug id → "a bug filed over another bug's file is not that bug" → covered
- mutation-proven: renames never followed (`R` status never matched) → "a bug moved after filing keeps its filing commit", "a task bug renamed within its id keeps its filing commit" → covered
- mutation-proven: oldest add taken (`--reverse`, first line) → "a bug filed at a path an earlier document held takes its own add" → covered
- mutation-proven: `GIT_LITERAL_PATHSPECS` set to 0 → "a named file holding glob characters matches only itself" → covered

Boundary: true. `--head` was probed with the cli form and `task.372.qa.3.security.cases.json` (the cycle 2 cases): 27 executed, 0 reproduced, 0 escaped, verdict `engages`. Run record: `task.372.qa.3.security.run.json`. Boundary signals: `["never"]`.

---

## NFR Assessment

- **Security — PASS.** Evidence: measured. Probes executed: 27, escaped 0.
- **Performance — PASS.** The rename walk is capped at 32 hops.
- **Reliability — PASS.** An identity that cannot be proven stops the walk at the later commit, so the listed range only ever narrows.
- **Maintainability — PASS.** Identity comes from `resolveBugMode` (doc-id chokepoint 14/14).

---

## Test Artifacts

### Test Commands Executed

```bash
TMPDIR=/tmp command node --test shared/resources/tests/bug-moved-since.test.mjs   # 23/23, in the scratch worktree baseline
command node shared/resources/bug-moved-since.js --file docs/bugs/bug.28.*/bug.28.*.md --json   # moved, add-commit baseline
command node .agents/skills/qa-task/references/security-probe.mjs --sink git-ref-name --entry 'cli:shared/resources/bug-moved-since.js' ...   # 27 executed, engages
command node .agents/skills/qa-task/references/criteria-drift.js --doc <task> --base-from-review develop --json   # clean
```

Before this cycle, qa-fix ran the LAN gate (`CI=true npm run test:remote`) at the fix tree: 9962 tests, 0 failed, 3 skipped.

---

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Next Steps**: Step 5c `/review-pr`.
