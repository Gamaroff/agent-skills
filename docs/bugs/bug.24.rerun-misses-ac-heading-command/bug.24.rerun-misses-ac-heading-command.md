---
type: bug
status: closed # bug lifecycle: new → in-progress → ready-for-qa → closed | reopened
severity: 'Minor'
priority: 'Low'
created: '2026-12-07'
related: 'none — cross-cutting (no single owner)'
description: 'finalise-rerun-at-head.js answers none-named, and runs nothing, when the criteria section holds a readable criterion while an AC heading elsewhere names a listed rerunAtHead command'
github_issue: 1041
---

**Bug ID**: bug.24.rerun-misses-ac-heading-command
**GitHub**: [#1041](https://github.com/Gamaroff/agent-skills/issues/1041)
**Related**: None — cross-cutting bug (no single owner). Found during [task 347](../../tasks/task.347.task-326-waived-residual/task.347.task-326-waived-residual.md) Phase 1.
**Status**: ✅ Closed
**Priority**: Low
**Severity**: Minor
**Created**: 2026-12-07
**Assigned To**: unassigned
**QA Engineer**: Claude (develop-task, task.347 Step 3)

---

## Bug Description

**Summary**: `finalise-rerun-at-head.js` (`/finalise`'s "re-run at head" engine) answers `none-named` when the document's criteria section holds a criterion it can read (a numbered or checkbox line) and a listed `finalise.rerunAtHead` command appears only under an AC heading outside that list. The command is never run, and nothing says so.

**Expected Behavior**: The engine's own fallback branch treats an AC heading (`RE_AC_HEADING`, `finalise-rerun-at-head.js:269`) that holds criteria (`holdsCriteria`, `:469`) as a place where criteria stand. When a listed command shows there and no read criterion names it, the answer should be `scan-broken` (fail closed, with a message naming the command), not `none-named`.

**Actual Behavior**: When `readCriteriaEntries` returns at least one entry, the branch at `finalise-rerun-at-head.js:1106-1107` is skipped. Only the entries' own text is compared with the list (`namedCommands`), so a command under `## AC1 …` (or on a non-checkbox line under a `### AC1` inside the section) answers `none-named`.

**Impact**: A command that a document presents as a criterion is not re-run at the head, and the engine reports nothing. Mitigation today: `/finalise`'s AC agent still grades the criterion, and it would have no re-run evidence for it. So the miss is likely to surface as a failed criterion rather than a silent pass. That is why the severity is Minor.

---

## Reproduction Steps

**Environment**: Linux, Node from mise, repository at `952492faa` (`feature/task.347.task-326-waived-residual`, `shared/` identical to `develop` `db55d1657`).

**Steps to Reproduce**:

1. Copy `shared/resources/tests/finalise-rerun-at-head.test.mjs` to a scratch name in the same directory.
2. Append a test that calls `reader(t)` (config `finalise.rerunAtHead: [echo a]`) on `head + block + tail`, where `head = "# T\n\n## Success Criteria\n\nSee below.\n\n"` and `tail = "\n## AC1 x\n\n- \`echo a\` passes\n\n## Other\n\nNone.\n"`.
3. Print `read(doc).reason` for each block below, then delete the copy.

**Frequency**: Always
**Reproducible**: Yes

---

## Evidence

**Test Output** (task 347 probe, 2026-12-07):

| `{block}` | Answer |
| --- | --- |
| `1. <!-- c` / two-space fence / `  -->` / two-space fence | `none-named` |
| `1. text` / two-space fence / `  x` / two-space fence | `none-named` |
| `1. <!-- c` / three-space fence | `none-named` |
| `1. text` (no fence) | `none-named` ← the defect, in its smallest form |
| `- <!-- c` / two-space fence | `scan-broken` |
| (empty) | `scan-broken` |
| column-0 `<!-- c` / fence / `-->` | `scan-broken` |
| `` 1. `echo a` passes `` (control: a read criterion names it) | `ran` |

The comment and the fence play no part: `1. text` alone gives the same answer. Task 326's gate 8 attributed the `1. <!-- c` shape to `withoutComments`; that attribution was wrong.

**Related Files**:

- `shared/resources/finalise-rerun-at-head.js`: the entries branch (`:1106` on), `RE_AC_HEADING` (`:269`), `holdsCriteria` (`:469`), `partsOf` (`:328`)
- `shared/resources/criteria-section.js`: `RE_NUMBERED` (`:28`), `readCriteriaEntries` (`:100`)

---

## Scope & Impact

**Reference**: `/finalise` re-run-at-head (task 319 and its follow-ups 320 and 326). The finding was carried in task 326 gate 8 `recommendations.future` and classified in task 347 Phase 1.

**How It Failed**: The empty-entries branch searches AC headings for a hidden listed command. The entries branch does not, so a document that mixes a readable criteria list with an AC heading falls between the two.

**Why it was not fixed in task 347**: task 347 § 4 allows a fix only when it is local. This one isn't. A fail-closed check over AC headings in the entries branch has to decide every case the empty branch has decided over more than ten review findings (T319-CR-805, T319-CR-1003, T320-CR-101 to 305, T326-CR-301 to 501): heading levels inside and outside the section, comments, fences, HTML blocks, and lines under an AC heading that a checkbox entry already covers. It also changes answers on documents that read `none-named` today. It needs its own plan, a corpus comparison under a non-empty `rerunAtHead` list, and its own QA loop.

**Suggested fix direction**: in the entries branch, return `scan-broken` when a part under an AC heading (any level, as `holdsCriteria` reads it), with the comments removed, shows a listed command that no entry names. Do not run it: running commands found under AC headings widens what executes. Hold it with the probe table above as tests (red first), and use the `ran` and `none-named` (no AC heading) rows as controls.

---

## Developer Fix Cycle

### Iteration 1

#### Investigation (New → In Progress)

**Date**: 2026-12-07
**Developer**: Claude (develop-bug)

**Reproduction**: A scratch copy of `finalise-rerun-at-head.test.mjs` ran the report's `head + block + tail` on `develop` `b18f9938d`. `1. text` → `none-named`, (empty) → `scan-broken`, `` 1. `echo a` passes `` → `ran`. The defect reproduces as reported.

**Root Cause Analysis**: `run()` in `shared/resources/finalise-rerun-at-head.js` has two branches. When `readCriteriaEntries` returns no entry, the empty branch searches the text under criteria and AC headings for a listed command and refuses one it finds. When it returns at least one entry, the entries branch compares only the entries' own text with the list (`namedCommands`). It never looks under an AC heading, so a command shown only there answers `none-named` and is never run. A second shape falls into the same gap: with `[a, b]`, an entry naming `a` and `## AC2` showing `b`, `a` ran and `b` was skipped silently. The comment rows in the probe table carry a comment behind a list marker, so `holdsHtmlBlock` is true; only a whole-document read reaches them.

**Proposed Fix**: in the entries branch, before anything runs, refuse with `scan-broken` any listed command that an AC heading's text shows and no read criterion names. Use one heading reader shared with the empty branch.

#### Fix Implementation (In Progress → Ready for QA)

**Date**: 2026-12-07

**Root Cause**: The entries branch never read the text under AC headings (see Investigation).

**Fix Description**:

- `headingsOf(lines)`: one walk over a document's level 2–6 headings, aware of fences and of comment-hidden fences. `partsOf` is now built on it (it splits on level 2, as before).
- `textUnder(body, heads)`: the text under every heading `heads` accepts, read with comments removed and as written. A region runs to the next heading of its level or above. The empty branch's `under` now uses it (level 2 only, same filter as before).
- Entries branch: after `namedCommands`, and before the `none-named` return and the run loop, any listed command that is not named and is shown under an AC heading (`RE_AC_HEADING`, any level) returns `scan-broken`, naming the command. When the document holds an HTML block and an AC heading, the whole document is searched, as the empty branch does. Nothing found under an AC heading is ever run.
- The module header's reason table and `finalise` SKILL.md's `scan-broken` row now name the new refusal.

**Files Modified**:

- `shared/resources/finalise-rerun-at-head.js`: `headingsOf`, `textUnder`, the entries-branch check, the reason table.
- `shared/resources/tests/finalise-rerun-at-head.test.mjs`: two regression tests (bug.24).
- `skills/finalise/SKILL.md`: the `scan-broken` row.
- `skills/finalise/references/finalise-rerun-at-head.js`: bundled copy (`npm run bundle`).

**Testing**:

- Regression tests `a listed command shown under an AC heading that no read criterion names is refused, beside a readable criterion (bug.24)` and `a command one criterion names runs only when no other listed command stands unnamed under an AC heading (bug.24)`. Both fail on the pre-fix code (`none-named` and `ran` where `scan-broken` is expected) and pass after the fix. They cover the four probe rows, three AC-heading shapes (`###` inside the section, `####` numbered, `###` under another `##`) and controls: a named command still `ran`; no AC heading, intro prose, an AC heading in a fence, `## Rollback criteria`, and a region that ends at the next same-level heading all stay `none-named`.
- Mutation-proven: disabling the new check turns both tests red. Disabling the whole-document arm turns the first test red (the comment rows).
- `finalise-rerun-at-head.test.mjs`: 58/58 pass.
- Corpus comparison over 5455 tracked `*.md` files, with pure functions only (nothing run): `partsOf` old vs new on the body and the comment-stripped body showed 0 differences. The empty branch's `under` old vs new showed 0 differences. The new check fired on 0 documents. The calibration document (the probe) fired, and mutating `partsOf` and `textUnder` made each comparator report differences (4381 and 2169). Limit: only 1 tracked document has both readable entries and an AC heading region, and it holds no code span, so the corpus cannot see the new refusal.
- Importer audit: skipped. The fix narrows what the engine accepts: some documents that answered `none-named` or `ran` now answer `scan-broken`. Its only importer is `/finalise`, which already HALTs on `scan-broken`.

**Verification Steps for QA**:

1. Run `command node --test shared/resources/tests/finalise-rerun-at-head.test.mjs` and expect all tests to pass, the two bug.24 tests included.
2. Revert the `if (unread !== undefined)` return in the entries branch and expect both bug.24 tests to fail.

#### QA Verification (Ready for QA → Closed/Reopened)

**Date**: 2026-12-07
**Verified by**: develop-bug

**Verification Result**: ✅ Fixed

**Notes**: The two regression tests pass, and both failed on the pre-fix code. `finalise-rerun-at-head.test.mjs` passes 58/58 and Prettier is clean. A read-only code review of the diff found no blocking finding and two non-blocking ones, both applied in `89791428a`: the configuration reference row now names the refusal (CR-1), and a document read whole gets its own message, pinned by a test (CR-2). The reported failure no longer reproduces.

**Decision**: Closed (finalised in Step 7)

---

## Status History

| Date       | Status | Changed By | Notes                                      |
| ---------- | ------ | ---------- | ------------------------------------------ |
| 2026-12-07 | New    | Claude     | Bug created from task 347 Phase 1 probe    |
| 2026-12-07 | New | ensure-bug-github-issue | GitHub issue created (#1041) |
| 2026-12-07 | In Progress | develop-bug | Reproduced; investigation started |
| 2026-12-07 | Ready for QA | develop-bug | Fix implemented + regression test |
| 2026-12-07 | Ready for QA | develop-bug | Fix verified — bug scenario gone |
| 2026-12-07 | Ready for QA | finalise | DoD verified — bug.24.dod.1.rerun-misses-ac-heading-command.md |
| 2026-12-07 | Closed | develop-bug | Fix verified and accepted |

---

## Resolution Summary

**Final Status**: Closed — Fixed
**Total Iterations**: 1
**Time to Resolution**: same day (2026-12-07)
**Final Fix Details**: The entries branch of `finalise-rerun-at-head.js` compared only the readable criteria with `finalise.rerunAtHead`. It never read the text under an AC heading, so a listed command shown only there was never run and nothing reported it. The entries branch now refuses such a command with `scan-broken`, naming it, before anything runs. It uses one heading reader (`headingsOf` / `textUnder`) shared with the empty branch, and searches the whole document when the document holds an HTML block.
**Lessons Learned**: Two branches of one decision must ask the same questions. The empty branch already searched AC headings and the entries branch did not, so documents that mixed the two shapes fell between them. A shared reader keeps the branches in step. Three heading spellings remain unread by both branches: an indented AC heading, a setext AC heading, and a tab after the `#`s. They are recorded as spec challenges in `bug.24.dod.1` for the owner to decide.

**DoD**: [`bug.24.dod.1.rerun-misses-ac-heading-command.md`](./bug.24.dod.1.rerun-misses-ac-heading-command.md)
