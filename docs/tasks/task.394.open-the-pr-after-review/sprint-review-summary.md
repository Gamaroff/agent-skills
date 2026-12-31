# Sprint Review Summary - Pipelines can open the PR after the review loop

**Story/Task ID:** task.394
**Completed Date:** 2026-12-31
**Pull Request:** [#1120](https://github.com/Gamaroff/agent-skills/pull/1120)

---

## Summary

A project can now have the develop pipelines review and fix a change before its PR opens, so a clean change costs one full CI run. The default behaviour is unchanged.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A pipeline that opens a PR first merges the latest base and runs the affected tests
- [x] `pipeline.openPr: late` keeps the review loop local, then pushes once and opens the PR
- [x] A halted `late` run leaves the branch on the remote with no PR
- [x] With no new keys set, a project behaves as before
- [x] All 11 criteria are traced in the [DoD verification](./task.394.dod.1.open-the-pr-after-review.md)

### Key Features Implemented

- **`pipeline.openPr`** (`early` default, or `late`)
- **Readiness step** (`refreshBase`, `prepareCommand`, `affectedTestCommand`)
- **`/review-pr --range`**: review a branch that has no PR yet

---

## Testing & QA

- QA gate 8: PASS (100/100) after 8 cycles; 19 bugs filed and closed
- PR review: APPROVE
- CI green on the reviewed head
- Security: 101 adversarial probes, none got through

---

## Known Limitations and Future Work

- Files under the work item's directory are left out of the reviewed-tree comparison, so code added there reaches the PR unreviewed.
- An untracked file that the affected tests import can give `ready` while CI fails.
- `late` saves little where CI starts on every branch push.
