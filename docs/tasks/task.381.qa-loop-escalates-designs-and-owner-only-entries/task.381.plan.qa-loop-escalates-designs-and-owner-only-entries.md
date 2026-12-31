---
id: task.381.plan
title: "Implementation Plan: The QA loop escalates designs and owner-only entries"
type: plan
task-ref: task.381.qa-loop-escalates-designs-and-owner-only-entries.md
---

# Implementation Plan: The QA loop escalates designs and owner-only entries

> Requirements and success criteria: [task.381.qa-loop-escalates-designs-and-owner-only-entries.md](task.381.qa-loop-escalates-designs-and-owner-only-entries.md)

## Overview

Each obs-driven change extends an engine the loop already calls: `accept-qa-residual.js` gets a read-only `--check`, `qa-diminishing-returns.js` gets a `classifyOwnerOnly`, and `repeat-subject.mjs` gets a `--severity` filter. The step-5-6 document gains one **owner-decision block** between the route classifier and the budget test, plus one post-if-missing comment call after 5a. Edit `shared/resources/` sources only, then run `npm run bundle`. Editing a `references/` copy is reverted by the next bundle.

## Phase-by-Phase Implementation Guide

### Phase 1: `--check` on the residual writer (obs #209)

**Files to modify:**

- `shared/resources/accept-qa-residual.js`: `acceptResidual(opts)` (`:602`). After `planGateEdit` and `planReportEdit` both return `edit` or `already`, and **before** the first `writeAtomic`, return when `opts.check` is set:

  ```js
  if (opts.check)
    return result(gatePlan.state === "already" && reportPlan.state === "already" ? "already" : "acceptable",
                  { gate: g.path, cycle: g.n });
  ```

  Add `acceptable: 0` to `EXIT` (`:76` area), and add it to the header's exit-code list (`:37-40`). In the CLI parser (`:687-731`), accept `--check`. When it is set, `--approved-by` and `--reason` are optional and default to placeholders that are never written.
- `shared/resources/accept-qa-residual.sh`: forward `--check` to the engine and exit with its code **before** the lock section. Under `--check` it writes no lock and restores none.
- Phase 0b sites: `skills/develop-task/SKILL.md:340`, `skills/develop-story/SKILL.md:354` and `shared/resources/develop-pipeline-resume-contract.md:719` (step 3b). Before offering, run:

  ```bash
  bash .agents/skills/{develop-story|develop-task}/references/accept-qa-residual.sh --check \
    {doc-directory} {implementation-report-path}
  ```

  Exit 0 → offer "Accept the residual". On `fail-gate` → say "the last gate is FAIL; a waiver never masks a failure", and list the choices: grant more cycles, fix by hand, or leave the PR open behind a follow-up task. Any other refusal → say so and do not offer.
- HALT templates `shared/resources/develop-pipeline-step-5-6-qa-loop.md:2263` and `:2288`:

  ```
  2. Accept the residual (loop limit, non-FAIL gate only): re-run /develop-task and pick
     "Accept the residual" in Phase 0b — offered only when the writer's --check accepts the gate.
     A FAIL gate cannot be waived: grant more cycles (4), fix by hand (1), or leave the PR open
     behind a follow-up task.
  ```

### Phase 2: owner-only queue (obs #253)

**Files to modify:**

