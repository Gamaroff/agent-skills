---
id: task.361
title: "develop-bug: re-enter the verify loop after DoD gaps, and record owner-granted cycles"
type: task
description: "Give develop-bug a supported way back from a /finalise --bug gaps verdict into the verify loop, and a recorded way for the owner to grant verify cycles past the 5-cycle limit, instead of the hand-run recovery a consumer bug run needed."
tags: [develop-bug, finalise, verify-loop, pipeline-lock, observation]
category: refactoring
status: draft
priority: Medium
created: 2026-12-09
updated: 2026-12-12
completed_date:
assignee:
estimated_effort_hours: 8
github_issue: 1053
---

# Technical Task: develop-bug re-entry after DoD gaps, and owner-granted cycles

**Status:** Draft
**GitHub Issue**: [#1053](https://github.com/Gamaroff/agent-skills/issues/1053)

---

## 1. Overview

`/develop-bug` has no supported path for two situations that a consumer run (tinker-city bug.199,
PR #1460, 2026-12-08) hit one after the other:

1. **`/finalise --bug` answers gaps, and the fix needs more code.** develop-story has
   `references/reenter-qa-after-finalise.sh` for this. develop-bug ships no counterpart. The
   develop-story script cannot stand in: it refuses a bug folder with `no-gate`, because
   `qa-cycle.sh` finds no gate file, and the develop-bug verify loop never writes one.
2. **The owner wants more verify cycles than the limit of 5.** The loop HALTs at cycle 5. There is
   no recorded way to grant cycle 6, 7 and so on. The run must work out for itself how to number the
   extra cycles, where to record the grant, and how to keep the lock and the implementation report
   consistent.

**Scope**: `skills/develop-bug/` (the verify-loop and step-7 references, the lock helper, a new
re-entry script or a bug arm in a shared one), its contract tests, bundled copies, CHANGELOG.

**Origin**: tinker-city bug.199. Its implementation report, Verify Cycle 5 to 8, records the
hand-run recovery.

---

## 2. Motivation

### What the consumer run had to do by hand

- **Re-entry.** DoD 1 returned gaps. The owner approved a rewrite. The run restored the lock to
  step 7 with `advance-pipeline-lock.sh --restore --allow-dod-gaps` and ran verify cycle 5 in place,
  outside the verify-loop reference. The report records it as: "develop-bug ships no
  `reenter-qa-after-finalise.sh`, and the develop-story copy refuses a bug folder with `no-gate`".
- **Cycle grants.** Cycle 5 hit the limit and HALTed. The owner granted cycles 6 and 7, and then
  cycle 8 with a scope decision: fix one finding and accept another as a stated limit. Each grant
  was recorded only as free text in the cycle heading ("owner-granted"). Nothing checks it, and the
  lock does not know about it.
- **Iteration records drifted.** `/finalise --bug`'s fix-evidence agent then found that iterations
  6 to 9 in the bug report had no Investigation section, and iteration 8 had no Decision line. The
  hand-run cycles skipped the parts of the verify-loop reference that write them. The gap was fixed
  during finalise as a docs-only change.

### Why it matters

Every bug whose DoD finds a real code gap goes through this path. A hand-run recovery skips steps.
Here it skipped the iteration records, and it could as easily skip the fast gate or the
tracker comment. A cycle grant that lives only in prose cannot be audited, and a resume after
compaction cannot see it.

---

## 3. Proposed solution (to be refined at review)

1. **A bug re-entry path.** Either `skills/develop-bug/references/reenter-verify-after-finalise.sh`,
   or a `--bug` arm in the develop-story script that takes the verdict from the newest
   implementation report (the same basis `finalise-preconditions.js` uses for a bug), not from a
   gate. It moves the lock from step 7 back to the verify loop. It records the DoD file whose gaps
   caused the re-entry. It refuses when the newest DoD file is not a gaps verdict.
2. **Recorded cycle grants.** The lock gets a field for granted cycles, for example
   `verify_cycle_limit` (default 5), with an `advance-pipeline-lock.sh --grant-cycles N --by <owner>`
   writer. The verify-loop reference reads the limit from the lock. The implementation report's cycle
   heading names the grant, written by the same helper. A resume sees the grant.
3. **Iteration records on every cycle.** Re-entered and granted cycles go through the same
   verify-loop steps that write `### Iteration N` with its Investigation and Decision lines. That
   way finalise's fix-evidence check cannot find them missing.

---

## 4. Success Criteria

- [ ] A bug run whose `/finalise --bug` returns gaps can re-enter the verify loop through one
      documented command. The command refuses when the newest DoD is not a gaps verdict. An executed
      test proves both.
- [ ] The develop-story re-entry script is not changed for story runs. Its existing tests stay green.
- [ ] An owner grant raises the cycle limit in the lock, with the granter recorded. The loop runs up
      to the new limit and HALTs after it. An executed test proves this.
- [ ] Without a grant, the loop still HALTs at cycle 5. An executed test proves this.
- [ ] A re-entered cycle writes its bug-report iteration with Investigation and Decision lines.
      `/finalise --bug`'s fix-evidence check passes on a fixture that went through re-entry.
- [ ] Bundled copies are regenerated, and a CHANGELOG entry is added.

---

## 5. Out of scope

- Changing the default limit of 5.
- develop-story and develop-task cycle grants. Note them as a follow-up if the same field fits.

---

<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|---|---|---|---|
| 2026-12-09 | 1.0 | Initial draft — cut from consumer bug.199 hand-run recovery | create-task |
| 2026-12-12 | 1.1 | Review: NEEDS REVISION (4/10) — missing required sections (Implementation Plan, Files Summary, Testing Strategy, Risk Assessment, Rollback Plan) and 3 open architectural decisions (`task.361.review.1.develop-bug-reenter-after-dod-gaps.md`); status kept Draft | review-task |
<!-- change-log-end -->
