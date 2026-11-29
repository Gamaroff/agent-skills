---
type: qa-report
task: task.323
cycle: 2
gate: FAIL
head: be48a8376297e7ce6fd6fd872f7ea465d5e584ff
updated: 2026-11-29
---

# QA Report — Task 323, Cycle 2 (refute pass)

**Gate:** FAIL (60/100) · **Head:** `be48a8376` (local; PR #978 remote head `62645f535`, push deferred) · **Gate file:** [task.323.gate.2.pipeline-inputs-and-loads-have-a-check.yml](task.323.gate.2.pipeline-inputs-and-loads-have-a-check.yml)

## Summary

Cycle 1 fixed T323-QA-1 (pause times compared as moments) and T323-QA-3 (a no-`at` mark no longer writes null). This cycle was a full-diff refute pass, and it found that the T323-QA-1 fix broke the task's own recovery rule. A lock with an unreadable pause time now refuses every load and never recovers (T323-QA-4, high). The two cycle 1 fixes together also refuse, once, the load that clears a no-`at` mark (T323-QA-5, medium). T323-QA-2 is still open for the owner.

## Review Methodology

- Re-review trigger: gate 1 CONCERNS with 3 issues; code moved since gate 1's head.
- Code review: one read-only Explore subagent over the full branch diff (4,492 lines, 58 files, generated `references/` copies and `docs/tasks/` excluded), with the refute-pass brief. Dispatched 10:53:34Z, returned 10:55:23Z. All three anchors `ok` (`finding-anchors.js`, rev `be48a8376`).
- `CI_SUMMARY=CI on be48a8376297: head mismatch (PR head 62645f535059)` — the push is deferred, so CI has not run on this head. The fast gate result is recorded under Testing.
- Boundary signals: `probe-boundary-signals.mjs` matched none. No new boundary this cycle.
- CHANGELOG: `changelog-cites.sh task.323` → cites.
- Step 4b: no new fenced blocks this cycle.

## Findings

| ID | Severity | Origin | Reproduced | Status |
| --- | --- | --- | --- | --- |
| T323-QA-4 | high | CR-1 | yes, by execution | open |
| T323-QA-5 | medium | CR-2 | yes, by execution | open |
| T323-QA-2 | medium | re-measured | diff vs merge base | open (owner) |
| T323-QA-6 | low | CR-3 | n/a (test gap) | open |

### T323-QA-4 — an unreadable pause blocks every load permanently

Reproduction (scratch locks, `check --name finalise` then `loaded --name finalise`, twice, one second apart):

| `last_pause_at` | load 1 | load 2 |
| --- | --- | --- |
| `null` | not-recorded | not-recorded |
| `"soon"` | not-recorded | not-recorded |

`clear_pause` returns early when `paused` is not an object, and `restore_lock` keeps `last_pause_at`, so no writer ever replaces the bad value. The task's §10 risk table says a `not-recorded` answer is cleared by one more load; with this state it is not. `last_pause_at: null` is exactly what `clear_pause` wrote at `7d5fd74e8` on this branch.

The live pipeline lock carries neither `last_pause_at` nor `paused`, so this run's Step 7 and Step 8 checks are not affected.

### T323-QA-5 — the load that clears a no-`at` mark is refused

Reproduction: `{"current_step":7,"paused":{"step":7,"reason":"precompact"}}`, then check + loaded twice:

| load | reason | `last_pause_at` | record `at` |
| --- | --- | --- | --- |
| 1 | not-recorded | 10:52:54Z | 10:52:54Z |
| 2 | recorded | 10:52:54Z | 10:52:55Z |

The stamp and the record land in the same whole second, and `judgeLoaded` requires strictly later. Recovery takes a second load, so it is not permanent, but it contradicts the clear's own comment.

### T323-QA-2 — criterion reworded with no approver (re-measured)

Measured this cycle against the merge base, not carried from cycle 1:

```
< - [ ] The existing cases of `qa-narrowing-offer-wiring.test.mjs` pass unchanged
> - [ ] The existing cases of `qa-narrowing-offer-wiring.test.mjs` keep their outcomes. Their globs now come from `skill…
```

`criteria-drift.js --base-from-review develop` → `{reason: clean, base: review-commit, changed: []}`. The engine's answer is recorded in the gate as it reported it; the diff above is the evidence it misses.

## Mutation proofs (record criterion: each lock change reverted alone turns a named test red)

Run in a detached scratch worktree at `be48a8376`; baseline 251/251 lock tests. Each mutation was reverted before the next, and the file was `cmp`-clean against its snapshot at the end.

| Change | Mutation | Red tests |
| --- | --- | --- |
| 1. `clear_pause` keeps the pause time | `.last_pause_at = (.paused.at // (now \| floor \| todate)) \| del(.paused)` → `del(.paused)` | `[bash]`/`[zsh] t323: clear_pause keeps last_pause_at`; `[bash]`/`[zsh] t323: no-at mark stamps the clear time` (247/251); node #13 "check, a pause, the pause cleared → not-recorded (last_pause_at kept)"; node #14 "a pause, then check while the mark is set → recorded; mark gone, snapshot consumed" |
| 2. `restore_lock` drops `skill_loads` | `.paused, .waiting_on, .skill_loads)` → `.paused, .waiting_on)` | `[bash]`/`[zsh] t323: restore drops skill_loads` (249/251); node #18 "check, a halt, --restore → not-recorded" |
| 3. The finalise hold drops the finalise record | `jq 'del(.skill_loads.finalise)'` → `jq '.'` | `[bash]`/`[zsh] t323: gaps hold drops the finalise record` (249/251); node #19 "check finalise, then a hold on a DoD with gaps → not-recorded" |

Result: covered, all three.

## Testing

- Targeted: 80/80 node (`skill-resolution.test.mjs` and peers), 251/251 lock tests.
- Fast gate for this head (`CI=true npm run test:remote`, ci:fast on .249, load 2.7 at start): `GATE_EXIT=0`, 9,169 pass, 0 fail; tmp-leak ratchet ok. This also settles cycle 1's three gate attempts as load, not code: the same commit is green on a quiet server.
- The suite is green while T323-QA-4 and T323-QA-5 reproduce, which is T323-QA-6: no test exercises the check/loaded lifecycle.

## NFR

- Security: PASS (reasoned; no new boundary).
- Performance: PASS.
- Reliability: FAIL (T323-QA-4, T323-QA-5).
- Maintainability: CONCERNS (T323-QA-6).

## Recommendations

- Immediate: fix T323-QA-4 and T323-QA-5 with lifecycle tests (T323-QA-6). The owner decides T323-QA-2.
- Future: `criteria-drift.js` review-commit fallback (read clean over a real rewording in both cycles); cycle 1 advisories CR-3, CR-4, CR-5.