- `shared/resources/qa-diminishing-returns.js`
  - `KEY_RE` (`:239-240`): add `suggested_owner` to the second alternation: `(severity|file|category|status|suggested_owner)`. Add `suggested_owner: null` to the entry shape (`:207`) and to `CASE_INSENSITIVE_KEYS` (`:261`).
  - New:

    ```js
    const OWNER_ONLY = new Set(["po", "sm"]);
    function classifyOwnerOnly(gateContent) {
      const entries = readTopIssues(gateContent);
      if (entries === null) return { ownerOnly: false, reason: "gate-unreadable", ids: [] };
      const open = entries.filter(isOpen);
      if (open.length === 0) return { ownerOnly: false, reason: "no-open-entry", ids: [] };
      const dev = open.filter((e) => !OWNER_ONLY.has(e.suggested_owner ?? "dev"));
      if (dev.length) return { ownerOnly: false, reason: "has-dev-entry", ids: dev.map((e) => e.id) };
      const nfr = readNfrStatuses(gateContent) || [];
      if (nfr.some((s) => s !== "pass")) return { ownerOnly: false, reason: "nfr-not-pass", ids: [] };
      return { ownerOnly: true, reason: "owner-only", ids: open.map((e) => e.id) };
    }
    ```

    Export it beside `classifyNarrowingResidue` (`:997`). It never throws: guard non-string input as `readTopIssues` does.
- `skills/qa-task/SKILL.md:1157` and `skills/qa-story/SKILL.md:1691`: "Each `MEDIUM` line is a `top_issues[]` entry **with `suggested_owner: po`**: the remedy belongs to the owner, and the QA loop halts for the owner on a queue of such entries."
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md`
  - New subsection `### Owner-decision halt (shared) — before the budget test`, placed after the Cosmetic-residue exit section (before `### 5b`). Outcome branching's arms 4–5 (`:442`, `:448`) and the budget test paragraph (`:466`) gain one clause each: "…and the **Owner-decision halt** does not fire…".
  - The block (5a entry only, `N < QA_MAX_CYCLES`):

    ```bash
    OWNER_JSON=$(command node -e '
      const fs = require("fs");
      const { classifyOwnerOnly } = require("./.agents/skills/{develop-story|develop-task}/references/qa-diminishing-returns.js");
      console.log(JSON.stringify(classifyOwnerOnly(fs.readFileSync(process.argv[1], "utf8"))));
    ' "$GATE_N") || OWNER_JSON='{"reason":"engine-did-not-run"}'
    ```

    `reason` `owner-only` → halt. `gate-unreadable` or `engine-did-not-run` → log "owner check could not look" and continue. Anything else → continue.
  - On halt, in this order: overwrite `**Action**: Halting — owner decision required` and `**PR Review**: not reached — gate did not exit the loop`. Run `bash .agents/skills/{…}/references/set-qa-phase.sh 5a`. Commit gate N and QA report N (the shape of path 2 at `:1262`). Run `push-held.sh --site halt`, then `advance-pipeline-lock.sh --halt --reason owner-decision --step 5 {doc-directory}`. Print the HALT message: entries, each `suggested_action`, "re-run /develop-task after the change; the run re-enters at 5a".
  - The closed value set at `:429-430` gains `Halting — owner decision required` and `Halting — design decision required`. Add a sentence: "An `**Action**` that begins `Halting —` is an owner-decision halt: the run left the loop without escalating, and the resume re-enters at the phase the halt wrote."
- `shared/resources/develop-pipeline-resume-contract.md`
  - Next to the precedence sentence (the one `pr-review-loop-parity.test.mjs:2057` reads), add: "**an `**Action**` that begins `Halting —` wins over every PR Review value, after `Escalating —`**."
  - Two rows in the table at `:580-591`: `Halting — owner decision required` → run the refusal block of the task's § 3 item 1 (base = the commit that last wrote gate N, working tree compared, implementation report excluded; **not** the gate's `head:`, which the halt's own commit moves past). Exit 0 (nothing changed) re-surfaces the halt message, with nothing restored. Exit 1 re-enters at **5a** as cycle `N+1`. An empty base or any other exit is surfaced as "could not look". `Halting — design decision required` → Phase 0b design prompt (Phase 3), then **5b** on gate N.
  - The restore bullets at `:202-232` need no change: both reasons take "any other `halt_reason`", and `--restore` keeps the snapshot's `qa_phase` (held by `advance-pipeline-lock.test.sh:436`).

### Phase 3: design decision after two strikes (obs #206, #228)

**Files to modify:**

