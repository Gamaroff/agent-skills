# QA Report: Task 336 - develop-batch ticks inside the item PR (cycle 3)

**Task**: [task.336.develop-batch-ticks-inside-the-item-pr.md](./task.336.develop-batch-ticks-inside-the-item-pr.md)
**Gate File**: [task.336.gate.3.develop-batch-ticks-inside-the-item-pr.yml](./task.336.gate.3.develop-batch-ticks-inside-the-item-pr.yml)
**Review Date**: 2026-12-02
**Gate Status**: CONCERNS

## Executive Summary

T336-CR-5 is closed. Step 3.1 now refuses to rewrite a branch whose origin copy holds commits that are not local, and its lease is pinned. This pass ran the extracted block with a push injected between the fetch and the push. The pinned lease refused correctly. The HALT then printed a bare `--force-with-lease` recovery command, and run after a fetch, that command deleted the racer's commit. Steps 3.1a and 3.3 have the same message.

## Review Methodology

This was a refute pass over the cycle-2 delta and its combination with 3.1a and 3.3. One read-only Explore subagent ran it, on the whole branch diff, and returned in 141 s (`duration_ms` 140913). It was told to touch nothing outside its own `mktemp -d`.

The fast-gate run on fc584905b (`npm run test:remote`) failed one test. `evals/develop-batch/protocol/skill-shape.test.mjs` asserts the phrase `rebase origin/<baseBranch>`, and cycle 1 had reworded the Step 3.1 prose. The cycle-3 fix restores the phrase.

## Issues Found

### MEDIUM (1)

**T336-CR-7: the push-failure recovery commands lease bare.** All three push-failure HALTs print `git push --force-with-lease origin HEAD:<branch>`. After a refresh, that command matches whatever origin holds, so it deletes a commit pushed in flight. The 3.3 push and the 1a stale-arm push also lease bare. They are safe only because nothing refreshes the tracking ref first.

### LOW (advisory)

- The HALT's "Only on local" list included the base's commits on resume.
- The fix's resume and in-flight claims had no tests.

Both are folded into the T336-CR-7 fix.

## Structural move

This is the third cycle on Step 3.1's push. The repeat subject is `skills/develop-batch/SKILL.md`. The move is **consolidate the contract**: one stated rule, that every force-push and every printed recovery names the SHA origin is expected to hold, held by a behavioural race test at each push site rather than by another per-site patch.

## Final Assessment

**Gate Status**: CONCERNS. **Quality Score**: 90/100. **Next**: `/qa-fix` cycle 3, then QA cycle 4.
