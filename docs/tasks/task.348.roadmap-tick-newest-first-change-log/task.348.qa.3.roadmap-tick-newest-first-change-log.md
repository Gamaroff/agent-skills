# QA Report: Task 348 — cycle 3

**Task**: [task.348.roadmap-tick-newest-first-change-log.md](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate**: [task.348.gate.3.roadmap-tick-newest-first-change-log.yml](./task.348.gate.3.roadmap-tick-newest-first-change-log.yml) — **FAIL** (50/100)
**Head**: `eb64d339d55af2f4e546817f4a1571c1c89bbdc4`
**Date**: 2026-12-01
**Reviewer**: QA Engineer

## Executive Summary

Cycle 2's refusal is a deny-list: it names the Markdown shapes whose rendered text differs from the
source. The reviewer found two shapes it does not name, and each makes a GitHub anchor resolve to a
different table with exit 0. A third over-refuses front matter. This is the deny-list-over-a-parser
pattern (qa-fix Step 2.6, obs #276). The fix is an allow-list of accepted shapes, not more entries.

## Re-Review Context

| Previous finding | State | Evidence |
| --- | --- | --- |
| T348-QA-3 (high) | Partial | Markup and setext shapes refuse (fixture 18); HTML and container headings do not. |
| T348-QA-4 (low) | Resolved | `configuration.md` and develop-next state both timings. |

## New Findings This Cycle

| ID | Severity | Finding | Reproduced |
| --- | --- | --- | --- |
| T348-QA-5 | high | `## Change Log` + table inside `<!-- -->` is counted; a GitHub anchor writes the commented-out table. | Yes, by run |
| T348-QA-6 | high | `> ## …`, `- ## …`, `  ## …` headings are numbered by GitHub but not seen. | Yes, by run |
| T348-QA-7 | medium | Front matter's closing `---` reads as setext; every named anchor refuses. | Reviewer run |
| T348-QA-8 | low | NBSP after `#` is a heading to the engine, not to CommonMark. | Reviewer run |

All four are the mechanism of [task.348.bug.1](./task.348.bug.1.anchor-from-raw-markdown-writes-wrong-table.md), so that report is reopened rather than new ones filed.

### Reproduction (`--check`, scratch repo)

```
-- T348-QA-5: <!-- ## Change Log + 1.0 OLD table --> above the live 3.1 table, anchor change-log
{"reason":"would-complete","version":"1.1"}
-- T348-QA-6: "> ## Change Log" above live 3.1 and next 2.0 tables, anchor change-log-1
{"reason":"would-complete","version":"2.1"}
```

The sandbox roadmap row was ticked by the cycle-2 repro, so the reason is `would-complete`. The
version shows the table chosen: 1.1 follows the commented-out 1.0, and 2.1 follows the second table.

## Code Review

Explore reviewer, whole diff plus the cycle-2 fix diff, 12 CLI probes, returned after 130 s.

## NFR Assessment

| NFR | Status | Note |
| --- | --- | --- |
| Security | PASS | Unchanged. |
| Performance | PASS | One scan per tick. |
| Reliability | FAIL | T348-QA-5, T348-QA-6. |
| Maintainability | PASS | — |

## Recommendations

Replace `undecidableHeadingLine`'s deny-list with an allow-list. Above the target, accept only:
blank lines, a column-0 ATX heading with a space or tab after the hashes and a plain title, pipe
table rows, fenced blocks, plain paragraph lines that start with a letter or digit, and a leading
front-matter block. Refuse on anything else. That closes T348-QA-5 to T348-QA-8 in one move.

## Final Assessment

**FAIL**. Route to `/qa-fix` cycle 3. Budget after this gate: 3 of 5 gates, 2 of 4 fixes used.