- `shared/resources/repeat-subject.mjs`
  - `gateFiles(text, { openOnly = false, severity = null })`: in the entry loop (`:58-66`), read `severity:` the way `status:` is read (lower-cased, unquoted). Filter with `!severity || e.severity === severity`.
  - `repeatSubjects({ current, previous, changed, severity })` passes `severity` to **both** `gateFiles` calls.
  - CLI: `--severity <low|medium|high>`. Any other value is `fail(2, …)`.
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, the owner-decision block's second trigger, from cycle 2 on a 5a entry:

  ```bash
  # {work-item} is task.{id} or story.{P}.{E}.{S}; the trailing space keeps cycle 1 off cycle 10.
  FIX_N1=$(git log -1 --format=%H -F --grep="fix({work-item}): qa-fix cycle $((CYCLE-1)) " "origin/{base}..HEAD")
  RS=$(command node .agents/skills/{develop-story|develop-task}/references/repeat-subject.mjs \
       --current "$GATE_N" --previous "$GATE_N1" --fix-commit "$FIX_N1" --severity high); rc=$?
  [ "$rc" -eq 0 ] || echo "⚠️  design check could not look (rc=$rc) — no verdict this cycle" >&2
  ```

  Drop from `subjects` any file printed by the third-strike `comm -12` (`:1028`) when cycle ≥ 3, and any file with a `Design decision: {file}` line in the report's Decisions Log. A non-empty remainder → halt. Write the Issues Log entry:

  ```
  ### Design Decision Required — {YYYY-MM-DD}
  **Subject**: {file}
  **Mechanism**: {one line from the two finding: texts}
  **Edge cases**: gate {N-1}: {…}; gate {N}: {…}
  **Simpler alternative**: {named, e.g. "select the table by 1-based index, not by heading anchor"}
  **Recommended**: {replace | keep — with a reason; for a file this pipeline created: delete or replace}
  ```

  Then write the Action `Halting — design decision required`, run `set-qa-phase.sh 5b`, commit gate and report, push held, and `--halt --reason design-decision --step 5`.
- Replace `:1043-1048` (the pre-strike paragraph) with a two-line pointer: "the second consecutive HIGH on one mechanism is the **Owner-decision halt**'s design trigger; for a file this pipeline created (a helper, a fixture parser, a scratch script) its recommended answer is delete or replace (task.110, obs #105)."
- Phase 0b in both SKILL.md files and in the resume contract: on `halt_reason: design-decision`, ask with `AskUserQuestion` (header `Design`): **Replace with {alternative}** (Recommended when the entry says so), **Keep and patch**, or **Waive**. Append `Design decision: {file} — {move} by {git config user.name}` to the Decisions Log. Restore with `advance-pipeline-lock.sh --restore`, and re-enter 5b passing qa-fix `Approved option: {move} {file}. {replace → "You may NOT patch {mechanism}; replace it with {alternative}."}` (the form task.375 gave the loop; do not add a second one).
- Loop-limit templates (`:2103`, `:2149`): add `**Owner decisions pending**: {owner-only ids; HIGH repeat subjects; or "none"}` after `**Third-strike files**`. Fill it with the same two engine calls.

### Phase 4: post-if-missing qa-gate comment (obs #200)

**Files to modify:**

