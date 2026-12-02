# QA Report: Task 348 — cycle 2 (refute pass)

**Task**: [task.348.roadmap-tick-newest-first-change-log.md](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate**: [task.348.gate.2.roadmap-tick-newest-first-change-log.yml](./task.348.gate.2.roadmap-tick-newest-first-change-log.yml) — **FAIL** (70/100)
**Head**: `0076cfcbd4c3c4768fa4573d7061769b50ce71b8`
**Date**: 2026-12-01
**Reviewer**: QA Engineer

## Executive Summary

The refute pass re-read the whole branch diff, starting with cycle 1's fixes. Cycle 1's slug
numbering fix holds (T348-QA-2 resolved). One HIGH remains in the anchor rule: the engine slugs the
heading source, GitHub slugs the rendered text, so a heading with inline markup above the chosen
table makes a GitHub anchor resolve to a different table, and the row is written there. Cycle 1's doc
fix also stated the HALT timing wrongly for `in-task-pr` (low).

## Re-Review Context

| Previous finding | State | Evidence |
| --- | --- | --- |
| T348-QA-1 (medium, doc) | Partial | Fixed as stated, but the new sentence says "after the merge" for every `tickVia`; see T348-QA-4. |
| T348-QA-2 (low, anchor collision) | Resolved | Reviewer probes: `a-1,a,a` → `a-1,a,a-2`; `a,a,a-1,a` → `a,a-1,a-1-1,a-2`; 40k repeats unique in 96 ms. |

T348-QA-1 was a MEDIUM with no bug report filed in cycle 1. It is not filed now: its residual is the
low T348-QA-4, and the cycle-1 fix commit `0076cfcbd` is its record.

## New Findings This Cycle

| ID | Severity | File | Finding | Reproduced |
| --- | --- | --- | --- | --- |
| T348-QA-3 | high | `shared/resources/roadmap-tick.js` | Anchors from raw Markdown; a GitHub anchor writes the wrong table. Bug: [task.348.bug.1](./task.348.bug.1.anchor-from-raw-markdown-writes-wrong-table.md) | Yes, by run |
| T348-QA-4 | low | `docs/reference/configuration.md` | HALT timing stated as "after the merge"; under `in-task-pr` it is before. | Yes, by run |

### T348-QA-3 reproduction

A scratch repo with `h.md`: `## _Change Log_` (prose), `## Change Log` + table (`3.1`, live),
`## Change Log` + table (`1.1`, archive).

```
$ roadmap-tick.js --file docs/development/roadmap.md --item T1 --pr 7 … \
    --change-log docs/development/h.md --change-log-heading change-log-1 --json
{"reason":"ticked","version":"1.2"}
$ grep -n 'PR #7' docs/development/h.md
18:| 2026-02-01 | 1.2 | **T1 accepted + merged — PR #7** x | Claude |
headingAnchors → [ 'history', '_change-log_', 'change-log', 'change-log-1' ]
```

GitHub numbers the three headings `change-log`, `change-log-1`, `change-log-2`, so `change-log-1` is
the live table there. The engine wrote under the archive's `1.1`. The task's Risk #2 mitigation
("a mismatch gives `no-change-log`") does not hold when the shifted anchor exists. Cycle 1 recorded
the raw-Markdown slug as advisory CR-4; this run shows it is a silent wrong write, so it is promoted.

### T348-QA-4 reproduction

```
$ roadmap-tick.js … --change-log docs/development/roadmap.md --change-log-heading change-log --json
{"reason":"usage","exitCode":2,"message":"--change-log docs/development/roadmap.md is the roadmap itself, …"}
rc=2
```

`skills/develop-next/SKILL.md:417` runs that tick inside Step 3 under `tickVia: in-task-pr`, before
the merge.

## Code Review

Explore reviewer, refute pass over the whole diff (`git diff origin/develop...HEAD`, 1063 lines),
returned after 197 s. CR-1 → T348-QA-3, CR-2 → T348-QA-4, CR-3 (named table computed twice) →
future.

## NFR Assessment

| NFR | Status | Note |
| --- | --- | --- |
| Security | PASS | Cycle 1 probe stands; the cycle-1 fix did not change what the flag accepts. |
| Performance | PASS | 40k headings, 96 ms. |
| Reliability | FAIL | T348-QA-3. |
| Maintainability | PASS | CR-3 advisory. |

## Test Artifacts

- `roadmap-tick`, `roadmap-tick-call-sites`, `tick-in-pr-blocks`: 114/114 at `0076cfcbd`.
- PR CI at `0076cfcbd`: pending (read once).

## Recommendations

1. T348-QA-3: scope the GitHub claim to headings without inline markup, and refuse (nothing
   written) when a heading at or above the selected one holds markup the renderer changes. The repro
   must write nothing to either table.
2. T348-QA-4: one-sentence reword.

## Final Assessment

**FAIL**: one reproduced HIGH that writes silently to the wrong table. Route to `/qa-fix` cycle 2.
