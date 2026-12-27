# QA Report: Task 374 - QA grades every criterion like finalise

**Task**: [task.374.qa-grades-every-criterion-like-finalise.md](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.7.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.7.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-27
**Testing Completed**: 2026-12-27
**Gate Status**: PASS

---

## Executive Summary

Bug 7 is fixed: the set flag now reads "match" and "matches". The records below were all taken again
at `c8a3f942b`. Three low review findings, none gating.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED, with CI still to run on this head

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools plus one read-only reviewer.

Diff review: code review.

Re-review scope: files changed since gate 6 (head 9e60e908c35d; 11 files) — default.

CI on c8a3f942bf6e: pending

Tests (LAN server): 10060 run, 10057 pass, 0 fail, 3 skipped, on the tree committed as `c8a3f942b`.

Step 4b: not applicable — no runnable prose changed since gate 6.

## Re-Review Context

| Earlier finding | Status | How verified |
|---|---|---|
| QA6-1: the set flag misses "matches" (bug 7) | FIXED | the bare sentence is flagged and its test goes red without the fix (M9) |
| QA6-2: three line citations | FIXED | read against `7a6a97d2b` |
| QA6-3: one report sentence | FIXED | the sentence now names cycle 3; the report is committed at Step 8 |
| Gate 5 CR-1, CR-2 (low, `finalise` Step 3c) | NOT FIXED | left as future actions |

## New Findings This Cycle

| ID | Severity | Where | Finding |
|---|---|---|---|
| CR-2 | low | task document, set-flag known limit | Names only `qa-task`'s member rule; `qa-story` has the same one |
| CR-3 | low | `criteria-grades.test.mjs` | No case flags on `all`, `any`, `parity` or bare `match` |

## Success Criteria Verification

Every criterion holds except CI, which is still pending and is graded `DEFERRED-CI`. Grades are in
the gate.

### Performance record

Five runs at `c8a3f942b` on the LAN server, all exit 0. Median **2323** ms, under the 10 s bound.

| Run | Wall time | `uptime` read just before the run |
| --- | --- | --- |
| 1 | 2300 ms | `09:32:20 up 10:53, 2 users, load average: 18.93, 16.07, 18.06` |
| 2 | 2316 ms | `09:32:24 up 10:54, 2 users, load average: 19.26, 16.18, 18.09` |
| 3 | 2354 ms | `09:32:27 up 10:54, 2 users, load average: 19.26, 16.18, 18.09` |
| 4 | 2408 ms | `09:32:30 up 10:54, 2 users, load average: 20.20, 16.43, 18.16` |
| 5 | 2323 ms | `09:32:34 up 10:54, 2 users, load average: 20.35, 16.52, 18.18` |

Command: `node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`.

### Mutation record

Each mutation was applied to a scratch worktree at `c8a3f942b` and the four test files run
(baseline 108 of 108 pass).

| Mutation | Test that went red | Outcome |
|---|---|---|
| M1 coverage loop removed | a missing index is named, and grading all of them is clean | covered |
| M2 empty `test_citation` accepted | a behaviour PASS with an empty test_citation is a problem | covered |
| M3 member status ignored | a set criterion PASS with 7 of 10 members PASS names the other three | covered |
| M4 citation resolve removed | a citation into an untracked file, or past the end, is a problem | covered |
| M5 disqualified table ignored | an empty, a prose-led and a disqualified reason are refused | covered |
| M6 read-back `internal` call removed | task.374: boundary: internal with a prose-led reason halts | covered |
| M7 story dispatch token removed | both variants' dispatches carry record_criteria | covered |
| M8 verdict agreement removed | a FAIL grade beside a gate that leaves the loop is a problem | covered |
| M9 `match` / `matches` removed from the flag | a parity criterion with no flag name is still flagged | covered |

### Validate record

`npm run validate -- <skill>` at `c8a3f942b`:

- `skills/qa-task/` exit 0
- `skills/qa-story/` exit 0
- `skills/finalise/` exit 0

### Set flag record

**64 of 220** criteria in the 20 task documents 353–372 are flagged, at `c8a3f942b`.

Definition: `SET_SIGNAL` in `shared/resources/criteria-grades.js`,
`/\b(every|each|all|any)\b|\bagrees?\b|\bmatch(?:es)?\b|\bparity\b/i`, tested over the whole text of
each entry that `readCriteriaEntries` returns for the task's own document.

Command, from the repository root:

```bash
command node -e '
const fs=require("fs");
const {readCriteriaEntries}=require("./shared/resources/criteria-section.js");
const {SET_SIGNAL}=require("./shared/resources/criteria-grades.js");
let docs=0,all=0,flag=0;
for(const d of fs.readdirSync("docs/tasks")){const m=d.match(/^task\.(\d+)\./);if(!m||+m[1]<353||+m[1]>372)continue;
docs++;for(const x of readCriteriaEntries(fs.readFileSync(`docs/tasks/${d}/${d}.md`,"utf8"))||[]){all++;
if(SET_SIGNAL.test([x.line,...(x.continuation||[])].join(" ")))flag++}}
console.log({docs,all,flag})'
```

Output: `{ docs: 20, all: 220, flag: 64 }`.

## Breaking Changes Validation

Both are documented in the task and the CHANGELOG (the entry cites task 374).

## Issues Found

No new bug reports. BUG-7 is verified and closed.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 2

## NFR Assessment

### Performance — PASS

The measured read-back time is above.

### Reliability — PASS

The only code change widens one pattern; its one importer reads and exits.

### Security — PASS

`internalReasonProblems`, re-run this cycle: 39 cases run, 0 reproduce, 0 escaped
([cases](./task.374.qa.7.security.cases.json), [run](./task.374.qa.7.security.run.json)).

### Maintainability — PASS

## Code Review

`boundary: true` — `internalReasonProblems` is probed above. 3 reviewer findings, anchors checked:

- [low/medium] task document line 313 — no QA report held the final flag definition. Resolved by the set flag record above.
- [low/high] task document, known-limit note — cleanup, CR-2 above.
- [low/high] `shared/resources/tests/criteria-grades.test.mjs:239` — cleanup, CR-3 above.

## Regression Testing

The full test run passed on the reviewed code.

## Recommendations

### Future Actions

- Gate 5 CR-1: have Step 3c tell a failed load from an invalid reason.
- Gate 5 CR-2: add the bug-prefix form to the placeholder.
- Name both QA skills in the set-flag known-limit note.
- Add one flag test per word in the pattern.

## Final Assessment

**Gate Status**: PASS
**Quality Score**: 100/100
**Deployment Recommendation**: APPROVED
**Conditions**: none; `/review-pr` runs next, then CI is gated at `/finalise`.
