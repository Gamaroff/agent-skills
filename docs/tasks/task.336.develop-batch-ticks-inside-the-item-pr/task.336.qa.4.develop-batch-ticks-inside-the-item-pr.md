# QA Report: Task 336 - develop-batch ticks inside the item PR (cycle 4)

**Task**: [task.336.develop-batch-ticks-inside-the-item-pr.md](./task.336.develop-batch-ticks-inside-the-item-pr.md)
**Gate File**: [task.336.gate.4.develop-batch-ticks-inside-the-item-pr.yml](./task.336.gate.4.develop-batch-ticks-inside-the-item-pr.yml)
**Review Date**: 2026-12-03
**Gate Status**: CONCERNS

## Executive Summary

T336-CR-7 is closed in the skill. Every force-push and every printed recovery names the SHA it expects. This refute pass asked whether the new race tests hold that rule, and they do not. With all three push sites reverted to a bare lease, the tests still passed. The worktree never refreshed its tracking ref after the race, so a bare lease was refused as well. Only the printed message was under test.

## Review Methodology

A refute pass over the cycle-3 delta (200 lines) in the context of the whole branch. One read-only Explore subagent ran it, using its own `mktemp -d` only, and returned in 134 s (`duration_ms` 133622). It reverted the push sites in a temporary copy and ran the tests.

## Issues Found

- **MEDIUM — T336-CR-8**: the race tests are vacuous for the push-site pin.
- **LOW — T336-CR-9**: 1a's ancestry HALT lists the base's commits as the item's own. The 3.1 fix was not carried to 1a.

## Final Assessment

**Gate Status**: CONCERNS. **Quality Score**: 90/100. **Next**: `/qa-fix` cycle 4, then QA cycle 5.