- `shared/resources/develop-pipeline-step-5-6-qa-loop.md`. Replace `:558-566` with "The QA skill posts it; the loop makes sure", and add the block, to run right after 5a reads gate N (before Outcome branching's routes):

  ```bash
  # Body written with the file tool to .claude/state/qa-gate-ensure-body.md first:
  #   QA {gate token} ({quality_score}/100) — PR #{PR_NUMBER}: {PR_URL}
  BODY=.claude/state/qa-gate-ensure-body.md
  [ -s "$BODY" ] || { echo "⚠️  gate comment check: body not written — skipped"; BODY=""; }
  if [ -n "$TRACKER_ISSUE" ] && [ -n "$BODY" ]; then
    OPEN_COUNT=$(command node .agents/skills/{develop-story|develop-task}/references/gate-open-count.js "$GATE_N") || OPEN_COUNT=""
    BLOCKING_COUNT=$(grep -c '^ *severity: high' "$GATE_N" 2>/dev/null || true)
    if [ -n "$OPEN_COUNT" ]; then
      command node .agents/skills/{develop-story|develop-task}/references/tracker-comment.js \
        --issue "$TRACKER_ISSUE" --body-file "$BODY" --stage "qa-gate-${CYCLE}" \
        --slot verdict="$GATE_TOKEN" --slot blocking_count="${BLOCKING_COUNT:-0}" \
        --slot open_count="$OPEN_COUNT" --json
    fi
    rm -f "$BODY"
  fi
  ```

  Then branch on `reason`. `already` → nothing to log. `posted` → Issues Log "QA Cycle {N}: the qa-gate-{N} comment was missing; posted by the loop". `unverifiable`, `deferred`, `no-credentials` → Decisions Log line, continue. Never let it block a cycle.
- The `qa-gate` stage reads `verdict`, `blocking_count` and `open_count`. Pass exactly those; `comment-slot-coverage.test.mjs` derives the expectation from the templates.
- Citing `gate-open-count.js` from the shared doc makes the bundler copy it into `develop-task` and `develop-story`. Confirm with `npm run bundle` and `bundle:check`.

### Phase 5: tests, bundle, docs

- `shared/resources/tests/qa-diminishing-returns.test.mjs`: `classifyOwnerOnly` cases. Copy fixtures from `docs/tasks/task.371.task-370-probe-follow-ups/task.371.gate.{2,3}.*.yml`. Add a case for `readTopIssues` returning `suggested_owner`.
- `evals/shared/tests/repeat-subject.test.mjs`: `--severity` cases. Fixtures are task.348 gates 2 and 3 (fix commit `eb64d339d`, `fix(task.348): qa-fix cycle 2`; today, without the flag, it prints `{"reason":"ok","subjects":["shared/resources/roadmap-tick.js"]}`). Use `--changed` in the test rather than a commit sha, so the test does not depend on history.
- `shared/resources/tests/accept-qa-residual.test.mjs` and `.test.sh`: the `--check` cases, each hashing the gate and report before and after.
- `evals/shared/tests/pr-review-loop-parity.test.mjs:535`: extend the value-set regex. Near `:2057`, assert the `Halting —` precedence sentence.
- New `evals/shared/tests/qa-owner-decision-wiring.test.mjs`: extract the step doc's owner-decision and gate-comment blocks by heading anchor (as `qa-narrowing-offer-wiring.test.mjs` does), run them in a `mkdtemp` tree with stub engines, and remove the tree in `t.after`.
- `npm run bundle`, `npm run bundle:check`, `npm run test:remote`, and the CHANGELOG entry.

## Key Patterns and References

- Engine conventions (never throw, a reason per outcome, "could not look" ≠ "no"): `qa-diminishing-returns.js` header properties 4–5 and the narrowing block at step-5-6 `:1112-1151`.
- Wiring-test pattern: `evals/shared/tests/qa-narrowing-offer-wiring.test.mjs`.
- HALT shape: `skills/develop-task/SKILL.md` § Error Recovery (commit report, `push-held.sh --site halt`, `advance-pipeline-lock.sh --halt`).
- Grant/accept writers (the model for one writer per decision): `grant-qa-cycles.sh`, `accept-qa-residual.sh` (task.251, `4b8e8d22b`).
- Repeat-subject rule origin: task.297 (`0d7415e8a`).

## Testing Approach

- Unit first, with fixtures copied from real gates (task.371, task.348). Then the wiring test over the extracted blocks. Then the parity suites.
- Mutation-prove each change by the list in the task's § 8, and record each mutation and its red test in the QA report.
- Temp directories: `mkdtemp` under `os.tmpdir()`, removed in `t.after`. `scripts/test-tmpdir.mjs` rejects a new leaking prefix.
