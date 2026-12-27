# QA Report: Task 374 - QA grades every criterion like finalise

**Task**: [task.374.qa-grades-every-criterion-like-finalise.md](./task.374.qa-grades-every-criterion-like-finalise.md)
**Gate File**: [task.374.gate.5.qa-grades-every-criterion-like-finalise.yml](./task.374.gate.5.qa-grades-every-criterion-like-finalise.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-26
**Testing Completed**: 2026-12-26
**Gate Status**: PASS

---

## Executive Summary

The cycle-4 fixes hold. No spelling tried gets a listed entry past the check (39 of 39 probe cases
behave) and each new guard turns a test red when removed. Two low notes remain.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED once CI is green

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete
- [x] All implementation phases completed
- [x] Tests passing
- [x] Breaking changes documented
- [x] Code on feature branch with open PR

### Review Methodology

Direct tools plus one read-only reviewer, given the shared review prompt verbatim.

Re-review scope: files changed since gate 4 (head 0d868bb6d016; generated `references/` copies and
the task's own documents left out of the reviewer's diff) — default.

CI on c647a4136e04: pending.

Fast gate on the reviewed tree (LAN server): 10056 pass, 0 fail.

## Re-Review Context

| Gate 4 finding | Status | How verified |
|---|---|---|
| CR-1 bad table row dropped | FIXED | G1, G2, G3 each turn a test red |
| CR-2 stale reason file | FIXED | a second run with no write exits 2; G5 turns it red |
| CR-3 Step 6 judged by eye | FIXED | the render condition is the check's exit status |
| CR-4 first word only | FIXED | probe cases; G4 turns a test red |

## New Findings This Cycle

| ID | Severity | Where | Finding |
|---|---|---|---|
| CR-1 | low | `skills/finalise/SKILL.md:1142` | A check that cannot load also exits 1, so it reads as an invalid reason (it still fails) |
| CR-2 | low | `skills/finalise/SKILL.md:1129` | The `STEM` placeholder names no bug-mode form |

## Success Criteria Verification

All criteria hold except CI, which is still running. Grades are in the gate.

### Performance record

Median 2505 ms over five runs at c647a4136 (2402, 2277, 2568, 2505, 2526 ms; load 14.0–15.1), all exit 0, on the LAN server: `node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`.

### Mutation record

Each mutation was applied to a scratch copy at c647a4136 and the named test file went red.

| Mutation | Test that went red |
|---|---|
| M1 coverage loop removed | a missing index is named, and grading all of them is clean |
| M2 empty `test_citation` accepted | a behaviour PASS with an empty test_citation is a problem |
| M3 member status ignored | a set criterion PASS with 7 of 10 members PASS names the other three |
| M4 citation resolve removed | a citation into an untracked file, or past the end, is a problem |
| M5 disqualified table ignored | an empty, a prose-led and a disqualified reason are refused |
| M6 read-back `internal` call removed | task.374: boundary: internal with a prose-led reason halts |
| M7 story dispatch token removed | both variants' dispatches carry record_criteria |
| M8 verdict agreement removed | a FAIL grade beside a gate that leaves the loop is a problem |

### Validate record

`npm run validate -- <skill>` at c647a4136:

- `skills/qa-task/` exit 0
- `skills/qa-story/` exit 0
- `skills/finalise/` exit 0

## Breaking Changes Validation

Both are documented in the task and the CHANGELOG.

## Issues Found

No new bug reports. BUG-5 and BUG-6 are verified and closed.

## NFR Assessment

### Performance — PASS

The measured read-back time is above.

### Reliability — PASS

The check now halts when it cannot look.

### Security — PASS

`internalReasonProblems`: 39 cases run, 0 reproduce, 0 refused wrongly, 0 escaped
([cases](./task.374.qa.5.security.cases.json), [run](./task.374.qa.5.security.run.json)).

### Maintainability — PASS

## Code Review

Reviewer: 2 low findings, neither gating. `boundary: true` — `internalReasonProblems` is probed above.

## Recommendations

### Future Actions

- CR-1: have Step 3c tell a failed load from an invalid reason.
- CR-2: add the bug-prefix form to the placeholder.

## Final Assessment

PASS. The loop's exit gate (`/review-pr`) runs next.

## Addendum — 2026-12-27, added by qa-fix for review findings PC-1 and PC-2

This section was added after gate 5. It does not change the gate or the verdict above.

### Performance, with `uptime` beside each run (PC-1)

Five new runs at `5e63060b7` (code unchanged since `c647a4136`), on the LAN server, tree clean, all exit 0.
Median **1059 ms**, under the 10 s bound. No outlier.

| Run | Wall time | `uptime` read just before the run |
| --- | --- | --- |
| 1 | 1074 ms | `07:20:03 up 8:41, 2 users, load average: 0.53, 0.30, 0.27` |
| 2 | 1059 ms | `07:20:04 up 8:41, 2 users, load average: 0.53, 0.30, 0.27` |
| 3 | 1051 ms | `07:20:05 up 8:41, 2 users, load average: 0.53, 0.30, 0.27` |
| 4 | 1081 ms | `07:20:06 up 8:41, 2 users, load average: 0.53, 0.30, 0.27` |
| 5 | 1054 ms | `07:20:07 up 8:41, 2 users, load average: 0.57, 0.31, 0.27` |

Command: `node skills/qa-task/references/qa-read-back.js --doc docs/tasks/task.374.qa-grades-every-criterion-like-finalise/task.374.qa-grades-every-criterion-like-finalise.md`.
The cycle-5 median above (2505 ms) was taken on a loaded server (load 14–15).

### Set flag, measured (PC-2)

**64 of 220** criteria in the 20 task documents 353–372 are flagged. Reproduced on 2026-12-27.

Definition: `SET_SIGNAL` in `shared/resources/criteria-grades.js`,
`/\b(every|each|all|any)\b|\bagrees?\b|\bparity\b/i`, tested over the whole text of each entry that
`readCriteriaEntries` returns for the task's own document.

Command, from the repository root:

```bash
command node -e '
const fs=require("fs");
const {readCriteriaEntries}=require("./shared/resources/criteria-section.js");
const {SET_SIGNAL}=require("./shared/resources/criteria-grades.js");
let all=0,flag=0,docs=0;
for(const d of fs.readdirSync("docs/tasks")){const m=d.match(/^task\.(\d+)\./);if(!m||+m[1]<353||+m[1]>372)continue;
const e=readCriteriaEntries(fs.readFileSync(`docs/tasks/${d}/${d}.md`,"utf8"))||[];docs++;all+=e.length;
flag+=e.filter(x=>SET_SIGNAL.test([x.line,...[].concat(x.continuation||[])].join(" "))).length;}
console.log({docs,all,flag})'
```

Output: `{ docs: 20, all: 220, flag: 64 }`.
