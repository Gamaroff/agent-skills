# Bug Review — bug.27.lockctl-mkdir-not-atomic

**Reviewed:** 2026-12-11
**reviewed_blob:** 2eb513e14a14c910fbcec6225969753c9a14fce6
**Mode:** validate-and-apply (develop-bug Step 2)

## Executive Summary

```
Bug: bug.27.lockctl-mkdir-not-atomic (general)
Fix-readiness: 9/10 — READY TO FIX
Critical: 0  Important: 0  Optional: 1
Duplicate: none   Reproduces: likely   Stale source: none
Top blockers: none
```

The same session filed and reviewed this report, so this is not an independent review.

## Pre-pass

Both scans ran in-line, not as subagents: the searches were made minutes earlier, while filing.

- **Duplicate: none.** No registry row or GitHub issue names `lockctl`. Bug 21 is the same fault in a different script and is closed. Observations #218 and #223 describe this defect; neither is a bug record.
- **Reproduces: likely.** `scripts/remote-test/lockctl.sh:67` on `develop` at `bf0b7abcd` still decides ownership by `mkdir`'s exit status. On the LAN server 40 of 300 rounds had more than one winner.

## Findings by dimension

| Dimension | Score | Notes |
| --- | --- | --- |
| Completeness | 9 | Every template section is present; the frontmatter is valid |
| Reproducibility | 9 | Concrete steps, environment, frequency and measured counts. The Expected outcome is reachable: `take` already has the exit 0 and exit 10 branches |
| Classification | 10 | Major / High: CI goes red on unrelated PRs, and the real lock is affected |
| Linkage | 10 | Registry row 27 exists with status `new`; directory and filename stems match |

**Optional**: the race script is described, not included. The existing atomicity test, looped on a uutils host, reproduces the fault too.

## Next Steps

Fix it. Settle first what a lock directory with no `owner` file means, because the suggested `ln` claim changes that case.
