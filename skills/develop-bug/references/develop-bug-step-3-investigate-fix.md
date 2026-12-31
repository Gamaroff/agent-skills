---
name: develop-bug-step-3-investigate-fix
description: Step 3 (investigate & fix) for the develop-bug pipeline. Implements the fix plus a regression test that fails without the fix, writes the Fix Implementation record into the bug's Developer Fix Cycle, sets bug status ready-for-qa (mirroring each status transition into the general-bug registry row), and reuses the shared develop-loop's bounded-iteration + test-failure-triage mechanics.
---

# Develop Bug Pipeline — Step 3: Investigate & Fix

Loaded by `/develop-bug` during Step 3. This is the bug-specific develop step. It reuses the **bounded develop loop, stall detection, and test-failure triage** from [`references/develop-pipeline-step-3-develop-loop.md`](develop-pipeline-step-3-develop-loop.md); this document adds the bug-specific reproduce + fix + fix-record behaviour on top.

Step 2 (`/review-bug`) already confirmed the report is fix-ready (complete, not a duplicate, not already fixed). Step 3 now *executes*: reproduce, localise, fix, and record.

---

## Reproduce & open the Developer Fix Cycle (do this first)

1. **Move the bug into the fix cycle**: set bug status `new → in-progress` (frontmatter `status: in-progress`; body `**Status:** 🔄 In Progress`). If the bug arrived `reopened`, keep it and open the next iteration instead of Iteration 1. Then mirror the status into the `docs/bugs/bug-registry.md` row with `registry-tick.js --bug-status` — the call and its `reason` table are in the callout below.

> **The registry row is a second copy of the status — write it at every transition, not only at close.**
> For a **general bug**, `docs/bugs/bug-registry.md` carries the bug's status in its own Status cell, and
> a consumer's drift guard (tinker-city's `scripts/check-bug-doc-consistency.js`, in `test:guard` and
> the CI `guards` lane) asserts that cell equals the file's frontmatter `status:` on every push. This
> step used to write only the file, so `guards` went red on the first code push (`🆕 New` vs
> `ready-for-qa`) and stayed red until Step 7's close commit wrote the row — a false red the pipeline
> then had to reason past with "reading 2 is the real one" (bug.89, bug.90 and bug.91 in that repo,
> three occurrences). The rule that removes it: **every write of the bug file's `status:` in this
> pipeline is paired with the registry row's Status cell, written by one call** — here at `in-progress`
> and `ready-for-qa`, in Step 5–6 at `reopened`, in Step 7 at `closed`, and in `/qa-fix` at both of its
> transitions. Run it right after writing the file's status:
>
> ```bash
> node .agents/skills/develop-bug/references/registry-tick.js --bug-status --file "{bug-file}" --json
> ```
>
> The CLI reads the registry's vocabulary from its other rows (`closed`, or the emoji labels
> `🆕 New` / `🔧 In Progress` / `🔍 Ready for QA` / `✅ Closed` / `⚠️ Reopened`) and writes the Status
> cell only — never the row's other cells, Last Updated or the next-number line. Story and task bugs
> have no registry row: the CLI answers `not-a-general-bug` for them, so the call needs no branch, and
> their parent's Bug Reports list is updated at close only, as today. Act on `reason`:
>
> | `reason` | Do this |
> | --- | --- |
> | `mirrored`, `already`, `not-a-general-bug` | Nothing |
> | `no-registry`, `no-row`, `row-malformed`, `ambiguous-row`, `engine-unavailable` | Log it in the Issues Log and edit the row's Status cell by hand, in the registry's vocabulary |
> | `not-a-lifecycle-status` | Fix the status you just wrote — it is outside the bug lifecycle — and run the call again |
>
> The registry edit is committed with the bug file in the same commit, so
> `git diff --stat` at each commit point shows both paths whenever the file's status moved.
2. **Reproduce the failure** using the most deterministic available signal (in order): a **failing automated test** that encodes the bug (preferred — it becomes the regression test below); a **reproducing command** (capture stdout/stderr/exit); or, when neither is possible (env-specific/timing/external), a **precise code-path trace**. Record the reproduction evidence.
3. **Localise the root cause** via a read-only Explore subagent (breadth: medium; "very thorough" for `Blocker`/`Critical`) — marking the wait on the lock beside the dispatch (`bash .agents/skills/develop-bug/references/set-waiting-on.sh "step-3 root-cause localisation"`) and clearing it (`… set-waiting-on.sh --clear`) once the summary is read, so the `Stop` hook reads the yielded turn as a wait and not a stall (task.130; `references/develop-pipeline-hooks.md` §"waiting_on"): start from the bug's Related Files / Evidence and the reproduction signal, trace to the function/line where Expected and Actual diverge, and return candidate root-cause file:line + the module's conventions (error handling, DI, naming). Persist the summary per [`references/subagent-summary-artifact.md`](subagent-summary-artifact.md); consume only the summary.
4. Delete the template's filler line if it stands between `## Developer Fix Cycle` and the first `### Iteration`: `[This section will be filled by …]` or `[Leave empty - …]`. `/finalise --bug` fails a report that still carries it. Then fill the **Investigation** subsection of the current `### Iteration {N}` under `## Developer Fix Cycle`:

```markdown
#### Investigation (New → In Progress)

**Date**: {YYYY-MM-DD}

**Reproduction**: {test/command/trace used, and the observed failure}

**Root Cause Analysis**: {why the bug occurs — from the Explore summary, file:line}

**Proposed Fix**: {one-line plan — implemented below}
```

Add a Status History row: `| {date} | In Progress | develop-bug | Reproduced; investigation started |`.

**If the bug proves not reproducible here** (despite review-bug passing Step 2): log in the Issues Log, commit the report (`/commit-changes`), snapshot+remove the lock, and **HALT** — do not fabricate a fix. Surface the reproduction attempt and ask the user to add detail or confirm the bug is stale.

---

## Fix, test-first

With the root cause localised, now:

1. **Regression test first.** Add (or finalise) a test that **fails on the current code and passes after the fix** — it encodes the bug scenario so it can never silently return. If Step 2 already wrote a failing test, promote it here. If no automated test is feasible, document why in the Fix Implementation "Testing" line and add the strongest available check (assertion, type guard, integration probe).
2. **Implement the minimal, targeted fix** at the root cause — not the symptom. Follow the module conventions surfaced by the Step 2 Explore (error handling, DI boundaries, platform separation, test co-location). Keep changes minimal; do not refactor unrelated code.
3. **Pattern before change.** Before editing each file, spend one `Read()` to confirm the existing pattern in that file — do not assume from memory. After each edit, summarise the change in 2–3 lines and release the file content from active context.
4. **A fix that widens a shared parser's accepted input audits its importers (obs #36).** When the fix makes a shared parser, validator or resolver accept input it refused before, list every importer with `git grep -l "<function name>"` (search the bundled `references/` copies too: they import the same module). Name each importer that **writes** based on the result, and put one line per writer in the Fix Implementation "Testing" line saying why newly accepted input is safe for it. Example: bug.19 let `parseRegistry` accept a plain-title registry with a `Document` column; `registry-tick.js --annotate` imports it and appends prose to the row's last cell, so the fix alone would have let annotate write into the path cell. A fix that narrows what is accepted, or changes no accepted input, skips this item and says so.

### Bounded loop + validation

Run the project's lint + tests after the change (the exact commands come from the codebase; e.g. `npx nx lint <project> && npx nx test <project>` or `deno lint && deno test -A`). Iterate until zero lint errors and all tests pass, including the new regression test.

Apply the shared develop-loop's **stall detection** and **test-failure triage** verbatim: on a failing run, capture output to `.claude/state/test-output-${ITER}-*.log`, dispatch an Explore subagent with [`references/test-failure-triage-prompt.md`](test-failure-triage-prompt.md) — marking the wait on the lock beside the dispatch (`bash .agents/skills/develop-bug/references/set-waiting-on.sh "step-3 test triage iter $ITER"`) and clearing it (`… --clear`) once the summary is read (task.124) — and consume only its summary. Honour the shared loop's iteration bound; on HALT, follow the shared halt protocol (commit report, snapshot+remove lock, surface to user).

---

## Write the Fix Implementation record (bug file)

Update the **bug file** (authorised sections only). In the current `### Iteration {N}` under `## Developer Fix Cycle`, complete the **Fix Implementation** subsection:

```markdown
#### Fix Implementation (In Progress → Ready for QA)

**Date**: {YYYY-MM-DD}

**Root Cause**: {summary from Investigation}

**Fix Description**:
- {what changed and why — behaviour-level, not just line-level}

**Files Modified**:
- `{path}` — {what changed}
- `{path.spec}` — added regression test: {test name}

**Testing**:
- Regression test `{name}` fails on the pre-fix code, passes after the fix
- {lint/test suite result; edge cases exercised}

**Verification Steps for QA**:
1. {how QA re-confirms the bug is gone}
```

Then:

- Set bug status `in-progress → ready-for-qa` (frontmatter `status: ready-for-qa`; body `**Status:** ✅ Ready for QA`), then mirror it into the `bug-registry.md` row with the `registry-tick.js --bug-status` call in the callout above and act on its `reason` — the consumer's drift guard reads the row on this push.
- Add a Status History row: `| {date} | Ready for QA | develop-bug | Fix implemented + regression test |`.

The section shapes above are intentionally identical to those `qa-fix` writes (see `qa-fix` "Bug Report Workflow Support"), so a bug touched by either skill reads consistently.

---

## Wrap up

- Record in the implementation report Decisions Log: the fix summary (≤5 bullets), files touched, and the regression test name.
- Do NOT create the PR here — Step 4 does. Do NOT mark the bug `closed` here — only Step 7 closes after verification.
- **General bug:** before handing to Step 4, confirm the last `registry-tick.js --bug-status` call answered `mirrored` or `already` (or that a logged fallback edited the row by hand) — `git diff --stat` must list `docs/bugs/bug-registry.md` beside the bug file. A file that moved without its row is the exact drift the consumer's guard fails on.
- Update Pipeline Progress: ✅ investigate-fix. Proceed to Step 4.
