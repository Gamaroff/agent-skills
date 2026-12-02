# QA Report: Task 348 — cycle 4

**Task**: [task.348.roadmap-tick-newest-first-change-log.md](./task.348.roadmap-tick-newest-first-change-log.md)
**Gate**: [task.348.gate.4.roadmap-tick-newest-first-change-log.yml](./task.348.gate.4.roadmap-tick-newest-first-change-log.yml) — **FAIL** (70/100), third strike
**Head**: `0e0c23af19a8cc4e6e4ad897f8d32a1f535bb6b9`
**Date**: 2026-12-01
**Reviewer**: QA Engineer

## Executive Summary

The cycle 3 allow-list closed T348-QA-5 to T348-QA-8, and no reviewer probe found a hole in the shapes
it names. One HIGH remains in the code beneath it: the fence tracker also runs inside front matter,
which GitHub treats as opaque. This is the third consecutive gate with a HIGH on one mechanism,
deciding GitHub's heading anchors from Markdown source. Under qa-fix Step 2.5 it may not be patched
again, so the loop is escalated for a decision.

## Re-Review Context

| Previous finding | State |
| --- | --- |
| T348-QA-5 (HTML block) | Resolved (fixture 18) |
| T348-QA-6 (container/indented headings) | Resolved (fixture 18) |
| T348-QA-7 (front matter over-refused) | Resolved (fixture 19) |
| T348-QA-8 (NBSP heading) | Resolved (fixture 18) |

## New Findings This Cycle

| ID | Severity | Finding | Reproduced |
| --- | --- | --- | --- |
| T348-QA-9 | high | A fence line inside front matter opens a fence in the engine only; a GitHub anchor picks another table. | Yes, by run |

```
front matter [--- / title: T / notes: | /   ``` / ---], live 3.1 table, lone ``` line, 2.0 table
--change-log-heading change-log --check → {"reason":"would-complete","version":"2.1"}
```

## Strike history (one mechanism)

| Gate | HIGH | Shape missed |
| --- | --- | --- |
| 2 | T348-QA-3 | inline markup / setext above the target |
| 3 | T348-QA-5, T348-QA-6 | HTML blocks; container or indented headings |
| 4 | T348-QA-9 | a fence inside front matter |

Each cycle closed what it was shown, and the next found another place where a hand-written Markdown
reader differs from GitHub's. The input class is "every way CommonMark plus GFM block parsing can
differ from this engine's line scan", and patching does not converge on it.

## Final Assessment

**FAIL, escalated.** Budget used: 4 of 5 gates, 3 of 4 fixes. Choose delete, replace or waive for the
heading selector. Ordering (newest-first insert, `logOrder`) is not affected and has no open finding.
