# Implementation Report: Task 320's accepted residual is closed

**Task**: `task.326.task-320-accepted-residual.md`
**Run Number**: 1
**Started**: 2026-12-01 11:50
**Status**: Escalated
**Report format**: 2

---

## Summary

Close task 320's three accepted findings: an HTML-block comment opener hiding a fence (T320-CR-601), indented or list-item closed comments refused (T320-CR-603), and `?`-with-comment or alias `ci`/`pipeline` keys read as defaults (T320-CR-602). Dispatched by `/develop-next` (roadmap T326).

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | develop                                                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | low                                                                        |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Board status        | In Progress (issue #995, linked at Step 2)                                 |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.326.*` exists in git                              | Branch created at `ecb918ec8`, pushed | —                    | 2026-12-01T11:51Z |
| 2. review-task             | ✅ Done    | `task.326.review.{N}.{name}.md` exists (or skip logged)                | READY TO IMPLEMENT 8/10; 7 Important fixed; Planned → Ready for Development; issue #995 created | —                    | 2026-12-01T12:01Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline (plan + map); 1 iteration; ci:fast 9387/9387 after one guard fix | —                    | 2026-12-01T13:23Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #996: https://github.com/Gamaroff/agent-skills/pull/996 | —                    | 2026-12-01T13:25Z |
| 5–6. qa-task / qa-fix loop | ⏳ Pending | `task.326.qa.{N}.*.md`; `task.326.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted |       | —                    |                 |
| 7. finalise                | ⏳ Pending | `task.326.dod.{N}.*.md`; task `status: accepted`                       |       | —                    |                 |
| 8. commit-changes          | ⏳ Pending | All artifacts committed and pushed                                     |       | —                    |                 |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-01

- Feature branch base: develop — source: recommended (`--defaults`, autonomous run from `/develop-next`)
- PR target branch: develop — source: recommended (`--defaults`)
- Speed mode: standard — source: detector. Phase 0 ran inline (no Agent 3): risk_level `low`, phase_count 3 (not < 3), so `standard`
- Skips: none — source: none
- qa-planning gate: skipped (auto — no prompt)
- Upfront questions asked: 0 (`--defaults`, nothing in conflict)
- Phase 0 run inline: resolver not dispatched (path given by the selector), tracker poller not dispatched (no `github_issue`/`jira_key` on the task), lite-mode inputs derived from the document
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Status at start: `planned` — Step 2 `/review-task` validates and promotes it
- Branch: `feature/task.326.task-320-accepted-residual` from `develop` (`ecb918ec8`); implementation report stashed before branch creation, restored after
- Tracker signal (work-started): skipped — the task has no `github_issue` or `jira_key`

### Step 2: review-task — 2026-12-01

- Gate: status `planned`, no review report → run `/review-task`
- review-task output: Comprehensive report — required for pipeline audit trail
- review-task Step 8.5 auto-answered: Yes, apply all critical + important fixes — pipeline proceeds autonomously
- review-task Step 9 auto-answered: Yes, fixes complete — pipeline proceeds autonomously
- Review report: `docs/tasks/task.326.task-320-accepted-residual/task.326.review.1.task-320-accepted-residual.md` (READY TO IMPLEMENT, 8/10, 0 Critical / 7 Important / 1 Optional, all applied); `reviewed_blob` stamped
- Key fixes:
  - Indented and list-item openers open a block only when their `-->` comes before the next blank line, so every T320-CR-501 assertion holds.
  - `<pre>` is type 1.
  - The probe command is fixed. The old one refused every entry and still exited 0.
  - The probe criterion now requires 0 reproduced and 0 over-blocked.
  - A corpus criterion was added.
- Pre-pass ran inline: no Explore subagents were dispatched for it, so independent review did not run.
- Probe baseline at head: 194 executed, 6 reproduced, 2 over-blocked
- Planned promoted to Ready for Development by review-task
- Tracker sync: recommended "Sync to GitHub" taken. The dedup search found none, so issue #995 was created, added to the board (P3, 4h) and written to the frontmatter.
- work-started re-fired at Step 2: the review created issue 995, and the lock was updated. The comment posted, the board move reported `transitioned`, and Priority was already set (P3), so no default was applied.
- Review outcome comment skipped — review-task reported `posted` for its `review-task-1` stage (review 1)

### Step 3: develop — 2026-12-01

- Pre-develop surface map: 7 files identified in shared/resources (the two engines, three test suites, CHANGELOG, task 320 bug 5). The map was built inline from the Step 2 review, which had already read every one of these files. No Explore agent was dispatched, so independent review did not run.
- Plan file found: `docs/tasks/task.326.task-320-accepted-residual/task.326.plan.task-320-accepted-residual.md` — included as implementation context for /develop
- Step 3 inline — /develop not invoked: the plan names every hunk, and the review had already mapped every file the change touches
- Fast gate precondition: `develop.fastGateCommand` = `npm run ci:fast`, defined
- Phase 2 (T320-CR-602), test-first:
  - The new tests were red at first: ci and pipeline each failed with `Missing expected exception: tracker: github`.
  - Fix in `writtenKeys`: strip a trailing comment (quote-aware), and resolve an alias key against the anchors on top-level rows.
  - One control was moved before the alias row. The YAML subset stops at an alias row, so a block written after one is refused by its row count, at develop as here.
- Phase 1 (T320-CR-601, 603), test-first:
  - The new tests were red: `<details> / <!-- note -->`, and ` <!-- x`.
  - Fix in `partsOf`: HTML blocks of types 1, 6 and 7 are tracked. An indented or list-item opener counts only when its `-->` comes before the next blank line.
- Found beyond the plan, by the corpus comparison: `probe-boundary-rule.md` (×3 copies) holds `` `bash\n  <script>` ``, a type-1 tag that nothing closes. It hid the document's last two sections. A type-1 tag with no later closing tag now opens no block, mirroring the comment rule, and a test pins it.
- Reuse: the existing `HTML_BLOCK` list (used by `RE_BLOCK_START`) was moved up and shared, as bug 5 recommends. `HTML_RAW` is the one type-1 list. The rebuilt regex sources are identical to the literals they replace.
- Probe plan (cases files copied to scratch): 194 executed, 0 reproduced, 0 over-blocked. The baseline at head was 6 reproduced and 2 over-blocked.
- Corpus vs `develop`: 5241 tracked `*.md` through `partsOf` (body and comment-stripped), 1314 tracked YAML files through both parses — 0 differ. The check was calibrated first: it reports the 601 div shape as different.
- Mutation table (each remedy reverted, the named test goes red):

  | # | Remedy reverted | Test that goes red |
  | --- | --- | --- |
  | M1 | trailing-comment strip in `writtenKeys` | T320-CR-602 (ci + pipeline) |
  | M2 | alias resolution | T320-CR-602 (ci + pipeline) |
  | M3 | HTML block tracking | T320-CR-601 |
  | M4 | indented / list-item opener | T320-CR-603 |
  | M5 | blank-line bound on that opener | T320-CR-501 |
  | M6 | type-1 needs a later closer | T320-CR-601 (unclosed `<script>` case) |
  | M7 | type 1 (`<pre>`) | T320-CR-601 (`<pre>` case) |
  | M8 | type 7 cannot interrupt a paragraph | T320-CR-601. The first assertion survived this mutation and was rewritten so the two readings differ |

- Three suites: 225/225. `npm run bundle:check`: 0 problems.
- CHANGELOG `[Unreleased]`: an entry under Fixed (601, 603) and one under Changed (602, breaking). Task 320 bug 5 set to Closed, citing task 326.
- Fast gate run 1 (`CI=true npm run test:remote`, .249): failed 1 of 9387 — `tests/bundle-comment-origin.test.js` §2. A test comment cited `shared/resources/probe-boundary-rule.md` by path, which the bundler reads as a dependency. Changed it to the bare filename. Run 2: 9387/9387 pass, exit 0.
- Loop audit: done inline, with no Explore agent dispatched (independence loss). Status `ready-for-review`, all 3 phases ticked → exit the loop after 1 iteration.
- CHANGELOG placement: bullets below the first release heading went 1012 → 1012, so the new entries sit in `[Unreleased]`.
- Development completion comment posted to github issue 995 (`posted`).
- Process slip: two test appends and one scratch script were written with a quoted heredoc, and one mutation was applied with `sed -i` and restored. All other edits used the Edit tool. Content was verified by the test runs.

### Step 4: create-pr — 2026-12-01

- SCOPE_PATHS: the work-item dir, CHANGELOG.md, the task 320 dir, shared/resources, shared/resources/tests, and the 8 `skills/*/references` dirs holding bundled copies. No untracked file was out of scope, so nothing was held.
- Report links: doc-links resolved 0 relative links in each of the report and the review. ok.
- Commits:
  - three logical commits: finalise, ci, docs;
  - plus a fourth, which puts bug 5's Status History back in date order (the closing row had been inserted above the 2026-11-26 rows).
- The PR body was written inline from the diff. No Explore summariser was dispatched.
- PR created: https://github.com/Gamaroff/agent-skills/pull/996 (base develop, Closes #995)
- in-review comment on #995: `posted`. GitHub board in-review → stage-disabled.
- Post-PR state check: PR #996 state = OPEN, errors = 0. Checked inline with `gh pr view`; no poller was dispatched.
- Leak check across the branch's commits: no out-of-scope paths.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

### QA Loop Not Converging — 2026-12-01

The pipeline stopped after 3 qa-task gates and 2 qa-fix cycles. The HIGH finding count failed to strictly decrease across two consecutive cycles, so the loop was no longer converging. The remaining findings are NOT accepted; they are handed over below.

**Final gate status**: FAIL
**HIGH findings per cycle**: 1, 1, 3 — rising from cycle 2 onward
**Flat-count reading**: stall — `shared/resources/finalise-rerun-at-head.js`: the CommonMark block-structure tracking in `partsOf` (list items, HTML blocks, paragraph state). T326-CR-301 cites the cycle-2 fix (`RE_NO_PARAGRAPH`), cycle 2 vs cycle 3.
**Remaining issues** (from gate 3):
- T326-CR-301, high, `shared/resources/finalise-rerun-at-head.js`: a `===` line with no paragraph above it is read as a setext underline, so a type-7 tag after it hides the criteria heading. Introduced in cycle 2.
- T326-CR-302, high, `shared/resources/finalise-rerun-at-head.js`: the paragraph state is true after indented code and after a type 3–5 closer. Pre-existing.
- T326-CR-303, high, `shared/resources/ci-tree-equivalence.js`: a `?` key on the next line, or behind a comment or `>-`, reads as no key. Pre-existing.
- T326-CR-304, medium, `shared/resources/finalise-rerun-at-head.js`: the list-marker regex matches a thematic break. Not separated by QA.
- T326-CR-305, medium, `shared/resources/ci-tree-equivalence.js`: a top-level merge key reads as no key. Pre-existing.

**What was attempted per cycle**:
- Cycle 1: list-item HTML blocks, linear look-ahead scans, and refusal of unresolved alias keys (T326-CR-101 to 104).
- Cycle 2: list-item context from the marker column, `RE_NO_PARAGRAPH`, and one-scalar anchors (T326-CR-201 to 203).
- Cycle 3: gate only; the escalation stopped the loop before 5b.

**Likely root cause**: `partsOf` approximates CommonMark's block parser line by line: fences, comments, HTML blocks of 7 types, list items, lazy lines, paragraphs and setext headings. Each cycle closed the shapes it was shown, and the next refute pass found another place where the approximation and the spec disagree. Two of the three cycles' HIGHs were introduced by the previous fix. Patching stopped working because the grammar is too large to approximate with per-line state, and every rule added interacts with the others. The `ci-tree-equivalence` findings have the same root at smaller scale: a YAML subset that reads instead of refusing what it does not know.

**Third-strike files**: `shared/resources/finalise-rerun-at-head.js` (struck). Mechanism: the hand-rolled CommonMark block-structure tracking in `partsOf`. `shared/resources/ci-tree-equivalence.js` is one strike from the rule; its mechanism is the hand-rolled top-level key reading in `writtenKeys`.

**Recommended next steps**:
1. **Replace or narrow the `partsOf` mechanism; do not patch it.** Either:
   - Narrow the contract: treat any HTML block opener, `<!--` or `?>` that is not closed on its own line inside the criteria scan region as `scan-broken`. This refuses loudly rather than modelling the grammar, and the corpus shows 0 tracked documents depend on the current reading.
   - Replace: parse with a real CommonMark reader. `markdown-it` is already in `node_modules`, so this needs a dependency decision for a shared resource that ships in skill bundles.

   Narrowing fits the task's aim, which is to fail closed, and needs no dependency.
2. **`ci-tree-equivalence` (T326-CR-303, 305): narrow the contract too.** Refuse any top-level row that is not a plain `key:` (a bare `?`, `? # c`, `? >-`, `<<:`, or an alias as value) when it could stand for `ci` or `pipeline`.
3. **Or waive the residual.** Accept T326-CR-302 to 305 as pre-existing debt filed under a follow-up task, then fix only T326-CR-301 (the cycle-2 regression) by reverting `RE_NO_PARAGRAPH` to the narrower CR-202 shapes. Resuming needs a grant (`grant-qa-cycles.sh`).

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-01
**Gate Result**: FAIL
**Issues Found**: 4. One is from the diff reviewer: an HTML block opened in a list item outlives the item. Three are medium: two quadratic scans, and alias anchors with a tag, in a flow or nested value, or redefined, which are missed.
**HIGH findings**: 1
**MEDIUM findings**: 3
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- changes-requested board move: `stage-disabled`.
- Findings ingested inline from the gate, which this session wrote. No ingester subagent ran, so independent ingestion did not run. PR_REVIEW: none, because 5c has not run.
- fix_cycle: not supplied, so it is derived from the gate (1).
- **T326-CR-101, fixed.** In `partsOf`, an HTML block opened on an indented line now also ends at the next line at column 0, which ends its list item.
  - A draft rule also refused an indented type-1 opener whose closer comes after its container ends. It survived mutation (the column-0 end already covers it), so it was removed as dead code.
  - The first test draft used a criteria section in no readable shape. That shape searches the whole body, so the test passed on the bug.
  - The test was rebuilt on a probe calibrated against `5418aec43`: list-item `<pre>` and `<div>` read none-named there and scan-broken now. The column-0 controls read none-named in both.
- **T326-CR-102 and T326-CR-103, fixed.** A single backward pass, `lookAhead`, finds the next blank line, the next `-->` and each type-1 closing tag. Both scans now do a lookup instead. The test runs 200,000 lines of each shape and finishes in about 6 s. At `5418aec43` it ran past 180 s and failed.
- **T326-CR-104, fixed (fail-closed).** `writtenKeys` reads every row for anchors.
  - An anchor's latest definition before the alias wins.
  - An anchor counts only when it is a plain key on a top-level row. Any other definition leaves it unknown.
  - A top-level alias key on an unknown anchor is refused with a UsageError.
  - Tests cover tagged, flow, nested and redefined anchors, and an alias with no anchor. Controls: a plain redefinition to `ci` still reads as `ci`, and a resolved alias of another key is accepted. Both suites have these tests.
- Red-first: all 4 new tests are red with the `5418aec43` engines, run in a scratch copy.
- Mutations, each reverted with Edit:

  | # | Remedy reverted | Test that goes red |
  | --- | --- | --- |
  | M9 | column-0 end of an indented HTML block | T326-CR-101 (`- item` / `<div>`) |
  | M10 | refusal of an alias on an unknown anchor | T326-CR-104 (both suites) |
  | M11 | a later non-plain definition overwrites the anchor | T326-CR-104 (redefinition case, both suites) |
  | M12 | `lookAhead` lookups (back to forward scans, `5418aec43`) | T326-CR-102/103 linearity test (timed out) |

- Corpus vs `develop`: 5244 md and 1315 yml, 0 changed answers. No tracked YAML has a top-level alias key.
- Step 3.5 classifier probe:
  - Must now catch: a list-item block followed by a heading.
  - Must still leave alone: column-0 blocks, and a closed indented block that holds a comment, as in the T320-CR-601 and T326-CR-101 controls.
  - A `<pre>` indented 1 to 3 spaces at document level now ends at column 0 too, where Markdown would carry it on to `</pre>`. That reveals more of the document, which is the refusing direction, and no corpus file has the shape.
- CHANGELOG `[Unreleased]` entries extended with the 4 ids.
- Fast gate run 1 (`CI=true npm run test:remote`, .249): failed at `format:check`, because Prettier flagged the new test file. Formatted it with `./node_modules/.bin/prettier --write`; `prettier --check .` is now clean.
- Fast gate run 2: 9387/9391 pass, 1 fail. The failure was `test-harness-concurrency` "no test file hardcodes a spawn timeout": the linearity test had `{ timeout: 60000 }`. Removed it, because each spawn is already bounded by `BUDGET.timeoutMs` (`spawnBudget`, 60 s), which a quadratic scan overruns. The guard and the T326 tests now pass locally.
- Fast gate run 3: 9388 pass, 0 fail, 3 skipped, exit 0.
- Commit `36fe4aea4` (`fix(task.326): qa-fix cycle 1 …`) includes gate 1 and QA report 1. The implementation report is excluded until Step 8.
- push-policy `--site qa-cycle`: `push`, because the unpushed commits change code. Pushed.
- Fix summary posted to PR #996 (issuecomment-7314282201) and to issue #995 (`posted`, stage qa-fix-1).

### QA Cycle 2 — 2026-12-01
**Gate Result**: FAIL (80/100)
**Issues Found**: 3. Each was found by the refute-pass reviewer, and QA reproduced CR-1 and CR-2.
- T326-CR-201 (high): the cycle-1 fix for T326-CR-101 bounds a block by its leading whitespace, so an HTML block indented 1 to 3 spaces at document level ends early, and a later `<!--` hides the fence again. That regresses T320-CR-601.
- T326-CR-202 (medium): pre-existing. A type-7 tag after a one-line HTML block or `***` opens no block.
- T326-CR-203 (low): the anchor-resolution message is inaccurate.
**HIGH findings**: 1
**MEDIUM findings**: 1
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

- Scope: cycle 2 is a REFUTE PASS over the whole branch diff, 13 files and 1573 lines, with bundled copies excluded. The Explore reviewer was dispatched at 14:28:09Z and returned at 14:39:24Z.
- Evidence at `36fe4aea4`:
  - probe plan: 194 executed, 194 passed, 0 reproduced, 0 over-blocked, 0 escaped;
  - red-first: 7 of the 8 new tests are red; the linearity test is green on the merge base and is held by M12, `covered`;
  - criteria-drift: clean;
  - changelog: cites;
  - CI: green.
- The correction is recorded. The cycle-1 qa-fix record says the document-level indented case is "the refusing direction". It is not. Ending the block early is what lets the next opener hide the fence, and this is T326-CR-201.
- Third-strike watch: `finalise-rerun-at-head.js` carried a HIGH in gates 1 and 2. A HIGH in that file at gate 3 is the third strike.
- PR comment: issuecomment-7314678206. Tracker issue #995: `posted` (stage qa-gate-2).

#### qa-fix (5b)

- changes-requested board move: `stage-disabled`. The findings were taken inline from gate 2, which this session wrote; no ingester ran. `fix_cycle` was not supplied, so it is derived from the gate: 2.
- Step 2.6 trigger (b): `repeat-subject.mjs` reported both engines.
  - Narrowing residue: `finalise-rerun-at-head.js` (repeat subject). Move: **narrow the contract**. The leading-whitespace guess at list membership is replaced. `partsOf` now tracks the open list item from its marker line's content column, and keeps a lazy line in the item's paragraph. A block is bounded only inside an item; outside one it runs to its own end, as in CommonMark.
  - Narrowing residue: `ci-tree-equivalence.js` (repeat subject). Move: **patch**. T326-CR-203 is a distinct defect: an inaccurate message, with nothing hidden.
- **T326-CR-201, fixed.** Tests were red before the change. A leading-space `<div>`, a `<table>` indented 3 after a paragraph, and a leading-space `<details>` or `<pre>` all give scan-broken. Controls: a list item after a blank line, and a lazy line followed by an indented `<div>`.
  - The reviewer's case of `<table>` indented 3 right after `- x` and a blank line was moved behind a paragraph in the test. In that position the `<table>` belongs to the list item. The item ends at the `<!--` at column 0, and that opener runs to the later `-->`, as T320-CR-501's column-0 rule reads. none-named is the Markdown-correct answer there.
- **T326-CR-202, fixed.** `paragraph` now uses `RE_NO_PARAGRAPH`: an ATX heading, a thematic break, a setext underline, or the start of a type 2–5 block. After `<!-- a -->`, `***` or `===`, a `<span>` opens a block. The `Text` then `<span>` control still opens none.
- **T326-CR-203, fixed.** An anchor on a value resolves only when the value is one whole key-grammar scalar and the next row does not continue it. `a: &k ci` above an indented `more`, and `a: &k ci:x`, are now refused as unknown anchors.
- Mutations, each reverted with Edit:

  | # | Remedy reverted | Test that goes red |
  | --- | --- | --- |
  | M13 | bound by list-item context (back to leading whitespace) | T326-CR-201/202 test, leading-space `<div>` |
  | M14 | `RE_NO_PARAGRAPH` (back to headings only) | T326-CR-201/202 test, `<!-- a -->` case |
  | M15 | lazy-line clause on ending the item | T326-CR-201/202 test, lazy-line control |
  | M16 | one-scalar anchor resolution (back to `topLevelKey`) | T326-CR-104 test, multi-line `ci` case |

- Suites: `finalise-rerun-at-head` 51/51, `ci-tree-equivalence` plus `push-policy` 179/179. Corpus vs develop: 5245 md, 1316 yml, 0 changed answers. `npm run bundle` and `prettier --check` are clean.
- The reproduction harnesses were re-run on the working tree. `qa2repro`: CR-1 and CR-2 shapes are scan-broken, and the controls hold. `cr101probe`: the list-item shapes are scan-broken, and the column-0 controls are none-named.
- CHANGELOG `[Unreleased]` was extended with T326-CR-201 to 203.
- Fast gate (`CI=true npm run test:remote`, .249): 9389 pass, 0 fail, 3 skipped, exit 0.
- Commit `517d0567c` carries gate 2 and QA report 2. push-policy `--site qa-cycle` answered `push`; pushed.
- Fix summary posted to PR #996 (issuecomment-7315254421) and to #995 (`posted`, stage qa-fix-2).

### QA Cycle 3 — 2026-12-01
**Gate Result**: FAIL (50/100)
**Issues Found**: 5 (T326-CR-301 to 305)
- T326-CR-301 (high): the `===` setext rule, introduced in cycle 2.
- T326-CR-302 (high): the paragraph state after indented code or a type 3–5 closer. Pre-existing.
- T326-CR-303 (high): a `?` key not on its row. Pre-existing.
- T326-CR-304 (medium): the list-marker regex matches a thematic break. Not separated by QA.
- T326-CR-305 (medium): a top-level merge key. Pre-existing.
**HIGH findings**: 3
**MEDIUM findings**: 2
**Traceability**: skipped (no Success Criteria table)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Escalating — QA loop not converging

- Scope: the safety re-probe ran unscoped over the whole branch, because gate 2 failed on security. The SAFETY RE-PROBE directive was appended. The Explore reviewer ran for 193 s.
- Evidence at `517d0567c`:
  - probe plan: 194 executed, 194 passed, 0 reproduced, 0 over-blocked, 0 escaped;
  - red-first: 8 of the 9 new tests are red; the linearity test is green and is held by M12;
  - criteria-drift: clean;
  - CI: green.
- Reproduction: `qa3repro/probe.mjs` was run on the develop, `36fe4aea4` and HEAD engines.
- PR comment issuecomment-7315685542 was posted on the second try; the first failed with a GitHub GraphQL error. Tracker issue #995: `posted` (stage qa-gate-3).

---

## Completion

**Finished**: 2026-12-01 (halted at 5a, QA cycle 3)
**Final Status**: Escalated
**Branch**: feature/task.326.task-320-accepted-residual
**PR**: #996
**QA Iterations**: 3 gates, 2 qa-fix cycles
**DoD Summary**: {populated after Step 7}
**Tracker debt**: {populated after Step 7 — "none", or "{N} action(s) outstanding — see ## Tracker Actions Required"; reconcile later with /tracker-reconcile}
